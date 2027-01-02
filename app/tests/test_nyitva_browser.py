"""Ami a régi oldalon nyitva látszott, az itt is kattintás nélkül látszik (E54, tulajdonosi döntés, 2026-12-31).
  - nyitva.json: oldal -> címek. A címeket 2026-12-31-én az élő régi oldalról olvastuk le (ami ott görgetéssel, kattintás nélkül látszott); a gázév-összevetés, az országok két ábrája és az öt rövid
    magyarázat a régebbi változatból tért vissza. Ha egy tartalom elköltözik, itt az oldala változik (E55: három rész a saját oldalán új címet kapott: Közölt kiesések → Melyik erőmű esett ki…, a határvezetékek
    korlátozásai → Határkeresztező vezetékek kiesései, Adattár → Historikus adattár; E61: a két helyen szereplő részek egy helyre kerültek, az Előretekintés és tartalékok két oldalra vált szét, a technológiánkénti kártyák helye a Magyar erőművek
    Kapacitás és tényleges termelés technológiánként része); törölni csak tulajdonosi döntéssel szabad.
  - fül egyik oldalon sincs, és zárt lenyíló csak az lehet, ami a régi oldalon is az volt, vagy új oldalon táblázat és módszertan (FOLDS).
Demó adattal fut.  Futtatás:  python -I tests/test_nyitva_browser.py [oldal …]   (négy folyamatban, kb. fél perc)"""
import concurrent.futures
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(os.path.dirname(HERE), "scripts")]
from test_menu_browser import serve                                          # noqa: E402  (Playwright nélkül itt lép ki)
from playwright.sync_api import sync_playwright                              # noqa: E402
import build_pages as bp                                                     # noqa: E402

OPEN = json.load(open(os.path.join(HERE, "nyitva.json"), encoding="utf-8"))
COUNT = 127                                                                  # ennél kevesebb cím nem lehet a listában
# Zárva maradhat: az ábrák adattáblája, módszertani és forrásleírás, jelmagyarázat, adatlap és kalkulátor (a régi oldalon is zárt volt), meg az Elemzések kérdéskártyái.
FOLDS = re.compile(r"[Tt]áblázat|Adattábla|szövegesen|elemei \(lista\)|[Mm]ódszer|Hogyan számoljuk|számítás|Források|jelmagyarázat|Fogalmak|küszöbök|Kalkulátor|Adatlefedettség|Gyűjtési napló|Hány állomás|"
                   r"Mit hasonlítunk össze|mennyire biztos egy szám|Rólunk")
READ = """() => ({
  heads: [...document.querySelectorAll('main :is(h1,h2,h3,h4)')].filter(e => e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && e.getBoundingClientRect().width > 1).map(e => e.textContent.replace(/\\s+/g, ' ').trim()),
  tabs: document.querySelectorAll('main :is([role=tab],[role=tabpanel])').length,
  folds: [...document.querySelectorAll('main details:not([open])')].filter(d => d.getClientRects().length && !d.matches('.ea-q')).map(d => (d.querySelector('summary') || d).textContent.replace(/\\s+/g, ' ').trim()) })"""


def flat(text):
    """Számok és írásjelek nélkül: a címben álló dátum és érték az adattal változik."""
    return " ".join(re.sub(r"[\d.,:–\-−%()+·→„”\"]+", " ", text.lower()).split())


def look(args):
    base, name, want = args
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_context(viewport={"width": 1440, "height": 900}, reduced_motion="reduce").new_page()
        page.goto(base + "/" + name + "?demo&lang=hu", wait_until="load")
        missing, got = want, {}
        for _ in range(8):                                                   # görgetés a látogató módján: a modulok a képernyő közelébe érve töltődnek; kattintás nincs
            page.evaluate("async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 800) { scrollTo(0, y); await new Promise(r => setTimeout(r, 70)); } }")
            page.wait_for_timeout(700)
            got = page.evaluate(READ)
            seen = {flat(h) for h in got["heads"]}
            missing = [h for h in want if flat(h) not in seen]
            if not missing:
                break
        browser.close()
    return name, missing, got["tabs"], [f for f in got["folds"] if not FOLDS.search(f)]


def main():
    fails, count = [], 0

    def check(ok, msg):
        nonlocal count
        count += 1
        if not ok:
            print("  HIBA " + msg)
            fails.append(msg)

    total = sum(len(v) for v in OPEN.values())
    check(total >= COUNT, f"a lista nem fogyhat ({total} cím, legalább {COUNT} kell)")
    names = [p["file"] for p in bp.PAGES if not sys.argv[1:] or p["file"] in sys.argv[1:]]
    check(set(OPEN) <= {p["file"] for p in bp.PAGES}, "a lista minden oldala létezik")
    with serve() as base, concurrent.futures.ProcessPoolExecutor(4) as pool:
        for name, missing, tabs, folds in pool.map(look, [(base, n, OPEN.get(n, [])) for n in sorted(names, key=lambda n: -len(OPEN.get(n, [])))]):
            check(not missing, f"{name}: kattintás nélkül nem látszik: {missing}")
            check(not tabs, f"{name}: fül van az oldalon ({tabs})")
            check(not folds, f"{name}: új zárt lenyíló, amely tartalmat rejt: {folds[:4]}")
    print(f"Nyitva látszó tartalom: {total} cím, {count} ellenőrzés, {len(fails)} hiba")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
