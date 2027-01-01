"""Az európai gázhálózat oldala (E74) valódi böngészőben, demó adattal: a nyilvános nézet nem kér kapacitásadatot és nem is ír ki ilyet; magyar gyorsválasztó, pont panelje,
előjel, idővonal, rétegek, szűrő, keresés, rendezés, mélyhivatkozás, nyelv, téma, mozgás nélkül, telefon; a helyi kapacitásréteg mesterséges mintával.
Futtatás:  python -I tests/test_gazhalo_browser.py [eset …]   (kb. fél perc, négy szálon)"""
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
F = json.loads((ROOT / "demo-gas.json").read_text(encoding="utf-8"))["flows"]
N, PT = len(F["days"]) - 1, {p["country"]: p for p in F["points"]}
SIGN = {c: 1 if p["side"] == "entry" else -1 for c, p in PT.items()}
NAME = json.loads(re.search(r'"points":(\[\[.*?\]\]),"sea"', (ROOT / "assets" / "gfgasnet.js").read_text(encoding="utf-8")).group(1))


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
URL, S = "http://127.0.0.1:%d/" % server.server_address[1], "#gaz-halozat"
flat = lambda s: re.sub(r"\s+", " ", s.replace("\u00a0", " ")).strip()
hu = lambda v, d=0: ("%.*f" % (d, abs(v) + 1e-9)).replace(".", ",")
REF = F["days"][200]
# mesterséges kapacitásminta: kitalált kerek számok, kizárólag a megjelenítés próbájához
CAP = dict(schema=1, reference_date=REF, points=[
    dict(id="t1", key="dravaszerdahely", name="Próba HR–HU", number=1, virtual=False, a="HR", b="HU", ab=40, ba=80, operators=["Egyik", "Másik"], zones=["Próbazóna"]),
    dict(id="t2", key="bereg", name="Próba VIP", number=2, virtual=True, a="HU", b="UA", ab=None, ba=300, operators=["Egyik"], zones=[]),
    dict(id="t3", key="csanadpalota", name="Próba RO", number=3, virtual=False, a="HU", b="RO", ab=0, operators=[], zones=[]),
    dict(id="t4", key=None, name="Próba sematikus", number=4, virtual=True, a="BE", b="NL", ab=600, ba=20, operators=[], zones=[])])


class Page:
    def __init__(self, browser, width=1440, theme="light", reduced=False, query="", path="gaz-halozat.html", routes=()):
        phone = width < 700
        self.ctx = browser.new_context(viewport={"width": width, "height": 844 if phone else 900}, is_mobile=phone, has_touch=phone, reduced_motion="reduce" if reduced else "no-preference")
        self.p, self.errors, self.asked = self.ctx.new_page(), [], []
        self.p.on("pageerror", lambda e: self.errors.append(str(e)[:200])); self.p.on("request", lambda r: self.asked.append(r.url)); self.p.on("response", lambda r: r.status >= 400 and self.errors.append("%d %s" % (r.status, r.url)))
        self.p.add_init_script("localStorage.setItem('gf-theme','%s')" % theme)
        self.p.set_default_timeout(8000)
        for r in routes:
            self.p.route(*r)
        self.p.goto(URL + path + "?demo" + query); self.p.wait_for_selector(S + "[data-ready='1']", timeout=20000)

    def js(self, code, *a):
        return self.p.evaluate("(a) => { const h = document.querySelector('%s'), A = h.atlas; %s }" % (S, code), *a)

    def text(self, sel):
        return flat(self.p.inner_text(S + " " + sel))

    def rows(self):
        return self.p.evaluate("[...document.querySelectorAll('#gnTable tbody tr')].map(r => r.dataset.p)")

    def point(self, pid):
        self.p.select_option(S + " .at-area select", "EU") if self.js("return A.st.sel") != "EU" else None; self.js("A.choose(a, true)", pid); self.p.wait_for_timeout(60)


