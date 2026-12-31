"""A Forgó tömeg oldal vezetett sémája (GFTour „inertia” jelenet) valós böngészőben, demo adattal:
8 lépés, kamera, csúszka és a számolt érték, legutóbbi óra / legkisebb érték váltása, osztályábra, ugrás a frekvenciatámogatás kártyáról,
HU/EN (nincs magyar maradék az angolban), 1440/390/320 px, sötét/világos, mozgás be és ki, nincs oldalszintű túlcsordulás és oldalhiba.
Használat: python3 tests/browser_forgotomeg_tour.py http://127.0.0.1:8765 [--screenshots DIR]"""
import argparse
import re
from pathlib import Path
from playwright.sync_api import sync_playwright

ACC = "áéíóöőúüű"


def hungarian(text):
    return [w for w in text.split() if any(c in ACC for c in w.lower())]


def open_page(browser, base, width, theme, motion):
    ctx = browser.new_context(viewport={"width": width, "height": 900 if width > 600 else 844},
                              reduced_motion="no-preference" if motion else "reduce")
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
    page.goto(base + "/stabilitas.html?demo&lang=hu#forgotomeg", wait_until="networkidle")
    page.wait_for_selector("#forgotomeg #tourHost .tr", timeout=30000)
    if page.locator("html").get_attribute("data-theme") != theme:
        page.locator("#themeBtn").dispatch_event("click")      # keskeny telefonon a kapcsoló a menü alján van: a helyét a test_menu_browser.py nézi
        drained(page)
    assert page.locator("html").get_attribute("data-theme") == theme
    return ctx, page, errors


def drained(page):
    # téma- és nyelvváltás után a képernyő alatti ábrák egyenként rajzolódnak újra (GF.redraw): ezt megvárjuk
    page.wait_for_function("() => !window.GF || !GF.pending || !GF.pending()")


def show(page, sel):
    """A kártyák fülekre osztva élnek (E12): a látogató is a fülre kattint, hogy lássa őket."""
    tab = page.locator("#forgotomeg " + sel).evaluate("e => e.closest('.mod-pane').getAttribute('aria-labelledby')")
    page.locator("#" + tab).click()
    assert page.locator("#forgotomeg " + sel).is_visible(), sel


def num(text):
    return float(re.search(r"RoCoF\s*=\s*[−-]\s*([0-9]+[.,][0-9]+)", text).group(1).replace(",", "."))


