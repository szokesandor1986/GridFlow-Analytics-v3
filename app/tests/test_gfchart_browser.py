"""A közös diagramkönyvtár (gfchart.js) böngészőben, kitalált számokkal (E31). Majdnem minden oldal ezzel rajzol, ezért itt őrizzük a legfontosabb szabályt:
a hiányzó adat szakadás vagy „nincs adat”, sosem nulla. Vizsgálja még, hogy a rajzolt pont, oszlop és terület arányos a számmal, a tengely befogja az adatot,
az angol nézetben nem marad magyar szó, és a letöltött táblázatban a hiány üres mező.
Futtatás:  python -I tests/test_gfchart_browser.py   (Playwright nélkül kihagyja magát; kb. 10 mp)"""
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_menu_browser import serve                                          # noqa: E402  (Playwright nélkül itt lép ki)
from playwright.sync_api import sync_playwright                              # noqa: E402

PAGE = """<!doctype html><html lang="hu"><head><meta charset="utf-8"><title>próba</title><link rel="stylesheet" href="assets/gf.css"></head>
<body style="margin:0"><div id="a" style="width:700px"></div><script src="assets/gf.js"></script><script src="assets/gfi18n.js"></script><script src="assets/gfchart.js"></script></body></html>"""
fails = 0


def ok(cond, what):
    global fails
    fails += not cond
    print(("  ok   " if cond else "  HIBA ") + what)


def draw(page, kind, o):
    """Rajzol, és visszaadja a vonalak, oszlopok, tengelyfeliratok helyét rajzegységben."""
    return page.evaluate("""([kind, o]) => { const h = document.getElementById('a'); GFChart.destroy(h); GFChart[kind](h, o); const s = h.querySelector('svg'); if (!s) return { text: h.innerText };
      const ticks = [...s.querySelectorAll('text[text-anchor=end]')].map(t => [parseFloat(t.textContent.replace('\\u2212', '-').replace(/[\\s\\u00a0\\u202f]/g, '').replace(',', '.')), t.getAttribute('y') - 4]);
      return { lines: [...s.querySelectorAll('path.gfc-line')].map(p => p.getAttribute('d')), areas: [...s.querySelectorAll('path.gfc-area')].map(p => p.getAttribute('d')), dots: s.querySelectorAll('circle').length,
        rects: [...s.querySelectorAll('rect[rx]:not([data-r])')].map(r => ['x', 'y', 'width', 'height'].map(k => +r.getAttribute(k))), ticks,
        cells: [...s.querySelectorAll('rect[data-r]')].map(r => r.getAttribute('style')) }; }""", [kind, o])


def tip(page, i):
    """A felugró ablak sorai az i. pontnál, billentyűzettel előhívva."""
    page.focus("#a")
    page.keyboard.press("Home")
    for _ in range(i):
        page.keyboard.press("ArrowRight")
    page.wait_for_timeout(60)
    return [r.replace("\n", " ").strip() for r in page.locator("#a .tip .row").all_inner_texts()]


def points(d):
    return [[(float(x), float(y)) for x, y in re.findall(r"[ML]([\d.]+) ([\d.-]+)", part)] for part in re.findall(r"M[^M]+", d)]


def at(ticks, v):
    """Egy érték helye a tengely feliratai szerint (két szélső feliratból, egyenesen)."""
    (a, ya), (b, yb) = min(ticks), max(ticks)
    return ya + (yb - ya) * (v - a) / (b - a)


