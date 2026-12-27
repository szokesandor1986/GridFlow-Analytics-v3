"""Térkép-interakciók (a kivezetett network-integrated.yml prototípus-teszt még le nem fedett ellenőrzései).

Lefedi: a geometria változatlanságát kijelölés és nyelvváltás közben, a hálózati elemválasztó angol fejlécét,
a jelmagyarázat megnyitását, a feszültségszintek ki-/bekapcsolását (a rajz és az állapot együtt változik, visszaállítható),
az EU-nézetet és a mobilon az ujjal nagyítást (pinch). A többi térképes ellenőrzés a browser_gridflow.py-ban van.
Futtatás: python3 tests/serve_demo.py 8766 &  python3 tests/browser_map_interaction.py http://127.0.0.1:8766
"""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright


def verify(browser, base, width, theme, output):
    page = browser.new_page(viewport={"width": width, "height": 1000}, reduced_motion="reduce",
                            has_touch=width < 600, is_mobile=width < 600)
    page.add_init_script(f"localStorage.setItem('gf-theme','{theme}')")
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.goto(base + "/magyarorszag.html?demo&lang=hu#nowMapBox", wait_until="domcontentloaded")
    box = page.locator("#nowMapBox")
    box.locator(".gm-grid-hu path").first.wait_for(state="attached", timeout=60000)
    box.locator(".gm-p").first.wait_for(state="attached", timeout=60000)
    box.locator(".network-inspector").wait_for(state="attached")

    def paths(sel):
        return box.locator(sel).evaluate_all("a => a.map(x => x.getAttribute('d'))")

    all_before = paths(".gm-svg path")
    grid_before = paths(".gm-grid-hu path")
    assert len(grid_before) >= 2, "a hálózati rajzban nincsenek feszültségszintenkénti vonalcsoportok"

    # 1. a kijelölés nem mozdítja el a hálózat geometriáját (az első opció az alállomás, az utolsó vezetékszakasz)
    inspector = box.locator(".network-inspector")
    select = inspector.locator("select")
    count = inspector.locator("option").count()
    assert count > 10
    select.select_option(index=1)
    inspector.get_by_text("Alállomás", exact=True).wait_for()
    select.select_option(index=count - 1)
    select.select_option(index=0)
    assert paths(".gm-grid-hu path") == grid_before, "a kijelölés megváltoztatta a hálózat geometriáját"

    # 2. nyelvváltás: angol fejléc az elemválasztón, a geometria ugyanaz, visszaváltás után magyar
    page.locator("#gfLangBtn").click()
    inspector.get_by_text("Network element technical data", exact=True).wait_for()
    assert paths(".gm-svg path") == all_before, "a nyelvváltás megváltoztatta a térkép geometriáját"
    page.locator("#gfLangBtn").click()
    inspector.get_by_text("Hálózati elem műszaki adatlapja", exact=True).wait_for()

    # 3. a jelmagyarázat megnyitható és látható
    details = box.locator(".map-explain")
    details.locator("summary").click()
    assert details.locator("#nowLegend").is_visible(), "a jelmagyarázat nem látszik"
    details.locator("summary").click()

    # 3b. billentyűzet: az erőművek együtt egyetlen Tab-megálló, belül a nyilak léptetnek körbe
    plants = box.locator(".gm-l-plants")
    assert plants.locator('.gm-p[tabindex="0"]').count() == 1 and plants.get_attribute("aria-label"), "az erőművek nem egyetlen Tab-megállót adnak"
    first, active = plants.locator(".gm-p").first, "() => document.activeElement.getAttribute('data-id')"
    first.focus(); start = page.evaluate(active)
    page.keyboard.press("ArrowRight"); second = page.evaluate(active)
    page.keyboard.press("End"); end = page.evaluate(active); page.keyboard.press("ArrowRight")
    assert len({start, second, end}) == 3 and page.evaluate(active) == start, "a nyilak nem léptetnek körbe az erőműveken"
    assert plants.locator('.gm-p[tabindex="0"]').count() == 1, "léptetés után is egyetlen Tab-megálló marad"
    page.evaluate("document.activeElement.blur()")

    # 4. feszültségszintek: kétszeri kattintás oda-vissza, a rajz és az állapot együtt változik, a végén az eredeti állapot
    levels = box.locator(".gm-grid-legend button[data-k]")
    assert levels.count() >= 2
    for i in range(levels.count()):
        level = levels.nth(i)
        k = level.get_attribute("data-k")
        initial = level.get_attribute("aria-pressed")
        for _ in range(2):
            level.click()
            on = level.get_attribute("aria-pressed") == "true"
            for node in box.locator(f".gm-grid-hu .gm-g-{k}").all():
                assert node.is_visible() == on, f"feszültségszint {k}: a rajz nem követi a kapcsolót"
            hidden_cls = box.locator(".gm-svg").evaluate("(e, k) => e.classList.contains('gm-gh-' + k)", k)
            assert hidden_cls != on, f"feszültségszint {k}: az állapotosztály nem követi a kapcsolót"
        assert level.get_attribute("aria-pressed") == initial, f"feszültségszint {k}: nem állt vissza"

    # 5. mobilon ujjal nagyítás (pinch), majd alaphelyzet
    if width < 600:
        svg = box.locator(".gm-svg")
        svg.scroll_into_view_if_needed()
        point = svg.evaluate("""e => {
            const r = e.getBoundingClientRect();
            for (let y = r.top + 35; y < r.bottom - 35; y += 15)
              for (let x = r.left + 80; x < r.right - 80; x += 15)
                if ([x - 25, x + 25].every(a => { const t = document.elementFromPoint(a, y); return t && e.contains(t) && !t.closest('.gm-p,.gm-sub'); }))
                  return {x, y};
            return null; }""")
        assert point, "nincs szabad felület a pinch-hez"
        cdp = page.context.new_cdp_session(page)
        px, py = point["x"], point["y"]
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": px - 25, "y": py, "id": 1}, {"x": px + 25, "y": py, "id": 2}]})
        for d in (35, 45, 55, 70):
            cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": px - d, "y": py, "id": 1}, {"x": px + d, "y": py, "id": 2}]})
            page.wait_for_timeout(80)
        box.locator(".gm-zoomed").wait_for(state="attached", timeout=8000)
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        box.locator('[data-z="reset"]').click()

    # 6. nagyítás gombbal, majd az EU-nézet (ha van) és vissza
    for _ in range(3):
        box.locator('[data-z="in"]').click()
    box.locator(".gm-z3").wait_for(state="attached")
    box.locator('[data-z="reset"]').click()
    if box.locator('[data-z="eu"]').count():
        box.locator('[data-z="eu"]').click()
        box.locator(".gm-grid-eu path").first.wait_for(state="attached", timeout=30000)
        box.locator('[data-z="reset"]').click()
    assert paths(".gm-grid-hu path") == grid_before, "a nagyítás és az EU-nézet után megváltozott a geometria"

    if output and width in (390, 1440):
        box.screenshot(path=output / f"terkep-interakcio-{width}-{theme}.png", animations="disabled")
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("base")
    parser.add_argument("--screenshots", type=Path)
    args = parser.parse_args()
    if args.screenshots:
        args.screenshots.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for width in (1440, 390, 320):
            for theme in ("dark", "light"):
                verify(browser, args.base.rstrip("/"), width, theme, args.screenshots)
                print(f"OK {width}-{theme} · térkép-interakciók: geometria, EN fejléc, jelmagyarázat, feszültségszintek, nagyítás/EU/pinch")
        browser.close()
