"""A kezdőlap szél- és napenergia-térképe (E72), valódi böngészőben, demó adattal: a számok a nyers fájlból, rétegek, idővonal és görbe együtt, lejátszás,
késleltetett betöltés, hiányzó adat, időjárási réteg, nagyítás, teljes képernyő, mélyhivatkozás, billentyűzet, csökkentett mozgás, nyelv, téma, telefon.
Futtatás:  python -I tests/test_szelnap_browser.py [eset …]   (kb. fél perc, négy szálon)"""
import http.server
import json
import re
import sys
import threading
from concurrent.futures import ThreadPoolExecutor
from functools import partial
from pathlib import Path

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    print("KIHAGYVA: a Playwright nincs telepítve")
    sys.exit(0)

ROOT = Path(__file__).resolve().parents[1]
RAW = (ROOT / "demo-countries.json").read_text(encoding="utf-8")
C = json.loads(RAW)
CAP = json.loads(re.search(r"var D=(\{.*?\});if", (ROOT / "assets" / "gfeucap.js").read_text(encoding="utf-8"), re.S).group(1))["data"]
HU_CAP = json.loads((ROOT / "demo-engineer.json").read_text(encoding="utf-8"))["installed_mw"]


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
HOME = "http://127.0.0.1:%d/index.html?demo" % server.server_address[1]
S = "#szel-nap"
flat = lambda s: re.sub(r"\s+", " ", s.replace("\u00a0", " ").replace("\u2011", "-").replace("\u2212", "−")).strip()


def mw(v, sign=False):
    """Az oldal kiírási szabálya: 1000 MW alatt MW, fölötte GW; 10 GW alatt egy tizedes."""
    a = abs(v); s = "%d MW" % round(a) if a < 999.5 else ("%.1f GW" % (a / 1000) if a < 9950 else "%d GW" % round(a / 1000))
    return (("+" if v > 0 else "−") if sign and round(a) else "") + s.replace(".", ",")


class Page:
    def __init__(self, browser, width=1440, theme="dark", reduced=False, routes=(), go=True, query="", height=900):
        phone = width < 700
        self.ctx = browser.new_context(viewport={"width": width, "height": 844 if phone else height}, is_mobile=phone, has_touch=phone, reduced_motion="reduce" if reduced else "no-preference")
        self.p, self.errors, self.asked = self.ctx.new_page(), [], []
        self.p.on("pageerror", lambda e: self.errors.append(str(e)[:200])); self.p.on("request", lambda r: self.asked.append(r.url))
        self.p.add_init_script("localStorage.setItem('gf-theme','%s')" % theme)
        for r in routes:
            self.p.route(*r)
        self.p.goto(HOME + query); self.p.wait_for_selector("#euMap[data-ready]", timeout=20000)
        if go:
            self.near()

    def near(self):
        self.p.locator(S).scroll_into_view_if_needed(); self.p.wait_for_selector(S + "[data-ready]", timeout=20000); return self.p

    def js(self, code, *a):
        return self.p.evaluate("(a) => { const h = document.querySelector('%s'), A = h.atlas; %s }" % (S, code), *a)

    def cell(self, row, src):
        return flat(self.p.inner_text("%s tr[data-k=%s] td:nth-child(%d)" % (S, row, 2 if src == "wind" else 3)))

    def big(self):
        return flat(self.p.inner_text(S + " .at-big b"))

    def layer(self, k, v):
        self.p.click('%s [data-k="%s"] [data-v="%s"]' % (S, k, v))

    def area(self, z):
        self.p.select_option(S + " select", z)

    def slide(self, back):
        self.p.evaluate("([s, b]) => { const r = document.querySelector(s + ' .at-line input'); r.value = r.max - b; r.dispatchEvent(new Event('input', { bubbles: true })); }", [S, back])

    def shot(self):
        return self.p.evaluate("document.querySelector('%s canvas').toDataURL()" % S)


def close(t, ok, tag):
    ok(not t.errors, "%s: nincs JS-hiba %s" % (tag, t.errors[:2])); ok(not re.search(r"\b(NaN|undefined|null|Infinity)\b", t.p.inner_text(S)), tag + ": nincs hiányzó érték a szövegben")
    ok(t.p.evaluate("document.documentElement.scrollWidth-innerWidth") <= 0, tag + ": nincs vízszintes túlcsordulás"); t.ctx.close()