def verify(browser, base, width, theme, motion, output):
    ctx, page, errors = open_page(browser, base, width, theme, motion)
    tag = f"{width}-{theme}-{'mozgas' if motion else 'allo'}"
    tr = page.locator("#forgotomeg #tourHost .tr")
    tr.scroll_into_view_if_needed()
    n = tr.locator(".tr-dot").count()
    assert n == 8, n
    boxes, titles = set(), []
    for i in range(n):
        tr.locator(".tr-dot").nth(i).click()
        assert tr.locator(".tr-kick").inner_text().startswith(f"{i + 1} / {n}"), i
        assert tr.locator("svg.tr-svg [data-p].on").count() >= 1, i
        titles.append(tr.locator(".tr-title").inner_text())
        boxes.add(tr.locator("svg.tr-svg").get_attribute("viewBox"))
        assert "NaN" not in tr.inner_text() and "undefined" not in tr.inner_text(), i
        assert tr.locator('[data-k="calc"]').inner_text().strip(), i
    assert len(set(titles)) == n, titles
    page.wait_for_timeout(1100)   # a kamerarepülés vége
    assert len(boxes) >= 4, boxes
    # a 4. lépés RoCoF-ja a csúszkától függ: nagyobb kiesés, nagyobb RoCoF
    tr.locator(".tr-dot").nth(3).click()
    rng = tr.locator('[data-k="v"]')
    mn, mx = rng.get_attribute("min"), rng.get_attribute("max")
    rng.evaluate("(e, v) => { e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); }", mn)
    low = num(tr.locator('[data-k="calc"]').inner_text())
    rng.evaluate("(e, v) => { e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); }", mx)
    high = num(tr.locator('[data-k="calc"]').inner_text())
    assert high > low * 3, (low, high)
    assert re.search(r"3[  ]?000 MW", tr.locator('[data-k="vv"]').inner_text()), tr.locator('[data-k="vv"]').inner_text()
    if motion:
        # a szinkrongépek forgórésze a frekvenciával lassul, a szélturbina (GFL) forgása állandó marad
        page.wait_for_timeout(2600)
        rates = page.evaluate("""() => { const svg = document.querySelector('#forgotomeg #tourHost .tr-svg'); const o = {};
          for (const a of svg.getAnimations({subtree: true})) { const n = a.animationName || '';
            if (!/^tr-(side|sidex|rp|spin)$/.test(n)) continue; const g = a.effect.target.closest('[data-p]');
            const k = (g ? g.dataset.p : '-'); (o[k] = o[k] || []).push(a.playbackRate); } return o; }""")
        assert rates.get("gas") and min(rates["gas"]) < 0.97, rates
        assert rates.get("pv") and min(rates["pv"]) == 1 and max(rates["pv"]) == 1, rates
    # legutóbbi óra / legkisebb érték: a forgó tömeg, így a RoCoF is változik
    tr.locator(".tr-dot").nth(7).click()
    now_txt = tr.locator('[data-k="calc"]').inner_text()
    tr.locator('.tr-seg button[data-d="min"]').click()
    min_txt = tr.locator('[data-k="calc"]').inner_text()
    assert now_txt != min_txt and "GWs" in min_txt, (now_txt, min_txt)
    assert tr.locator('.tr-seg button[data-d="min"]').get_attribute("aria-pressed") == "true"
    assert tr.locator('[data-inset="cls"].on svg rect').count() >= 3
    # a frekvenciatámogatás kártya gombjai a vezetett séma lépésére ugranak
    page.locator("#tInRes").click()         # a kártya másik fülön van (E12); a gombja a bemutató fülét is megnyitja
    assert not tr.is_visible()
    page.locator("#forgotomeg #cSupport [data-tour-step]").nth(1).scroll_into_view_if_needed()
    page.locator("#forgotomeg #cSupport [data-tour-step]").nth(1).click()
    assert tr.is_visible() and page.locator("#tInTour").get_attribute("aria-selected") == "true"
    assert tr.locator(".tr-kick").inner_text().startswith("5 / 8")
    assert page.locator("#forgotomeg #cSupport [data-tour-step]").count() == 4
    # a nézet és az állapot megmarad a területváltás előtt; a lépés szövege magyarul szól
    assert not [w for w in tr.locator(".tr-text").inner_text().split() if w.lower() in ("the", "frequency")]
    assert not page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth"), "oldal-túlcsordulás"
    if output and width in (390, 1440) and theme == "dark" and motion:
        output.mkdir(parents=True, exist_ok=True)
        for i in (0, 3, 5, 7):
            tr.locator(".tr-dot").nth(i).click()
            page.wait_for_timeout(1100)
            tr.screenshot(path=output / f"forgo-tomeg-vezetett-{tag}-lepes{i + 1}.png", animations="disabled")
    # angol: nincs magyar maradék, tizedespont
    page.evaluate("GFI18n.set('en')")
    drained(page)
    page.wait_for_function("document.querySelector('#forgotomeg #tourHost .tr-kick') && /Balance|Rotating|Loss|first|Inverter|Frequency|Control|data/i.test(document.querySelector('#forgotomeg #tourHost .tr-kick').innerText)")
    for i in range(n):
        tr.locator(".tr-dot").nth(i).click()
        txt = tr.locator(".tr-side").inner_text() + " " + tr.locator(".tr-main").inner_text()
        hun = [w for w in hungarian(txt) if w.strip(".,;:()") not in ("GWs",)]
        assert not hun, (i, hun[:8])
    tr.locator(".tr-dot").nth(3).click()
    assert re.search(r"RoCoF = −\d\.\d{3} Hz/s", tr.locator('[data-k="calc"]').inner_text()), tr.locator('[data-k="calc"]').inner_text()
    assert not page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth"), "oldal-túlcsordulás (EN)"
    page.evaluate("GFI18n.set('hu')")
    drained(page)
    page.wait_for_function("/Egyensúly|Forgó|Kiesés|Az első|Inverteres|Frekvencia|Szabályozás|Mit mutat/.test(document.querySelector('#forgotomeg #tourHost .tr-kick').innerText)")
    assert not errors, errors
    ctx.close()
    print(f"OK {tag} · Forgó tömeg vezetett séma: 8 lépés, kamera, csúszka, változatváltás, ugrás a kártyáról, HU/EN, túlcsordulás", flush=True)


