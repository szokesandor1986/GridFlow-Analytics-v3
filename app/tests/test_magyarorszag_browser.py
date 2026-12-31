"""Magyarország oldalai (E11, E54) valódi böngészőben, demó adattal: a docs/38 ellenőrző lista minden sora a maga oldalán, régi hivatkozások, elrendezés.
Futtatás:  python -I tests/test_magyarorszag_browser.py   (kb. egy perc, négy szálon)"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ellenorzo_lista import layout, run, walk  # noqa: E402

PAGE, DOC = "magyarorszag.html", "38-magyarorszag-ellenorzolista.md"
PAGES = {PAGE: ("#rzHost svg", "#nowMapBox .network-inspector"), "magyar-rendszerallapot.html": ("#nowDetail", "#genChart svg"), "magyar-kiesesek.html": ("#outHost li",), "magyar-halozat.html": ("#hatarok #mapWrap svg",), "magyar-idojaras.html": ("#wxMap svg",), "magyar-aszaly.html": ("#aszaly svg",)}


def links(c):
    """A régi hivatkozások, a volt fülek címei is, a tartalom mai helyére visznek; ha az már másik oldalon van, oda."""
    for start, where, target in (("#net", "magyar-halozat.html", "#net"), ("#outHost", "magyar-kiesesek.html", "#outHost"), ("#pNetOut", "magyar-halozat.html", "#net"), ("#halozat", "magyar-halozat.html", "#halozat"),
                                 ("#aszaly", "magyar-aszaly.html", "#aszaly"), ("#pWxAll", "magyar-idojaras.html", "#idojaras-termeles"), ("#integrated-map", PAGE, "#nowMapBox"),
                                 ("#pNetDay", PAGE, "#napigorbek"), ("#pNetAll", "magyar-rendszerallapot.html", "#reszletes")):
        page = c.page(start)
        try:
            page.wait_for_function("([p,t])=>{const e=document.querySelector(t),y=e&&e.getClientRects().length?e.getBoundingClientRect().top:-999;return location.pathname.endsWith('/'+p)&&y>=-60&&y<=500}", arg=[where, target], timeout=12000)
            c.ok("demo" in page.url, f"{start}: a hivatkozás a helyére visz ({where}{target})")
        except Exception:                       # noqa: BLE001 – a hiányzó cél bukás, a többi hivatkozást attól még megnézzük
            c.ok(False, f"{start}: a hivatkozás a helyére visz ({where}{target}; itt áll: {page.url})")
        page.context.close()


def constraint(c):
    """A kiesések térképe és a két lista együtt működik."""
    page = c.page("#net")
    page.wait_for_selector("#cnHost svg, #cnHost table, #cnHost button", timeout=20000)
    row = page.locator("#cnHost [role=button], #cnHost button.cn-row, #cnHost tr[tabindex]").first
    row.scroll_into_view_if_needed()
    row.click()
    page.wait_for_timeout(300)
    c.ok(page.locator("#netDetail .cn-hint").count() == 0, "a listában választott korlátozó elem részletei megjelennek")
    c.ok(page.locator("#netMap svg").first.is_visible(), "a kiesések térképe rendes méretű")


SIZES = ((1440, 900, "dark"), (820, 1180, "light"), (390, 844, "dark"), (320, 700, "light"))
run(walk(DOC) + [(PAGE, (), links), ("magyar-halozat.html", PAGES["magyar-halozat.html"], constraint)]
    + [(name, ready, layout(*size)) for name, ready in PAGES.items() for size in SIZES])
