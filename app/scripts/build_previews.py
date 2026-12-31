#!/usr/bin/env python3
"""A kezdőlap két ábrás előnézete a saját rajzainkból: assets/elonezet/<név>-<dark|light>.jpg (E55).

Kézzel futtatandó, ha a rajz változik (Playwright kell hozzá, ezért nem része a közzétételnek):  python scripts/build_previews.py
A képek elvi rajzok: a feliratokat elrejtjük (így magyarul és angolul is ugyanaz a kép jó), számot és mért adatot nem tartalmaznak, ezért nem évülnek el.
A harmadik előnézetet (a naptermelés útja) a kezdőlap a friss adatokból rajzolja (gfeuropa.js).
"""
import pathlib
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "elonezet"
W, H = 760, 428

# név, oldal, a rajz, hányszor kell a „Tovább” gombot megnyomni, témák (a kiesés rajza világos témában is sötét hátterű)
SHOTS = [("kieses", "stabilitas.html?demo#cTour", "#cTour svg.tr-svg", 2, ("dark",)), ("ccgt", "technologia.html?t=ccgt&demo", "#tcPic svg", 0, ("dark", "light"))]


def main():
    from playwright.sync_api import sync_playwright
    OUT.mkdir(parents=True, exist_ok=True)
    server = subprocess.Popen([sys.executable, str(ROOT / "tests" / "serve_demo.py"), "8897"], cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(args=["--no-proxy-server"])
            for theme in ("dark", "light"):
                page = browser.new_page(viewport={"width": 1366, "height": 900}, reduced_motion="reduce")
                page.add_init_script(f"localStorage.setItem('gf-theme', '{theme}')")
                for name, url, sel, steps, themes in SHOTS:
                    if theme not in themes:
                        continue
                    for attempt in range(20):
                        try:
                            page.goto("http://127.0.0.1:8897/" + url, wait_until="load")
                            break
                        except Exception:                                    # a kiszolgáló még indul
                            page.wait_for_timeout(250)
                    page.wait_for_selector(sel, timeout=20000)
                    for _ in range(steps):
                        page.locator("#cTour button", has_text="Tovább").click()
                    page.add_style_tag(content=f"{sel} text{{visibility:hidden}} .tr-dots,.tr-main>:not(svg){{visibility:hidden}} header.site,.tp{{visibility:hidden!important}}")
                    page.wait_for_timeout(1500)
                    box = page.locator(sel).first.bounding_box()
                    w = min(box["width"], box["height"] * W / H)              # a rajz közepéből a kártya arányára vágva
                    h = w * H / W
                    clip = {"x": box["x"] + (box["width"] - w) / 2, "y": box["y"] + (box["height"] - h) / 2, "width": w, "height": h}
                    page.screenshot(path=str(OUT / f"{name}-{theme}.jpg"), clip=clip, type="jpeg", quality=84)
                    print(f"{name}-{theme}.jpg", round(w), round(h))
                page.close()
            browser.close()
    finally:
        server.terminate()


if __name__ == "__main__":
    main()
