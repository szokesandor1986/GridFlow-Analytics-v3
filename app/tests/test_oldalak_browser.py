"""A többoldalas váz (E02) böngészőben, demó adattal:
  - a régi, egyoldalas hivatkozások és a modulfájlok tényleg a megfelelő oldal megfelelő szakaszára visznek,
  - oldalhossz (koncepció, 2. fejezet), vízszintes túlcsordulás 1440, 390 és 320 px-en, oldalhiba és 404 egyik oldalon sincs,
  - az Országok oldal országlistája, telefonos menü; a nyelv és a demó oldalváltáskor megmarad; erőmű megnyitása másik oldalról.
A határok nem emelhetők. Amelyik oldal átdolgozása későbbi csomag dolga, az a PENDING listában van, a mostani hosszával: annál hosszabb
nem lehet, és ha már teljesíti a határt, a teszt jelzi, hogy a kivétel törlendő.
Futtatás:  python -I tests/test_oldalak_browser.py   (Playwright nélkül kihagyja magát; négy folyamatban, kb. 1 perc)"""
import concurrent.futures
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_menu_browser import serve                                          # noqa: E402  (Playwright nélkül itt lép ki)
from playwright.sync_api import sync_playwright                              # noqa: E402

# Asztali határ képernyőben (1440×900, zárt lenyílókkal). A koncepció a főoldalra 4, az ország- és technológiaoldalra 6 képernyőt ad.
# A többi oldalon a tulajdonos 2026-12-31-i döntése érvényes (docs/34, 2. fejezet): ami a régi oldalon nyitva látszott, nyitva marad, akkor is, ha
# az oldal ettől hosszabb. A főoldal fél képernyővel hosszabb lett: a térkép alatti három előnézet a tulajdonos kérése (E55). Itt a szám a mért hossz felfelé kerekítve: arra való, hogy az oldal ne nőjön tovább észrevétlenül; ha új téma kerül rá, az saját oldalt kap.
# E61: ami két helyen szerepelt, egy helyre került, ezért három oldal hosszabb lett (földgáz Európában, kiegyenlítő energia, nettó terhelés), öt magyar oldal pedig rövidebb: mindkét irányban a mért hossz a határ.
# E65: a kezdőlapra a tulajdonos kérésére került a megtermelt villamos energia (24 óra számokban, időszakok forrásonként, változás 2017 óta): három képernyővel hosszabb.
# E62: a magyar évek oldalára visszakerült a magyar havi átlagár és a negatív árú órák ábrája (az élő oldalon nyitva látszott).
LIMIT = {"index.html": 7.5, "orszagok.html": 6, "technologia.html": 6, "egynap.html": 4, "eromuvek.html": 6, "gaz.html": 10, "gaz-halozat.html": 3, "magyar-elemzesek.html": 4, "elemzesek.html": 8, "adatok.html": 3,
         "magyarorszag.html": 8, "magyar-halozat.html": 10, "magyar-idojaras.html": 11, "magyar-aszaly.html": 11, "magyar-evek.html": 10, "magyar-piac.html": 7, "magyar-eromuvek.html": 10, "magyar-foldgaz.html": 11,
         "stabilitas.html": 15, "frekvencia.html": 6, "kiegyenlites.html": 12, "rampak.html": 7, "tarolas.html": 6, "piac.html": 10, "tudasbazis.html": 6, "egyensuly.html": 10, "kerdesek.html": 6, "orszagok-tablazat.html": 3,
         "magyar-rendszerallapot.html": 8, "magyar-kiesesek.html": 3, "adattar.html": 3}
# oldal: (mostani asztali hossz felfelé kerekítve, melyik csomag dolgozza át) – 2026-12-25-i mérés
PENDING = {}

