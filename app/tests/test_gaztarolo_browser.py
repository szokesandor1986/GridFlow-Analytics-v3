"""A gáztárolói térkép (E73) a kezdőlapon és a Földgáz oldalon, valódi böngészőben, demó adattal: a számok a nyers fájlból, mind a hat réteg, egy évvel korábbi
érték, előjel, hiányzó adat és valódi nulla, skála, idővonal és görbe együtt, lejátszás, nagyítás, teljes képernyő, mélyhivatkozás, nyelv, téma, telefon.
Futtatás:  python -I tests/test_gaztarolo_browser.py [eset …]   (kb. fél perc, négy szálon)"""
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
RAW = (ROOT / "demo-gas.json").read_text(encoding="utf-8")
G = json.loads(RAW)
A, L = G["agsi"], G["lng"]
DATES, S, N = A["dates"], A["series"], len(A["dates"]) - 1


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
ROOT_URL = "http://127.0.0.1:%d/" % server.server_address[1]
HOME, GAS = "#gaz-tarolok", "#gaz-terkep"
flat = lambda s: re.sub(r"\s+", " ", s.replace("\u00a0", " ").replace("\u2212", "−")).strip()
ago = lambda i: DATES.index(str(int(DATES[i][:4]) - 1) + DATES[i][4:])


def hu(v, d=0, sign=False):
    """Magyar szám: tizedesvessző, ezres tagolás tízezertől."""
    a = round(abs(v) + 1e-9, d); s = "%.*f" % (d, a); w, _, f = s.partition(".")
    w = re.sub(r"(?<=\d)(?=(\d{3})+$)", " ", w) if len(w) > 4 else w
    return (("+" if v > 0 else "−") if (sign or v < 0) and a else "") + w + ("," + f if f else "")


twh = lambda v: hu(v, 2 if abs(v) < 1 else 1 if abs(v) < 100 else 0)


class Page:
    def __init__(self, browser, width=1440, theme="dark", reduced=False, routes=(), go=True, query="", page=HOME):
        phone = width < 700; self.S = page
        self.ctx = browser.new_context(viewport={"width": width, "height": 844 if phone else 900}, is_mobile=phone, has_touch=phone, reduced_motion="reduce" if reduced else "no-preference")
        self.p, self.errors, self.asked = self.ctx.new_page(), [], []
        self.p.on("pageerror", lambda e: self.errors.append(str(e)[:200])); self.p.on("request", lambda r: self.asked.append(r.url))
        self.p.add_init_script("localStorage.setItem('gf-theme','%s')" % theme)
        for r in routes:
            self.p.route(*r)
        self.p.goto(ROOT_URL + ("index.html" if page == HOME else "gaz.html") + "?demo" + query)
        if page == HOME:
            self.p.wait_for_selector("#euMap[data-ready]", timeout=20000)
        if go:
            self.near()

    def near(self):
        self.p.locator(self.S).scroll_into_view_if_needed(); self.p.wait_for_selector(self.S + "[data-ready]" if self.S == HOME else "#egMap[data-ready]", timeout=20000); return self.p

    def js(self, code, *a):
        return self.p.evaluate("(a) => { const h = document.querySelector('%s'), A = h.atlas; %s }" % (self.S, code), *a)

    def cell(self, row, col=1):
        return flat(self.p.inner_text("%s tr[data-k=%s] td:nth-of-type(%d)" % (self.S, row, col)))

    def big(self):
        return flat(self.p.inner_text(self.S + " .at-big"))

    def layer(self, v, k="q"):
        self.p.click('%s [data-k="%s"] [data-v="%s"]' % (self.S, k, v))

    def area(self, z):
        self.p.select_option(self.S + " select", z)

    def slide(self, back):
        self.p.evaluate("([s, b]) => { const r = document.querySelector(s + ' .at-line input'); r.value = r.max - b; r.dispatchEvent(new Event('input', { bubbles: true })); }", [self.S, back])

    def shot(self):
        return self.p.evaluate("document.querySelector('%s canvas').toDataURL()" % self.S)


def close(t, ok, tag):
    ok(not t.errors, "%s: nincs JS-hiba %s" % (tag, t.errors[:2])); ok(not re.search(r"\b(NaN|undefined|null|Infinity)\b", t.p.inner_text(t.S)), tag + ": nincs hiányzó érték a szövegben")
    ok(t.p.evaluate("document.documentElement.scrollWidth-innerWidth") <= 0, tag + ": nincs vízszintes túlcsordulás"); t.ctx.close()


