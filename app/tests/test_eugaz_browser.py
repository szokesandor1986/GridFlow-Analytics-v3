"""Európai földgázoldal (E45, E73) valódi böngészőben, demó adattal: megállapítások, telek egymáson, LNG havonta, országos táblázatok, gázerőművek,
hiányzó adat, nyelv, téma, telefon. Az elvárt számokat a felülettől függetlenül, a nyers fájlból számolja. A térkép, az elemzőpanel és az idővonal: test_gaztarolo_browser.py.
Futtatás:  python -I tests/test_eugaz_browser.py   (kb. fél perc, négy szálon)"""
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
G = json.loads((ROOT / "demo-gas.json").read_text(encoding="utf-8"))
A, L = G["agsi"], G["lng"]
DATES, S, N = A["dates"], A["series"], len(A["dates"]) - 1


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = "http://127.0.0.1:%d/gaz.html?demo" % server.server_address[1]
hu = lambda v, d=0: ("%.*f" % (d, v)).replace(".", ",")
flat = lambda s: re.sub(r"\s+", " ", s.replace("\u00a0", " ")).strip()
ago = lambda i: DATES.index(str(int(DATES[i][:4]) - 1) + DATES[i][4:])


class Page:
    def __init__(self, browser, width=1440, theme="dark", reduced=False, url=BASE, route=None):
        phone = width < 700
        self.ctx = browser.new_context(viewport={"width": width, "height": 844 if phone else 900}, is_mobile=phone, has_touch=phone, reduced_motion="reduce" if reduced else "no-preference")
        self.p, self.errors, self.asked = self.ctx.new_page(), [], []
        self.p.on("pageerror", lambda e: self.errors.append(str(e)[:200])); self.p.on("request", lambda r: self.asked.append(r.url))
        self.p.add_init_script("localStorage.setItem('gf-theme','%s')" % theme)
        if route:
            self.p.route(*route)
        self.p.goto(url)

    def ready(self):
        self.p.wait_for_selector("#egMap[data-ready]", timeout=15000); return self.p


def close(t, ok, tag):
    ok(not t.errors, "%s: nincs JS-hiba %s" % (tag, t.errors[:2]))
    ok(not re.search(r"\b(NaN|undefined|null|Infinity)\b", t.p.inner_text("main")), tag + ": nincs hiányzó érték a szövegben")
    ok(t.p.evaluate("document.documentElement.scrollWidth-innerWidth") <= 0, tag + ": nincs vízszintes túlcsordulás"); t.ctx.close()


def area(p, z):
    p.select_option("#gaz-terkep select", z)


def words(browser, ok):
    """A három megállapítás a közölt EU-számokból; a térképen választott ország a telek ábráját is váltja, az EU visszaállítható."""
    t = Page(browser, reduced=True); p = t.ready(); i, eu, lng = N, S["EU"], L["series"]["EU"]["send"]; facts = [flat(x) for x in p.locator("#egFacts li").all_inner_texts()]; ok(len(facts) == 3, "három megállapítás %s" % facts)
    d = eu["full"][i] - eu["full"][ago(i)]; want = "ugyanott állnak" if abs(d) < 0.5 else hu(abs(d), 1) + " százalékponttal " + ("üresebbek" if d < 0 else "teltebbek"); ok(want in facts[0] and "Most %s %%, egy éve %s %%" % (hu(eu["full"][i], 1), hu(eu["full"][ago(i)], 1)) in facts[0], "az egy évvel korábbihoz mért eltérés: " + facts[0]); x = 100 * (lng[i] - lng[ago(i)]) / lng[ago(i)]
    head = "ugyanannyi gázt adnak a hálózatba" if abs(x) < 0.5 else "%s százalékkal %s gázt adnak a hálózatba" % (hu(abs(x)), "kevesebb" if x < 0 else "több")
    ok(head in facts[2] and "%s GWh, egy évvel korábban %s GWh" % (hu(lng[i]), hu(lng[ago(i)])) in facts[2] and "hajón érkező mennyiség ettől eltérhet" in facts[2], "a betáplálás és a hajón érkező mennyiség külön: " + facts[2])
    area(p, "DE"); ok(p.inner_text("#egYearsOf") == "Németország", "Németország: a telek ábrája is vált"); area(p, "EU"); ok(p.inner_text("#egYearsOf") == "Európai Unió", "vissza az EU-ra"); close(t, ok, "megállapítások")


