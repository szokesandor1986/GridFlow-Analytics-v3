"""Magyarország oldal (E11) valódi böngészőben, demó adattal: a docs/38 ellenőrző lista minden sora, a fülek működése, régi hivatkozások, elrendezés.
Futtatás:  python -I tests/test_magyarorszag_browser.py   (kb. egy perc, négy szálon)"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fules_oldal import PANELS, functions, layout, run  # noqa: E402

PAGE, DOC = "magyarorszag.html", "38-magyarorszag-ellenorzolista.md"
READY = ("#rzHost svg", "#nowMapBox .network-inspector")
LIMIT = 8                                       # képernyő, 1440×900-on (34-europai-koncepcio.md)


def tabs(c):
    page = c.page()
    state = page.evaluate(PANELS)
    c.ok(len(state) == 4, f"négy fejezetben vannak fülek ({len(state)})")
    c.ok(all(s["one"] and s["stop"] and s["named"] for s in state), f"mindenhol egy nyitott fül van, a panelek nevet kapnak ({state})")
    for part in ("rendszerkep.html", "muszaki.html", "idojaras.html", "aszaly.html", "foldgaz.html"):
        c.ok(not any("/" + part in u for u in page.loaded), f"a rejtett fül tartalma nem töltődik előre: {part}")
    day = page.locator("#tNetDay")
    day.scroll_into_view_if_needed()
    day.focus()
    page.keyboard.press("ArrowRight")
    c.ok(page.evaluate("document.activeElement.id") == "tNetSk" and page.locator("#pNetSk").is_visible() and not page.locator("#pNetDay").is_visible(), "a jobbra nyíl a következő fülre lép és megnyitja")
    page.wait_for_selector("#skCard svg", timeout=15000)
    c.ok(any("/rendszerkep.html" in u for u in page.loaded), "a fül tartalma az első megnyitáskor töltődik be")
    page.keyboard.press("End")
    c.ok(page.evaluate("document.activeElement.id") == "tNetAll", "az End az utolsó fülre ugrik")
    page.keyboard.press("ArrowRight")
    c.ok(page.evaluate("document.activeElement.id") == "tNetDay", "az utolsó fül után az első jön")
    c.ok(all(s["one"] and s["stop"] for s in page.evaluate(PANELS)), "váltás után is egy fül van nyitva")
    page.evaluate("GFI18n.set ? GFI18n.set('en') : document.querySelector('#gfLang,[data-lang-toggle]').click()")
    page.wait_for_timeout(400)
    left = page.evaluate("[...document.querySelectorAll('.pg-tabs [role=tab]')].map(b=>b.textContent).filter(t=>/[áéíóöőúüű]/i.test(t))")
    c.ok(not left and page.locator("#tNetOut").inner_text() == "Outages and constraints", f"a fülek angolul is olvashatók ({left})")


def links(c):
    """A régi hivatkozások a rejtett fülbe is odatalálnak."""
    for hash_, panel in (("#net", "pNetOut"), ("#outHost", "pNetOut"), ("#aszaly", "aszaly"), ("#integrated-map", "nowPMap"), ("#napigorbek", "pNetDay")):
        page = c.page(hash_)
        page.wait_for_timeout(1500)
        got = page.evaluate("([h,p])=>{const e=document.querySelector(h),b=document.getElementById(p);return [!b.hidden,e?Math.round(e.getBoundingClientRect().top):null]}", [hash_, panel])
        c.ok(got[0] and got[1] is not None and -40 <= got[1] <= 500, f"{hash_}: a hivatkozás megnyitja a fület és odagörget ({got})")
        page.context.close()


def constraint(c):
    """A kiesések fülén a térkép és a két lista együtt működik."""
    page = c.page("#net")
    page.wait_for_selector("#cnHost svg, #cnHost table, #cnHost button", timeout=20000)
    row = page.locator("#cnHost [role=button], #cnHost button.cn-row, #cnHost tr[tabindex]").first
    row.scroll_into_view_if_needed()
    row.click()
    page.wait_for_timeout(300)
    c.ok(page.locator("#netDetail .cn-hint").count() == 0, "a listában választott korlátozó elem részletei megjelennek")
    c.ok(page.locator("#netMap svg").first.is_visible(), "a kiesések térképe a fül megnyitása után rendes méretű")


CASES = [functions(DOC, ("Most",)), functions(DOC, ("Hálózat",)), functions(DOC, ("Időjárás", "Földgáz")), tabs, links, constraint,
         layout(1440, 900, "dark", LIMIT), layout(820, 1180, "light", LIMIT), layout(390, 844, "dark", LIMIT), layout(320, 700, "light", LIMIT)]
run([(PAGE, READY, fn) for fn in CASES])