def lazy(browser, ok):
    """A gázadat és a modul csak a közelébe görgetve töltődik; a hely előre foglalt; a régi, folyadékszerű térkép nincs többé az oldalon."""
    t = Page(browser, reduced=True, go=False); p = t.p; p.wait_for_timeout(1000); ok(not [u for u in t.asked if re.search(r"gas\.json|gfeugaz\.js|gfgazmap\.js", u)], "a gördítés előtt nem kér gázadatot"); h = p.locator(HOME).bounding_box()["height"]
    t.near(); p.wait_for_timeout(300); d = p.locator(HOME).bounding_box()["height"] - h; ok(len([u for u in t.asked if "gas.json" in u]) == 1, "közelítéskor egyszer betölti"); ok(abs(d) < 90, "a sáv magassága alig változik betöltéskor (%.0f képpont)" % d); ok(p.locator(".eh-duo, .eh-map").count() == 0, "a régi térkép nincs az oldalon"); close(t, ok, "betöltés")


def numbers(browser, ok):
    """Minden szám a nyers fájlból: most, egy éve és a kettő különbsége; az EU sora a forrás összesítése; a nettó mozgás előjele: + betárolás."""
    t = Page(browser, reduced=True); eu = S["EU"]
    for back in (0, 100):
        i, t_ = N - back, t; t.slide(back); a = ago(i); ok(t.p.get_attribute(HOME, "data-at") == DATES[i], "a választott nap: " + DATES[i])
        ok([t.cell("full", c) for c in (1, 2, 3)] == [hu(eu["full"][i], 1), hu(eu["full"][a], 1), hu(eu["full"][i] - eu["full"][a], 1, True)], "%s, töltöttség most, egy éve, eltérés: %s" % (DATES[i], [t.cell("full", c) for c in (1, 2, 3)]))
        ok(t.cell("twh") == twh(eu["gis"][i]) and t.cell("cap") == twh(eu["wgv"][i]), "tárolt energia és kapacitás: %s, %s" % (t.cell("twh"), t.cell("cap")))
        net = eu["inj"][i] - eu["wdr"][i]; ok(t.cell("net") == hu(net, 0, True), "nettó mozgás, + betárolás: %s (%.0f)" % (t.cell("net"), net)); ok(t.cell("lng") == hu(L["series"]["EU"]["send"][i]), "LNG a hálózatba: " + t.cell("lng"))
        t.area("DE"); d = (S["DE"]["gis"][i] - S["DE"]["gis"][i - 1]) * 1000; ok(t.cell("net") == hu(d, 0, True) and "számított" in t.p.inner_text(HOME + " tr[data-k=net] th"), "ahol nincs közölt mozgás, a készlet változása, megjelölve: %s (%.0f)" % (t.cell("net"), d)); t.area("EU")
    t.slide(0); r = t.p.eval_on_selector_all(HOME + " .at-rank button", "b => b.map((x) => [x.dataset.z, x.lastElementChild.textContent.replace(/\\D/g, '')])"); want = sorted((S[z]["full"][N] for z in S if z != "EU"), reverse=True); ok(len(r) == 7 or len(r) == 8, "sorrend: %d ország" % len(r)); ok(all(abs(int(x[1]) - w) <= 0.5 + 1e-9 for x, w in zip(r, want)), "a sorrend a közölt értékek szerint: %s" % r[:3])
    ok("13/13 ország" in t.p.inner_text(HOME + " .at-cov"), "lefedettség kiírva"); close(t, ok, "számok")