def close(t, ok, what):
    ok(not t.errors, what + ": nincs hiba az oldalon", t.errors); t.ctx.close()


def public(browser, ok):
    t = Page(browser); p = t.p
    ok(not [u for u in t.asked if "/local/" in u or "syscap" in u.lower()], "a nyilvános nézet nem kér kapacitásfájlt"); body = flat(p.inner_text("main")); ok("írásos engedélye kell" in body and not p.query_selector(S + " [data-l=cap]"), "a hiányzó kapacitásréteg oka kiírva, gombja nincs")
    ok(t.js("return [...A.st.lay].join()") == "pipe,x,lng,flow", "induláskor: vezetékek, határpontok, LNG, mért áramlás"); ok(p.evaluate("performance.getEntriesByType('resource').filter(r => /gfeumap10/.test(r.name)).length") == 0, "a részletes alaptérkép nagyításig nem töltődik")
    rows = t.text(".gn-list"); ok(all(hu(PT[c]["gwh"][N]) in rows for c in PT), "a hat magyar pont mai értéke a nyers fájlból", rows); n = p.evaluate("GFGasNet.points.length + GFGasNet.sea.length"); ok(t.text(".at-big b") == str(n), "a határkapcsolatok száma az adatfájlból")
    ok(all(w in t.text(".eh-src") for w in ("OpenStreetMap", "ODbL", "ENTSOG")), "források"); cap = len(t.rows()); ok(cap == p.evaluate("GFGasNet.points.length + GFGasNet.sea.length + GFGasNet.lost.length + GFGasSites.lng.length + GFGasSites.ugs.length"), "a táblázatban minden pont benne van", cap); close(t, ok, "nyilvános nézet")


def hungary(browser, ok):
    t = Page(browser); p = t.p; p.click(S + " [data-home]"); net = sum(SIGN[c] * PT[c]["gwh"][N] for c in PT); big = t.text(".at-big")
    ok(("+" if net > 0 else "−") + hu(net) in big.replace("-", "−"), "magyar nettó: a belépések és kilépések különbsége", big); ok(t.js("return A.map.zoom") > 2 and "halo=HU" in p.url, "a térkép Magyarországra áll, a cím megosztható", p.url)
    avg = sum(PT["RS"]["gwh"][N - 29:]) / 30; row = flat(p.inner_text(S + " .gn-tab tr:has([data-p=kiskundorozsma-horgos])")); ok("+" + hu(PT["RS"]["gwh"][N]) in row and "+" + hu(avg) in row, "Szerbia: aznap és a 30 napos átlag", row)
    ok(len(t.rows()) == p.evaluate("[...GFGasNet.points, ...GFGasNet.sea, ...GFGasNet.lost].filter(q => q[2] === 'HU' || q[3] === 'HU').length + GFGasSites.ugs.filter(q => q[1] === 'HU').length"), "a táblázat követi az országot")
    p.click(S + " .gn-tab [data-p=balassagyarmat-velke-zlievce]"); big = t.text(".at-big"); ok("Balassagyarmat" in big and "Magyarországról" in big and hu(PT["SK"]["gwh"][N]) in big, "a pont panelje: név, irány, érték", big)
    ok("kilépés Magyarországról" in t.text(".at-side") and "800 mm" in t.text(".at-dl"), "a közölt oldal és az átmérő"); ok("nem nyilvános" in t.text(".at-cov"), "a kapacitás hiánya megmagyarázva")
    # idővonal és diagram együtt
    i = 100; p.evaluate("(i) => { const r = document.querySelector('%s .at-line input'); r.value = i; r.dispatchEvent(new Event('input', { bubbles: true })); }" % S, i); ok(t.js("return h.dataset.at") == F["days"][i] and hu(PT["SK"]["gwh"][i]) in t.text(".at-big"), "az idővonal a panelt is lépteti", t.text(".at-big"))
    t.point("lanzhot"); ok("csak a magyar határpontokra" in t.text(".at-cov") and "GWh" not in t.text(".at-big"), "más határponton nincs szám és irány"); t.point("zvornik"); ok("sematikus" in t.text(".at-cov"), "nyomvonal nélküli kapcsolat: sematikusnak írja"); close(t, ok, "Magyarország")