# régi hivatkozás -> (oldal, szakasz); az index.html után álló horgonyok, illetve a közvetlenül megnyitott modulfájlok
OLD_LINKS = {
    "#most": "magyarorszag.html#most", "#rendszerallapot": "magyarorszag.html#most", "#nowMapBox": "magyarorszag.html#nowMapBox",
    "#halozat": "magyar-halozat.html#halozat", "#outHost": "magyar-kiesesek.html#outHost", "magyarorszag.html#pNetAll": "magyar-rendszerallapot.html#reszletes", "#aszaly": "magyar-aszaly.html#aszaly", "magyarorszag.html#idojaras": "magyar-idojaras.html#idojaras", "#gaz": "magyar-foldgaz.html#gaz", "magyarorszag.html#gaz": "magyar-foldgaz.html#gaz",
    "#eromuvek": "magyar-eromuvek.html#eromuvek", "eromuvek.html#eromuvek": "magyar-eromuvek.html#eromuvek", "piac.html#magyar-nap": "magyarorszag.html#nowMotion", "#tabPiacHu": "magyar-piac.html#magyar-piac", "#engHead": "technologia.html#engHead", "#terkepek": "piac.html#piac", "#tabPiacEu": "piac.html#europa",
    "#forgotomeg": "stabilitas.html#forgotomeg", "#elemzesek": "magyar-elemzesek.html#elemzesek", "elemzesek.html#elemzesek": "magyar-elemzesek.html#elemzesek", "modul-elemzesek.html": "magyar-elemzesek.html#elemzesek", "#magyarazo": "egyensuly.html#magyarazo", "tudasbazis.html#x_wind": "egyensuly.html#x_wind", "eromuvek.html#katalogus": "tudasbazis.html#katalogus",
    "#historikus": "adattar.html#adattar", "adatok.html#adattar": "adattar.html#adattar", "historikus.html": "adattar.html#adattar", "#modszertan": "adatok.html#modszertan",
    "foldgaz.html": "magyar-foldgaz.html#gaz", "hatarok.html": "magyar-halozat.html#hatarok", "stresszradar.html": "kiegyenlites.html#kiegyenlites", "elemzesek.html#akku": "tarolas.html#akku", "elemzesek.html#kerdes-tarozo": "tarolas.html#kerdes-tarozo", "#nowBattery": "tarolas.html#nowBattery", "rolunk.html": "adatok.html#rolunk",
}
SIZES = ((1440, 900), (390, 844), (320, 700))


def watch(page):
    errors = []
    page.on("pageerror", lambda e: errors.append("oldalhiba: " + str(e)[:200]))
    page.on("console", lambda m: errors.append("konzol: " + m.text[:200]) if m.type == "error" else None)
    page.on("response", lambda r: errors.append("%d %s" % (r.status, r.url)) if r.status >= 400 else None)
    return errors


def settle(page, tries=40):
    """Addig vár, amíg a lap magassága kétszer egymás után változatlan (a lusta modulok és ábrák kirajzolódtak)."""
    last, calm = -1, 0
    for _ in range(tries):
        now = page.evaluate("document.documentElement.scrollHeight")
        calm = calm + 1 if now == last else 0
        if calm >= 3:
            return
        last = now
        page.wait_for_timeout(250)


def measure(args):
    """Egy oldal egy méretben: végiggörgetés után a hossz (képernyő), a túlcsordulás és a hibák."""
    base, name, w, h = args
    with sync_playwright() as p:
        b = p.chromium.launch()
        page = b.new_context(viewport={"width": w, "height": h}).new_page()
        errors = watch(page)
        page.goto("%s/%s?demo&lang=%s" % (base, name, "en" if w == 390 else "hu"), wait_until="load")
        for _ in range(2):
            page.evaluate("""async () => { const step = innerHeight; for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
                scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); } }""")
            settle(page)
        out = page.evaluate("() => ({ height: document.documentElement.scrollHeight, wide: document.documentElement.scrollWidth - innerWidth, h1: document.querySelectorAll('h1').length,"
                            " empty: [...document.querySelectorAll('main .mod[data-src]')].filter(m => !m.closest('details:not([open])') && !m.parentElement.closest('.mod [hidden]') && m.getBoundingClientRect().height < 60).map(m => m.dataset.src) })")
        # (a modulba ágyazott modult a külső data-only szándékosan rejtheti: az nem hiba)
        b.close()
    return name, w, dict(out, screens=out["height"] / h, errors=errors)


def links(args):
    base, items = args
    out = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        for old, want in items:
            page = b.new_context(viewport={"width": 1280, "height": 900}).new_page()
            errors = watch(page)
            page.goto(base + "/" + ("index.html?demo" + old if old[0] == "#" else old.split("#")[0] + "?demo" + old[len(old.split("#")[0]):]), wait_until="load")
            page.wait_for_timeout(700)
            settle(page)
            got = page.evaluate("() => { const id = decodeURIComponent(location.hash.slice(1)), el = document.getElementById(id), head = document.querySelector('header.site').getBoundingClientRect().bottom;"
                                " return { at: location.pathname.split('/').pop() + location.hash, demo: location.search.includes('demo'), off: el ? Math.round(el.getBoundingClientRect().top - head) : null,"
                                " end: innerHeight + scrollY >= document.documentElement.scrollHeight - 2 }; }")
            out.append((old, want, got, errors))
            page.close()
        b.close()
    return out


