"""Európai földgázoldal (E45) valódi böngészőben, demó adattal: megtelő térkép, idősor-csúszka és lejátszás, országválasztás, telek, LNG, gázerőművek,
hiányzó adat, nyelv, téma, telefon. Az elvárt számokat a felülettől függetlenül, a nyers fájlból számolja.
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


# a kitöltött terület aránya egy országban, a vászonról mérve: a gáz színéhez közelebbi képpontok az ország összes képpontjához
SHARE = """z => { const c = document.querySelector('#egMap canvas'), x = c.getContext('2d'), css = getComputedStyle(document.querySelector('#egMap')), rgb = n => { const d = document.createElement('canvas').getContext('2d'); d.fillStyle = css.getPropertyValue(n).trim(); d.fillRect(0,0,1,1); return d.getImageData(0,0,1,1).data; };
  const gas = rgb('--eg-gas'), land = rgb('--m-land'), dpr = c.width / c.clientWidth, W = c.clientWidth, H = c.clientHeight, f = [205,300,552,372], k = Math.max(W / f[2], H / f[3]), vx = f[0] + f[2]/2 - W/2/k, vy = f[1] + f[3]/2 - H/2/k, P = new Path2D(GFEuMap.shapes[z]);
  const o = document.createElement('canvas'), q = o.getContext('2d'); o.width = c.width; o.height = c.height; q.setTransform(k*dpr/10,0,0,k*dpr/10,-vx*k*dpr,-vy*k*dpr); q.fill(P); const M = q.getImageData(0,0,o.width,o.height).data, D = x.getImageData(0,0,c.width,c.height).data; let a = 0, g = 0; const near = (i, t) => Math.abs(D[i]-t[0]) + Math.abs(D[i+1]-t[1]) + Math.abs(D[i+2]-t[2]) < 24;
  for (let i = 0; i < M.length; i += 4) if (M[i+3] > 250) { if (near(i, gas)) { g++; a++; } else if (near(i, land)) a++; } return a ? 100 * g / a : null; }"""


def numbers(browser, ok):
    """A számok, a rangsor és a térkép a nyers adatot mutatja."""
    t = Page(browser, reduced=True); p = t.ready()
    cell = lambda k: flat(p.inner_text('.eg-num[data-k="%s"]' % k))
    i, eu = N, S["EU"]
    ok(hu(eu["full"][i], 1) + " %" in cell("full") and "Egy éve ilyenkor " + hu(eu["full"][ago(i)], 1) + " %" in cell("full"), "EU-töltöttség most és egy éve: " + cell("full"))
    ok(hu(eu["gis"][i]) in cell("twh").replace(" ", "") + cell("twh") and "TWh" in cell("twh"), "tárolt gáz: " + cell("twh"))
    net = eu["wdr"][i] - eu["inj"][i]
    ok(("Kitárolás" if net >= 0 else "Betárolás") in cell("net") and hu(abs(net)) in re.sub(r"(?<=\d) (?=\d)", "", cell("net")), "napi egyenleg: %s (%.0f)" % (cell("net"), net))
    ok(hu(L["series"]["EU"]["send"][i]) in re.sub(r"(?<=\d) (?=\d)", "", cell("lng")), "LNG: " + cell("lng"))
    rows = p.eval_on_selector_all("#egRank button", "b=>b.map(x=>[x.dataset.z,x.querySelector('b').textContent.replace(/\\D/g,''),x.querySelector('i').style.width])")
    want = sorted((z for z in S if z != "EU"), key=lambda z: -S[z]["full"][i])
    ok(rows[0][0] == "EU" and sorted(r[0] for r in rows[1:]) == sorted(want) and all(int(rows[k][1]) >= int(rows[k + 1][1]) for k in range(1, len(rows) - 1)), "rangsor: minden ország, csökkenő sorrendben")
    ok(all(abs(int(r[1]) - S[r[0]]["full"][i]) <= 0.5 + 1e-9 and abs(float(r[2][:-1]) - S[r[0]]["full"][i]) < 0.01 for r in rows), "a rangsor értékei és sávjai a közölt számok")
    for z in ("PL", "HU", "RO"):
        got = p.evaluate(SHARE, z); ok(got is not None and abs(got - S[z]["full"][i]) < 6, "%s: a térképen a terület %.0f %%-a színes, a közölt töltöttség %.0f %%" % (z, got or -1, S[z]["full"][i]))
    # országot választva minden rész arra vált
    p.click('#egRank [data-z="DE"]')
    ok("Németország" in cell("full") and hu(S["DE"]["full"][i], 1) in cell("full") and p.inner_text("#egYearsOf") == "Németország", "Németország: a számok és a telek ábrája is vált")
    ok("A készlet napi változásából." in cell("net"), "ahol nincs közölt ki- és betárolás, ott ki van írva, miből számolt")
    p.click('#egRank [data-z="SK"]'); ok("Nincs terminálja" in cell("lng") and "nincs adat" in cell("lng"), "LNG-terminál nélküli ország: nincs adat, nem nulla")
    p.click('#egRank [data-z="SK"]'); ok("Európai Unió" in cell("full"), "ismételt kattintásra visszavált az EU-ra")
    facts = p.locator("#egFacts li").all_inner_texts(); ok(len(facts) == 3 and "százalékponttal" in facts[0] or "ugyanott" in facts[0], "három megállapítás %s" % facts)
    close(t, ok, "számok")


def timeline(browser, ok):
    """Csúszka, időszak, lejátszás."""
    t = Page(browser, reduced=True); p = t.ready(); r = p.locator("#egRange"); full = lambda: flat(p.inner_text('.eg-num[data-k="full"] dd >> nth=0'))
    r.focus(); p.keyboard.press("ArrowLeft"); ok(p.get_attribute("#egMap", "data-day") == DATES[N - 1] and hu(S["EU"]["full"][N - 1], 1) in full(), "a bal nyíl egy nappal korábbra lép")
    p.keyboard.press("Home"); ok(p.get_attribute("#egMap", "data-day") == DATES[0] and hu(S["EU"]["full"][0], 1) in full(), "a Home az első napra lép"); ok("nem ismert" in flat(p.inner_text('.eg-num[data-k="full"]')), "az első napon nincs egy évvel korábbi érték")
    box = r.bounding_box(); line = p.locator("#egLine svg").bounding_box(); x = line["x"] + 34 + (line["width"] - 44) * 0.5
    p.mouse.click(x, box["y"] + 40); k = DATES.index(p.get_attribute("#egMap", "data-day")); ok(abs(k - N / 2) < 12, "az idősor közepére kattintva a középső nap jön (%d / %d)" % (k, N))
    head = p.evaluate("(() => { const a = document.querySelector('#egLine .p line').getBoundingClientRect(); return a.left + a.width / 2; })()"); ok(abs(head - x) < 4, "a mutató ott áll, ahová kattintottunk (%.0f, %.0f)" % (head, x))
    p.click('#egWin [data-w="winter"]'); ok(int(r.get_attribute("min")) == max(i for i, d in enumerate(DATES) if d.endswith("-10-01")) and p.get_attribute("#egMap", "data-day") == DATES[N], "ez a tél: október 1-jétől, a régi nap helyett a legutóbbi")
    p.click('#egWin [data-w="year"]'); ok(int(r.get_attribute("min")) == ago(N) and p.get_attribute('#egWin [data-w="year"]', "aria-pressed") == "true", "egy év")
    p.click('#egWin [data-w="winter"]'); p.click("#egPlay"); ok(p.get_attribute("#egPlay", "aria-label") == "Megállítás", "a lejátszás elindul"); seen = set()
    for _ in range(12):
        p.wait_for_timeout(120); seen.add(p.get_attribute("#egMap", "data-day"))
    ok(len(seen) >= 4 and min(seen) < DATES[N - 20], "a napok haladnak (%d féle)" % len(seen)); p.click("#egPlay"); a = p.get_attribute("#egMap", "data-day"); p.wait_for_timeout(400); ok(a == p.get_attribute("#egMap", "data-day") and p.get_attribute("#egPlay", "aria-label") == "Lejátszás", "a megállítás megállítja")
    r.focus(); p.keyboard.press("End"); p.keyboard.press("ArrowLeft"); p.keyboard.press("ArrowLeft"); p.click("#egPlay"); p.wait_for_function("d => document.querySelector('#egMap').dataset.day === d && !document.querySelector('#egPlay').classList.contains('run')", arg=DATES[N], timeout=8000); ok(True, "a végén magától megáll")
    close(t, ok, "idősor")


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
    t = Page(browser, reduced=True); p = t.ready(); p.click('#egRank [data-z="IT"]'); p.evaluate("GFI18n.set('en')"); p.wait_for_function("document.querySelector('#egYearsOf').textContent === 'Italy'"); p.click("#gaz-lng summary"); p.wait_for_timeout(300)
    foreign = lambda x: re.search(r"[áéíóöőúüű]", re.sub("Türkiye|Brunsbüttel", "", x), re.I); left = [x for x in p.inner_text("main").split("\n") if foreign(x)]; ok(not left, "angol: nincs magyar szöveg %s" % left[:4]); ok("Italy: storage fullness" in p.inner_text("#egNums") and p.locator('#egRank [data-z="IT"]').get_attribute("aria-pressed") == "true", "a kijelölt ország megmarad")
    lab = p.eval_on_selector_all("main [aria-label]", "e=>e.map(x=>x.getAttribute('aria-label'))"); lab = [x for x in lab if foreign(x)]; ok(not lab, "angol: a címkék is %s" % lab[:3]); close(t, ok, "angol")


def missing(browser, ok):
    """Hiányzó ország és nap: vonalkázott, nincs adat; hiányzó fájl: magyarázat."""
    cut = json.loads(json.dumps(G)); cut["agsi"]["series"]["PL"]["full"][N] = None; cut["agsi"]["series"]["AT"]["full"] = [None] * (N + 1)
    t = Page(browser, reduced=True, route=("**/demo-gas.json*", lambda r: r.fulfill(body=json.dumps(cut), content_type="application/json"))); p = t.ready()
    ok(p.locator('#egRank [data-z="AT"]').count() == 0 and p.locator('#egRank [data-z="PL"] b').inner_text() == "–", "az adat nélküli ország kimarad, a hiányzó nap gondolatjel"); got = p.evaluate(SHARE, "PL"); ok(not got, "a hiányzó nap országa nincs kitöltve (%s)" % got)
    p.click('#egRank [data-z="PL"]'); ok("nincs adat" in p.inner_text('.eg-num[data-k="full"]'), "a szám helyén: nincs adat"); close(t, ok, "hiány")
    # Csak országos LNG-adat (a forrás időnként nem ad terminálonkéntit): üres térkép és üres szűrő helyett magyarázat, működő hivatkozással.
    few = json.loads(json.dumps(G)); few["lng"]["fac"] = []
    t = Page(browser, reduced=True, route=("**/demo-gas.json*", lambda r: r.fulfill(body=json.dumps(few), content_type="application/json"))); p = t.ready(); p.locator("#lngHost").scroll_into_view_if_needed(); p.wait_for_selector("#lngHost .nodata", timeout=20000)
    ok("Terminálonkénti adat most nem érkezik" in p.inner_text("#lngHost") and p.locator("#lngHost svg").count() == 0, "terminálok nélkül: magyarázat a térkép helyén"); p.wait_for_selector("#gz_lngCountries tbody tr", timeout=20000)
    ok(p.locator("#gz_lngFilter button").count() == 0 and "nem érkezik a forrásból" in p.inner_text("#gz_lngFac") and "terminálok táblája" not in p.inner_text("#gz_lngNote").lower(), "terminálok nélkül nincs üres szűrő, és az országos táblázat megvan")
    p.click('#lngHost a[href="#gz_cLng"]'); p.wait_for_function("Math.abs(document.querySelector('#gz_cLng').getBoundingClientRect().top - 110) < 60", timeout=8000); p.evaluate("GFI18n.set('en')"); p.wait_for_function("document.querySelector('#lngHost').innerText.includes('not supplying data by terminal')"); ok("not supplying data by terminal" in p.inner_text("#gz_lngFac") and re.search(r"\d{4}\. National", p.inner_text("#gz_lngNote")), "angolul is"); close(t, ok, "terminálok nélkül")
    t = Page(browser, route=("**/demo-gas.json*", lambda r: r.abort())); p = t.p; p.wait_for_selector("#egNums .nodata", timeout=10000); ok("nem érhetők el" in p.inner_text("#egNums"), "hiányzó fájl: magyarázat"); p.wait_for_selector("#egBurn a"); ok(True, "a gázerőművek része ettől függetlenül működik"); t.ctx.close()


def motion(browser, ok):
    """Mozgás: a térkép csak a képernyőn és csak kért mozgásnál hullámzik."""
    pic = "document.querySelector('#egMap canvas').toDataURL().length + '|' + document.querySelector('#egMap canvas').toDataURL().slice(-4000)"
    t = Page(browser); p = t.ready(); p.wait_for_timeout(300); a = p.evaluate(pic); p.wait_for_timeout(400); ok(a != p.evaluate(pic), "a térkép a képernyőn mozog")
    p.evaluate("document.querySelector('#gaz-aram').scrollIntoView()"); p.wait_for_timeout(600); a = p.evaluate(pic); p.wait_for_timeout(400); ok(a == p.evaluate(pic), "a képernyőn kívül áll"); close(t, ok, "mozgás")
    t = Page(browser, reduced=True); p = t.ready(); p.wait_for_timeout(200); a = p.evaluate(pic); p.wait_for_timeout(400); ok(a == p.evaluate(pic), "csökkentett mozgásnál áll"); t.ctx.close()


def phones(browser, ok):
    for width, theme in ((390, "dark"), (320, "light")):
        t = Page(browser, width, theme, reduced=True); p = t.ready(); small = p.evaluate("[...document.querySelectorAll('#egWin button, #egPlay, #egRank button')].filter(b => b.getBoundingClientRect().height < 36).length"); ok(small == 0, "%d px: a gombok ujjal is eltalálhatók (%d kicsi)" % (width, small))
        m, r = p.locator("#egMap").bounding_box(), p.locator("#egLine").bounding_box(); ok(m["width"] >= width - 1 and m["y"] + m["height"] <= r["y"], "%d px: a térkép teljes széles, alatta az idősor" % width)
        p.locator('#egRank [data-z="FR"]').tap(); ok("Franciaország" in p.inner_text("#egNums"), "%d px: koppintásra ország" % width); clip = p.evaluate("[...document.querySelectorAll('.eg-num dt, .eg-num dd:not(.n)')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent)"); ok(not clip, "%d px: a számok elférnek %s" % (width, clip)); close(t, ok, "%d px" % width)


CASES = [numbers, timeline, lower, language, missing, motion, phones]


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