def lazy(browser, ok):
    """A modul csak a közelébe görgetve töltődik, a részletes alaptérkép csak nagyításkor, az időjárás csak a saját rétegén; a hely előre foglalt. Az erőművek réteg marad az alapértelmezett."""
    t = Page(browser, reduced=True, go=False); p = t.p; p.wait_for_timeout(1000); mine = r"gfatlas\.js|gfeuwx\.js|gfeucap\.js|gfeumap10|wxeu"
    ok(p.get_attribute('#euSeg [data-layer="plants"]', "aria-pressed") == "true", "a nyitótérképen az Erőművek az alapértelmezett"); ok(not [u for u in t.asked if re.search(mine, u)], "a gördítés előtt nem töltődik")
    h = p.locator(S).bounding_box()["height"]; t.near(); p.wait_for_timeout(300); d = p.locator(S).bounding_box()["height"] - h; ok(abs(d) < 90, "a sáv magassága alig változik betöltéskor (%.0f képpont)" % d)
    ok([u for u in t.asked if "gfeuwx.js" in u] and not [u for u in t.asked if re.search("gfeumap10|wxeu", u)], "a részletes térkép és az időjárás még nem kell"); p.locator(S + ' [data-z="in"]').click(click_count=2, delay=30); p.wait_for_selector(S + " .at-map[data-fine]", timeout=10000)
    ok(len([u for u in t.asked if "gfeumap10" in u]) == 1, "nagyításkor egyszer betölti a részletes térképet"); close(t, ok, "betöltés")


def numbers(browser, ok):
    """Lengyelország, Magyarország: minden sor a nyers fájlból; az idővonal, a panel, a dátum és a görbe jelölője együtt mozog."""
    t = Page(browser, reduced=True); p = t.p; ts = C["hourly_ts"]
    for z in ("PL", "HU"):
        t.area(z); ok(p.get_attribute(S + " .at-map", "data-sel") == z, "a térképen is kijelölve: " + z); g = C["zones"].get(z, {}).get("generation") if z != "HU" else None
        for back in (0, 7):
            t.slide(back); at = p.get_attribute(S, "data-at"); k = ts.index(at)
            if g:
                w, s = g["wind"], g["solar"]; ok(t.cell("gen", "wind") == mw(w[k]) and t.cell("gen", "solar") == mw(max(0, s[k])), "%s %s: %s, %s" % (z, at, t.cell("gen", "wind"), t.cell("gen", "solar"))); ok(t.cell("step", "wind") == mw(w[k] - w[k - 1], True), "változás: " + t.cell("step", "wind"))
                u = 100 * w[k] / CAP[z]["wind"][0]; ok(t.cell("use", "wind") == (("%.1f" % u if u < 9.95 else "%d" % round(u)).replace(".", ",") + " %"), "kihasználtság: %s (%.2f)" % (t.cell("use", "wind"), u)); ok(t.cell("cap", "wind") == mw(CAP[z]["wind"][0]), "beépített: " + t.cell("cap", "wind")); ok(t.big() == mw(w[k] + max(0, s[k])), "a kiemelt szám a szél és a nap összege: " + t.big())
            x = t.js("const g = h.querySelector('.at-line .p').getAttribute('transform'), i = h.querySelector('.at-line input'); return [parseFloat(g.slice(10)), +i.min, +i.max, +i.value, h.querySelector('.at-line').clientWidth]"); ok(abs(x[0] - (46 + (x[4] - 58) * (x[3] - x[1]) / (x[2] - x[1]))) < 1.5, "a görbe jelölője a csúszka helyén: %s" % x)
    ok(t.cell("cap", "solar") == mw(HU_CAP["solar"]) and "ENTSO-E" in p.inner_text(S + ' tr[data-k="cap"]'), "a magyar kapacitás az ENTSO-E értéke, a forrása kiírva"); ok(len(p.inner_text(S + " .at-time output").split("\n")) >= 2, "a nap és az óra az idővonalnál")
    p.locator(S + " .at-line input").focus(); a = p.get_attribute(S, "data-at"); p.keyboard.press("ArrowLeft"); b = p.get_attribute(S, "data-at"); ok(ts.index(a) - ts.index(b) == 1, "a csúszka billentyűzettel is léptethető"); ok(re.search(r"\d\d:\d\d–\d\d:\d\d", p.get_attribute(S + " .at-line input", "aria-valuetext")), "a csúszka kimondja az időpontot")
    t.area("EU27"); e = t.big(); t.area("EUR"); ok(e != t.big(), "az EU-27 és Európa összege külön: %s, %s" % (e, t.big())); n = p.locator(S + " .at-rank li:visible").count(); ok(n >= 3, "sorrend az országokról (%d)" % n); close(t, ok, "számok")


