#!/usr/bin/env python3
"""Az angol címek (/en/…, E29) böngészőben.
  - mind a tizenegy lap: az angol címen megnyitva és a magyarról átváltva szóról szóra ugyanaz látszik (szöveg, feliratok, számformátum), visszafelé is;
    nincs hiányzó fájl, külső kérés, JavaScript-hiba, és az angol lapon a tulajdonneveken kívül nincs magyar szöveg;
  - a váltás nem tölt újra, a cím a nyelvhez igazodik, a szűrő és a horgony marad; a régi ?lang=en és a megjegyzett nyelv az új címre visz;
  - hivatkozások oda-vissza az önálló elemzésekre és a módszertanra; régi mélyhivatkozás; JavaScript nélküli lap;
  - az előnézetben (/uj/en/) az adat a főoldalról jön, váltás után is.
Futtatás: python tests/test_angol_browser.py   (mintaadattal, külső hálózat nélkül)"""
import collections, concurrent.futures, functools, http.server, json, os, pathlib, re, sys, tempfile, threading

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_menu_browser import serve                                          # noqa: E402  (Playwright nélkül itt lép ki)
from playwright.sync_api import Error, sync_playwright                              # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import build_pages as bp                                                     # noqa: E402
import build_preview                                                         # noqa: E402

PAGES = [p["file"] for p in bp.PAGES]
H1 = {p["file"]: p["h1"][1] for p in bp.PAGES}              # az oldalak angol főcíme
HUNGARIAN = re.compile(r"[áéíóöőúüű]", re.I)
WAY = [("hu", "", False), ("en", "en/", False), ("hu→en", "", True), ("en→hu", "en/", True)]
# minden szöveg és felirat, a csukott részeké is, sorrend nélkül; a nyelvváltó gombé kimarad (az mindig a másik nyelven szól), és az is,
# amit a lap a régi modulból nem vesz át, és ezért soha nem látszik (data-only: a többi szakasz, data-notitle: a modul saját címe, data-hide: felsorolt részek)
TEXTS = """() => { const never = [...document.querySelectorAll('.mod[data-only] section[hidden], .mod[data-notitle] > header'), ...[...document.querySelectorAll('.mod[data-hide]')].flatMap(m => [...m.querySelectorAll(m.dataset.hide)])], out = [];
  const w = document.createTreeWalker(document.body, 5); let n;
  while ((n = w.nextNode())) {
    if (never.some(x => x.contains(n))) continue;
    if (n.nodeType === 3) { const p = n.parentElement; if (!p || p.closest('script,style,noscript,textarea,#gfLangBtn')) continue; const t = n.nodeValue.replace(/\\s+/g, ' ').trim(); if (t) out.push(t); }
    else if (n.id !== 'gfLangBtn') for (const k of ['aria-label', 'title', 'placeholder', 'alt']) { const v = n.getAttribute(k); if (v) out.push('@' + v); }
  } return out; }"""
CLICK = """async i => { const b = [...document.querySelectorAll('main button')][i];
  if (!b || b.disabled || !b.getClientRects().length || b.matches('.gf-cam') || /PNG|SVG|CSV|Fullscreen|Full screen/i.test(b.textContent + b.title + (b.getAttribute('aria-label') || ''))) return null;
  b.click(); for (let k = 0; k < 4; k++) await new Promise(r => requestAnimationFrame(r)); return (""" + TEXTS + """)(); }"""
# A nevek mindkét nyelven így állnak: személy, hivatal, ország, város, alállomás, erőmű (az erőműveké a nyilvántartásból)
NAMES = ("Szőke Sándor", "Országos Vízügyi Főigazgatóság", "Türkiye", "Bełchatów")


