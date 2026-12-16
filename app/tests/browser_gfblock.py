"""Elvi sémák valódi böngészőben: Séma/Térhatású váltó, mind a hét technológia, lépések, kattintás, billentyűzet,
HU/EN váltás, sötét/világos téma, 320/390/1440 px, mozgás be és ki, nincs oldalszintű túlcsordulás és oldalhiba.
Használat: python3 tests/browser_gfblock.py http://127.0.0.1:8765 [--screenshots DIR]"""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright

TECH = ["ccgt", "nuclear", "hydro", "wind", "solar", "sub", "battery"]
NODES = {"ccgt": 12, "nuclear": 10, "hydro": 8, "wind": 6, "solar": 5, "sub": 6, "battery": 6}


def open_page(browser, base, width, theme, motion):
    ctx = browser.new_context(
        viewport={"width": width, "height": 900 if width > 600 else 844},
        reduced_motion="no-preference" if motion else "reduce",
    )
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.goto(base + "/", wait_until="networkidle")
    if page.locator("html").get_attribute("data-theme") != theme:
        page.locator("#themeBtn").click()
    assert page.locator("html").get_attribute("data-theme") == theme
    return ctx, page, errors


def verify(browser, base, width, theme, motion, output):
    ctx, page, errors = open_page(browser, base, width, theme, motion)
    eng = page.locator(".gf-engineering")
    eng.scroll_into_view_if_needed()
    select = eng.locator("select")
    tag = f"{width}-{theme}-{'mozgas' if motion else 'allo'}"

    # alapértelmezés: a térhatású nézet, a váltó két gombbal, a séma még nincs a DOM-ban
    views = eng.locator(".gf-eng-view button")
    assert views.count() == 2
    assert eng.locator('.gf-eng-view button[aria-pressed="true"]').get_attribute("data-view") == "iso"
    assert eng.locator(".gfb").count() == 0 and eng.locator("svg[role=group]").count() >= 1

    eng.locator('button[data-view="block"]').click()
    assert eng.locator('button[data-view="block"]').get_attribute("aria-pressed") == "true"
    assert eng.locator(".gfb").count() == 1

    for tech in TECH:
        select.select_option(tech)
        box = eng.locator(".gfb")
        box.wait_for()
        assert box.get_attribute("data-scheme") == tech
        svg = box.locator("svg.gfb-svg")
        assert svg.get_attribute("aria-label")
        assert svg.locator("[data-n]").count() == NODES[tech], (tech, svg.locator("[data-n]").count())
        assert svg.locator("g[role=button][tabindex='0']").count() == NODES[tech], tech
        assert box.locator(".gfb-legend li").count() >= 1
        # a „Teljes ábra” szöveg és a lépéslépegetés
        text = box.locator(".gfb-text")
        assert len(text.inner_text()) > 40
        box.locator(".gfb-next").click()
        assert box.locator("svg.gfb-stepping").count() == 1
        first = text.inner_text()
        assert first.startswith("1. "), first
        assert box.locator("[data-n].gfb-on").count() >= 1 and box.locator("[data-f].gfb-on").count() >= 1
        box.locator(".gfb-next").click()
        second = text.inner_text()
        assert second.startswith("2. ") and second != first
        box.locator(".gfb-prev").click()
        assert text.inner_text() == first
        # a lépésszöveg cseréje, nem halmozása
        assert text.locator("strong").count() == 1
        # kattintás egy csomóponton a hozzá tartozó lépésre ugrik
        node = svg.locator("g[role=button]").nth(NODES[tech] - 1)
        node.focus()
        page.keyboard.press("Enter")
        assert box.locator("[data-n].gfb-on").count() >= 1
        box.locator(".gfb-all").click()
        assert box.locator("svg.gfb-stepping").count() == 0
        # a rajz nem lóg ki az oldalból
        assert not page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth"), (tech, "oldal-túlcsordulás")
        if output and width in (390, 1440) and theme in ("dark", "light"):
            box.screenshot(path=output / f"sema-{tech}-{tag}.png", animations="disabled")

    # akkumulátor: töltés/kisütés váltó
    select.select_option("battery")
    box = eng.locator(".gfb")
    modes = box.locator(".gfb-mode")
    assert modes.count() == 2
    d_before = box.locator('[data-f="d1"] .gfb-pipe').get_attribute("d")
    modes.nth(1).click()
    d_after = eng.locator('.gfb [data-f="d1"] .gfb-pipe').get_attribute("d")
    assert d_before != d_after
    assert eng.locator('.gfb .gfb-mode[aria-pressed="true"]').inner_text() == "Töltés"
    if output and width == 1440 and theme == "dark":
        eng.locator(".gfb").screenshot(path=output / f"sema-battery-toltes-{tag}.png", animations="disabled")

    # mozgás: be → fut az animáció; ki → áll
    select.select_option("ccgt")
    name = eng.locator(".gfb [data-f='cg'] .gfb-p").evaluate("e => getComputedStyle(e).animationName")
    dash = eng.locator(".gfb [data-f='cg'] .gfb-p").evaluate("e => getComputedStyle(e).strokeDasharray")
    if motion:
        assert name == "gfb-dash", name
    else:
        assert name == "none" and dash == "none", (name, dash)

    # HU/EN körút, a váltó és a nézet megmarad
    page.evaluate("GFI18n.set('en')")
    assert eng.locator(".gfb-text").inner_text().startswith("Two cycles"), eng.locator(".gfb-text").inner_text()[:60]
    assert eng.locator('button[data-view="block"]').inner_text() == "Schematic"
    assert eng.locator('button[data-view="iso"]').inner_text() == "Axonometric"
    assert eng.locator(".gfb-legend li").first.inner_text().strip() == "Air"
    assert eng.locator(".gfb svg").get_attribute("aria-label") == "Combined-cycle gas turbine power plant"
    eng.locator(".gfb-next").click()
    assert eng.locator(".gfb-text").inner_text().startswith("1. Compressing the air")
    if output and width in (390, 1440) and theme == "dark" and motion:
        eng.locator(".gfb").screenshot(path=output / f"sema-ccgt-en-{tag}.png", animations="disabled")
    page.evaluate("GFI18n.set('hu')")
    assert eng.locator(".gfb-text").inner_text().startswith("Két körfolyamat") or eng.locator(".gfb-text").inner_text().startswith("1. Levegő sűrítése")

    # vissza a térhatású nézetre, és a választás megmarad újratöltés után
    eng.locator('button[data-view="iso"]').click()
    assert eng.locator(".gfb").count() == 0 and eng.locator("svg[role=group]").count() >= 1
    eng.locator('button[data-view="block"]').click()
    page.reload(wait_until="networkidle")
    eng = page.locator(".gf-engineering")
    eng.scroll_into_view_if_needed()
    assert eng.locator('button[data-view="block"]').get_attribute("aria-pressed") == "true"
    assert eng.locator(".gfb").count() == 1

    assert not errors, errors
    ctx.close()
    print(f"OK {tag} · váltó, 7 séma, lépések, billentyűzet, HU/EN, mozgás, túlcsordulás", flush=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("base")
    ap.add_argument("--screenshots", type=Path)
    a = ap.parse_args()
    if a.screenshots:
        a.screenshots.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(channel="chrome")
        except Exception:
            browser = pw.chromium.launch()
        for width in (1440, 390, 320):
            for theme in ("dark", "light"):
                verify(browser, a.base.rstrip("/"), width, theme, True, a.screenshots)
        verify(browser, a.base.rstrip("/"), 1440, "dark", False, a.screenshots)
        browser.close()