def layers(browser, ok):
    """Minden réteg rajzol, a jelmagyarázat követi; a skála lejátszás közben nem változik; a változás skálája nulla középpontú."""
    t = Page(browser, theme="light", reduced=True); p = t.p; seen = {}; unit = {"gen": "GW", "cap": "GW", "use": "%", "step": "GW"}
    for src in ("both", "wind", "solar"):
        t.layer("src", src)
        for q in unit:
            t.layer("q", q); seen[src, q] = t.shot(); k = flat(p.inner_text(S + " .at-key")); ok(p.get_attribute(S + " .at", "data-layer") == src + "." + q and unit[q] in k and p.locator(S + " .at-key .ax span").count() >= 4, "%s/%s: %s" % (src, q, k[:60]))
            if q == "step":
                ok(re.search(r"−[\d,]+ .*0 .*\+[\d,]+", k), "a változás skálája két irányú, nulla középpontú")
    ok(len(set(seen.values())) == len(seen), "a 12 réteg mind más képet ad"); t.layer("q", "gen"); key = p.inner_html(S + " .at-key .ax")
    for back in (3, 9, 15):
        t.slide(back); ok(p.inner_html(S + " .at-key .ax") == key, "a skála beosztása nem mozog az idővel")
    t.layer("win", "168"); ok(int(p.get_attribute(S + " .at-line input", "max")) - int(p.get_attribute(S + " .at-line input", "min")) >= 100 and p.inner_html(S + " .at-key .ax") == key, "hét nap is lejátszható, ugyanazon a skálán"); close(t, ok, "rétegek")


