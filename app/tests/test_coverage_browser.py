"""A lefedettségi táblázat böngészőben (E07): kirajzolódik, nyitható billentyűzettel, szűrhető, nyelvet vált, hiba esetén szól;
1440, 390 és 320 px-en nem lóg ki, és egyik felirat sem csúszik rá a másikra.
Futtatás:  python -I tests/test_coverage_browser.py   (Playwright nélkül kihagyja magát)"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_menu_browser import serve                                          # noqa: E402  (Playwright nélkül itt lép ki)
from playwright.sync_api import sync_playwright                              # noqa: E402

FAILS = []


def check(cond, msg):
    print(("  ok   " if cond else "  HIBA ") + msg)
    if not cond:
        FAILS.append(msg)


FIT = """() => { const box = document.querySelector('#covHost').getBoundingClientRect(), bad = [];
  document.querySelectorAll('.cov thead th > span, .cov tbody th button').forEach(e => { const r = document.createRange(); r.selectNodeContents(e); const a = r.getBoundingClientRect(), c = e.closest('th').getBoundingClientRect();
    if (a.left < c.left - 1 || a.right > c.right + 1 || a.top < c.top - 1 || a.bottom > c.bottom + 1) bad.push(e.textContent.trim()); });
  const small = Math.min(...[...document.querySelectorAll('#covHost *')].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && !e.closest('.sr')).map(e => parseFloat(getComputedStyle(e).fontSize)));
  return { bad, small, over: document.documentElement.scrollWidth - innerWidth, right: box.right <= innerWidth + 1 }; }"""

# minden állapot jele ott van, ahol a cellája, és akkora, mint a többi (egy állapotnév ne ütközzön a lap valamelyik osztályával, ahogy a „skip” tette)
ICONS = """() => { const at = (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height]; };
  return Object.keys(GFCoverage.STATES).filter(s => { const svg = document.querySelector('.cov tr.r td').cloneNode(true); svg.innerHTML = '<svg class="cov-i ' + s + '" viewBox="0 0 16 16"></svg>';
    const row = document.querySelector('.cov tr.r'); row.replaceChild(svg, row.cells[1]); const a = at(svg.firstChild), b = at(svg);
    return Math.abs(a[0] - b[0]) > 1 || Math.abs(a[1] - b[1]) > 1 || a[2] !== 16 || a[3] !== 16; }); }"""

with serve() as base, sync_playwright() as p:
    b = p.chromium.launch()
    for w, h, lang in ((1440, 900, "hu"), (1440, 900, "en"), (1280, 800, "hu"), (1024, 800, "hu"), (821, 800, "hu"), (768, 1024, "en"), (390, 844, "hu"), (390, 844, "en"), (320, 700, "hu"), (320, 700, "en")):
        page = b.new_context(viewport={"width": w, "height": h}).new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(base + "/adatok.html?demo&lang=" + lang)
        page.wait_for_selector(".cov tbody tr")
        page.wait_for_function("document.querySelector('.cov thead th').textContent.startsWith('%s')" % ("Country" if lang == "en" else "Ország"))
        page.evaluate("document.fonts.ready")
        m = page.evaluate(FIT)
        check(not m["bad"] and m["over"] <= 0 and m["right"] and m["small"] >= 12 and not errors, "%d px, %s: minden felirat a helyén, legalább 12 px (%s)" % (w, lang, m if m["bad"] or errors else "%.0f px" % m["small"]))
        if (w, lang) == (1440, "hu"):
            check(page.locator(".cov tr.r").count() == 42 and page.locator("#tpNav .ta[aria-current]").inner_text() == "Lefedettség", "42 ország; a második sorban a Lefedettség az aktív")
            page.focus('.cov [data-c="PL"]')
            page.keyboard.press("Enter")
            check(page.locator("#cov-PL dt").count() == 9 and page.evaluate("document.activeElement.dataset.c") == "PL", "billentyűzettel nyílik, a fókusz a helyén marad")
            page.click("[data-eu]")
            check(page.locator(".cov tr.r").count() == 27 and page.locator("#cov-PL").count() == 1, "EU-27 szűrő; a nyitott ország nyitva marad")
            page.click("#gfLangBtn")
            page.wait_for_function("document.querySelector('.cov thead th').textContent.startsWith('Country')")
            check("Poland" in page.inner_text('.cov [data-c="PL"]') and page.locator(".cov tr.r").count() == 27, "nyelvváltás után a szűrő és a nyitott ország megmarad")
            page.click('.cov [data-c="PL"]')
            check(page.locator("#cov-PL").count() == 0, "ismételt kattintásra bezárul")
            check(page.evaluate(ICONS) == [], "minden állapot jele a cellája közepén, 16 px (%s)" % page.evaluate(ICONS))
        page.context.close()
    page = b.new_context().new_page()
    page.route("**/demo-coverage.json*", lambda r: r.fulfill(status=404, body=""))
    page.goto(base + "/adatok.html?demo&lang=hu")
    page.wait_for_selector("#covHost [role=alert]")
    check("nem érhető el" in page.inner_text("#covHost"), "ha a fájl nincs meg, a doboz megmondja")
    b.close()
print("\nHIBÁS: %d" % len(FAILS) if FAILS else "\nMINDEN OK")
sys.exit(1 if FAILS else 0)