def missing(browser, ok):
    g = json.loads((ROOT / "demo-gas.json").read_text(encoding="utf-8")); q = {x["country"]: x for x in g["flows"]["points"]}; q["RS"]["gwh"][N] = None; q["AT"]["gwh"][N] = 0
    t = Page(browser, query="&halo=HU", routes=[("**/demo-gas.json*", lambda r: r.fulfill(body=json.dumps(g), content_type="application/json"))]); ok("nincs adat" in t.text(".at-big"), "hiányzó pont mellett nincs magyar összeg", t.text(".at-big"))
    rs, at = (flat(t.p.inner_text(S + " .gn-tab tr:has([data-p=%s]) td:nth-of-type(1)" % k)) for k in ("kiskundorozsma-horgos", "mosonmagyarovar")); ok(rs == "–" and at == "0", "a hiány vonal, a valódi nulla 0", (rs, at)); close(t, ok, "hiány")
    t = Page(browser, routes=[("**/demo-gas.json*", lambda r: r.fulfill(status=404, body=""))]); t.errors = [e for e in t.errors if "demo-gas" not in e]; ok(not t.p.query_selector(S + " [data-l=flow]") and not t.p.is_visible(S + " .at-time") and len(t.rows()) > 150, "áramlási adat nélkül a hálózat megmarad, üres idővonal nélkül"); close(t, ok, "áramlás nélkül")


def controls(browser, ok):
    t = Page(browser); p = t.p; p.click(S + " [data-l=ugs]"); ok(t.js("return A.st.lay.has('ugs')") and "tároló" in t.text(".at-key"), "tárolók réteg és jelmagyarázata"); p.click(S + " [data-l=pipe]"); ok("átmérője" not in t.text(".at-key"), "kikapcsolt réteg kikerül a jelmagyarázatból")
    p.fill(S + " input[type=search]", "drava"); ok(t.rows() == ["dravaszerdahely"], "a név szűri a táblázatot, ékezet nélkül is"); p.press(S + " input[type=search]", "Enter"); ok(t.js("return A.st.sel") == "dravaszerdahely" and t.js("return A.map.zoom") >= 5, "Enter: a pont a térképen")
    t.point("EU"); p.select_option(S + " [data-op]", "eustream"); got = t.rows(); want = p.evaluate("[...GFGasNet.points, ...GFGasNet.sea].filter(q => q[7].some(i => GFGasNet.ops[i] === 'eustream')).map(q => q[0]).sort()"); ok(sorted(got) == want and want, "üzemeltető-szűrő", got); p.select_option(S + " [data-op]", "")
    p.click("#gnTable [data-s=d]"); v = [float(x) for x in p.evaluate("[...document.querySelectorAll('#gnTable tbody tr')].map(r => r.cells[4].innerText.replace(/\\s/g, '')).filter(x => x !== '–')")]; ok(v == sorted(v, reverse=True) and len(v) > 20 and p.get_attribute("#gnTable th:nth-child(5)", "aria-sort") == "descending", "rendezés átmérő szerint")
    last = p.evaluate("[...document.querySelectorAll('#gnTable tbody tr')].pop().cells[4].innerText"); p.click("#gnTable [data-s=d]"); ok(last == "–" and p.evaluate("[...document.querySelectorAll('#gnTable tbody tr')].pop().cells[4].innerText") == "–", "az ismeretlen átmérő mindkét irányban a végén")
    p.click("#gnTable tbody tr:first-child button"); ok(t.js("return A.st.sel") == p.get_attribute("#gnTable tr.on", "data-p"), "sor kiválasztása a térképen is")
    p.click(S + " .at-full"); p.wait_for_timeout(300); ok(p.evaluate("document.querySelector('%s .at').classList.contains('full')" % S), "teljes képernyő"); p.click(S + " .at-full"); p.wait_for_timeout(300); ok(not p.evaluate("document.querySelector('%s .at').classList.contains('full')" % S), "ugyanaz a gomb ki is lép")
    p.click(S + " .at-play .run"); p.wait_for_timeout(500); ok(t.js("return A.st.p") > 0 and t.js("return A.st.p") < N, "lejátszás az elejéről indul"); p.click(S + " .at-play .run"); close(t, ok, "vezérlők")


