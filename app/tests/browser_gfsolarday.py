"""Napszakos naperőmű-jelenet valós böngészőben (demo adattal): csúszka, napléptetés, lejátszás, HU/EN, mozgás ki/be, túlcsordulás."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright
from eng_helper import Tech

ACC = "áéíóöőúüű"


def open_page(browser, base, width, theme, motion):
    ctx = browser.new_context(viewport={"width": width, "height": 900 if width > 600 else 844},
                              reduced_motion="no-preference" if motion else "reduce")
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.goto(base + "/technologia.html?t=ccgt&demo", wait_until="networkidle")
    page.wait_for_selector("#tcNav .gf-eng-types")
    if page.locator("html").get_attribute("data-theme") != theme:
        page.locator("#themeBtn").dispatch_event("click")      # keskeny telefonon a kapcsoló a menü alján van: a helyét a test_menu_browser.py nézi
    assert page.locator("html").get_attribute("data-theme") == theme
    return ctx, page, errors


def verify(browser, base, width, theme, motion, output):
    ctx, page, errors = open_page(browser, base, width, theme, motion)
    tag = f"{width}-{theme}-{'mozgas' if motion else 'allo'}"
    eng = page.locator(".gf-engineering")
    eng.scroll_into_view_if_needed()
    Tech(eng).select_option("solar")
    eng.locator('button[data-view="iso"]').click()
    sd = eng.locator(".sd")
    sd.locator(".sd-svg path").first.wait_for(timeout=15000)
    assert sd.locator(".sd-title").count() == 1
    assert sd.locator(".sd-read > div").count() >= 6
    n_hours = int(sd.locator(".sd-range").get_attribute("max")) + 1
    assert n_hours in (23, 24, 25), n_hours

    # az óra-csúszka a kijelzést és az ábrát is változtatja; hiányzó adat soha nem 0-ként jelenik meg
    sd.scroll_into_view_if_needed()
    rng = sd.locator(".sd-range")
    rng.evaluate("e => { e.value = 3; e.dispatchEvent(new Event('input', {bubbles: true})); }")
    night = sd.locator(".sd-read").inner_text()
    cx_night = sd.locator(".sd-cur").get_attribute("x1")
    assert "03:00–04:00" in sd.locator(".sd-out").inner_text()
    assert ("horizont alatt" in night) or ("below horizon" in night)
    assert sd.locator(".sd-ray").count() == 0 and sd.locator("circle").count() == 0, "éjjel nincs napkorong és sugár"
    rng.evaluate("e => { e.value = 12; e.dispatchEvent(new Event('input', {bubbles: true})); }")
    assert sd.locator(".sd-cur").get_attribute("x1") != cx_night
    assert sd.locator(".sd-ray").count() == 1 and sd.locator("circle").count() == 1, "délben van napkorong és sugár"
    assert "W/m²" in sd.locator(".sd-read").inner_text()

    # kattintás a diagramra az órát állítja
    box = sd.locator(".sd-svg").bounding_box()
    sd.locator(".sd-svg").click(position={"x": box["width"] * 0.62, "y": box["height"] * 0.58})
    assert int(rng.input_value()) != 12

    # napléptetés
    day0 = sd.locator(".sd-day").inner_text()
    if sd.locator(".sd-prev").is_enabled():
        sd.locator(".sd-prev").click()
        assert sd.locator(".sd-day").inner_text() != day0
        assert sd.locator(".sd-next").is_enabled()
        sd.locator(".sd-next").click()
        assert sd.locator(".sd-day").inner_text() == day0

    # lejátszás: mozgással lépteti az órát, mozgás nélkül le van tiltva
    play = sd.locator(".sd-play")
    if motion:
        rng.evaluate("e => { e.value = 8; e.dispatchEvent(new Event('input', {bubbles: true})); }")
        play.click()
        page.wait_for_timeout(1500)
        assert int(rng.input_value()) > 8, "a lejátszás léptet"
        play.click()
        assert play.get_attribute("aria-pressed") == "false"
        anim = sd.locator(".sd-ray").evaluate("e => getComputedStyle(e).animationName")
        assert anim != "none", anim
    else:
        assert play.is_disabled()
        rng.evaluate("e => { e.value = 12; e.dispatchEvent(new Event('input', {bubbles: true})); }")
        anim = sd.locator(".sd-ray").evaluate("e => getComputedStyle(e).animationName")
        assert anim == "none", anim

    # adattábla és összegzés
    assert sd.locator(".sd-tab tbody tr").count() == n_hours
    assert sd.locator(".sd-sum li").count() == 3
    assert not page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth"), "oldal-túlcsordulás"
    # az SVG-szöveg olvasható méretű (a képernyőn mért betűméret)
    fs = sd.locator(".sd-s").first.evaluate("e => { const r = e.getBoundingClientRect(); return r.height; }")
    assert fs >= 8, ("túl kicsi felirat", fs)
    if output and width in (390, 1440):
        output.mkdir(parents=True, exist_ok=True)
        sd.screenshot(path=output / f"solarday-hu-{tag}.png", animations="disabled")

    # angol: nincs magyar ékezetes betű a jelenetben, a nézet megmarad
    page.evaluate("GFI18n.set('en')")
    sd = page.locator(".gf-engineering .sd")
    sd.locator(".sd-svg path").first.wait_for()
    txt = sd.inner_text() + " " + sd.locator(".sd-svg").evaluate("e => e.textContent")
    hun = [w for w in txt.split() if any(c in ACC for c in w.lower())]
    assert not hun, hun[:8]
    assert "Hour" in sd.locator(".sd-hr").inner_text() and "Play" in sd.locator(".sd-play").inner_text()
    if output and width in (390, 1440) and theme == "dark" and motion:
        sd.screenshot(path=output / f"solarday-en-{tag}.png", animations="disabled")
    page.evaluate("GFI18n.set('hu')")
    assert "Óra" in page.locator(".gf-engineering .sd .sd-hr").inner_text()
    assert not errors, errors
    ctx.close()
    print(f"OK {tag} · napszakos jelenet: csúszka, kattintás, napléptetés, lejátszás/mozgás, HU/EN, túlcsordulás", flush=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("base")
    ap.add_argument("--screenshots", type=Path)
    a = ap.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome") if False else pw.chromium.launch()
        for width in (1440, 390, 320):
            for theme in ("dark", "light"):
                verify(browser, a.base.rstrip("/"), width, theme, True, a.screenshots)
        verify(browser, a.base.rstrip("/"), 1440, "dark", False, a.screenshots)
        browser.close()