def layers(browser, ok):
    """Hat réteg: a nagy szám, a jelmagyarázat és a térkép együtt vált; a hajón érkező LNG külön, nem gyűjtött adatként áll."""
    t = Page(browser, reduced=True); p = t.p; seen = set()
    for q, unit, v in (("full", "%", hu(S["EU"]["full"][N], 1)), ("twh", "TWh", twh(S["EU"]["gis"][N])), ("cap", "TWh", twh(S["EU"]["wgv"][N])), ("net", "GWh/nap", hu(S["EU"]["inj"][N] - S["EU"]["wdr"][N], 0, True)), ("diff", "szp", hu(S["EU"]["full"][N] - S["EU"]["full"][ago(N)], 1, True)), ("lng", "GWh/nap", hu(L["series"]["EU"]["send"][N]))):
        t.layer(q); b = t.big(); ok(v in b and unit in b, "%s: %s" % (q, b)); ok(p.get_attribute(HOME + " .at", "data-layer") == q, q + ": a réteg vált"); seen.add(t.shot()); ok(p.locator(HOME + " .at-key .bar").is_visible(), q + ": folyamatos színskála")
    ok(len(seen) == 6, "hat különböző térkép (%d)" % len(seen)); s = flat(p.inner_text(HOME + " .at-side")); ok("Hajón érkezett LNG nem gyűjtött adat" in s and "LNG a tartályokban" in s, "a hajón érkezett mennyiség külön, szám nélkül"); use = 100 * L["series"]["EU"]["send"][N] / L["series"]["EU"]["dtrs"][N]; ok("Terminálok kihasználtsága* %s %%" % hu(use) in s and "Számított" in s, "a kihasználtság számított, jelölve (%.1f)" % use)
    k = t.js("A.choose('EU'); return 0"); t.layer("net"); e = flat(p.inner_text(HOME + " .at-key")); ok("kitárolás" in e and "betárolás" in e and "≥" in e, "a nettó mozgás skálája mindkét irányt megnevezi: " + e[:90])
    for page in (HOME, GAS):        # a jelmagyarázat kicsi marad, és nem takarja ki a térképet egyik oldalon sem (más stíluslap osztályneve sem érheti)
        u = t if page == HOME else Page(browser, reduced=True, page=GAS)
        for q in ("full", "lng"):
            u.layer(q); k, m = (u.p.locator(page + x).bounding_box() for x in (" .at-key", " .at-map")); ok(k["height"] < 130 and k["width"] < 0.4 * m["width"] and k["y"] + k["height"] < m["y"] + m["height"], "%s, %s: a jelmagyarázat mérete %dx%d" % (page, q, k["width"], k["height"]))
        if u is not t:
            close(u, ok, "jelmagyarázat")
    lit = t.js("return A.map.units.filter((u) => A.R.row(u.id, 'full').some).length"); ok(lit == 13, "13 ország kap színt, a többi csíkozott (%d)" % lit); close(t, ok, "rétegek")


def missing(browser, ok):
    """A hiányzó nap „nincs adat”, a valódi nulla 0; egyszeri átsorolás nem látszik mozgásnak; hiányzó fájlnál magyarázat, a szél térképe él."""
    def cut(route):
        d = json.loads(RAW); s = d["agsi"]["series"]; s["FR"]["full"][N] = None; s["FR"]["gis"][N] = None; s["AT"]["full"][N] = 0; s["AT"]["gis"][N] = 0; s["AT"]["gis"][N - 1] = 0; s["PL"]["gis"][N] = s["PL"]["gis"][N - 1] + 0.05 * s["PL"]["wgv"][N]; d["lng"]["series"]["ES"]["send"][N] = 0; route.fulfill(body=json.dumps(d), content_type="application/json")
    t = Page(browser, reduced=True, routes=[("**/demo-gas.json*", cut)]); t.area("FR"); ok("nincs adat" in t.big() and "nincs adat" in t.cell("full") and "nincs adat" in t.cell("net"), "a hiányzó nap nem nulla: " + t.big()); t.area("AT"); ok(t.cell("full") == "0,0" and t.cell("net") == "0", "a valódi nulla 0: %s, %s" % (t.cell("full"), t.cell("net")))
    t.area("PL"); ok("nincs adat" in t.cell("net"), "a készlet egynapos, 5 %-os ugrása nem betárolás: " + t.cell("net")); t.area("ES"); ok(t.cell("lng") == "0", "LNG: a valódi nulla 0"); t.area("EU"); ok("12/13 ország" in t.p.inner_text(HOME + " .at-cov"), "a lefedettség a hiányt mutatja: " + t.p.inner_text(HOME + " .at-cov")); close(t, ok, "hiány")
    t = Page(browser, reduced=True, routes=[("**/demo-gas.json*", lambda r: r.fulfill(status=404, body=""))]); p = t.p; ok("nem érhető el" in p.inner_text(HOME) and p.get_attribute(HOME, "data-ready") == "0", "a hiányzó gázadat kimondva"); ok("GW" in p.inner_text("#szel-nap .at-big"), "a szél térképe él"); close(t, ok, "hiányzó fájl")


def stale(browser, ok):
    """Ha az LNG egy nappal korábban végződik, az utolsó közölt nap értéke áll, a napjával; a forrás ismételt sora nem számít új napnak."""
    def late(route):
        d = json.loads(RAW); d["lng"]["last_day"] = DATES[N - 1]; s = d["lng"]["series"]["EU"]["send"]; s[N] = s[N - 1]; route.fulfill(body=json.dumps(d), content_type="application/json")
    t = Page(browser, reduced=True, routes=[("**/demo-gas.json*", late)]); t.layer("lng"); day = str(int(DATES[N - 1][8:])); b = t.big(); ok(hu(L["series"]["EU"]["send"][N - 1]) in b and re.search(r"\b%s\.$" % day, b), "az utolsó közölt nap értéke és dátuma: " + b); close(t, ok, "késő LNG")