def links(browser, ok):
    t = Page(browser, query="&halo=bereg~vha~~6.00~560.0~470.0", theme="dark"); ok(t.js("return [A.st.sel, [...A.st.lay].join()]") == ["bereg", "pipe,x,flow"] and abs(t.js("return A.map.zoom") - 6) < 0.01, "mélyhivatkozás: pont, rétegek, nagyítás"); ok("virtuális ponté" in t.text(".at-cov"), "Bereg: a közölt érték a virtuális ponté")
    close(t, ok, "mélyhivatkozás")
    t = Page(browser, path="en/gaz-halozat.html", query="&halo=HU"); s = t.text(".at-side"); ok("Hungarian borders" in s and "30 days" in s and not re.search(r"[őűŐŰ]|nap\b", s), "angol panel", s); ok("Pipeline diameter" in t.text(".at-key") and t.p.inner_text("#gnTable th:nth-child(3)").strip() == "Countries", "angol jelmagyarázat és táblázat"); close(t, ok, "angol")
    t = Page(browser, query="&halo=nincs-ilyen~zzz~99"); ok(t.js("return A.st.sel") == "EU", "hibás cím: az alapnézet nyílik"); close(t, ok, "hibás cím")


def motion(browser, ok):
    pick = "const c = h.querySelector('.at-map canvas'); return c.toDataURL().length + ':' + c.toDataURL().slice(-4000)"; t = Page(browser, query="&halo=HU", reduced=True); a = t.js(pick); t.p.wait_for_timeout(400); ok(a == t.js(pick), "csökkentett mozgásnál a nyilak állnak"); close(t, ok, "mozgás nélkül")
    t = Page(browser, query="&halo=HU"); ok(t.js("return h.atlas.map.zoom") > 2, "mozgás mellett is betölt"); frames = t.js("let n = 0; const d = CanvasRenderingContext2D.prototype.drawImage; return new Promise((r) => { CanvasRenderingContext2D.prototype.drawImage = function () { n++; return d.apply(this, arguments); }; setTimeout(() => { window.scrollTo(0, 99999); setTimeout(() => { const on = n; n = 0; setTimeout(() => r([on, n]), 400); }, 300); }, 500); })"); ok(frames[0] > 3 and frames[1] == 0, "a nyilak csak a képernyőn mozognak", frames); close(t, ok, "mozgás")


def phone(browser, ok):
    for width in (360, 390, 768):
        t = Page(browser, width=width); p = t.p; ok(p.evaluate("document.documentElement.scrollWidth <= innerWidth"), "%d képpont: nincs vízszintes túlcsordulás" % width); b = p.evaluate("document.querySelector('%s .at-map').getBoundingClientRect().toJSON()" % S)
        if width < 700:
            ok(b["left"] <= 0.5 and b["width"] >= width - 1, "%d: a térkép teljes szélességű" % width, b); ok(p.evaluate("[...document.querySelectorAll('%s .at-bar :is(button, select, input)')].every(e => e.getBoundingClientRect().height >= 42)" % S), "%d: érinthető vezérlők" % width)
            p.tap(S + " [data-home]"); ok("Magyar határok" in t.text(".at-big"), "%d: érintésre Magyarország" % width); ok(p.evaluate("document.querySelector('%s h1').getBoundingClientRect().right >= 0 && (() => { const r = document.createRange(); r.selectNodeContents(document.querySelector('%s h1')); const c = document.querySelector('%s .gf-cam'); return !c || r.getBoundingClientRect().right <= c.getBoundingClientRect().left; })()" % (S, S, S)), "%d: a cím nem ér a képmentő gomb alá" % width)
        close(t, ok, "%d" % width)