class Watch:
    """Egy lap; a hiányzó fájlokat, külső kéréseket és hibákat gyűjti."""
    def __init__(self, browser, base, path, width=1440, saved=None, js=True):
        self.ctx = browser.new_context(viewport={"width": width, "height": 900 if width > 700 else 844}, reduced_motion="reduce", java_script_enabled=js)
        self.page, self.bad, self.asked, self.base, self.known, self.away = self.ctx.new_page(), [], [], base, set(), []
        self.page.on("pageerror", lambda e: self.bad.append("JS: " + str(e)[:160]))
        self.page.on("response", lambda r: self.bad.append("%d %s" % (r.status, r.url)) if r.status >= 400 else None)
        self.page.on("request", lambda r: self.asked.append(r.url))
        self.page.route("**/*", lambda r: r.continue_() if r.request.url.startswith((base, "data:", "blob:")) else (self.bad.append("külső: " + r.request.url), r.abort()))
        if saved:
            self.page.add_init_script("if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', '1'); localStorage.setItem('gf-lang', '%s'); }" % saved)
        self.page.goto(base + path, wait_until="load")

    def switch(self):
        self.page.locator("#gfLangBtn").click()

    def buttons(self):
        """Minden látható gombot végignyom (a képmentést és a letöltést nem), és közben gyűjti a szövegeket: a lépések, választók feliratai is sorra kerülnek."""
        p, seen = self.page, set()
        for i in range(p.locator("main button").count()):
            home, text = p.url, set()
            try:
                text = set(p.evaluate(CLICK, i) or [])
            except Error as e:                                           # a gomb másik lapra vitt (egy kiesés neve az erőmű lapjára): ez rendben van, a próba visszajön
                if "context was destroyed" not in str(e): raise
            if p.url.split("#")[0].split("?")[0] != home.split("#")[0].split("?")[0]:
                p.wait_for_load_state("load"); self.away.append(p.url); p.goto(home, wait_until="load"); self.all(); continue
            for _ in range(12):                                          # az utólag rajzolt rész később készül el, és a szótár a következő képkockán fordítja
                if not any(HUNGARIAN.search(t) for t in text - seen - self.known): break
                p.wait_for_timeout(250); text = set(p.evaluate(TEXTS))
            self.known |= text
            seen |= text
        return seen

    def everything(self):
        """Minden lenyíló részt kinyit: az is letöltődik, ami csak ekkor kell."""
        p = self.page; n = p.evaluate("() => { const l = document.querySelectorAll('main details'); l.forEach(d => { d.open = true; }); return l.length; }"); p.wait_for_timeout(300)
        return n

    def all(self):
        """Végiggörget (a modulok csak ekkor töltődnek), és megvárja, amíg a szöveg nem változik."""
        p = self.page
        for _ in range(2):                                   # másodszorra az is sorra kerül, ami az elsőnél még nem volt kint
            p.evaluate("scrollTo({top: 0, behavior: 'instant'})")
            for _ in range(80):
                y, end = p.evaluate("() => { scrollBy({top: 700, behavior: 'instant'}); return [scrollY, document.documentElement.scrollHeight - innerHeight]; }"); p.wait_for_timeout(90)
                if y >= end - 2:
                    break
            p.wait_for_load_state("networkidle")
        last, same = None, 0
        for _ in range(40):
            now = p.evaluate(TEXTS); same = same + 1 if now == last else 0; last = now
            if same >= 3:
                break
            p.wait_for_timeout(300)
        return last