def motion(browser, ok):
    """Magától nem indul; lejátszás, sebesség, szünet; a képernyőn kívül megáll; a görbe mutatója és a térkép ugyanazon a napon áll."""
    t = Page(browser); p = t.p; a = t.shot(); p.wait_for_timeout(500); ok(a == t.shot(), "kérés nélkül nem mozog"); run = HOME + " .at-play .run"; line = HOME + " .at-line input"; p.click(run); p.wait_for_timeout(900); v = int(p.input_value(line)); ok("on" in p.get_attribute(run, "class") and v < int(p.get_attribute(line, "max")), "elindul az elejéről")
    p.click(HOME + " .at-play .spd"); ok(p.inner_text(HOME + " .at-play .spd") == "2×", "sebesség: 2×"); p.wait_for_timeout(600); p.click(run); w = int(p.input_value(line)); p.wait_for_timeout(400); ok(v < w == int(p.input_value(line)), "megállítható (%d, %d)" % (v, w)); ok(DATES.index(p.get_attribute(HOME, "data-at")) == w, "a térkép napja a csúszkáé")
    p.click(run); p.evaluate("scrollTo(0, 0)"); p.wait_for_function("!document.querySelector('%s').classList.contains('on')" % run, timeout=5000); ok(True, "a képernyőn kívül megáll"); close(t, ok, "mozgás")
    t = Page(browser, reduced=True); p = t.p; p.locator(line).focus(); p.keyboard.press("ArrowLeft"); ok(p.get_attribute(HOME, "data-at") == DATES[N - 1], "a bal nyíl egy nappal korábbra lép"); p.keyboard.press("Home"); ok(p.get_attribute(HOME, "data-at") == DATES[ago(N)], "a Home az időszak elejére"); t.layer("winter", "win"); ok(int(p.get_attribute(line, "min")) == max(i for i, d in enumerate(DATES) if d.endswith("-10-01")) and p.get_attribute(HOME, "data-at") == DATES[N], "ez a tél: október 1-jétől"); t.layer("all", "win"); ok(int(p.get_attribute(line, "min")) == 0, "2021 óta"); p.locator(line).focus(); p.keyboard.press("Home"); ok(t.cell("full", 2) == "–" and t.cell("full", 3) == "–", "az első napon nincs egy évvel korábbi érték, és nem nulla"); close(t, ok, "idővonal")


def zoom(browser, ok):
    """Ország kattintásra, a cím követi; nagyítás; teljes képernyő."""
    t = Page(browser, reduced=True); p = t.p; m = HOME + " .at-map"; p.locator(m).scroll_into_view_if_needed(); x = t.js("const u = A.map.units.find((q) => q.id === 'FR'), r = h.querySelector('.at-map').getBoundingClientRect(); return [r.x + A.map.g.X(u.x), r.y + A.map.g.Y(u.y)]"); p.mouse.click(*x); ok(p.input_value(HOME + " select") == "FR" and "gaz=full.FR" in p.url, "kattintásra az ország, a cím is követi: " + p.url[-40:]); ok(hu(S["FR"]["full"][N], 1) in flat(p.inner_text(HOME + " .eu-tip.on")), "a súgó a közölt értéket írja")
    p.locator(m).focus(); p.keyboard.press("+"); p.keyboard.press("+"); ok(float(p.get_attribute(m, "data-zoom")) > 2, "billentyűvel nagyít"); p.wait_for_selector(m + "[data-fine]", timeout=10000)
    got = t.js("return A.map.units.filter((u) => !GFAtlas.keys(u, true).every((k) => GFEuMap10.shapes[k] || (GFEuMap.outline || {})[k])).map((u) => u.id)"); ok(not got, "a részletes alaptérképen minden területnek van alakja: %s" % got)
    t.area("DE"); t.js("A.map.fit('DE'); return 0"); p.wait_for_timeout(500); ink = t.js("const u = A.map.units.find((q) => q.id === 'DE'), c = h.querySelector('.at-map canvas'), g = A.map.g, px = (x, y) => [...c.getContext('2d').getImageData(Math.round(x * g.dpr), Math.round(y * g.dpr), 1, 1).data].slice(0, 3); return px(g.X(u.x) + 60, g.Y(u.y) - 30)"); want = t.js("return A.map.fillOf('DE')"); ok(want and max(abs(a - b) for a, b in zip(ink, want)) <= 3, "nagyítva Németország is a skála szerinti színt kapja: %s, %s" % (ink, want)); p.locator(m).focus()
    p.keyboard.press("0"); p.click(HOME + " .at-full"); p.wait_for_timeout(300); r = p.locator(HOME + " .at").bounding_box(); ok(r["width"] == 1440 and r["height"] >= 880, "teljes képernyő: %s" % r); p.click(HOME + " .at-full"); p.wait_for_timeout(300); ok(p.locator(HOME + " .at").bounding_box()["height"] < 880, "kilépés a teljes képernyőből"); close(t, ok, "nagyítás")


