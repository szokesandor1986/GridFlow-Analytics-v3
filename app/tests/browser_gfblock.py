"""Séma-nézet valódi böngészőben: Séma/Térhatású váltó, mind a hét technológia, lépések, kattintás, billentyűzet,
HU/EN váltás, sötét/világos téma, 320/390/1440 px, mozgás be és ki, nincs oldalszintű túlcsordulás és oldalhiba.
Használat: python3 tests/browser_gfblock.py http://127.0.0.1:8765 [--screenshots DIR]"""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright
from eng_helper import Tech

TECH = ["ccgt", "nuclear", "hydro", "wind", "solar", "sub", "battery"]
# technológia: (variánsgombok száma, csúszkák száma, angol cím eleje)
DETAIL = {
    "ccgt": (2, 2, "Combined-cycle cogeneration plant"),
    "nuclear": (3, 4, "Nuclear power plant"),
    "hydro": (0, 3, "Hydropower plant"),
    "wind": (0, 3, "Wind turbine"),
    "solar": (0, 3, "Solar power plant"),
    "battery": (0, 3, "Battery storage"),
}


def open_page(browser, base, width, theme, motion):
    ctx = browser.new_context(
        viewport={"width": width, "height": 900 if width > 600 else 844},
        reduced_motion="no-preference" if motion else "reduce",
    )
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.goto(base + "/", wait_until="networkidle")
    page.wait_for_selector(".now-extra", state="attached")
    page.evaluate("document.querySelectorAll('.now-extra, .now-extra details').forEach(d => { d.open = true; })")
    if page.locator("html").get_attribute("data-theme") != theme:
        page.locator("#themeBtn").click()
    assert page.locator("html").get_attribute("data-theme") == theme
    return ctx, page, errors


def verify(browser, base, width, theme, motion, output):
    ctx, page, errors = open_page(browser, base, width, theme, motion)
    eng = page.locator(".gf-engineering")
    eng.scroll_into_view_if_needed()
    select = Tech(eng)
    tag = f"{width}-{theme}-{'mozgas' if motion else 'allo'}"

    # alapértelmezés: térhatású nézet, három gomb (Séma, Térhatású, Vezetett animáció: a gázturbinás erőműnek van jelenete), még nincs séma a DOM-ban
    assert eng.locator(".gf-eng-view button").count() == 3
    assert eng.locator('.gf-eng-view button[aria-pressed="true"]').get_attribute("data-view") == "iso"
    assert eng.locator(".pl, .gfb").count() == 0 and eng.locator("svg[role=group]").count() >= 1

    eng.locator('button[data-view="block"]').click()
    assert eng.locator('button[data-view="block"]').get_attribute("aria-pressed") == "true"

    for tech in TECH:
        select.select_option(tech)
        if tech == "sub":
            box = eng.locator(".gfb")
            box.wait_for()
            assert box.get_attribute("data-scheme") == "sub"
            assert box.locator("svg.gfb-svg [data-n]").count() == 6
            box.locator(".gfb-next").click()
            assert box.locator("svg.gfb-stepping").count() == 1 and box.locator(".gfb-text strong").count() == 1
            box.locator(".gfb-next").click()
            box.locator(".gfb-prev").click()
            node = box.locator("svg g[role=button]").last
            node.focus()
            page.keyboard.press("Enter")
            assert box.locator("[data-n].gfb-on").count() >= 1
            if output and width in (390, 1440):
                box.screenshot(path=output / f"sema-sub-{tag}.png", animations="disabled")
        else:
            variants, sliders, en_title = DETAIL[tech]
            pl = eng.locator(".pl")
            pl.wait_for()
            assert pl.locator(".pl-svg .pl-part").count() >= 6, tech
            assert pl.locator(".pl-var button").count() == variants, tech
            assert pl.locator('input[type="range"]').count() == sliders, (tech, pl.locator('input[type="range"]').count())
            assert pl.locator(".pl-layers button").count() >= 3
            # elem kijelölése: az adatlap fejléce változik, a csúszka a számított értéket
            before = pl.locator(".pl-dos").inner_text()
            pl.locator(".pl-svg .pl-part").nth(2).dispatch_event("click")
            assert pl.locator(".pl-dos").inner_text() != before
            rng = pl.locator('input[type="range"]').first
            calc_before = pl.inner_text()
            rng.evaluate("e => { e.value = e.min; e.dispatchEvent(new Event('input', {bubbles: true})); }")
            assert pl.inner_text() != calc_before, (tech, "a csúszka nem változtat a számításon")
            assert "<sub>" not in pl.locator(".pl-calc").inner_text(), (tech, "a képlet jelölése szövegként jelent meg")
            for v in range(variants):
                pl.locator(".pl-var button").nth(v).click()
                assert pl.locator(".pl-svg .pl-part").count() >= 4
            if output and width in (390, 1440):
                eng.screenshot(path=output / f"sema-{tech}-{tag}.png", animations="disabled")
        assert not page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth"), (tech, "oldal-túlcsordulás")

    # mozgás: be → a folyamatok mozognak, ki → állnak
    select.select_option("ccgt")
    anim = eng.locator(".pl-run").first.evaluate("e => getComputedStyle(e).animationName")
    if motion:
        assert anim != "none", anim
    else:
        assert anim == "none", anim

    # angolul minden szöveg angol, és a nézet megmarad
    page.evaluate("GFI18n.set('en')")
    for tech in TECH:
        select.select_option(tech)
        if tech == "sub":
            eng.locator(".gfb").wait_for()
            continue
        pl = eng.locator(".pl")
        pl.wait_for()
        assert pl.locator("h3").first.inner_text().startswith(DETAIL[tech][2]), (tech, pl.locator("h3").first.inner_text())
        text = pl.inner_text() + " " + pl.evaluate("e => [...e.querySelectorAll('.pl-svg text')].map(t => t.textContent).join(' ')")
        hun = [w for w in text.split() if any(c in "áéíóöőúüű" for c in w.lower())]
        hun = [w for w in hun if not w.startswith("Kelenföld")]
        assert not hun, (tech, hun[:8])
        pl.locator(".pl-svg .pl-part").nth(1).dispatch_event("click")
        dos = pl.locator(".pl-dos").inner_text()
        assert not any(c in "áéíóöőúüű" for c in dos.lower()), (tech, dos[:120])
        if output and width in (390, 1440) and theme == "dark" and motion:
            eng.screenshot(path=output / f"sema-{tech}-en-{tag}.png", animations="disabled")
    assert eng.locator('button[data-view="block"]').inner_text() == "Schematic"
    page.evaluate("GFI18n.set('hu')")
    select.select_option("wind")
    assert eng.locator(".pl h3").first.inner_text().startswith("Szélerőmű")

    # a nézet megmarad újratöltés után
    page.reload(wait_until="networkidle")
    page.wait_for_selector(".now-extra", state="attached")
    page.evaluate("document.querySelectorAll('.now-extra, .now-extra details').forEach(d => { d.open = true; })")
    eng = page.locator(".gf-engineering")
    eng.scroll_into_view_if_needed()
    assert eng.locator('button[data-view="block"]').get_attribute("aria-pressed") == "true"
    eng.locator('button[data-view="iso"]').click()
    assert eng.locator(".pl, .gfb").count() == 0 and eng.locator("svg[role=group]").count() >= 1

    assert not errors, errors
    ctx.close()
    print(f"OK {tag} · váltó, 6 részletes séma + alállomás, csúszkák, rétegek, HU/EN, mozgás, túlcsordulás", flush=True)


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
