#!/usr/bin/env python3
"""Mind a tizenegy főoldal a Safari motorjával (WebKit), magyarul és angolul, asztalon és telefonos nézetben (E30).
  - nincs JavaScript-hiba, hiányzó fájl és vízszintes túlcsordulás; a főcím, az ábrák és az utoljára töltődő rész is megjelenik;
  - a nyelvváltás, a mobil menü és a témaváltás működik; a vezetett animáció léptethető és ténylegesen mozog; a főoldal térképe réteget vált.
Futtatás: python tests/browser_safari.py [webkit|chromium|firefox]   (a CI WebKittel futtatja; alapértelmezés: chromium)"""
import functools, http.server, pathlib, re, sys, threading

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import build_pages as bp                                                     # noqa: E402

FAIL, COUNT = [], [0]
# az az elem, amelyik oldalanként a legkésőbb kerül ki: ha ez megvan, a lap végig felépült
LAST = {"index.html": "#euScene canvas", "egynap.html": "main svg", "orszagok.html": "#orszaglapok[data-ready] svg", "magyarorszag.html": "#nowMap svg", "magyar-eromuvek.html": "#pvScene svg", "magyar-piac.html": "#cHuPrice svg", "magyar-halozat.html": "#hatarok svg", "magyar-idojaras.html": "#wxMap svg", "magyar-aszaly.html": "#aszaly svg", "magyar-evek.html": "#cMix svg",
        "frekvencia.html": "#fq_cMin svg", "kiegyenlites.html": "#kiegyenlites svg", "rampak.html": "#cRes svg", "magyar-foldgaz.html": "#gzMap svg", "gaz.html": "#egMap canvas", "gaz-halozat.html": "#gaz-halozat canvas", "eromuvek.html": "main canvas",
        "technologia.html": ".tr svg", "piac.html": "#pmMap svg", "stabilitas.html": "#forgotomeg #tourHost .tr", "elemzesek.html": "#arMap canvas", "tarolas.html": "#tzHost[data-ready] .tz-plot svg", "magyar-elemzesek.html": "#elemzesek svg", "tudasbazis.html": ".em-card .pic svg", "egyensuly.html": "main svg", "adatok.html": "#lefedettseg table", "adattar.html": "#adattar svg",
        "magyar-rendszerallapot.html": "#cGen svg", "magyar-kiesesek.html": "#outHost .ou-sum", "kerdesek.html": "#kqList .pic > *", "orszagok-tablazat.html": "#frHost table tbody tr"}

# ahol a lap a betöltés után saját főcímet ír ki
SHOWN = {"index.html": ("Európa most", "Europe now"), "magyarorszag.html": ("A magyar villamosenergia-rendszer állapota", "Hungarian electricity system status"),
         "orszagok.html": ("Ausztria: honnan jön a villamos energia?", "Austria: where does its electricity come from?"),
         "technologia.html": ("Hogyan lesz a hasadásból villamos energia?", "How does fission become electricity?")}


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def handle(self):
        try: super().handle()
        except (BrokenPipeError, ConnectionResetError): pass                 # a böngésző félbehagyta a letöltést


def ok(cond, what):
    COUNT[0] += 1
    print("  %s %s" % ("ok  " if cond else "HIBA", what), flush=True)
    if not cond: FAIL.append(what)


def scroll(page):
    """Végiggörget (egérgörgő nélkül, mert a telefonos nézetben a WebKit nem ismeri), hogy a később töltődő részek is elinduljanak."""
    for _ in range(60):
        end = page.evaluate("() => { scrollBy(0, 600); return scrollY >= document.documentElement.scrollHeight - innerHeight - 2; }")
        page.wait_for_timeout(120)
        if end: break
    page.evaluate("scrollTo(0, 0)")