def lower(browser, ok):
    """Telek, LNG havonta, gázerőművek, hivatkozások."""
    t = Page(browser, theme="light", reduced=True); p = t.ready()
    ok(p.locator("#egYears path.s").count() == 6 and p.locator("#egYears path.now").count() == 1 and p.locator("#egYears text.w").count() == 6, "hat gázév, mind felirattal")
    b = p.locator("#egYears svg").bounding_box(); p.locator("#egYears").scroll_into_view_if_needed(); b = p.locator("#egYears svg").bounding_box(); p.mouse.move(b["x"] + 36 + (b["width"] - 48) * 61 / 365, b["y"] + 100); tip = flat(p.inner_text("#egYears .eu-tip"))
    ok("december 1." in tip and hu(S["EU"]["full"][DATES.index("2024-12-01")], 1) in tip, "a telek buborékja a közölt értéket írja (%s)" % tip)
    p.locator("#egLng").scroll_into_view_if_needed(); months = sorted({d[:7] for d in L["dates"]}); ok(int(p.get_attribute("#egLng", "data-months")) == len(months), "LNG: minden hónap (%d)" % len(months)); b = p.locator("#egLng svg").bounding_box()
    k = months.index("2025-03"); p.mouse.move(b["x"] + 46 + (b["width"] - 54) * (k + 0.5) / len(months), b["y"] + 150); tip = flat(p.inner_text("#egLng .eu-tip")); idx = [i for i, d in enumerate(L["dates"]) if d[:7] == "2025-03"]; mean = sum(L["series"]["EU"]["send"][i] for i in idx) / len(idx)
    ok("2025. március" in tip and hu(mean) in re.sub(r"(?<=\d) (?=\d)", "", tip), "LNG: a hónap napi átlaga (%.0f; %s)" % (mean, tip))
    ok(p.locator("#egLngKey span").count() == 6, "öt ország és a többi a jelmagyarázatban"); p.click("#gaz-lng summary"); p.wait_for_selector("#egLngTab table"); ok(p.locator("#egLngTab tbody tr").count() == len(months), "a táblázat minden hónapot tartalmaz")
    p.wait_for_selector("#egBurn a"); v = p.eval_on_selector_all("#egBurn a", "a=>a.map(x=>[x.getAttribute('href'),parseInt(x.querySelector('b').textContent)])"); ok(len(v) == 14 and all(x[0].startswith("orszagok.html?orszag=") for x in v) and any(x[0] == "orszagok.html?orszag=HU" for x in v), "gázerőművek: 14 ország, köztük Magyarország %s" % v[:3])
    ok(p.get_attribute(".eg-hu", "href").startswith("magyar-foldgaz.html") and hu(S["HU"]["full"][N], 1) in p.inner_text("#egHuNow"), "a magyar oldalra mutató kártya a mostani magyar töltöttséggel")
    # országok és terminálok számokban (E61): a részletes táblázatok itt vannak, magyar viszonyítás nélkül
    ok(p.locator("main .mod[data-src]").count() == 1 and p.locator("#gzHost").count() == 0, "a magyar gázrendszer moduljai nincsenek az európai oldalon"); p.locator("#gaz-szamok").scroll_into_view_if_needed(); p.wait_for_selector("#gz_cNb tbody tr", timeout=20000)
    shown = p.evaluate("[...document.querySelectorAll('#gaz-szamok .card')].filter(e=>e.getClientRects().length).map(e=>e.id).join()"); ok(shown == "gz_cNb,gz_cLng", "csak a tárolók és az LNG kártyája látszik (%s)" % shown)
    rows = p.eval_on_selector_all("#gz_cNb tbody tr", "r=>r.map(x=>x.cells[0].textContent.trim())"); ok(rows[0] == "EU összesen" and len(rows) == len([z for z in S if any(v is not None for v in S[z]["full"])]), "minden közölt ország egyszer, az EU-összeg elöl (%d: %s)" % (len(rows), rows[:3]))
    code = [x for x in rows if re.fullmatch(r"[A-Z]{2}", x)]; ok(not code, "minden ország a nevével szerepel, nem a kódjával %s" % code)
    text = p.inner_text("#gaz-szamok"); ok(not [x for x in ("Magyarország környéke", "a magyar rendszerhez", "Szomszédok") if x in text] and not re.search(r"NaN|undefined|null", text), "nincs magyar viszonyítás a táblázatokban")
    p.locator("#lngHost").scroll_into_view_if_needed(); p.wait_for_selector("#lngHost .gz-lng", timeout=20000); ok(p.locator("#lngHost .gz-lng").count() == len([f for f in L["fac"] if f.get("lat") is not None]) and p.locator('#lngHost [data-z="reset"], #lngHost #gzRelation').count() == 0, "minden terminál a térképen, magyar nézet nélkül")
    ok("Magyar tárolók" not in p.inner_text("#lngHost"), "a terminálok térképénél nincs magyar tárolóadat")
    close(t, ok, "alsó részek")