def behaviour(base):
    out = []
    ok = lambda c, m: out.append((bool(c), m))
    with sync_playwright() as p:
        b = p.chromium.launch()
        page = b.new_context(viewport={"width": 1440, "height": 900}).new_page()
        page.goto(base + "/index.html?demo", wait_until="load")
        # Országok oldal: minden ország ott van a listában, a hiányzó adat jelölve; a menüben nincs lista, csak a második sor és az oldal (E55, tulajdonosi döntés)
        ok(page.locator("header.site .cm, header.site select, header.site input").count() == 0, "a menüben nincs országlista és szűrő")
        page.click("#tpNav a:has-text('Országok')"); page.wait_for_url("**/orszagok.html*"); page.wait_for_selector("#gfCountries .none small"); page.wait_for_selector("#orszaglapok[data-ready]")
        rows = page.evaluate("[...document.querySelectorAll('#gfCountries li')].map(l => [l.querySelector('span').textContent, (l.querySelector('small') || {}).textContent || '', !!l.querySelector('a')])")
        ok(len(rows) == 40 and [r[0] for r in rows] == sorted((r[0] for r in rows), key=lambda x: x.translate(str.maketrans("áéíóöőúüűÁÉÍÓÖŐÚÜŰ", "aeiooouuuAEIOOOUUU"))) and page.locator("#gfCountries li:visible").count() == 40, "az Országok oldalon mind a 40 ország kattintás nélkül látszik, betűrendben (%d)" % len(rows))
        ok([r[0] for r in rows if r[1] == "nincs adat"] == ["Belarusz", "Izland", "Málta", "Törökország"] and all(r[2] != (r[1] == "nincs adat") for r in rows) and ["Szerbia", "nincs ár", True] in rows, "a hiányzó adat ki van írva: %s" % [r for r in rows if r[1]])
        country = lambda name: page.click("#gfCountries a:has-text('%s')" % name)
        ok(page.locator("#orszaglapok .cx-pick input:visible").count() == 1 and page.locator("main .cx-pick, main select:visible").count() == 1, "az országoldalon egyetlen országválasztó van, és látszik")
        country("Franciaország"); page.wait_for_function("document.querySelector('#h-orszaglapok').textContent.startsWith('Franciaország')")
        ok("orszag=FR" in page.url and "demo" in page.url and page.locator("#gfCountries [aria-current]").inner_text().startswith("Franciaország"), "az országra kattintva az ország nyílik, a listában is az a kijelölt (%s)" % page.url)
        country("Magyarország"); page.wait_for_url("**/magyarorszag.html*")
        ok("demo" in page.url, "Magyarország az országlistából is a saját oldalát nyitja, a demó jelző megmarad (%s)" % page.url)
        # a Magyarország oldal alján minden magyar oldal ott van, egy-egy kérdéssel (E53)
        cards = page.locator("#magyar-oldalak a"); hrefs = {h.split("?")[0].split("#")[0].split("/")[-1] for h in cards.evaluate_all("l => l.map(a => a.getAttribute('href'))")}
        ok(cards.count() == 15 and {"tarolas.html", "magyar-rendszerallapot.html", "magyar-kiesesek.html", "magyar-eromuvek.html", "magyar-piac.html", "magyar-halozat.html", "magyar-idojaras.html", "magyar-aszaly.html", "magyar-evek.html", "kiegyenlites.html", "rampak.html", "magyar-foldgaz.html", "magyar-elemzesek.html"} <= hrefs, "a Magyarország oldal minden magyar oldalra elvisz (%d, %s)" % (cards.count(), sorted(hrefs)))
        # nyelv: oldalváltás után is angol, és a váz fordítása oda-vissza megy
        page.click("#gfLangBtn"); page.wait_for_timeout(300)
        page.click(".ft-nav a[href='adatok.html']"); page.wait_for_url("**/adatok.html*"); page.wait_for_load_state("load"); page.wait_for_timeout(400)
        ok(page.locator(".pg-head h1").inner_text() == "Where does it come from, and how accurate is it?" and page.title().startswith("Data – "), "a nyelv oldalváltáskor megmarad: cím és kérdés angolul")
        page.click("#gfLangBtn"); page.wait_for_timeout(300)
        ok(page.locator(".pg-head h1").inner_text() == "Honnan van, és mennyire pontos?" and page.title().startswith("Adatok – "), "visszaváltva magyar")
        # angol nyelv, lassan érkező nyelvi szkript: ami előtte elkészült (gyors adat), az sem maradhat magyarul
        late = b.new_context(viewport={"width": 1440, "height": 900}).new_page()
        late.route("**/gfi18n.js*", lambda r: (time.sleep(1.5), r.continue_()))
        late.goto(base + "/index.html?demo&lang=en", wait_until="load"); late.wait_for_selector("#euMap[data-ready]"); late.wait_for_timeout(300)
        ok(late.locator("h1").inner_text() == "Europe now" and "Generation" in late.locator("#rsHost").inner_text(), "késve érkező nyelvi szkript után is angol a főoldal")
        late.goto(base + "/piac.html?demo&lang=en", wait_until="load")
        late.locator("#pmSrc").scroll_into_view_if_needed(timeout=8000); late.wait_for_timeout(600)
        ok("hourly prices" in late.locator("#pmSrc").inner_text(), "késve érkező nyelvi szkript után is angol az ártérkép forrássora")
        late.close()
        # hivatkozás olyan dobozra, amelyet a kód tesz ki, lassú adattal, és horgonyzó görgetés nélkül (ilyen a Safari): ami fölötte később megnő,
        # nem tolja el; de ha az olvasó közben görget, a lap nem rántja vissza
        off = "() => Math.round(document.getElementById('nowMapBox').getBoundingClientRect().top - document.querySelector('header.site').getBoundingClientRect().bottom)"
        for scrolled in (False, True):
            slow = b.new_context(viewport={"width": 1280, "height": 900}).new_page()
            slow.route("**/demo-data.json*", lambda r: (time.sleep(2), r.continue_()))
            slow.goto(base + "/magyarorszag.html?demo#nowMapBox", wait_until="load")
            slow.add_style_tag(content="*{overflow-anchor:none!important}")
            if scrolled:
                slow.mouse.move(600, 600); slow.mouse.wheel(0, 500); slow.wait_for_timeout(300)
            slow.evaluate("() => { const d = document.createElement('div'); d.style.height = '300px'; document.getElementById('nowHost').before(d); }")
            slow.wait_for_timeout(2500); settle(slow)
            at = slow.evaluate(off)
            ok(at < -5 or at > 120 if scrolled else -5 <= at <= 120, "a kódból készülő cél %s (%d px a fejléc alatt)" % ("az olvasó görgetése után nem ugrik vissza" if scrolled else "a helyén marad, ha fölötte nő a tartalom", at))
            slow.close()
        # erőmű megnyitása a másik oldalról
        page.goto(base + "/magyarorszag.html?demo", wait_until="load")
        plant = page.evaluate("async () => { const r = await GFPlants3.shared(); return r.P.plants.find(x => /Paks/.test(x.name)).id; }")
        page.evaluate("id => GFPage.openPlant(id)", plant); page.wait_for_url("**/magyar-eromuvek.html*", timeout=8000); settle(page)
        ok("p=" in page.url and "demo" in page.url and "Paks" in page.locator("#pvHost").inner_text(), "az erőmű a Magyar erőművek oldalon nyílik meg (%s)" % page.url.split("/")[-1])
        # lapon belüli hivatkozás másik oldalon lévő szakaszra
        page.goto(base + "/piac.html?demo", wait_until="load")
        page.evaluate("() => { const a = document.createElement('a'); a.href = '#gaz'; a.textContent = 'próba'; document.querySelector('main').prepend(a); a.click(); }")
        page.wait_for_url("**/magyar-foldgaz.html*#gaz", timeout=8000)
        ok(True, "a másik oldalon lévő szakaszra mutató horgony átvisz")
        for w in (390, 320):
            page = b.new_context(viewport={"width": w, "height": 700}).new_page()
            page.goto(base + "/index.html?demo", wait_until="load"); page.click("header.site .menu-toggle")
            tall = "l => l.filter(a => a.getBoundingClientRect().height >= 40).length"
            seen = [page.locator(q).evaluate_all(tall) for q in (".mm-top a", "header.site a.mt", "header.site .mx", "header.site .ma")]
            ok(seen == [2, 7, 7, 1], "%d px: a nyitott menü a két „most”, a hét téma a nyilával és az Adattár, legalább 40 px magasan (%s)" % (w, seen))
            page.goto(base + "/orszagok.html?demo", wait_until="load"); page.wait_for_selector("#gfCountries .none small", state="attached")
            before = page.locator("#gfCountries li:visible").count(); page.click("#gfCountries .cm-all"); every = page.locator("#gfCountries li:visible").count()
            ok(before == 0 and every == 40, "%d px: az országlista a „Minden ország” gombbal nyílik (%d, %d)" % (w, before, every))
        page = b.new_context(viewport={"width": 1440, "height": 900}, java_script_enabled=False).new_page()
        page.goto(base + "/piac.html", wait_until="load")
        ok(page.locator("nav.nsnav a").count() == 28 and page.locator("h1").is_visible(), "JavaScript nélkül is van cím és menü")
        b.close()
    return out


