#!/usr/bin/env python3
"""Megosztókép (1200×630) minden főoldalhoz: assets/og/<oldal>.jpg. A cím, a kérdés és a leírás a scripts/build_pages.py PAGES listájából jön.

Kézzel futtatandó, ha egy oldal címe változik (Playwright kell hozzá, ezért nem része a közzétételnek):  python scripts/build_og.py [kép neve…]
A fejsáv az assets/og-europhase.png (tulajdonosi arculati kép) felső része; a képek adatot nem tartalmaznak, így nem évülnek el.
"""
import base64
import html
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import build_pages as bp                                                     # noqa: E402
import fomenu                                                                # noqa: E402

OUT = bp.ROOT / "assets" / "og"
PAGE = """<!doctype html><meta charset="utf-8"><style>
*{{margin:0;box-sizing:border-box}}body{{width:1200px;height:630px;overflow:hidden;background:#01102a;color:#f4f8ff;font-family:Inter,"Segoe UI",system-ui,sans-serif}}
.band{{height:203px;background:url(data:image/png;base64,{band}) 0 0/1200px 630px no-repeat}}
main{{padding:44px 64px 0}}p.menu{{font-size:28px;font-weight:600;color:#33dbe9;margin-bottom:14px}}
h1{{font-size:58px;line-height:1.14;font-weight:700;letter-spacing:-.015em;max-width:1060px;text-wrap:balance}}
hr{{position:absolute;left:64px;top:516px;width:120px;height:4px;border:0;background:#33dbe9}}footer{{position:absolute;left:64px;top:546px;font-size:22px;color:#93a4c0}}
</style><div class="band"></div><main><p class="menu">{menu}</p><h1>{h1}</h1></main><hr><footer>Független, nem hivatalos, nem kereskedelmi elemzések · europhase.eu</footer>"""


def name(item):
    """A kérdés fölötti sor: a téma első oldalán a téma neve, máshol az oldalé."""
    t = fomenu.topic(fomenu.HOME[fomenu.PAGES[item["file"]]][0])
    own = item["file"] != "index.html" and fomenu.ITEMS[t["first"]]["href"] == item["file"]
    return (t["t"] if own else item["menu"])[0]


def main():
    from playwright.sync_api import sync_playwright
    band = base64.b64encode((bp.ROOT / "assets" / "og-europhase.png").read_bytes()).decode()
    OUT.mkdir(exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1200, "height": 630})
        for item in [p for p in bp.PAGES if len(sys.argv) < 2 or p["image"] in sys.argv[1:]]:
            page.set_content(PAGE.format(band=band, menu=html.escape(name(item)), h1=html.escape(item["h1"][0])))
            page.wait_for_timeout(150)
            page.screenshot(path=str(OUT / (item["image"] + ".jpg")), type="jpeg", quality=86)
            print(item["image"] + ".jpg")
        browser.close()


if __name__ == "__main__":
    main()