def missing(browser, ok):
    """A hiányzó óra „nincs adat”, a valódi nulla 0 MW; ha a zöm hiányzik, az összeg „legalább”."""
    def cut(route, all_=False):
        d = json.loads(RAW)
        for z, x in d["zones"].items():
            g = x.get("generation", {})
            if "wind" in g and (z == "FR" or all_ and z not in ("AT", "SK")):
                g["wind"] = [None] * len(g["wind"])
            if z == "SK" and "wind" in g:
                g["wind"] = [0 if i >= len(g["wind"]) - 72 else 20 for i in range(len(g["wind"]))]
        route.fulfill(body=json.dumps(d), content_type="application/json")
    t = Page(browser, reduced=True, routes=[("**/demo-countries.json*", cut)]); t.area("SK"); ok(t.cell("gen", "wind") == "0 MW" and t.cell("use", "wind") == "0 %", "a valódi nulla 0 MW: " + t.cell("gen", "wind")); t.area("FR"); ok(t.cell("gen", "wind") == "nincs adat" and "MW" in t.cell("gen", "solar") + t.cell("gen", "solar").replace("GW", "MW"), "aki nem közöl szelet, annál nincs szám"); close(t, ok, "hiány")
    def last(route):
        d = json.loads(RAW)
        for z in ("FR", "ES", "PL", "DE", "DE_LU", "SE", "NO", "NL", "IT", "GR"):
            g = d["zones"].get(z, {}).get("generation", {})
            if "wind" in g:
                g["wind"][-12:] = [None] * 12
        route.fulfill(body=json.dumps(d), content_type="application/json")
    t = Page(browser, reduced=True, routes=[("**/demo-countries.json*", last)]); t.layer("src", "wind"); t.slide(0); at = C["hourly_ts"].index(t.p.get_attribute(S, "data-at")); late = len(C["hourly_ts"]) - 12
    if at >= late:
        ok(t.big().startswith("legalább") and "Hiányzik" in t.p.inner_text(S + " .at-cov"), "hiányos összeg: " + t.big()); t.area("ES"); ok("nincs adat" in t.cell("gen", "wind") and "0 MW" not in t.cell("gen", "wind"), "a hiányzó óra nem nulla")
    else:
        ok(True, "a térkép a teljes órán nyílik")
    close(t, ok, "hiányos összeg")
    # E77: ha egy nagy ország nem közöl, a kihasználtság nevezője kisebb a teljes beépített teljesítménynél; a két szám a százalék mellett áll, és belefér a panelbe
    def germany(route):
        d = json.loads(RAW); g = d["zones"]["DE_LU"]["generation"]; g["wind"] = [None] * len(g["wind"]); g["solar"] = [None] * len(g["solar"]); [d["zones"][z].update(generation={}) for z in ("DK", "DK_1", "DK_2")]; route.fulfill(body=json.dumps(d), content_type="application/json")
    for lang in ("hu", "en"):
        t = Page(browser, reduced=True, query="&lang=" + lang, routes=[("**/demo-countries.json*", germany)]); q = t.js("const D = A.D || A.data, i = D.m.ts.indexOf(h.dataset.at), r = D.row('EUR', 'wind'); return { use: r.use[i], ug: r.ug[i], uc: r.uc[i], cap: D.capacity('EUR', 'wind').mw };")
        cell, side = t.cell("use", "wind"), t.p.evaluate("(s) => { const e = document.querySelector(s + ' .at-side'); return [e.scrollWidth, e.clientWidth]; }", S); n = [float(x.replace(",", ".")) for x in re.findall(r"\d+(?:[.,]\d+)?", cell)]
        ok(q["uc"] < 0.9 * q["cap"] and abs(q["use"] - 100 * q["ug"] / q["uc"]) < 1e-6, "%s: a nevező csak a közlő országoké (%d / %d MW)" % (lang, q["uc"], q["cap"])); ok(len(n) == 3 and abs(n[1] - q["ug"] / 1000) <= 0.51 and abs(n[2] - q["uc"] / 1000) <= 0.51, "%s: a számláló és a nevező is látszik: %s" % (lang, cell))
        ok(side[0] <= side[1], "%s: a táblázat belefér a panelbe (%s)" % (lang, side)); ok(re.search(r"(Hiányzik|Missing): (Németország–Luxemburg, Dánia|Germany–Luxembourg, Denmark)\b", t.p.inner_text(S + " .at-cov")), lang + ": a két nagy hiányzó elöl, névvel"); t.area("DK"); ok(t.cell("gen", "wind") == ("nincs adat" if lang == "hu" else "no data") and "GW" in t.cell("cap", "wind"), lang + ": a nem közlő ország is választható, a kapacitása látszik"); t.area("FR"); ok("/" not in t.cell("use", "wind"), lang + ": egy országnál nincs rá szükség"); t.area("EUR"); t.layer("src", "wind"); t.layer("q", "use"); ok(("a közlő országok: " if lang == "hu" else "reporting countries: ") in flat(t.p.inner_text(S + " .at-big")), lang + ": a Kihasználtság rétegen a fő szám alatt is"); close(t, ok, "kihasználtság, " + lang)
    t = Page(browser, reduced=True, go=False, routes=[("**/gfeuwx.js*", lambda r: r.abort())]); t.p.locator(S).scroll_into_view_if_needed(); t.p.wait_for_selector(S + '[data-ready="0"]', timeout=15000); ok("nem érhető el" in t.p.inner_text(S), "betöltési hibánál ezt kimondja"); close(t, ok, "betöltési hiba")