def compare(task):
    """Egy oldal négy úton. Visszaad: [(jó, üzenet)]."""
    base, name = task
    out, seen = [], {}
    ok = lambda c, m: out.append((bool(c), m))
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for key, folder, click in WAY:
            w = Watch(browser, base, "/" + folder + name + "?demo"); p = w.page
            if click:
                p.evaluate("window.__marad = 1"); w.switch()
            text = w.all()
            if click:
                ok(p.evaluate("window.__marad") == 1, "%s %s: a váltás nem tölti újra a lapot" % (name, key))
            lang = "en" if key.endswith("en") else "hu"
            path = p.evaluate("location.pathname"); seen[key] = (collections.Counter(text), p.title(), p.evaluate("document.documentElement.lang"))
            ok(path == "/" + ("en/" if lang == "en" else "") + name and seen[key][2] == lang and "lang=" not in p.url, "%s %s: a cím és a lap nyelve (%s)" % (name, key, p.url[len(base):]))
            ok(not w.bad, "%s %s: nincs hiányzó fájl, külső kérés és hiba %s" % (name, key, w.bad[:4]))
            wrong = [u for u in w.asked if "/en/" in u and not re.search(r"/en/([\w-]+\.html)?(\?|$)", u)]
            ok(not wrong, "%s %s: az /en/ alatt csak lap van, adat és szkript nem %s" % (name, key, wrong[:3]))
            ok(p.evaluate("document.documentElement.scrollWidth - innerWidth") <= 0, "%s %s: nincs vízszintes túlcsordulás" % (name, key))
            if key == "en":
                tabs = w.everything(); full = set(w.all()) | w.buttons()
                ok(all("/en/" in u for u in w.away), "%s: a másik lapra vivő gombok az angol lapra visznek %s" % (name, w.away[:3]))
                ok(not w.bad and not [u for u in w.asked if "/en/" in u and not re.search(r"/en/([\w-]+\.html)?(\?|$)", u)], "%s: %d lenyíló és minden gomb végignyomva, hiba nélkül %s" % (name, tabs, w.bad[:4]))
            w.ctx.close()
        for a, b in (("en", "hu→en"), ("hu", "en→hu")):
            d = [list((seen[x][0] - seen[y][0]).items())[:5] for x, y in ((a, b), (b, a))]
            ok(not d[0] and not d[1] and seen[a][1] == seen[b][1], "%s: megnyitva (%s) és átváltva (%s) ugyanaz látszik %s" % (name, a, b, d))
        plants = [x for f in ("plants-eu.json", "plants3.json", "plants.json") for x in json.loads((ROOT / f).read_text(encoding="utf-8"))["plants"]]
        own = sorted({x["name"] for x in plants if x.get("name")} | set(NAMES) | CITIES, key=len, reverse=True)
        own += re.findall(r"@(\S.*?) substation · ", "\n".join(full))
        own = sorted(set(own) | data_names(), key=len, reverse=True)      # az adatfájlok nevei (vezeték, alállomás, cég, jelentett egység) az E54 óta nyitva látszanak
        left = [t for t in seen["en"][0] if HUNGARIAN.search(functools.reduce(lambda s, n: s.replace(n, ""), own, t))]
        ok(not left, "%s: a neveken kívül nincs magyar szöveg az angol lapon %s" % (name, left[:6]))
        left = [t for t in full if HUNGARIAN.search(functools.reduce(lambda s, n: s.replace(n, ""), own, t))]
        ok(not left, "%s: a fülek és lenyíló részek mögött sincs magyar szöveg %s" % (name, left[:6]))
        browser.close()
    return out


CITIES = {"Kecskemét", "Székesfehérvár", "Nyíregyháza", "Pécs", "Győr", "Kaposvár",
          # a gáztérkép települései és létesítményei (a mellettük álló köznév angol: „Báta compressor station”)
          "Csanádpalota", "Mosonmagyaróvár", "Drávaszerdahely", "Balassagyarmat", "Beregdaróc", "Báta", "Városföld", "Hajdúszoboszló", "Seszták Imre", "Magyar Földgáztároló Zrt.", "Schönkirchen", "Veľké Kapušany", "Jablonov nad Turňou"}


