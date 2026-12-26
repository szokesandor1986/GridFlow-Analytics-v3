"""Targeted replay and market chart checks against a served v3 snapshot."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright


def verify(browser, base, width, output):
    page = browser.new_page(viewport={"width": width, "height": 900}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.goto(base + "/magyarorszag.html?demo&lang=hu#nowMapBox", wait_until="domcontentloaded")
    panel = page.locator(".map-replay")
    assert panel.locator("dl").is_hidden()  # live snapshot: values are in the headline cards, not repeated
    panel.locator(".switch").click()
    assert panel.locator("dl").is_visible()
    slider = panel.locator("[type=range]")
    page.wait_for_function("document.querySelector('.map-replay [type=range]')?.max > 0")
    assert slider.is_enabled()
    first = panel.locator("time").inner_text()
    slider.focus()
    slider.press("ArrowRight")
    assert panel.locator("time").inner_text() != first
    panel.locator(".play").click()
    page.wait_for_function("Number(document.querySelector('.map-replay [type=range]').value) >= 2")
    panel.locator(".play").click()
    assert page.locator("#nowMap .gm-flow").count() > 0
    arrows = page.locator("#nowMap .gm-flow")
    assert arrows.first.evaluate("p => getComputedStyle(p).animationName") == "none"
    page.emulate_media(reduced_motion="no-preference")
    styles = arrows.evaluate_all("paths => paths.map(p => [getComputedStyle(p).animationName, getComputedStyle(p).animationDuration, getComputedStyle(p).strokeWidth])")
    assert all(s[0] == "gm-dash" for s in styles)
    assert len({s[1] for s in styles}) > 1 and len({s[2] for s in styles}) > 1
    page.emulate_media(reduced_motion="reduce")
    assert panel.locator("dd").count() == 4
    page.locator("#nowMap .gm-p").first.dispatch_event("click")
    assert page.locator("#nowMapBox").get_attribute("data-map-mode") == "plants"
    page.locator('#nowMapBox [data-mode=system]').click()
    page.evaluate("GFI18n.set('en')")
    assert panel.locator("dt").all_text_contents() == ["Generation", "Demand", "Net imports", "Day-ahead price"]
    page.evaluate("GFI18n.set('hu')")
    assert panel.locator("dt").first.inner_text() == "Termelés"
    if output and width in (390, 1440):
        page.locator("#nowMapBox").screenshot(path=output / f"rendszerkep-{width}.png", animations="disabled")
    panel.locator(".switch").click()
    assert not slider.is_visible()
    assert panel.locator("dl").is_hidden()
    page.goto(base + "/piac.html?demo&lang=hu", wait_until="domcontentloaded")      # az árkép a Piac és hálózat oldalon van
    page.locator("#piac").scroll_into_view_if_needed()
    chart = page.locator("#pmChart svg")
    chart.wait_for()
    for lang in ("hu", "en", "hu"):
        page.evaluate("lang => GFI18n.set(lang)", lang)
        assert ("Day-ahead price" if lang == "en" else "Másnapi ár") in chart.get_attribute("aria-label")
        assert chart.evaluate("""svg => {
          const ticks = [...svg.querySelectorAll('.dl')];
          const bounds = svg.getBoundingClientRect();
          let end = bounds.left;
          return ticks.length > 0 && ticks.every(t => {
            const rect = t.getBoundingClientRect();
            const size = parseFloat(getComputedStyle(t).fontSize) * t.getScreenCTM().a;
            const ok = size >= 11.9 && rect.left >= end - 1 && rect.right <= bounds.right + 1;
            end = rect.right;
            return ok;
          });
        }""")
    assert not errors, errors
    page.close()
    print(f"OK {width}px · replay, playback, plant selection, HU/EN/HU and market axis")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("base")
    parser.add_argument("--screenshots", type=Path)
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        for width in (320,390,1440):
            verify(browser, args.base.rstrip("/"), width, args.screenshots)
        browser.close()