def verify_charts(browser, base, width, theme, output):
    """A Forgó tömeg oldal többi grafikája (GFFreq frekvenciaábrák, mérőszám-csíkok, technológia-kártyák)."""
    ctx, page, errors = open_page(browser, base, width, theme, False)
    tag = f"{width}-{theme}"
    root = page.locator("#forgotomeg")
    for sel in ("#chAnim", "#pairPlot", "#supportPlot"):
        show(page, sel)
        box = root.locator(sel + " svg.ff")
        box.first.scroll_into_view_if_needed()
        assert box.count() == 1, (sel, box.count())
        svg_text = box.first.text_content()
        assert "NaN" not in svg_text and "undefined" not in svg_text, (sel, svg_text[:200])
        assert box.first.locator("path[data-s]").count() >= 1
    assert root.locator("#chAnim svg.ff path[data-s]").count() == 1 and root.locator("#pairPlot svg.ff path[data-s]").count() == 2
    for hid in ("chEK", "chRocK", "chInvK", "animKpi"):
        show(page, "#" + hid)
        tiles = root.locator("#" + hid + " > div")
        assert tiles.count() == 4, (hid, tiles.count())
        assert "NaN" not in tiles.first.inner_text() and "–" != tiles.first.locator("strong").inner_text().strip(), hid
    show(page, "#chAnim")
    assert root.locator("#mixTbl .sharebar i").count() >= 3
    assert root.locator("#supportTech .support-tech article .tech-ico svg").count() == 4
    # a frekvenciaábra fölé mutatva a mérőszám követi az időt
    hit = root.locator("#chAnim svg.ff [data-hit]")
    hit.scroll_into_view_if_needed()
    b = hit.bounding_box()
    page.mouse.move(b["x"] + b["width"] * 0.3, b["y"] + b["height"] / 2)
    t_hover = root.locator("#anT").inner_text()
    page.mouse.move(b["x"] + b["width"] * 0.9, b["y"] + b["height"] / 2)
    assert root.locator("#anT").inner_text() != t_hover, "az idő mérőszám nem követi a kurzort"
    # a támogatás-ábrára kattintva az idő csúszka változik
    show(page, "#supportPlot")
    sh = root.locator("#supportPlot svg.ff [data-hit]")
    sh.scroll_into_view_if_needed()
    sb = sh.bounding_box()
    page.mouse.click(sb["x"] + sb["width"] * 0.25, sb["y"] + sb["height"] / 2)
    out = float(root.locator("#supportTimeOut").inner_text().replace("s", "").replace(",", ".").strip())
    assert 0.3 <= out <= 0.7, out
    assert not page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth"), "oldal-túlcsordulás"
    if output:
        page.evaluate("document.querySelectorAll('*').forEach(e=>{const p=getComputedStyle(e).position;if(p==='fixed'||p==='sticky')e.style.position='static'})")
        page.wait_for_timeout(400)
        for cid, name in (("cAnim", "elso-masodpercek"), ("cCompare", "azonos-termeles"), ("cSupport", "tamogatas"), ("cE", "forgo-tomeg-idosor"), ("cMix", "osztalyok"), ("cInv", "nap-szel-szoras")):
            show(page, "#" + cid)
            card = root.locator("#" + cid)
            card.scroll_into_view_if_needed()
            card.screenshot(path=str(output / f"forgo-tomeg-{name}-{tag}.png"), animations="disabled")
    page.evaluate("GFI18n.set('en')")
    drained(page)
    show(page, "#chEK")
    page.wait_for_function("/Latest valid hour/.test(document.querySelector('#forgotomeg #chEK').innerText)")
    for sel in ("#cAnim", "#cCompare", "#cSupport", "#cE", "#cRoc", "#cInv", "#cMix"):
        show(page, sel)
        txt = root.locator(sel).inner_text()
        assert len(txt) > 40, (sel, "üres kártya")
        hun = [w for w in hungarian(txt) if w.strip(".,;:()·") not in ("GWs",)]
        assert not hun, (sel, hun[:8])
    page.evaluate("GFI18n.set('hu')")
    drained(page)
    assert not errors, errors
    ctx.close()
    print(f"OK {tag} · Forgó tömeg grafikák: frekvenciaábrák (GFFreq), mérőszám-csíkok, technológia-kártyák, kurzor, HU/EN", flush=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("base")
    ap.add_argument("--screenshots", type=Path)
    a = ap.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for width in (1440, 390, 320):
            for theme in ("dark", "light"):
                verify(browser, a.base.rstrip("/"), width, theme, True, a.screenshots)
        verify(browser, a.base.rstrip("/"), 1440, "dark", False, a.screenshots)
        for width, theme in ((1440, "dark"), (1440, "light"), (390, "dark"), (320, "light")):
            verify_charts(browser, a.base.rstrip("/"), width, theme, a.screenshots)
        browser.close()