def data_names():
    """A mintaadat és a magyar erőmű-nyilvántartás (egységek, üzemeltetők) nagybetűvel kezdődő, rövid nevei; mondat és felirat nem számít névnek (a névben nincs kettőspont, és nem ponttal zárul, csak rövidítéssel)."""
    out = {"Mátra", "Kelenföld", "Oroszlány", "Aszálymonitoring", "José María de Oriol", "Sajószöged", "Litér",
           # a korlátozó hálózati elemek végpontjai és a magyar erőmű-nyilvántartás hatósága, egységjele
           "Göd", "Gönyű", "Sándorfalva", "Sajóivánka", "Martonvásár", "MÁ2", "Heves Vármegyei Kormányhivatal", "Ajkai Hőerőmű", "Bakonyi Bioerőmű", "Bakonyi Gázturbinás Erőmű"}
    def walk(v):
        if isinstance(v, dict):
            for x in v.values(): walk(x)
        elif isinstance(v, list):
            for x in v: walk(x)
        elif isinstance(v, str) and 2 < len(v) <= 60 and v[0].isupper() and HUNGARIAN.search(v) and ":" not in v and not re.search(r"[a-záéíóöőúüű]{4}\.$", v):
            out.add(v)
    for f in [*ROOT.glob("demo-*.json"), *ROOT.glob("demo-hist/**/*.json"), *ROOT.glob("assets/*grid*.json"), *ROOT.glob("grid*.json"), ROOT / "plants3.json"]:
        walk(json.loads(f.read_text(encoding="utf-8")))
    # a gázhálózat hely-, vezeték- és cégnevei; a bennük lévő magyar köznév („gázvezeték”, „Magreb–Európa”) nem része a névnek, azt az angol lap lefordítja
    for f in ("gfgasnet.js", "gfgassites.js"):
        for s in re.findall(r'"((?:[^"\\]|\\.)*)"', (ROOT / "assets" / f).read_text(encoding="utf-8")):
            s = re.sub(r" gázvezeték$", "", s)
            if len(s) <= 60 and HUNGARIAN.search(s) and "Európa" not in s:
                out.add(s)
    return out


