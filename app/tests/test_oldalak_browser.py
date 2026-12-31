"""A többoldalas váz (E02) böngészőben, demó adattal:
  - a régi, egyoldalas hivatkozások és a modulfájlok tényleg a megfelelő oldal megfelelő szakaszára visznek,
  - oldalhossz (koncepció, 2. fejezet), vízszintes túlcsordulás 1440, 390 és 320 px-en, oldalhiba és 404 egyik oldalon sincs,
  - menü: országlista a Rendszerkép paneljén, telefonos menü; a nyelv és a demó oldalváltáskor megmarad; erőmű megnyitása másik oldalról.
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

# Asztali határ képernyőben (1440×900, zárt lenyílókkal). A koncepció a főoldalra 4, az ország- és technológiaoldalra 6, Magyarországra 8
# képernyőt ad; a többi oldalra nincs száma, ezekre a legtágabb megadott határ (8) érvényes.
LIMIT = {"index.html": 4, "orszagok.html": 6, "magyarorszag.html": 8, "eromuvek.html": 6, "technologia.html": 6, "egynap.html": 4, "piac.html": 6, "stabilitas.html": 8, "magyar-eromuvek.html": 6, "magyar-piac.html": 8, "magyar-foldgaz.html": 6, "magyar-elemzesek.html": 6, "gaz.html": 5,
         "elemzesek.html": 8, "tudasbazis.html": 8, "adatok.html": 8}
# oldal: (mostani asztali hossz felfelé kerekítve, melyik csomag dolgozza át) – 2026-12-25-i mérés
PENDING = {}

# régi hivatkozás -> (oldal, szakasz); az index.html után álló horgonyok, illetve a közvetlenül megnyitott modulfájlok
OLD_LINKS = {
    "#most": "magyarorszag.html#most", "#rendszerallapot": "magyarorszag.html#most", "#nowMapBox": "magyarorszag.html#nowMapBox",
    "#halozat": "magyarorszag.html#halozat", "#outHost": "magyarorszag.html#outHost", "#aszaly": "magyarorszag.html#aszaly", "#gaz": "magyar-foldgaz.html#gaz", "magyarorszag.html#gaz": "magyar-foldgaz.html#gaz",
    "#eromuvek": "magyar-eromuvek.html#eromuvek", "eromuvek.html#eromuvek": "magyar-eromuvek.html#eromuvek", "piac.html#magyar-nap": "magyar-piac.html#magyar-nap", "#tabPiacHu": "magyar-piac.html#magyar-piac", "#engHead": "technologia.html#engHead", "#terkepek": "piac.html#piac", "#tabPiacEu": "piac.html#europa",
    "#forgotomeg": "stabilitas.html#forgotomeg", "#elemzesek": "magyar-elemzesek.html#elemzesek", "elemzesek.html#elemzesek": "magyar-elemzesek.html#elemzesek", "modul-elemzesek.html": "magyar-elemzesek.html#elemzesek", "#magyarazo": "tudasbazis.html#magyarazo",
    "#historikus": "adatok.html#adattar", "#modszertan": "adatok.html#modszertan",
    "foldgaz.html": "magyar-foldgaz.html#gaz", "hatarok.html": "magyar-piac.html#hatarok", "stresszradar.html": "stabilitas.html#kiegyenlites", "rolunk.html": "adatok.html#rolunk",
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
                            " empty: [...document.querySelectorAll('main .mod[data-src]')].filter(m => !m.closest('details:not([open]),[role=tabpanel][hidden]') && m.getBoundingClientRect().height < 60).map(m => m.dataset.src) })")
        # (a modulba ágyazott modult a külső data-only szándékosan rejtheti: az nem hiba)
        # a hossz a megnyitáskori állapoté; a többi fület (E11) egyenként megnyitja, és ott is ugyanazt várja: betöltött modul, túlcsordulás nélkül
        for tab in page.evaluate("[...document.querySelectorAll('.pg-tabs [role=tab][aria-selected=false]')].map(t => t.id)"):
            page.locator("#" + tab).click()
            for _ in range(60):
                empty = page.evaluate("""id => { const p = document.getElementById(document.getElementById(id).getAttribute('aria-controls')); if (p.hidden) return ['rejtve maradt: ' + id];
                    p.scrollIntoView(); return [...p.querySelectorAll('.mod[data-src]')].filter(m => !m.closest('details:not([open])') && !m.parentElement.closest('.mod [hidden]') && m.getBoundingClientRect().height < 60).map(m => m.dataset.src); }""", tab)
                if not empty:
                    break
                page.wait_for_timeout(200)
            page.wait_for_timeout(200)
            out["empty"] += empty
            out["wide"] = max(out["wide"], page.evaluate("document.documentElement.scrollWidth - innerWidth"))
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
        # Rendszerkép: a panelben minden ország ott van, a hiányzó adat jelölve; kereshető
        sub, toggle = page.locator("#gf-sub-rendszerkep"), page.locator("[aria-controls=gf-sub-rendszerkep]")
        country = lambda name: (toggle.click(), page.click(".cm-list a:has-text('%s')" % name))
        ok(not sub.is_visible() and page.locator(".cm-list li").count() == 0, "a panel zárva van, és az országlista adatait csak megnyitáskor kéri le")
        toggle.click(); page.wait_for_selector(".cm-list .none small"); page.mouse.move(1300, 880)
        rows = page.evaluate("[...document.querySelectorAll('.cm-list li')].map(l => [l.querySelector('span').textContent, (l.querySelector('small') || {}).textContent || '', !!l.querySelector('a')])")
        ok("/index.html" in page.url and sub.is_visible() and len(rows) == 40 and [r[0] for r in rows] == sorted((r[0] for r in rows), key=lambda x: x.translate(str.maketrans("áéíóöőúüűÁÉÍÓÖŐÚÜŰ", "aeiooouuuAEIOOOUUU"))), "a menüpontra kattintva mind a 40 ország látszik, betűrendben (%d)" % len(rows))
        ok([r[0] for r in rows if r[1] == "nincs adat"] == ["Belarusz", "Izland", "Málta", "Törökország"] and all(r[2] != (r[1] == "nincs adat") for r in rows) and ["Szerbia", "nincs ár", True] in rows, "a hiányzó adat ki van írva: %s" % [r for r in rows if r[1]])
        ok(page.locator(".cm-list li").evaluate_all("l => l.every(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth; })"), "a teljes lista görgetés nélkül a képernyőn van")
        shown = lambda: page.locator(".cm-list li:visible span").all_inner_texts()
        page.fill(".cm-find input", "osztrák"); none = page.locator(".cm-none").is_visible(); page.fill(".cm-find input", "AUSZTR"); hit = shown(); page.fill(".cm-find input", "nemet"); other = shown()
        ok(none and hit == ["Ausztria"] and other == ["Németország–Luxemburg"], "a kereső ékezet és nagybetű nélkül is talál, és kiírja, ha nincs találat (%s, %s)" % (hit, other))
        page.fill(".cm-find input", ""); page.keyboard.press("Escape"); ok(not sub.is_visible(), "Escape zárja")
        country("Franciaország"); page.wait_for_url("**/orszagok.html*"); page.wait_for_selector("#orszaglapok[data-ready]")
        ok("orszag=FR" in page.url and "demo" in page.url and page.locator("#h-orszaglapok").inner_text().startswith("Franciaország"), "az ország a saját oldalát nyitja (%s)" % page.url)
        country("Spanyolország"); page.mouse.move(1300, 850); page.wait_for_function("document.querySelector('#h-orszaglapok').textContent.startsWith('Spanyolország')")
        ok(not sub.is_visible(), "országváltás után a panel bezárul")
        toggle.click(); page.keyboard.press("ArrowDown"); page.focus(".cm-find input"); page.fill(".cm-find input", "portug"); page.keyboard.press("Enter"); page.wait_for_function("document.querySelector('#h-orszaglapok').textContent.startsWith('Portugália')")
        ok("orszag=PT" in page.url, "a keresőben az Enter az első találatot nyitja")
        country("Magyarország"); page.wait_for_url("**/magyarorszag.html*")
        ok("demo" in page.url, "Magyarország az országlistából is a saját oldalát nyitja, a demó jelző megmarad (%s)" % page.url)
        # a Magyarország oldal alján minden magyar oldal ott van, egy-egy kérdéssel (E53)
        cards = page.locator("#magyar-oldalak a"); hrefs = {h.split("?")[0].split("#")[0].split("/")[-1] for h in cards.evaluate_all("l => l.map(a => a.getAttribute('href'))")}
        ok(cards.count() == 12 and {"magyar-eromuvek.html", "magyar-piac.html", "stabilitas.html", "magyar-foldgaz.html", "magyar-elemzesek.html"} <= hrefs, "a Magyarország oldal minden magyar oldalra elvisz (%d, %s)" % (cards.count(), sorted(hrefs)))
        # nyelv: oldalváltás után is angol, és a váz fordítása oda-vissza megy
        page.click("#gfLangBtn"); page.wait_for_timeout(300)
        page.click("header.site a.mt >> nth=0"); page.click(".mm-foot a[href='adatok.html']"); page.wait_for_url("**/adatok.html*"); page.wait_for_load_state("load"); page.wait_for_timeout(400)
        ok(page.locator(".pg-head h1").inner_text() == "Where does it come from, and how accurate is it?" and page.title().startswith("Data – "), "a nyelv oldalváltáskor megmarad: cím és kérdés angolul")
        page.click("#gfLangBtn"); page.wait_for_timeout(300)
        ok(page.locator(".pg-head h1").inner_text() == "Honnan van, és mennyire pontos?" and page.title().startswith("Adatok – "), "visszaváltva magyar")
        # angol nyelv, lassan érkező nyelvi szkript: ami előtte elkészült (gyors adat), az sem maradhat magyarul
        late = b.new_context(viewport={"width": 1440, "height": 900}).new_page()
        late.route("**/gfi18n.js*", lambda r: (time.sleep(1.5), r.continue_()))
        late.goto(base + "/index.html?demo&lang=en", wait_until="load"); late.wait_for_selector("#euMap[data-ready]"); late.wait_for_timeout(300)
        ok(late.locator("h1").inner_text() == "Europe now" and "Generation" in late.locator("#euNums").inner_text(), "késve érkező nyelvi szkript után is angol a főoldal")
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
            seen = [page.locator(q).evaluate_all(tall) for q in ("header.site a.mt", ".mm-foot a")]
            ok(seen == [7, 6], "%d px: a nyitott menü a hét témát és a hat másodlagos pontot mutatja, legalább 40 px magasan (%s)" % (w, seen))
            page.wait_for_selector(".cm-list .none small", state="attached"); before = page.locator(".cm-list li:visible").count(); page.fill(".cm-find input", "szlov"); hit = page.locator(".cm-list li:visible span").all_inner_texts(); page.fill(".cm-find input", "")
            page.click(".cm-all"); every = page.locator(".cm-list li:visible").count()
            ok(before == 0 and hit == ["Szlovákia", "Szlovénia"] and every == 40, "%d px: az országlista kereséssel vagy a Teljes lista gombbal nyílik (%d, %s, %d)" % (w, before, hit, every))
        page = b.new_context(viewport={"width": 1440, "height": 900}, java_script_enabled=False).new_page()
        page.goto(base + "/piac.html", wait_until="load")
        ok(page.locator("nav.nsnav a").count() == 15 and page.locator("h1").is_visible(), "JavaScript nélkül is van cím és menü")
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