def capacity(browser, ok):
    route = ("**/local/gas-network.json*", lambda r: r.fulfill(body=json.dumps(CAP), content_type="application/json")); t = Page(browser, query="&helyi", routes=[route]); p = t.p; ok([u for u in t.asked if "/local/" in u] and t.js("return A.st.lay.has('cap')"), "a helyi nézet kéri és kiteszi a kapacitásréteget")
    t.point("dravaszerdahely"); cell = lambda k: flat(p.inner_text(S + " .gn-cap tr[data-k=%s] td" % k)); ok(cell("cap-ab") == "40,00" and cell("cap-ba") == "80,00", "irányonként külön kapacitás"); ok("nem számítható" in cell("use"), "más gáznapon nincs kihasználtság"); ok("nem jelent szállítást" in t.text(".at-cov") and "Próbazóna" in t.text(".at-dl"), "a kapacitás jelentése és a zóna kiírva")
    i = F["days"].index(REF); t.js("A.go(a)", i); v = PT["HR"]["gwh"][i]; cap = 40 if SIGN["HR"] > 0 else 80; ok(hu(100 * v / cap, 1) in cell("use"), "a referencianapon kihasználtság a megfelelő irányra", (cell("use"), v, cap))
    t.point("bereg"); ok("nincs közölt érték" in cell("cap-ab") and cell("cap-ba") == "300,00" and "virtuális ponté" in t.text(".at-cov"), "üres érték kiírva, virtuális pont jelölve"); t.point("csanadpalota"); ok(cell("cap-ab") == "0,00" and "nem szerepel" in cell("cap-ba"), "a nulla nulla, a hiányzó irány „nem szerepel”")
    t.point("cap-t4"); ok("sematikus" in t.text(".at-cov") and t.js("return A.P.by['cap-t4'].x === undefined"), "virtuális pont: sematikus kapcsolat, hely nélkül"); t.point("EU"); p.select_option(S + " [data-min]", "250"); ok(sorted(t.rows()) == ["bereg", "cap-t4"], "kapacitásszűrő", t.rows()); close(t, ok, "helyi kapacitás")
    t = Page(browser, query="&helyi", routes=[("**/local/gas-network.json*", lambda r: r.fulfill(status=404, body=""))]); t.errors = [e for e in t.errors if "/local/" not in e]; ok(not p.is_closed() or not t.js("return A.st.lay.has('cap')"), "helyi fájl nélkül a nyilvános nézet marad"); close(t, ok, "helyi fájl nélkül")


CASES = dict(nyilvanos=public, magyar=hungary, hiany=missing, vezerles=controls, cimek=links, mozgas=motion, telefon=phone, kapacitas=capacity)


def run(name):
    lines, bad = [], [0]

    def ok(cond, text, extra=""):
        lines.append(("  ok   " if cond else "  HIBA ") + text + ("" if cond else "  %s" % (str(extra)[:400],))); bad[0] += not cond
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            CASES[name](browser, ok)
        except Exception as e:  # noqa: BLE001
            ok(False, "váratlan hiba", repr(e)[:700])
        browser.close()
    return name, lines, bad[0]


if __name__ == "__main__":
    want = [a for a in sys.argv[1:] if a in CASES] or list(CASES); total = count = 0
    with ThreadPoolExecutor(4) as ex:
        for name, lines, bad in ex.map(run, want):
            print("[%s]" % name); print("\n".join(lines)); total += bad; count += len(lines)
    print("%d ellenőrzés, %d hiba" % (count, total)); sys.exit(1 if total else 0)