def main():
    fail, count = [], 0

    def check(ok, msg):
        nonlocal count
        count += 1
        print(("  ok   " if ok else "  HIBA ") + msg)
        if not ok:
            fail.append(msg)

    old = list(OLD_LINKS.items())
    with serve() as base, concurrent.futures.ProcessPoolExecutor(max_workers=4) as pool:
        # a leghosszabb oldalak indulnak elsőként, hogy a négy folyamat egyszerre végezzen
        jobs = [(base, name, w, h) for name in sorted(LIMIT, key=lambda n: -PENDING.get(n, (0,))[0]) for w, h in SIZES]
        sized = [pool.submit(measure, j) for j in jobs]
        linked = [pool.submit(links, (base, old[i::2])) for i in range(2)]
        acted = pool.submit(behaviour, base)
        size = {(n, w): r for n, w, r in (f.result() for f in sized)}
        landed = [row for f in linked for row in f.result()]
        acts = acted.result()

    print("[régi hivatkozások]")
    for link, want, got, errors in landed:
        near = got["off"] is not None and (-5 <= got["off"] <= 120 or got["end"])
        check(got["at"] == want and got["demo"] and near, "%s -> %s (%s)" % (link, want, json.dumps(got, ensure_ascii=False)))
        check(not errors, "%s: nincs hiba %s" % (link, errors[:2]))
    print("[hossz, túlcsordulás, hibák]")
    for name, limit in LIMIT.items():
        for w, _ in SIZES:
            r = size[name, w]
            check(r["wide"] <= 0, "%s %d px: nincs vízszintes túlcsordulás (%d)" % (name, w, r["wide"]))
            check(not r["errors"], "%s %d px: nincs oldalhiba és hiányzó fájl %s" % (name, w, r["errors"][:2]))
            check(r["h1"] == 1 and not r["empty"], "%s %d px: egy h1, minden modul betöltött (%d, %s)" % (name, w, r["h1"], r["empty"]))
        desk, phone = size[name, 1440]["screens"], size[name, 390]["screens"]
        check(phone <= 2 * desk, "%s: telefonon legfeljebb az asztali képernyőszám kétszerese (%.1f / %.1f)" % (name, phone, desk))
        if name not in PENDING:
            check(desk <= limit, "%s: %.1f képernyő (határ: %d)" % (name, desk, limit))
        elif desk <= limit:
            check(False, "VÁRATLANUL ZÖLD: %s már teljesíti a határt (%.1f / %d), vedd ki a PENDING listából" % (name, desk, limit))
        else:
            now, owner = PENDING[name]
            check(desk <= now, "%s: %.1f képernyő, a mostaninál (%.1f) nem hosszabb" % (name, desk, now))
            print("  ISMERT %s: %.1f képernyő, a határ %d; az átdolgozás a(z) %s csomag" % (name, desk, limit, owner))
    print("[menü, nyelv, átlépés másik oldalra]")
    for good, msg in acts:
        check(good, msg)
    print("\n%s" % ("MINDEN OK (%d ellenőrzés)" % count if not fail else "%d HIBA:\n  - " % len(fail) + "\n  - ".join(fail)))
    return 1 if fail else 0


if __name__ == "__main__":
    sys.exit(main())