def main():
    kind = sys.argv[1] if len(sys.argv) > 1 else "chromium"
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = "http://127.0.0.1:%d" % server.server_port
    with sync_playwright() as pw:
        browser = getattr(pw, kind).launch()
        print("%s %s" % (kind, browser.version))
        for page_def in bp.PAGES:
            name = page_def["file"]
            for folder, i, width, height, theme in (("", 0, 1440, 900, "light"), ("en/", 1, 390, 844, "dark")):
                tag = "%s%s %d px" % (folder, name, width)
                ctx = browser.new_context(viewport={"width": width, "height": height}, has_touch=width < 700, color_scheme=theme)
                page, errors = ctx.new_page(), []
                page.set_default_timeout(30000)
                page.on("pageerror", lambda e: errors.append("JS: " + str(e)[:200]))
                page.on("response", lambda r: errors.append("%d %s" % (r.status, r.url)) if r.status >= 400 else None)
                page.goto(base + "/" + folder + name + "?demo", wait_until="load")
                try:
                    scroll(page); page.wait_for_selector(LAST[name], state="attached"); last = True
                except Exception as e:                                       # a hiányt az ellenőrzés jelzi
                    last = False; errors.append(str(e)[:160])
                page.wait_for_timeout(500)
                h1 = page.locator("h1").first.inner_text().strip()
                ok(last and h1 == SHOWN.get(name, page_def["h1"])[i], tag + ": a főcím és az utolsó ábra is megjelent (%s)" % h1)
                ok(page.evaluate("document.documentElement.scrollWidth - innerWidth") <= 0, tag + ": nincs vízszintes túlcsordulás")
                text = page.locator("main").inner_text()
                ok(not re.search(r"\b(NaN|undefined|Invalid Date)\b", text) and len(text) > 200, tag + ": a szövegben nincs hibás érték (%d betű)" % len(text))
                page.evaluate("document.getElementById('gfLangBtn').click()"); page.wait_for_timeout(700)
                ok(page.evaluate("[document.documentElement.lang, location.pathname]") == [["en", "hu"][i], "/" + ["en/", ""][i] + name], tag + ": a nyelvváltás helyben működik")
                ok(not errors, tag + ": nincs hiba és hiányzó fájl %s" % errors[:3])
                ctx.close()

        ctx = browser.new_context(viewport={"width": 390, "height": 844}, has_touch=True); page = ctx.new_page(); page.set_default_timeout(30000)
        page.goto(base + "/technologia.html?t=wind&demo"); page.wait_for_selector(".tr svg")
        menu = page.locator("header button", has_text="Menü").first; menu.click(); page.wait_for_timeout(300)
        top = page.locator('header a.mt[href^="piac.html"]'); ok(top.is_visible(), "a mobil menü kinyílik"); page.locator('header .mx[aria-controls="gf-sub-piac"]').click(); page.wait_for_timeout(200)
        ok(page.locator("#gf-sub-piac a.mi").first.is_visible() and page.locator("#gf-sub-piac a.mi").first.bounding_box()["height"] >= 40, "a téma helyben kinyílik"); page.locator("header .menu-toggle").click()
        before = page.evaluate("document.documentElement.getAttribute('data-theme')"); page.evaluate("document.getElementById('themeBtn').click()"); page.wait_for_timeout(200)
        ok(page.evaluate("document.documentElement.getAttribute('data-theme')") != before or page.evaluate("localStorage.getItem('gf-theme')"), "a témaváltó működik")
        title = page.locator(".tr-title").inner_text(); step = page.locator(".tr button[data-k='next'], .tr button:has-text('Tovább'), .tr button:has-text('›')").first
        step.evaluate("e => e.click()"); page.wait_for_timeout(600); ok(page.locator(".tr-title").inner_text() != title, "a vezetett animáció léptethető (%s)" % page.locator(".tr-title").inner_text())
        page.locator(".tr svg").first.evaluate("e => e.scrollIntoView({block: 'center'})")
        frame = lambda: page.evaluate("() => { const o = []; for (const e of document.querySelectorAll('.tr svg *')) { const s = getComputedStyle(e); o.push(s.transform + s.strokeDashoffset + (e.getAttribute('transform') || '') + (e.getAttribute('d') || '').slice(0, 40)); } return o.join('|'); }")
        a = frame(); page.wait_for_timeout(700); ok(a != frame(), "az animáció ténylegesen mozog")
        page.goto(base + "/index.html?demo"); page.wait_for_selector("#euMap[data-ready]"); page.click('#euSeg [data-layer="price"]'); page.wait_for_timeout(500)
        ok(page.get_attribute('#euSeg [data-layer="price"]', "aria-pressed") == "true", "a főoldal térképe réteget vált")
        browser.close()
    server.shutdown()
    print("%d ellenőrzés, %d hiba" % (COUNT[0], len(FAIL)))
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())
