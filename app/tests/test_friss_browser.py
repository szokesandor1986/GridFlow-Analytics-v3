"""Országok egy táblázatban (E84) böngészőben: két nézet, óraléptetés, rendezés, nyelvváltás, hiányzó adatfájl, telefon.
Futtatás: python tests/test_friss_browser.py"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tests"))
from test_menu_browser import serve                                          # noqa: E402  (Playwright nélkül itt lép ki)
from playwright.sync_api import sync_playwright                              # noqa: E402

FAIL = []


def check(ok, what):
    print(("  ok   " if ok else "  HIBA ") + what)
    if not ok:
        FAIL.append(what)


READ = """()=>({head:[...document.querySelectorAll('#frHost thead th button')].map(e=>e.textContent),rows:[...document.querySelectorAll('#frHost tbody tr')].map(r=>[...r.cells].map(c=>c.innerText.trim())),
  foot:document.querySelectorAll('#frHost tfoot tr').length,times:new Set([...document.querySelectorAll('#frHost tbody td small')].map(e=>e.innerText)).size,over:document.documentElement.scrollWidth-innerWidth})"""

with serve() as base, sync_playwright() as p:
    b = p.chromium.launch()

    def open_(query="", w=1440, h=900, block=()):
        page = b.new_context(viewport={"width": w, "height": h}, has_touch=w < 800).new_page(); page.errors = []
        page.on("pageerror", lambda e: page.errors.append(str(e)[:160]))
        for name in block:
            page.route("**/%s*" % name, lambda r: r.fulfill(status=404, body="nincs"))
        page.goto(base + "/orszagok-tablazat.html?demo" + query, wait_until="load"); page.wait_for_selector("#frHost[data-ready]", timeout=15000)
        return page
    page = open_(); A = page.evaluate(READ)
    check(len(A["rows"]) > 25 and len(A["head"]) == 8 and A["foot"] == 0 and A["times"] >= 1, "legfrissebb értékek: minden ország, hét mutató, időponttal, összeg nélkül (%d sor)" % len(A["rows"]))
    check("nincs európai összeg" in page.inner_text("#frHost .fr-h") and A["over"] <= 0, "a nézet megmondja, miért nincs összeg")
    page.click("#frHost [data-v=same]"); B = page.evaluate(READ); hour = page.inner_text("#frHost .fr-s b")
    check(B["foot"] == 2 and B["times"] == 0 and re.search(r"\d\d–\d\d óra", hour) and "nezet=azonos" in page.url, "összehasonlítható állapot: egy közös óra (%s), összeg és lefedettség, a nézet a címben" % hour)
    check(all(re.match(r"\d+/\d+ ország", x) for x in page.eval_on_selector_all("#frHost tfoot tr:last-child td", "a=>a.map(x=>x.innerText)")), "minden oszlop alatt ott a közlő országok száma")
    page.click("#frHost [data-step='-1']"); again = page.inner_text("#frHost .fr-s b"); check(again != hour and page.evaluate("document.activeElement.dataset.step") == "-1", "egy órával korábbra léptethető, a fókusz megmarad (%s)" % again)
    page.click("#frHost thead [data-by='0']"); V = [int(re.sub(r"\D", "", r[1]) or -1) for r in page.evaluate(READ)["rows"]]; check(V == sorted(V, reverse=True) and V[0] > 10000, "rendezés fogyasztás szerint")
    page.click("#gfLangBtn"); page.wait_for_timeout(200); E = page.inner_text("#frHost"); check("Comparable state" in E and not re.search("[őű]", E), "angolul is teljes")
    page.reload(); page.wait_for_selector("#frHost[data-ready]"); check(page.get_attribute("#frHost", "data-view") == "same", "újratöltés után ugyanaz a nézet"); check(not page.errors, "nincs JavaScript-hiba %s" % page.errors); page.context.close()
    page = open_("", 390, 844); check(page.evaluate(READ)["over"] <= 0, "telefonon a legfrissebb értékek nézete sem csúszik oldalra"); page.context.close()
    page = open_("&nezet=azonos", 390, 844); M = page.evaluate(READ); box = page.evaluate("(()=>{const t=document.querySelector('.fr-t');t.scrollLeft=300;const a=t.querySelector('tbody th').getBoundingClientRect(),b=t.getBoundingClientRect();return [Math.round(a.left-b.left),t.scrollLeft]})()")
    small = page.evaluate("Math.min(...[...document.querySelectorAll('#frHost button')].filter(e=>!e.closest('thead')).map(e=>e.getBoundingClientRect().height))"); check(M["over"] <= 0 and box[0] == 0 and box[1] > 100 and small >= 44, "telefonon a lap nem csúszik oldalra, az országnév görgetéskor is látszik, a gombok érinthetők (%s, %s)" % (box, small)); page.context.close()
    page = open_(block=("demo-countries.json",)); R = {r[0]: r for r in page.evaluate(READ)["rows"]}; check("nincs adat" in R["Ausztria"][2] and re.search(r"\d", R["Magyarország"][2]) and re.search(r"\d", R["Ausztria"][6]), "ha a termelés fájlja hiányzik: „nincs adat”, nem nulla; az ár és Magyarország megmarad"); page.context.close()
    page = open_(block=("demo-countries.json", "demo-europe.json", "demo-engineer.json")); check("nincs friss európai adat" in page.inner_text("#frHost") and not page.errors, "adat nélkül ezt írja ki, hiba nélkül"); page.context.close()
    b.close()
print("%d hiba" % len(FAIL) if FAIL else "MINDEN OK")
sys.exit(1 if FAIL else 0)