def language(browser, ok):
    """Angolul nem marad magyar szöveg; a kijelölés nyelvváltás után is megmarad."""
    t = Page(browser, reduced=True); p = t.ready(); area(p, "IT"); p.evaluate("GFI18n.set('en')"); p.wait_for_function("document.querySelector('#egYearsOf').textContent === 'Italy'"); p.click("#gaz-lng summary"); p.wait_for_timeout(300)
    foreign = lambda x: re.search(r"[áéíóöőúüű]", re.sub("Türkiye|Brunsbüttel", "", x), re.I); left = [x for x in p.inner_text("main").split("\n") if foreign(x)]; ok(not left, "angol: nincs magyar szöveg %s" % left[:4]); ok(p.input_value("#gaz-terkep select") == "IT" and "Storage fullness" in p.inner_text("#gaz-terkep .at-big"), "a kijelölt ország megmarad")
    lab = p.eval_on_selector_all("main [aria-label]", "e=>e.map(x=>x.getAttribute('aria-label'))"); lab = [x for x in lab if foreign(x)]; ok(not lab, "angol: a címkék is %s" % lab[:3]); close(t, ok, "angol")


def missing(browser, ok):
    """Hiányzó ország és nap: vonalkázott, nincs adat; hiányzó fájl: magyarázat."""
    cut = json.loads(json.dumps(G)); cut["agsi"]["series"]["PL"]["full"][N] = None; cut["agsi"]["series"]["AT"]["full"] = [None] * (N + 1)
    t = Page(browser, reduced=True, route=("**/demo-gas.json*", lambda r: r.fulfill(body=json.dumps(cut), content_type="application/json"))); p = t.ready()
    opts = p.eval_on_selector_all("#gaz-terkep select option", "o => o.map((x) => x.value)"); ok("AT" not in opts and "PL" in opts, "az adat nélküli ország kimarad a választóból"); area(p, "PL"); ok("nincs adat" in p.inner_text("#gaz-terkep .at-big"), "a szám helyén: nincs adat"); close(t, ok, "hiány")
    # Csak országos LNG-adat (a forrás időnként nem ad terminálonkéntit): nincs üres térkép, üres szűrő és árva cím; az országos táblázat jegyzete mondja el (E77).
    few = json.loads(json.dumps(G)); few["lng"]["fac"] = []
    t = Page(browser, reduced=True, route=("**/demo-gas.json*", lambda r: r.fulfill(body=json.dumps(few), content_type="application/json"))); p = t.ready(); p.wait_for_function("document.querySelector('#lngHost').previousElementSibling.hidden", timeout=20000); p.evaluate("document.querySelector('#lngHost').scrollIntoView()"); p.wait_for_timeout(600)
    ok(p.evaluate("(()=>{const h=document.querySelector('#lngHost');return h.getBoundingClientRect().height===0&&!h.previousElementSibling.getClientRects().length})()"), "terminálok nélkül a térkép címe és helye sem látszik"); p.locator("#gaz-szamok").scroll_into_view_if_needed(); p.wait_for_selector("#gz_lngCountries tbody tr", timeout=20000)
    ok(p.locator("#gz_lngFilter button").count() == 0 and not p.evaluate("['#gz_lngFilter','#gz_lngFac'].some(s=>document.querySelector(s).getClientRects().length)||!!document.querySelector('#gz_lngFilter').previousElementSibling.getClientRects().length") and "Terminálonkénti adatot a forrás (GIE ALSI) most nem ad" in p.inner_text("#gz_lngNote") and "terminálok táblája" not in p.inner_text("#gz_lngNote").lower(), "terminálok nélkül nincs üres szűrő, és az országos táblázat megvan")
    p.evaluate("GFI18n.set('en')"); p.wait_for_function("document.querySelector('#gz_lngNote').innerText.includes('not supplying data by terminal')"); ok(p.evaluate("document.querySelector('#lngHost').innerHTML") == "" and re.search(r"\d{4}\. National", p.inner_text("#gz_lngNote")), "angolul is"); close(t, ok, "terminálok nélkül")
    t = Page(browser, route=("**/demo-gas.json*", lambda r: r.abort())); p = t.p; p.wait_for_selector("#egMap .nodata", timeout=10000); ok("nem érhetők el" in p.inner_text("#egMap"), "hiányzó fájl: magyarázat"); p.wait_for_selector("#egBurn a"); ok(True, "a gázerőművek része ettől függetlenül működik"); t.ctx.close()


def phones(browser, ok):
    for width, theme in ((390, "dark"), (320, "light")):
        t = Page(browser, width, theme, reduced=True); p = t.ready(); area(p, "FR"); ok("Franciaország" in p.inner_text("#egYearsOf"), "%d px: az országválasztó a telek ábráját is váltja" % width)
        for s in ("#egYears svg", "#egLng svg"):
            b = p.locator(s).bounding_box(); ok(0 <= b["x"] and b["x"] + b["width"] <= width + 1, "%d px: %s befér" % (width, s))
        close(t, ok, "%d px" % width)


CASES = [words, lower, language, missing, phones]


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
