"""Axonometric plant views in a real browser: chips, clicks, keyboard, close-up zoom, HU/EN, no overflow."""
import argparse
import re
from pathlib import Path
from playwright.sync_api import sync_playwright

# (select value, class, parts, EN title start, HU title start, compact part used for the close-up check)
VIEWS = [
    ("ccgt", "gfiso-ccgt", 9, "Combined-cycle", "Kombinált", "9"),
    ("nuclear", "gfiso-pwr", 10, "Pressurised-water", "Nyomottvizes", "1"),
    ("wind", "gfiso-wind", 6, "Wind turbine", "Szélerőmű", "2"),
    ("solar", "gfiso-solar", 6, "Solar power plant", "Naperőmű", "4"),
    ("battery", "gfiso-bess", 6, "Battery energy", "Akkumulátoros", "3"),
    ("hydro", "gfiso-hydro", 8, "Hydropower plant", "Vízerőmű", "3"),
]


def box(page):
    return [float(v) for v in page.locator(".gf-engineering svg[role=group]").first.get_attribute("viewBox").split()]


def verify(browser, base, width, output):
    page = browser.new_page(viewport={"width": width, "height": 900 if width > 600 else 844}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.goto(base + "/", wait_until="networkidle")
    select = page.locator(".gf-engineering select")
    select.scroll_into_view_if_needed()
    for value, cls, count, en_title, hu_title, compact in VIEWS:
        if value != "ccgt":
            select.select_option(value)
        if value == "ccgt":  # the flow diagram is the default; this test covers the axonometric equipment view
            page.locator('[data-eng-view="spatial"]').click()
        view = page.locator("." + cls)
        view.wait_for()
        chips = view.locator("button[data-id]")
        assert chips.count() == count, (cls, chips.count())
        assert view.locator("h4").inner_text().startswith(hu_title)
        full = box(page)
        # every chip selects its part and moves the highlight
        for i in range(1, count + 1):
            chips.nth(i - 1).click()
            assert chips.nth(i - 1).get_attribute("aria-pressed") == "true"
            assert view.locator("button[data-id][aria-pressed=true]").count() == 1
            lit = view.locator("[data-iso-part]").evaluate_all("g => g.filter(e => e.style.filter).map(e => e.dataset.isoPart)")
            assert lit and set(lit) == {str(i)}, (cls, i, lit)
            assert view.locator("p[aria-live]").inner_text().strip() != ""
        # direct click on the drawing and keyboard activation
        view.locator('[data-iso-part="3"]').first.dispatch_event("click")
        assert chips.nth(2).get_attribute("aria-pressed") == "true"
        view.locator('g[role=button][data-iso-part="1"]').focus()
        page.keyboard.press("Enter")
        assert chips.nth(0).get_attribute("aria-pressed") == "true"
        # close-up on a compact part, back to the full view
        reset = view.locator("button:not([data-id]):not([data-iso-animation])").filter(has_text=re.compile("Teljes nézet|Full view"))
        chips.nth(int(compact) - 1).click()
        zoomed = box(page)
        assert zoomed[2] < full[2] * 0.8 and reset.is_visible(), (cls, zoomed, full)
        reset.click()
        assert box(page) == full and not reset.is_visible()
        # language round trip
        page.evaluate("GFI18n.set('en')")
        assert page.locator("." + cls + " h4").inner_text().startswith(en_title)
        page.evaluate("GFI18n.set('hu')")
        assert page.locator("." + cls + " h4").inner_text().startswith(hu_title)
        assert not page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth"), "page overflow"
        if output and width in (390, 1440):
            page.locator("." + cls).screenshot(path=output / f"{cls}-{width}.png", animations="disabled")
    assert not errors, errors
    page.close()
    print(f"OK {width}px · axonometric views: chips, click, keyboard, close-up, HU/EN, overflow")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("base")
    parser.add_argument("--screenshots", type=Path)
    args = parser.parse_args()
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(channel="chrome")
        except Exception:
            browser = pw.chromium.launch()
        for width in (320, 390, 1440):
            verify(browser, args.base.rstrip("/"), width, args.screenshots)
        browser.close()