def link(browser, ok):
    """Megosztott nézet, angol szöveg, téma, képmentés."""
    t = Page(browser, reduced=True, theme="light", query="&gaz=lng.ES"); p = t.p; ok(p.get_attribute(HOME + " .at", "data-layer") == "lng" and p.input_value(HOME + " select") == "ES", "a mélyhivatkozás a megosztott nézetet nyitja"); a = t.shot(); p.evaluate("GFI18n.set('en')"); p.wait_for_timeout(300); s = p.inner_text(HOME); ok("LNG into the grid" in s and "Spain" in s and "How much gas is in storage" in s and "not collected" in s, "angol szöveg"); left = re.findall(r"[^\n]*[áéíóöőúüűÁÉÍÓÖŐÚÜŰ][^\n]*", s); ok(not left, "nincs magyar maradék: %s" % left[:2]); ok(not re.search(r"\d,\d\b(?!\d\d)", s), "tizedespont angolul")
    p.evaluate("document.documentElement.setAttribute('data-theme','dark'); document.dispatchEvent(new CustomEvent('gf-theme'))"); p.wait_for_timeout(300); ok(a != t.shot() and p.get_attribute(HOME + " .at", "data-layer") == "lng", "témaváltáskor átszíneződik, a nézet marad"); p.click(HOME + " .gf-cam"); p.wait_for_selector(".gfsh, [role=dialog]", timeout=15000); ok(True, "a képmentés megnyílik"); close(t, ok, "hivatkozás")


def page(browser, ok):
    """A Földgáz oldalon ugyanez a térkép áll, 2021 óta; az itt választott ország a telek ábráját is váltja."""
    t = Page(browser, reduced=True, page=GAS); p = t.p; ok(int(p.get_attribute(GAS + " .at-line input", "min")) == 0, "2021-től"); ok(t.cell("full") == hu(S["EU"]["full"][N], 1), "a közölt EU-érték"); t.area("IT"); ok(p.inner_text("#egYearsOf") == "Olaszország" and t.cell("full") == hu(S["IT"]["full"][N], 1), "az ország a telek ábráját is váltja"); close(t, ok, "földgázoldal")


def phones(browser, ok):
    for width, theme, sec in ((390, "dark", HOME), (360, "light", HOME), (390, "light", GAS)):
        t = Page(browser, width, theme, reduced=True, page=sec); p = t.p; tag = "%d px %s" % (width, sec); m = p.locator(sec + " .at-map").bounding_box(); ok(m["width"] >= width - 1, tag + ": teljes szélességű térkép"); ok(p.locator(sec + " .at-big").is_visible() and p.locator(sec + ' tr[data-k="full"]').is_visible() and not p.locator(sec + " .at-rank").is_visible(), tag + ": a fő értékek látszanak, a részletek zárva")
        small = p.evaluate("(s) => [...document.querySelectorAll(s + ' :is(.at-bar,.at-play) button, ' + s + ' select')].filter((e) => e.getBoundingClientRect().height < 40).length", sec); ok(small == 0, "%s: minden gomb ujjal eltalálható (%d kicsi)" % (tag, small)); p.locator(sec + " .at-map").scroll_into_view_if_needed()
        x = t.js("const u = A.map.units.find((q) => q.id === 'FR'), r = h.querySelector('.at-map').getBoundingClientRect(); return [r.x + A.map.g.X(u.x), r.y + A.map.g.Y(u.y)]"); p.touchscreen.tap(*x); p.wait_for_timeout(200); ok(p.input_value(sec + " select") == "FR" and p.locator(sec + " .at-rank").is_visible(), tag + ": érintésre kinyílik az ország részletes panelje"); close(t, ok, tag)


CASES = [numbers, layers, missing, stale, motion, zoom, link, lazy, page, phones]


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