L = ["1.", "2.", "3.", "4.", "5.", "6."]
with serve() as base, sync_playwright() as p:
    b = p.chromium.launch()
    for lang, NO, SUM, PART in (("hu", "nincs adat", "Összesen", "Közölt összeg"), ("en", "no data", "Total", "Reported total")):
        page = b.new_context(viewport={"width": 900, "height": 700}, reduced_motion="reduce").new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)[:200]))
        page.route("**/proba.html*", lambda r: r.fulfill(body=PAGE, content_type="text/html; charset=utf-8"))
        page.goto("%s/proba.html?lang=%s" % (base, lang), wait_until="load")

        v = [10, 20, None, 40, None, -15]
        r = draw(page, "line", {"labels": L, "unit": "MW", "series": [{"id": "x", "label": "A", "values": v, "color": "red"}]})
        pts = points(r["lines"][0])
        ok([len(x) for x in pts] == [2, 1, 1], lang + ": vonal: a hiányzó órák megszakítják, nem nullára húzzák")
        ok(r["dots"] >= 2, lang + ": vonal: a magányos mérés pontként látszik")
        flat = [q for x in pts for q in x]
        ok(all(abs(q[1] - at(r["ticks"], w)) < 0.2 for q, w in zip(flat, [10, 20, 40, -15])), lang + ": vonal: a pontok a tengely szerint a helyükön vannak")
        ok(min(r["ticks"])[0] <= -15 and max(r["ticks"])[0] >= 40, lang + ": a tengely befogja a legkisebb és a legnagyobb értéket")
        t = tip(page, 2)
        ok(t == ["A " + NO], lang + ": felugró ablak hiányzó órán: %s" % t)

        two = [{"id": "x", "label": "A", "values": [10, 20, None, 30, 5, 0], "color": "red"}, {"id": "y", "label": "B", "values": [5, None, None, 10, 5, 0], "color": "blue"}]
        for kind, extra in (("stack", {}), ("bars", {"stacked": True})):
            r = draw(page, kind, dict({"labels": L, "unit": "MW", "series": two}, **extra))
            full, part, none, zero = tip(page, 0), tip(page, 1), tip(page, 2), tip(page, 5)
            ok(full[-1].startswith(SUM + " 15"), "%s: %s: az összeg a tagok összege: %s" % (lang, kind, full))
            ok(part[-1].startswith(PART + " 20"), "%s: %s: hiányos órán a részösszeg annak van nevezve: %s" % (lang, kind, part))
            ok(none[-1] == SUM + " " + NO and " 0" not in " ".join(none), "%s: %s: ha semmi sincs közölve, az összeg sem nulla: %s" % (lang, kind, none))
            ok(zero[-1].startswith(SUM + " 0"), "%s: %s: a közölt nulla nulla marad: %s" % (lang, kind, zero))
        r = draw(page, "stack", {"labels": L, "unit": "MW", "series": two})
        ok(len(r["areas"]) == 4, lang + ": halmozott terület: az üres órán minden terület megszakad (%d darab)" % len(r["areas"]))

        r = draw(page, "bars", {"labels": L, "unit": "MW", "series": [{"id": "x", "label": "A", "values": [10, -20, None, 40, 0, 5], "color": "red"}]})
        z = at(r["ticks"], 0)
        ok(len(r["rects"]) == 5, lang + ": oszlop: hiányzó értékhez nincs oszlop")
        ok(all(abs(q[3] - abs(at(r["ticks"], w) - z)) < 0.6 for q, w in zip(r["rects"], [10, -20, 40, 0, 5])), lang + ": oszlop: a magasság arányos az értékkel")
        ok(abs(r["rects"][1][1] - z) < 0.2 and abs(r["rects"][0][1] + r["rects"][0][3] - z) < 0.2, lang + ": oszlop: a negatív a nulla alatt, a pozitív fölötte")

        r = draw(page, "heat", {"rowLabels": ["r1", "r2"], "colLabels": ["a", "b"], "values": [[1, None], [3, 0]], "unit": "MW", "title": "Érték"})
        ok("--neutral" in r["cells"][1] and sum("--neutral" in c for c in r["cells"]) == 1 and r["cells"][3] != r["cells"][1], lang + ": hőtérkép: a hiány más, mint a nulla")

        for kind, o in (("line", {"labels": L, "series": [{"label": "A", "values": [None] * 6}]}), ("stack", {"labels": L, "series": [{"label": "A", "values": [None] * 6}]}),
                        ("bars", {"labels": L, "series": [{"label": "A", "values": [None] * 6}]}), ("heat", {"rowLabels": ["r"], "colLabels": ["a"], "values": [[None]]}), ("scatter", {"points": [{"x": 1, "y": None}, {"x": 2, "y": 3}]})):
            r = draw(page, kind, o)
            page.wait_for_timeout(60)
            text = page.inner_text("#a")
            ok("text" in r and len(text) > 15 and (lang == "hu" or not re.search("[áéíóöőúüű]", text)), "%s: %s: adat nélkül szöveg, nem üres rajz: %s" % (lang, kind, text))

        with page.expect_download() as d:
            page.evaluate("GFChart.csv('p.csv', ['idő', 'MW'], [['2026-01-01', 1.5], ['2026-01-02', null], ['2026-01-03', 0], ['a;b', NaN]])")
        raw = open(d.value.path(), encoding="utf-8").read()
        ok(raw == "\ufeffidő;MW\n2026-01-01;1,5\n2026-01-02;\n2026-01-03;0\n\"a;b\";" , lang + ": letöltött táblázat: a hiány üres mező, a nulla nulla")
        ok(not errors, lang + ": nincs oldalhiba %s" % errors[:2])
        page.context.close()
    b.close()
print("%d hiba" % fails)
sys.exit(1 if fails else 0)