def addresses(base):
    out = []
    ok = lambda c, m: out.append((bool(c), m))
    at = lambda w: w.page.url[len(base):]
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        # váltás oda-vissza: szűrő és horgony marad, az előzmények nem nőnek, a választás megmarad a következő lapon is
        w = Watch(b, base, "/piac.html?demo&valami=1#europa"); p = w.page; p.wait_for_selector("#gfLangBtn"); n = p.evaluate("history.length"); w.switch()
        icons = p.evaluate("""() => Promise.all([...document.querySelectorAll('link[rel~="icon"],link[rel="apple-touch-icon"]')].map(l => fetch(l.href).then(r => r.status)))""")
        ok(bool(icons) and set(icons) == {200}, "nyelvváltás után a lapfül ikonja is létező címre mutat (%s)" % icons)
        ok(at(w) == "/en/piac.html?demo&valami=1#europa" and p.evaluate("history.length") == n, "váltás angolra: a szűrő és a horgony marad (%s)" % at(w))
        btn = p.locator("#gfLangBtn"); ok(btn.inner_text() == "HU" and btn.get_attribute("lang") == "hu" and btn.get_attribute("aria-label") == "HU – Váltás magyar nyelvre", "a gomb a másik nyelven szól")
        w.switch(); ok(at(w) == "/piac.html?demo&valami=1#europa" and btn.get_attribute("lang") == "en", "vissza magyarra (%s)" % at(w))
        w.switch(); p.goto(base + "/adatok.html?demo"); p.wait_for_function("location.pathname === '/en/adatok.html'"); ok(p.locator("h1").inner_text() == H1["adatok.html"], "a megjegyzett angol a következő lapon is érvényes")
        w.ctx.close()
        # régi hivatkozás és ellentmondó kérés
        for path, saved, want, h1 in (("/index.html?demo&lang=en", None, "/en/index.html?demo", "Europe now"), ("/?demo&lang=en", None, "/en/?demo", "Europe now"), ("/en/?demo", "hu", "/en/?demo", "Europe now"),
                                      ("/en/index.html?demo&lang=hu", None, "/index.html?demo", "Európa most"), ("/index.html?demo", "en", "/en/index.html?demo", "Europe now"),
                                      ("/en/index.html?demo#gaz", None, "/en/magyar-foldgaz.html?demo#gaz", "Where does it come from, and how much is stored?")):
            w = Watch(b, base, path, saved=saved); w.page.wait_for_function("t => document.querySelector('h1').innerText === t", arg=h1); w.page.wait_for_timeout(400)
            ok(at(w) == want and not w.bad, "%s%s → %s %s" % (path, " (megjegyezve: %s)" % saved if saved else "", at(w), w.bad[:3])); w.ctx.close()
        # a kért magyar újratöltés után is magyar marad, akkor is, ha az angol volt megjegyezve
        w = Watch(b, base, "/en/piac.html?demo&lang=hu", saved="en"); w.page.wait_for_function("location.pathname === '/piac.html'"); w.page.reload(); w.page.wait_for_timeout(600)
        ok(at(w) == "/piac.html?demo" and w.page.evaluate("document.documentElement.lang") == "hu", "a kért magyar újratöltve is magyar (%s)" % at(w)); w.ctx.close()
        # hivatkozások: főoldal, önálló elemzés, módszertan, vissza
        w = Watch(b, base, "/en/elemzesek.html?demo"); p = w.page
        p.locator('header a.mt[href^="piac.html"]').click(); p.wait_for_url("**/piac.html*"); p.wait_for_load_state("load"); ok(at(w) == "/en/piac.html?demo", "menüpont: az angol címen marad (%s)" % at(w))
        p.goto(base + "/en/elemzesek.html?demo"); w.all(); link = p.locator('.ea a[href*="arak-europaban"]').first; link.evaluate("e => { for (let d = e.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; e.scrollIntoView({block: 'center'}); }"); link.click()
        p.wait_for_url("**/adatelemzesek/arak-europaban.html*"); p.wait_for_function("document.documentElement.lang === 'en'")
        ok("/en/" not in p.url and "lang=en" in p.url, "önálló elemzés: a gyökérből, angolul (%s)" % at(w))
        p.locator('a.an-back:visible').first.click(); p.wait_for_function("location.pathname === '/en/magyar-elemzesek.html'", timeout=8000); ok(p.locator("h1").inner_text() == H1["magyar-elemzesek.html"], "vissza az angol Magyar elemzések lapra")
        # az oldalon belüli olvasó ugyanazt az elemzést angolul nyitja
        w.all(); p.locator('#elemzesek .mod a[href*="adatelemzesek/"]:visible').first.click(); p.wait_for_selector("#anReader:not([hidden])"); p.wait_for_timeout(800); text = p.locator("#anReader").inner_text()
        ok(p.url.startswith(base + "/en/magyar-elemzesek.html") and len(text) > 600 and not HUNGARIAN.search(re.sub("Szőke Sándor|Türkiye", "", text)) and not w.bad, "az oldalon belüli olvasó angol (%d betű) %s %s" % (len(text), w.bad[:3], [x for x in text.split("\n") if HUNGARIAN.search(x)][:4]))
        # szkript által kitett, a gyökérhez viszonyított hivatkozás
        p.goto(base + "/en/tudasbazis.html?demo"); p.evaluate("() => { const a = document.createElement('a'); a.id = 'proba'; a.href = 'modszertan.html'; a.textContent = 'próba'; document.querySelector('main').prepend(a); }")
        p.locator("#proba").focus(); href = p.locator("#proba").get_attribute("href"); ok(href == base + "/modszertan.html?demo&lang=en", "a módszertan hivatkozása: %s" % href)
        p.locator("#proba").click(); p.wait_for_function("location.pathname === '/en/adatok.html'"); p.wait_for_timeout(600)
        ok(re.fullmatch(r"/en/adatok\.html\?demo\b.*#modszertan", at(w)) and "lang=" not in at(w) and p.locator("h1").first.inner_text() == H1["adatok.html"] and not w.bad, "a módszertan az angol Adatok lapon nyílik (%s) %s" % (at(w), w.bad[:3]))
        w.ctx.close()
        # JavaScript nélkül
        w = Watch(b, base, "/en/piac.html", js=False); p = w.page
        ok(p.locator("h1").inner_text() == H1["piac.html"] and p.locator("nav.nsnav a").count() == len(PAGES) - 1 and p.locator('a[hreflang="hu"]').get_attribute("href") == "../piac.html", "JavaScript nélkül: angol cím, menü, magyar hivatkozás")
        p.locator('nav.nsnav a[href="orszagok.html"]').click(); p.wait_for_load_state("load"); ok(at(w) == "/en/orszagok.html" and not w.bad, "JavaScript nélkül is az angol lapok között marad %s" % w.bad[:3]); w.ctx.close()
        b.close()
    return out


