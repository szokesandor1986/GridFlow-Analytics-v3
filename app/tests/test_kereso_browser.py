"""A kereső böngészőben (E86): gomb minden oldalon, billentyűk, telefon, nyelv, valódi megnyitás, hiányzó fájl, az országkereső változatlan.
Futtatás:  python -I -u tests/test_kereso_browser.py
"""
import functools
import http.server
import pathlib
import sys
import threading

ROOT = pathlib.Path(__file__).resolve().parent.parent
try:
    from playwright.sync_api import sync_playwright
except ImportError:
    print("SKIP: nincs playwright"); sys.exit(0)

N, FAIL = [0], []


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

    def handle(self):
        try: super().handle()
        except (BrokenPipeError, ConnectionResetError): pass                 # a böngésző félbehagyta a letöltést


def ok(cond, what):
    N[0] += 1
    print("  %s %s" % ("ok  " if cond else "HIBA", what), flush=True)
    if not cond: FAIL.append(what)


TITLES = "() => [...document.querySelectorAll('#gkR a[role=option] b')].map(b => b.textContent)"
SELECTED = "() => { const q = document.getElementById('gkQ'), a = document.getElementById(q.getAttribute('aria-activedescendant')); return a && a.getAttribute('aria-selected') === 'true' ? a.querySelector('b').textContent : null; }"
READY = "() => document.querySelectorAll('#gkR a[role=option]').length > 0 && !document.querySelector('#gkR > .gk-n')"