def weather(browser, ok):
    """Az időjárási réteg csak valódi rácsadatból rajzol, és modellnek nevezi magát; enélkül megmondja, hogy nincs adat."""
    t = Page(browser, reduced=True, routes=[("**/demo-wxeu.json*", lambda r: r.fulfill(status=404, body=""))]); t.layer("q", "met"); t.p.wait_for_timeout(400); ok("nem érhető el" in t.p.inner_text(S + " .eh-src"), "adat nélkül nem rajzol időjárást"); close(t, ok, "időjárás nélkül")
    now = C["hourly_ts"]; grid = {"lat0": 70, "lon0": -24, "dlat": 1.5, "dlon": 2.5, "ny": 25, "nx": 29}; n = 25 * 29; rows = [now[i] for i in range(0, len(now), 3)]
    wx = {"schema": 1, "generated_utc": now[-1], "source": "Open-Meteo.com", "grid": grid, "ts": rows, "vars": {"wind_speed_10m": {"scale": 10}, "wind_direction_10m": {"scale": 1}, "shortwave_radiation": {"scale": 1}}, "data": {"wind_speed_10m": [[30 + 4 * (k % 29) for k in range(n)] for _ in rows], "wind_direction_10m": [[270] * n for _ in rows], "shortwave_radiation": [[10 * (k // 29) for k in range(n)] for _ in rows]}}
    route = ("**/demo-wxeu.json*", lambda r: r.fulfill(body=json.dumps(wx), content_type="application/json")); t = Page(browser, routes=[route]); p = t.p; ok(not [u for u in t.asked if "wxeu" in u], "az időjárás csak a réteg választásakor töltődik"); t.layer("q", "met"); p.wait_for_function("document.querySelector('%s').atlas.st.W" % S); t.slide(4); p.wait_for_timeout(300)
    k = flat(p.inner_text(S + " .at-key")); ok("modell" in k and "m/s" in k and "Nem termelési adat" in p.inner_text(S + " .eh-src"), "modellnek nevezi magát, mértékegységgel: " + k[:70]); a = t.shot(); p.wait_for_timeout(500); ok(a != t.shot(), "a szél nyomai mozognak"); t.layer("src", "solar"); ok("W/m²" in p.inner_text(S + " .at-key"), "napsugárzás W/m²-ben"); close(t, ok, "időjárás")
    t = Page(browser, reduced=True, routes=[route]); t.layer("q", "met"); t.p.wait_for_timeout(500); a = t.shot(); t.p.wait_for_timeout(500); ok(a == t.shot(), "csökkentett mozgásnál álló nyilak"); close(t, ok, "időjárás, álló")


def motion(browser, ok):
    """Magától nem indul; lejátszás, sebesség, szünet; a képernyőn kívül megáll."""
    t = Page(browser); p = t.p; a = t.shot(); p.wait_for_timeout(500); ok(a == t.shot(), "kérés nélkül nem mozog"); run = S + " .at-play .run"; p.click(run); p.wait_for_timeout(900); v = int(p.input_value(S + " .at-line input")); ok("on" in p.get_attribute(run, "class") and v < int(p.get_attribute(S + " .at-line input", "max")), "elindul az elejéről")
    p.click(S + " .at-play .spd"); ok(p.inner_text(S + " .at-play .spd") == "2×", "sebesség: 2×"); p.wait_for_timeout(600); p.click(run); w = int(p.input_value(S + " .at-line input")); p.wait_for_timeout(400); ok(v < w == int(p.input_value(S + " .at-line input")), "megállítható (%d, %d)" % (v, w)); p.click(run); p.evaluate("scrollTo(0, 0)"); p.wait_for_function("!document.querySelector('%s').classList.contains('on')" % run, timeout=5000); ok(True, "a képernyőn kívül megáll"); close(t, ok, "mozgás")


def zoom(browser, ok):
    """Nagyítás gombbal és billentyűvel, zónák nagyítva, ország kattintásra; teljes képernyő és kilépés; görgetés Ctrl nélkül nem nagyít."""
    t = Page(browser, reduced=True); p = t.p; m = S + " .at-map"; z = lambda: float(p.get_attribute(m, "data-zoom") or 1); p.locator(m).scroll_into_view_if_needed(); b = p.locator(m).bounding_box(); p.mouse.move(b["x"] + 500, b["y"] + 300); p.mouse.wheel(0, 200); p.wait_for_timeout(200); ok(z() == 1, "a sima görgetés az oldalt görgeti")
    p.locator(m).focus(); p.keyboard.press("+"); p.keyboard.press("+"); ok(z() > 2 and t.js("return A.map.units.some((u) => u.zone)"), "billentyűvel nagyít, az árzónák megjelennek"); p.wait_for_selector(m + "[data-fine]", timeout=10000)
    got = t.js("return A.map.units.filter((u) => !GFAtlas.keys(u, true).every((k) => GFEuMap10.shapes[k] || (GFEuMap.outline || {})[k])).map((u) => u.id)"); ok(not got, "a részletes alaptérképen minden területnek van alakja: %s" % got)
    t.js("A.map.fit('DE_LU'); return 0"); p.wait_for_timeout(500); ink = t.js("const u = A.map.units.find((q) => q.id === 'DE_LU'), c = h.querySelector('.at-map canvas'), g = A.map.g; return [...c.getContext('2d').getImageData(Math.round((g.X(u.x) + 60) * g.dpr), Math.round((g.Y(u.y) - 30) * g.dpr), 1, 1).data].slice(0, 3)"); want = t.js("return A.map.fillOf('DE_LU')"); ok(want and max(abs(a - b) for a, b in zip(ink, want)) <= 3, "nagyítva Németország is a skála szerinti színt kapja: %s, %s" % (ink, want)); p.locator(m).focus()
    p.keyboard.press("0"); ok(z() == 1 and not t.js("return A.map.units.some((u) => u.zone)"), "vissza az egész Európára")
    x = t.js("const u = A.map.units.find((q) => q.id === 'FR'), r = h.querySelector('.at-map').getBoundingClientRect(); return [r.x + A.map.g.X(u.x), r.y + A.map.g.Y(u.y)]"); p.mouse.click(*x); ok(p.input_value(S + " select") == "FR" and "szelnap=both.gen.FR" in p.url, "kattintásra az ország, a cím is követi: " + p.url[-40:]); ok("Franciaország" in p.inner_text(S + " .eu-tip.on"), "súgó a kattintás helyén")
    p.click(S + " .at-full"); p.wait_for_timeout(300); r = p.locator(S + " .at").bounding_box(); ok(r["width"] == 1440 and r["height"] >= 880, "teljes képernyő: %s" % r); p.click(S + " .at-full"); p.wait_for_timeout(300); ok(p.locator(S + " .at").bounding_box()["height"] < 880, "kilépés a teljes képernyőből"); close(t, ok, "nagyítás")


def link(browser, ok):
    """Megosztott nézet, angol szöveg, téma."""
    t = Page(browser, reduced=True, theme="light", query="&szelnap=solar.use.ES"); p = t.p; ok(p.get_attribute(S + " .at", "data-layer") == "solar.use" and p.input_value(S + " select") == "ES", "a mélyhivatkozás a megosztott nézetet nyitja"); a = t.shot(); p.evaluate("GFI18n.set('en')"); p.wait_for_timeout(300); s = p.inner_text(S); ok("Installed capacity" in s and "Spain" in s and "Where is it windy" in s, "angol szöveg"); left = re.findall(r"[^\n]*[őűŐŰ][^\n]*", s); ok(not left, "nincs magyar maradék: %s" % left[:2])
    p.evaluate("document.documentElement.setAttribute('data-theme','dark'); document.dispatchEvent(new CustomEvent('gf-theme'))"); p.wait_for_timeout(300); ok(a != t.shot() and p.get_attribute(S + " .at", "data-layer") == "solar.use", "témaváltáskor átszíneződik, a nézet marad"); p.click(S + " .gf-cam"); p.wait_for_selector(".gfsh, [role=dialog]", timeout=15000); ok(True, "a képmentés megnyílik"); close(t, ok, "hivatkozás")


def phones(browser, ok):
    for width, theme in ((390, "dark"), (360, "light")):
        t = Page(browser, width, theme, reduced=True); p = t.p; m = p.locator(S + " .at-map").bounding_box(); ok(m["width"] >= width - 1, "%d px: teljes szélességű térkép" % width); ok(p.locator(S + " .at-big").is_visible() and p.locator(S + ' tr[data-k="gen"]').is_visible() and not p.locator(S + " .at-rank").is_visible(), "%d px: a fő értékek látszanak, a részletek zárva" % width)
        small = p.evaluate("(s) => [...document.querySelectorAll(s + ' :is(.at-bar,.at-play) button, ' + s + ' select')].filter((e) => e.getBoundingClientRect().height < 40).length", S); ok(small == 0, "%d px: minden gomb ujjal eltalálható (%d kicsi)" % (width, small)); p.locator(S + " .at-map").scroll_into_view_if_needed()
        x = t.js("const u = A.map.units.find((q) => q.id === 'FR'), r = h.querySelector('.at-map').getBoundingClientRect(); return [r.x + A.map.g.X(u.x), r.y + A.map.g.Y(u.y)]"); p.touchscreen.tap(*x); p.wait_for_timeout(200); ok(p.input_value(S + " select") == "FR" and p.locator(S + " .at-rank").is_visible(), "%d px: érintésre kinyílik az ország részletes panelje" % width); close(t, ok, "%d px" % width)


CASES = [numbers, layers, missing, weather, motion, zoom, link, lazy, phones]


def job(case):
    out = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            case(browser, lambda c, m: out.append((bool(c), m)))
        except Exception as e:                                               # noqa: BLE001 – a hiba a többi rész eredményét nem viheti el
            out.append((False, "%s: %s" % (case.__name__, str(e)[:400])))
        browser.close()
    return case.__name__, out


if __name__ == "__main__":
    pick = [c for c in CASES if len(sys.argv) < 2 or c.__name__ in sys.argv[1:]]; total = bad = 0
    with ThreadPoolExecutor(4) as pool:
        for name, out in pool.map(job, pick):
            print("[%s]" % name)
            for good, msg in out:
                total += 1
                if not good:
                    bad += 1; print("  HIBA " + msg)
    print("%d ellenőrzés, %d hiba" % (total, bad)); server.shutdown(); sys.exit(1 if bad else 0)