def preview(_):
    """Az /uj/ előnézet a közzétételi szkripttel: az adat a főoldal mappájából jön, nyelvváltás után is."""
    out = []
    ok = lambda c, m: out.append((bool(c), m))
    with tempfile.TemporaryDirectory() as tmp:
        dist = pathlib.Path(tmp)
        for f in ROOT.glob("demo-*.json"):
            text = f.read_text(encoding="utf-8")
            (dist / {"installed.json": "installed-hu.json", "jao-core.json": "jao_core.json"}.get(f.name[5:], f.name[5:])).write_text(re.sub(r'"demo":\s*true', '"demo":false', text), encoding="utf-8")
        (dist / "potlas.json").write_text('{"schema": 1, "demo": false, "hourly_ts": [], "zones": {}}', encoding="utf-8")      # a gyűjtő ezt is a főoldal mappájába írja
        (dist / "index.html").write_text("<!doctype html><title>most</title>", encoding="utf-8")
        build_preview.build(ROOT, dist, "0" * 40)

        class Quiet(http.server.SimpleHTTPRequestHandler):
            def log_message(self, *a):
                pass

        class Server(http.server.ThreadingHTTPServer):
            def handle_error(self, request, client_address):      # a bezárt lap félbehagyott letöltése nem hiba
                pass
        server = Server(("127.0.0.1", 0), functools.partial(Quiet, directory=str(dist)))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        base = "http://127.0.0.1:%d" % server.server_address[1]
        with sync_playwright() as pw:
            b = pw.chromium.launch()
            for name, start in (("piac.html", "/uj/"), ("piac.html", "/uj/en/"), ("magyar-eromuvek.html", "/uj/"), ("eromuvek.html", "/uj/")):
                w = Watch(b, base, start + name); p = w.page; p.wait_for_selector("#gfLangBtn"); w.switch(); w.all()
                to = "/uj/en/" if start == "/uj/" else "/uj/"
                ok(p.url.split("?")[0] == base + to + name, "előnézet: %s → %s" % (start + name, p.url[len(base):]))
                data = [u for u in w.asked if re.search(r"/(data|engineer|europe|countries|history|potlas)\.json", u)]
                # az Erőművek oldal listája a lappal együtt jön; élő adatot csak a kiválasztott erőműhöz kér
                ok((data or name == "eromuvek.html") and not [u for u in data if "/uj/" in u], "előnézet %s: az adat a főoldalról jön %s" % (start + name, [u for u in data if "/uj/" in u][:3]))
                # ami a mintában nincs meg, az a főoldalon hiányzik; az előnézetben semmi nem hiányozhat
                lost = [x for x in w.bad if "/uj/" in x or not x.startswith("404 ")]
                ok(not lost, "előnézet %s: nincs hiányzó fájl és hiba %s" % (start + name, lost[:4])); w.ctx.close()
            b.close()
        server.shutdown()
    return out


def main():
    fail, count = [], 0
    with serve() as base, concurrent.futures.ProcessPoolExecutor(max_workers=int(os.environ.get("ANGOL_J", "3"))) as pool:
        only = sys.argv[1:]
        jobs = [pool.submit(compare, (base, n)) for n in PAGES if not only or n[:-5] in only]
        jobs += [pool.submit(f, base) for f in (addresses, preview) if not only or f.__name__ in only]
        for job in jobs:
            for good, msg in job.result():
                count += 1
                if not good:
                    fail.append(msg); print("  HIBA " + msg, flush=True)
    print("%d ellenőrzés, %d hiba" % (count, len(fail)))
    return 1 if fail or not count else 0


if __name__ == "__main__":
    sys.exit(main())