def main():
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = "http://127.0.0.1:%d/" % server.server_port
    with sync_playwright() as pw:
        browser = pw.chromium.launch()

        # ---- asztali gép: betöltés csak megnyitáskor, billentyűzet, megnyitás
        ctx = browser.new_context(viewport={"width": 1440, "height": 900}); page = ctx.new_page(); page.set_default_timeout(20000)
        errors, asked = [], []
        page.on("pageerror", lambda e: errors.append(str(e)[:200])); page.on("request", lambda r: asked.append(r.url))
        page.goto(base + "kiegyenlites.html?demo", wait_until="load"); page.wait_for_timeout(400)
        ok(not any(x in u for u in asked for x in ("gfkereso", "plants-eu.json", "plants3.json")), "amíg nem nyitod meg, a kereső egyetlen fájlja sem töltődik le")
        page.keyboard.press("/"); page.wait_for_selector(".gk[open]")
        ok(page.evaluate("document.activeElement.id") == "gkQ" and page.locator(".gk-t button").count() == 8, "a „/” megnyitja, a mező aktív, nyolc példa látszik")
        page.keyboard.type("frekvencia"); page.wait_for_function(READY)
        titles = page.evaluate(TITLES)
        ok(titles[0] == "Frekvencia" and page.evaluate(SELECTED) == "Frekvencia" and len(titles) >= 6, "„frekvencia”: az első találat kijelölve (%d találat)" % len(titles))
        ok(page.locator("#gkR [role=group]").count() >= 3 and page.locator("#gkR mark").first.inner_text() == "Frekvencia", "a találatok fajtánként csoportosítva, az egyezés kiemelve")
        page.keyboard.press("ArrowDown"); second = page.evaluate(SELECTED); page.keyboard.press("ArrowUp"); page.keyboard.press("ArrowUp"); last = page.evaluate(SELECTED)
        ok(second == titles[1] and last == titles[-1], "a nyilak léptetnek, a lista körbeér")
        page.keyboard.press("Escape"); page.wait_for_timeout(100)
        ok(page.locator(".gk[open]").count() == 0 and page.evaluate("document.activeElement.id") == "gfFindBtn", "az Esc bezárja, a fókusz a gombra kerül vissza")
        page.keyboard.press("Control+k"); page.wait_for_selector(".gk[open]"); page.fill("#gkQ", "kelenfold"); page.wait_for_function("() => (document.querySelector('#gkR a b') || {}).textContent === 'Kelenföldi Erőmű'")
        ok("MW" in page.locator("#gkR a span").first.inner_text(), "ékezet nélkül is megvan az erőmű, a teljesítményével: " + page.locator("#gkR a span").first.inner_text())
        page.keyboard.press("Enter"); page.wait_for_url("**/eromuvek.html?*e=*"); page.wait_for_function("() => /Kelenföld/.test(document.querySelector('main').innerText)")
        ok(True, "az Enter az erőmű lapját nyitja meg: " + page.url.split("/")[-1])
        page.go_back(); page.wait_for_url("**/kiegyenlites.html*"); ok(page.locator("h1").first.is_visible(), "a vissza gomb az előző oldalra visz")
        page.click("#gfFindBtn"); page.wait_for_selector(".gk[open]"); ok(page.input_value("#gkQ") == "kelenfold", "az utolsó keresés megmarad")
        page.fill("#gkQ", "qqqwww"); page.wait_for_selector(".gk-n a"); ok("Nincs találat" in page.locator(".gk-n").first.inner_text() and page.locator("#gkR a[role=option]").count() == 0, "találat nélkül érthető üzenet és út az összes kérdéshez")
        page.fill("#gkQ", "solar"); page.wait_for_selector('[data-all="p"]'); before = page.locator('[data-kind="p"] a').count(); page.click('[data-all="p"]'); page.wait_for_function("n => document.querySelectorAll('[data-kind=\"p\"] a').length > n", arg=before)
        ok(before == 4 and page.locator('[data-kind="p"] a').count() > 50 and page.evaluate("document.activeElement.id") == "gkQ", "az „Összes találat” kinyitja a fajtát (%d)" % page.locator('[data-kind="p"] a').count())
        page.mouse.click(20, 500); page.wait_for_timeout(100); ok(page.locator(".gk[open]").count() == 0, "az ablak mellé kattintva bezárul")
        page.goto(base + "stabilitas.html?demo", wait_until="load"); page.click("#gfFindBtn"); page.wait_for_selector(".gk[open]"); page.fill("#gkQ", "nem szinkron"); page.wait_for_function("() => /^Nem szinkron/.test((document.querySelector('#gkR a b') || {}).textContent || '')"); page.keyboard.press("Enter"); page.wait_for_timeout(500)
        ok(page.url.endswith("#nem-szinkron") and page.locator(".gk[open]").count() == 0, "ugyanazon az oldalon a szakaszhoz ugrik, az ablak bezárul")
        ok(not errors, "nincs JavaScript-hiba %s" % errors[:2]); ctx.close()

        # ---- a gomb mindenhol ott van, a fejléc egy sorban marad; a nem épített lapokon is
        for lang in ("", "en/"):
            ctx = browser.new_context(viewport={"width": 1280, "height": 800}); page = ctx.new_page(); miss = []
            for name in ("index.html", "orszagok.html", "eromuvek.html", "gaz.html", "magyar-halozat.html", "kerdesek.html", "technologia.html") + (("europa.html", "modszertan.html") if not lang else ()):
                page.goto(base + lang + name + "?demo", wait_until="domcontentloaded"); page.wait_for_timeout(250)
                b = page.locator("header #gfFindBtn"); h = page.evaluate("document.querySelector('header .gfbar').getBoundingClientRect().height")
                if b.count() != 1 or not b.is_visible() or h > 72 or page.evaluate("document.documentElement.scrollWidth > innerWidth"): miss.append("%s (%d gomb, %d px)" % (name, b.count(), h))
            ok(not miss, "%s: a kereső gombja minden oldal fejlécében látszik, a fejléc egy sor %s" % ("angol" if lang else "magyar", miss)); ctx.close()

        # ---- telefon: teljes képernyő, nagy gombok, angol oldal, nyelvváltás
        for width in (360, 390):
            ctx = browser.new_context(viewport={"width": width, "height": 800}, has_touch=True, is_mobile=True); page = ctx.new_page(); page.set_default_timeout(20000)
            page.goto(base + "en/index.html?demo", wait_until="load")
            box = page.locator("#gfFindBtn").bounding_box(); menu = page.locator(".menu-toggle").bounding_box()
            ok(box["width"] >= 40 and box["height"] >= 40 and menu["x"] + menu["width"] <= width and page.evaluate("document.documentElement.scrollWidth") <= width, "%d px: a kereső és a menü gombja is elfér" % width)
            page.tap("#gfFindBtn"); page.wait_for_selector(".gk[open]"); dlg = page.locator(".gk").bounding_box()
            ok(round(dlg["width"]) == width and dlg["height"] >= 790 and page.get_attribute("#gkQ", "placeholder").startswith("Plant"), "%d px: teljes képernyős, angolul" % width)
            page.tap('.gk-t button:has-text("negative price")'); page.wait_for_function(READY); t = page.evaluate(TITLES)
            small = page.evaluate("() => [...document.querySelectorAll('.gk a, .gk button')].filter(e => e.offsetHeight && e.offsetHeight < 40).length")
            ok(t[0] == "Negative price" and small == 0 and page.evaluate("document.querySelector('.gk-r').scrollWidth <= document.querySelector('.gk-r').clientWidth"), "%d px: a példa keres, minden sor jól érinthető, semmi sem lóg ki (%s)" % (width, t[0]))
            page.tap("#gkR a[role=option] >> nth=0"); page.wait_for_url("**/en/piac.html*"); ok(page.url.endswith("#cZone"), "%d px: a koppintás az angol oldal szakaszára visz" % width)
            ctx.close()

        # ---- hiányzó fájlok: nincs néma hiba
        ctx = browser.new_context(viewport={"width": 1440, "height": 900}); page = ctx.new_page(); page.set_default_timeout(20000)
        page.route("**/plants*.json*", lambda r: r.abort()); page.goto(base + "gaz.html?demo", wait_until="load"); page.click("#gfFindBtn"); page.wait_for_selector(".gk[open]"); page.fill("#gkQ", "LNG"); page.wait_for_function("() => document.querySelectorAll('#gkR a').length > 0")
        ok(page.evaluate(TITLES)[0].startswith("LNG"), "az erőműlista nélkül a többi találat megjelenik"); page.wait_for_function("() => /erőművek listája/.test(document.getElementById('gkR').innerText)")
        ok("nem érhető el" in page.locator("#gkR").inner_text(), "és kiírja, hogy az erőművek listája nem érhető el"); ctx.close()
        ctx = browser.new_context(viewport={"width": 1440, "height": 900}); page = ctx.new_page(); page.set_default_timeout(20000)
        page.route("**/gfkereso*.js*", lambda r: r.abort()); page.goto(base + "gaz.html?demo", wait_until="load"); page.click("#gfFindBtn"); page.wait_for_url("**/kerdesek.html*"); ok(True, "ha a kereső nem tölthető be, a gomb az összes kérdéshez visz"); ctx.close()

        # ---- a térkép országkeresője megmaradt, és a „/” a mezőben betű
        ctx = browser.new_context(viewport={"width": 1440, "height": 900}); page = ctx.new_page(); page.set_default_timeout(20000); page.goto(base + "index.html?demo", wait_until="load"); page.wait_for_selector("#euMap[data-ready]")
        page.click("#euQ"); page.keyboard.type("Fra/"); ok(page.locator(".gk[open]").count() == 0 and page.input_value("#euQ").endswith("/"), "a térkép országkeresője megvan, abban a „/” közönséges betű"); ctx.close()
        browser.close()
    print("%d ellenőrzés, %d hiba" % (N[0], len(FAIL)))
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())
