"""Álló és végigvezetett sémarajz (GFTour), valamint a 3D animációba váltás valódi böngészőben,
8 lépés, csúszka, hajtóműves/direkt váltás, billentyűzet, szünet, HU/EN (nincs magyar maradék az angolban), az állapot megmarad
nézet- és nyelvváltáskor, 1440/390/320 px, sötét/világos, mozgás be és ki, nincs oldalszintű túlcsordulás és oldalhiba.
Használat: python3 tests/browser_gftour.py http://127.0.0.1:8765 [--screenshots DIR]
Az alapértelmezett nézet az animált 3D (nincs álló séma és álló 3D); a vezetett animáció csak ott kínálja fel a gombot, ahol a technológiához van jelenet."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from playwright.sync_api import sync_playwright
from eng_helper import Tech

# azok a technológiák, amelyekhez már van vezetett jelenet (bővül, ahogy készülnek)
NO_ELECTRIC = {"hvdc", "sub", "syn", "pst", "inv", "laes", "fly", "heat", "flow", "h2"}
WITH_TOUR = ["wind", "hydro", "phs", "ccgt", "nuclear", "solar", "sub", "battery", "caes", "offshore", "hvdc", "csp", "chp", "coal", "ocgt", "hydrores", "reactors", "wte", "tidal", "geo", "bio", "h2", "syn", "pst", "agr", "laes", "fly", "heat", "flow", "smr", "ccs", "dual", "inv"]
ALL = ["ccgt", "ocgt", "nuclear", "reactors", "coal", "wte", "bio", "chp", "hydro", "hydrores", "tidal", "geo", "phs", "wind", "solar", "sub", "battery", "caes", "h2", "offshore", "hvdc", "csp", "syn", "pst", "agr", "laes", "fly", "heat", "flow", "smr", "ccs", "dual", "inv"]
ACC = "áéíóöőúüű"


def hungarian(text):
    return [w for w in text.replace("Pécs", "").replace("Türkiye", "").split() if any(c in ACC for c in w.lower())]          # a helynév és az ország neve angolul is ékezetes


def open_page(browser, base, width, theme, motion):
    ctx = browser.new_context(
        viewport={"width": width, "height": 900 if width > 600 else 844},
        reduced_motion="no-preference" if motion else "reduce",
    )
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
    page.goto(base + "/technologia.html?t=ccgt&demo&lang=hu", wait_until="networkidle")
    page.wait_for_selector("#tcNav .gf-eng-types")
    if page.locator("html").get_attribute("data-theme") != theme:
        page.locator("#themeBtn").dispatch_event("click")      # keskeny telefonon a kapcsoló a menü alján van: a helyét a test_menu_browser.py nézi
        drained(page)
    assert page.locator("html").get_attribute("data-theme") == theme
    return ctx, page, errors


def drained(page):
    # téma- és nyelvváltás után a képernyő alatti ábrák egyenként rajzolódnak újra (GF.redraw): ezt megvárjuk
    page.wait_for_function("() => !window.GF || !GF.pending || !GF.pending()")


def no_overflow(page, what):
    assert not page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth"), (what, "oldal-túlcsordulás")


FLOW_CLS = {"hvdc": ".el", "fly": ".f-sp", "heat": ".q-ar", "flow": ".vf-run", "smr": ".sm-run", "ccs": ".cc-run", "dual": ".du-ray", "inv": ".iv-lk"}   # ahol nem levegő- vagy gőzáram mozog: a kábelnél az áram útja, a lendkeréknél a forgó tömeg, a többinél a saját közege


def no_frozen_stroke(page, tech):
    """Ami forgás közben élére fordul (a nagyítás átmegy a nullán), állandó vonalvastagsággal 10–30 másodpercre megakasztja a böngészőt."""
    bad = page.evaluate("() => [...document.querySelectorAll('.tr-svg :is(.bs,.bsx), .tr-svg :is(.bs,.bsx) *')].filter(e => getComputedStyle(e).vectorEffect !== 'none').map(e => e.getAttribute('class'))")
    assert not bad, (tech, "állandó vonalvastagság forgó elemen", sorted(set(map(str, bad))))


def verify_generic(page, eng, tech, width, theme, motion, output, tag):
    """Minden jelenetre közös ellenőrzés (a szélerőműnek van külön, kivitelváltós vizsgálata)."""
    Tech(eng).select_option(tech)
    eng.locator('button[data-view="tour"]').click()
    tr = eng.locator(".tr")
    tr.wait_for()
    n = tr.locator(".tr-dot").count()
    assert 6 <= n <= 10, (tech, n)
    refs = page.evaluate("""() => { const out = new Set(); document.querySelectorAll('.tr-svg .w, .tr-svg .bw, .tr-svg .ground').forEach(e => { const m = /url\\(["']?#([^"')]+)/.exec(getComputedStyle(e).fill); if (m) out.add(m[1]); }); return [...out].map(id => [id, !!document.getElementById(id)]); }""")
    assert refs and all(ok for _, ok in refs), (tech, "hiányzó színátmenet", refs)
    no_frozen_stroke(page, tech)
    titles, boxes = [], set()
    for i in range(n):
        tr.locator(".tr-dot").nth(i).click()
        assert tr.locator(".tr-kick").inner_text().startswith(f"{i + 1} / {n}"), (tech, i)
        assert tr.locator("svg.tr-svg [data-p].on").count() >= 1, (tech, i)
        titles.append(tr.locator(".tr-title").inner_text())
        page.wait_for_timeout(950 if motion else 50)
        boxes.add(tr.locator("svg.tr-svg").get_attribute("viewBox"))
        if output and width in (390, 1440) and theme == "dark" and motion and not tr.evaluate("e => e.classList.contains('x')"):
            eng.screenshot(path=output / f"tour-{tech}-hu-{width}-{i + 1}.png", animations="disabled")
    assert len(set(titles)) == n, (tech, "a lépéscímek nem egyediek", titles)
    assert len(boxes) >= n - 2, (tech, "a kamera nem mozog lépésenként", boxes)
    assert tr.locator('[data-k="next"]').inner_text().startswith("Elölről")
    # csúszka: a kijelzés és a számolt érték követi; a legkisebb állásnál a gép áll
    rng = tr.locator('[data-k="v"]')
    mn, mx = rng.get_attribute("min"), rng.get_attribute("max")
    tr.locator(".tr-dot").nth({"hvdc": 5, "csp": 5}.get(tech, 4)).click()   # a kábelnél a veszteség, a naphőerőműnél a turbina lépése számol a teljesítménnyel
    if tech == "hvdc":   # a kábel csúszkája a két irányú teljes átvitel között jár (−100…100 %, kijelzés MW-ban), és a felső végén indul: előbb félterhelésre állítjuk
        rng.evaluate("(e, v) => { e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); }", "50")
        assert tr.locator('[data-k="vv"]').inner_text() == "700 MW", tr.locator('[data-k="vv"]').inner_text()
    if rng.input_value() == mx:   # ahol a lépés a felső végállásról indul, ott előbb félállásba tesszük: így látszik, hogy a számolás követi a csúszkát
        rng.evaluate("(e, v) => { e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); }", str((float(mn) + float(mx)) / 2))
    before = tr.locator('[data-k="calc"]').inner_text()
    rng.evaluate("(e, v) => { e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); }", mx)
    assert tr.locator('[data-k="vv"]').inner_text().split()[0] in (mx, mx.replace(".", ","), {"caes": mx + ":00", "csp": mx + ":00", "laes": mx + ":00", "hvdc": "1400", "geo": "3,0", "bio": "75", "pst": mx + "°"}.get(tech, mx)), tr.locator('[data-k="vv"]').inner_text()
    assert tr.locator('[data-k="calc"]').inner_text() != before, (tech, "a csúszka nem változtat a számoláson")
    # a szivattyús tározó csúszkája többlettől hiányig tart, a kábelé egyik iránytól a másikig: ott a nulla az álló gép
    rng.evaluate("(e, v) => { e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); }", {"phs": "0", "hvdc": "0", "csp": "4", "bio": "75", "syn": "100"}.get(tech, mn))   # a naphőerőmű hajnali négykor áll: addigra kiürül a tárolója
    assert ("nem visz" if tech == "hvdc" else "áll") in tr.locator('[data-k="calc"]').inner_text(), (tech, "legkisebb állásnál nem áll a gép", tr.locator('[data-k="calc"]').inner_text())
    rng.evaluate("(e, v) => { e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); }", rng.get_attribute("value") or "70")
    # akkumulátoros tároló: a töltés / kisütés váltó (két gomb, hozzáférhető név) más szöveget és megfordított áramlást ad
    if tech == "battery":
        seg = tr.locator(".tr-seg")
        assert seg.locator("button").count() == 2 and seg.get_attribute("aria-label") == "Üzemmód", (tech, seg.get_attribute("aria-label"))
        tr.locator(".tr-dot").nth(0).click()
        dis = tr.locator('[data-k="calc"]').inner_text()
        assert tr.locator(".el").first.evaluate("e => e.style.animationDirection") == "", (tech, "kisütéskor az áramlás iránya az alap")
        seg.locator("button").nth(1).click()
        chg = tr.locator('[data-k="calc"]').inner_text()
        assert "ad a hálózatnak" in dis and "vesz fel a hálózatból" in chg and dis != chg, (tech, dis, chg)
        assert tr.locator(".el").first.evaluate("e => e.style.animationDirection") == "reverse", (tech, "töltéskor az áramlás iránya megfordul")
        seg.locator("button").nth(0).click()
        assert tr.locator('[data-k="calc"]').inner_text() == dis and tr.locator(".el").first.evaluate("e => e.style.animationDirection") == "", (tech, "visszaváltás")
        tr.locator(".tr-dot").nth(4).click()
    # mozgás: lejátszva fut, szünetre áll; csökkentett mozgásnál nincs animáció
    pause = tr.locator('[data-k="pause"]')
    if motion:
        assert pause.get_attribute("aria-pressed") == "false"
        assert tr.locator(FLOW_CLS.get(tech, ".air")).first.evaluate("e => getComputedStyle(e).animationName") != "none", tech
    else:
        for sel in dict.fromkeys((".air", ".bsx", ".bs", ".pole", ".flame", ".glow", FLOW_CLS.get(tech, ".air"))):
            if tr.locator(sel).count():
                assert tr.locator(sel).first.evaluate("e => getComputedStyle(e).animationName") == "none", (tech, sel)
    no_overflow(page, tech + " magyar")
    box = tr.bounding_box()
    assert box["x"] >= -1 and box["x"] + box["width"] <= width + 1, (tech, "a kártya kilóg", box)
    slider = eng.locator(".tr-ctl input")
    if slider.count():
        outer, inner = eng.locator(".tr-ctl").bounding_box(), slider.bounding_box()
        assert inner["x"] >= outer["x"] and inner["x"] + inner["width"] <= outer["x"] + outer["width"], (tech, "a csúszka kilóg a keretéből", outer, inner)
    # nézetváltás és nyelv: az állapot megmarad, angolul nincs magyar maradék
    tr.locator(".tr-dot").nth(2).click()
    eng.locator('button[data-view="iso"]').click()
    assert eng.locator(".tr").count() == 0
    eng.locator('button[data-view="tour"]').click()
    tr = eng.locator(".tr")
    assert tr.locator(".tr-kick").inner_text().startswith(f"3 / {n}"), (tech, tr.locator(".tr-kick").inner_text())
    page.evaluate("GFI18n.set('en')")
    drained(page)
    tr = eng.locator(".tr")
    tr.wait_for()
    assert tr.locator(".tr-kick").inner_text().startswith(f"3 / {n}")
    for i in range(n):
        tr.locator(".tr-dot").nth(i).click()
        text = tr.inner_text() + " " + tr.evaluate("e => [...e.querySelectorAll('svg text, .tr-inset')].map(t => t.textContent).join(' ')")
        assert not hungarian(text), (tech, i, hungarian(text)[:8])
    assert tr.locator('[data-k="next"]').inner_text().startswith("Start over")
    assert tr.locator("svg.tr-svg").get_attribute("aria-label").startswith("Animated")
    assert tr.locator(".tr-dot").first.get_attribute("aria-label") == "Step 1"
    no_overflow(page, tech + " angol")
    if output and width in (390, 1440) and theme == "dark" and motion:
        tr.locator(".tr-dot").nth(4).click()
        page.wait_for_timeout(1100)
        eng.screenshot(path=output / f"tour-{tech}-en-{width}.png", animations="disabled")
    page.evaluate("GFI18n.set('hu')")
    drained(page)
    eng.locator(".tr").wait_for()
    assert eng.locator('button[data-view="tour"]').inner_text() == "Végigvezetett sémarajz"
    eng.locator('button[data-view="iso"]').click()


def verify(browser, base, width, theme, motion, output):
    ctx, page, errors = open_page(browser, base, width, theme, motion)
    eng = page.locator(".gf-engineering")
    eng.scroll_into_view_if_needed()
    select = Tech(eng)
    tag = f"{width}-{theme}-{'mozgas' if motion else 'allo'}"

    # a technológiaoldalon a végigvezetett nézet az első; a teljes, álló sémarajz egy kattintás
    assert eng.locator('.gf-eng-view button[aria-pressed="true"]').get_attribute("data-view") == "tour"
    eng.locator('button[data-view="schematic"]').click()
    for tech in ALL:
        select.select_option(tech)
        # a negyedik nézet a villamos rajz (E42); a hálózati berendezéseknél és öt tárolónál nincs
        want = (["schematic", "tour"] if tech in WITH_TOUR else []) + ["iso"] + ([] if tech in NO_ELECTRIC else ["elec"])
        views = eng.locator(".gf-eng-view button").evaluate_all("a => a.map(b => b.dataset.view)")
        assert views == want, (tech, views)
        overview = eng.locator(".tr-overview")
        assert overview.locator("svg.tr-svg [data-p]").count() > 0
        assert overview.locator(".tr-overview-parts li").count() >= 4
        assert overview.locator('button:not([data-k="clip"]), input, .tr-dot').count() == 0 and overview.locator('[data-k="clip"]').count() == 1      # léptető nincs, csak a videó gombja (E70)
        assert overview.locator("svg [data-p]").evaluate_all("parts => parts.every(p => [p, ...p.querySelectorAll('*')].every(e => getComputedStyle(e).animationName === 'none'))")
        assert eng.locator(".tr-nav").count() == 0, (tech, "a végigvezetés csak kérésre jelenik meg")

    select.select_option("wind")
    eng.locator('button[data-view="tour"]').click()
    assert eng.locator('button[data-view="tour"]').get_attribute("aria-pressed") == "true"
    tr = eng.locator(".tr")
    tr.wait_for()
    assert tr.locator(".tr-dot").count() == 8
    assert tr.locator("svg.tr-svg [data-p]").count() >= 10
    no_frozen_stroke(page, "wind")
    # a CSS színátmeneteire (fill: url(#trG…)) mutató hivatkozások mind léteznek: a hiányzó hivatkozás átlátszó alakzatot adna
    refs = page.evaluate("""() => { const out = new Set(); document.querySelectorAll('.tr-svg .w, .tr-svg .bw, .tr-svg .ground, .tr-svg .disc').forEach(e => { const m = /url\\(["']?#([^"')]+)/.exec(getComputedStyle(e).fill); if (m) out.add(m[1]); }); return [...out].map(id => [id, !!document.getElementById(id)]); }""")
    assert refs and all(ok for _, ok in refs), ("hiányzó színátmenet", refs)
    assert tr.locator(".tr-kick").inner_text().startswith("1 / 8"), tr.locator(".tr-kick").inner_text()
    assert tr.locator('[data-k="prev"]').is_disabled()
    title1 = tr.locator(".tr-title").inner_text()
    assert title1 == "A lapát szárny, nem vitorla", title1
    assert tr.locator("svg.tr-svg").get_attribute("aria-label").startswith("Szélturbina")
    assert tr.locator('[data-inset="foil"].on').count() == 1 and tr.locator('[data-inset="curve"].on').count() == 0

    # lépések: tovább gombbal végig, a kamera (viewBox) és a kiemelés változik, a végén „Elölről”
    boxes = set()
    for i in range(1, 8):
        tr.locator('[data-k="next"]').click()
        assert tr.locator(".tr-kick").inner_text().startswith(f"{i + 1} / 8")
        assert tr.locator(".tr-dot[aria-current=step]").get_attribute("data-i") == str(i)
        assert tr.locator("svg.tr-svg [data-p].on").count() >= 1
        page.wait_for_timeout(950 if motion else 50)
        boxes.add(tr.locator("svg.tr-svg").get_attribute("viewBox"))
    assert len(boxes) >= 6, ("a kamera nem mozog lépésenként", boxes)
    assert tr.locator('[data-k="next"]').inner_text().startswith("Elölről")
    assert tr.locator('[data-inset="curve"].on').count() == 1
    tr.locator('[data-k="next"]').click()
    assert tr.locator(".tr-kick").inner_text().startswith("1 / 8")

    # billentyűzet
    tr.focus()
    page.keyboard.press("ArrowRight")
    assert tr.locator(".tr-kick").inner_text().startswith("2 / 8")
    page.keyboard.press("ArrowLeft")
    assert tr.locator(".tr-kick").inner_text().startswith("1 / 8")

    # csúszka: a számolt érték és a kijelzés változik; 25 m/s fölött a gép leáll
    tr.locator(".tr-dot").nth(0).click()
    calc0 = tr.locator('[data-k="calc"]').inner_text()
    rng = tr.locator('[data-k="v"]')
    rng.evaluate("e => { e.value = 14; e.dispatchEvent(new Event('input', {bubbles: true})); }")
    assert tr.locator('[data-k="vv"]').inner_text() == "14,0 m/s", tr.locator('[data-k="vv"]').inner_text()
    assert tr.locator('[data-k="calc"]').inner_text() != calc0
    tr.locator(".tr-dot").nth(7).click()
    rng.evaluate("e => { e.value = 28; e.dispatchEvent(new Event('input', {bubbles: true})); }")
    assert "áll" in tr.locator('[data-k="calc"]').inner_text()
    rng.evaluate("e => { e.value = 9; e.dispatchEvent(new Event('input', {bubbles: true})); }")

    # hajtóműves / direkt hajtású
    tr.locator(".tr-dot").nth(3).click()
    assert tr.locator(".tr-title").inner_text() == "Százszoros gyorsítás"
    tr.locator('.tr-seg button[data-d="direct"]').click()
    assert tr.locator("svg.tr-svg.v-direct").count() == 1 and tr.locator('.tr-seg button[data-d="direct"]').get_attribute("aria-pressed") == "true"
    assert tr.locator(".tr-title").inner_text().startswith("Hajtómű nélkül")
    vis = tr.evaluate("e => [...e.querySelectorAll('svg.tr-svg .dir-only, svg.tr-svg .gear-only')].map(n => [n.classList.contains('dir-only'), getComputedStyle(n).display])")
    assert all((d == "none") != is_dir for is_dir, d in vis), vis

    # szünet: a mozgás leáll / elindul, a gomb állapota és felirata követi
    pause = tr.locator('[data-k="pause"]')
    if motion:
        assert pause.get_attribute("aria-pressed") == "false" and "szüneteltetése" in pause.get_attribute("aria-label")
        pause.click()
        assert pause.get_attribute("aria-pressed") == "true" and tr.evaluate("e => e.classList.contains('paused')")
        anim = tr.locator(".air").first.evaluate("e => getComputedStyle(e).animationPlayState")
        assert anim == "paused", anim
        pause.click()
    else:
        assert pause.get_attribute("aria-pressed") == "true" and tr.evaluate("e => e.classList.contains('paused')"), "csökkentett mozgásnál a jelenet áll"
        # a CSS a csökkentett mozgásnál az animációt el sem indítja (animation: none)
        for sel in (".air", ".el", ".bs"):
            assert tr.locator(sel).first.evaluate("e => getComputedStyle(e).animationName") == "none", sel

    # nézetváltás: a lépés és a kivitel megmarad, a váltó a többi nézetet is kiszolgálja
    tr.locator(".tr-dot").nth(5).click()
    eng.locator('button[data-view="iso"]').click()
    assert eng.locator(".tr").count() == 0 and eng.locator("svg[role=group]").count() >= 1
    assert eng.locator('button[data-view="block"]').count() == 0, "10/K.4: nincs álló séma nézet"
    eng.locator('button[data-view="tour"]').click()
    tr = eng.locator(".tr")
    assert tr.locator(".tr-kick").inner_text().startswith("6 / 8"), tr.locator(".tr-kick").inner_text()
    assert tr.locator("svg.tr-svg.v-direct").count() == 1
    no_overflow(page, "magyar, vezetett nézet")
    box = tr.bounding_box()
    assert box["x"] >= -1 and box["x"] + box["width"] <= width + 1, ("a kártya kilóg", box)
    if output and width in (390, 1440):
        page.wait_for_timeout(1100)
        eng.screenshot(path=output / f"tour-wind-hu-{tag}.png", animations="disabled")

    # angolul: nincs magyar maradék; a lépés, a kivitel és a nézet megmarad; vissza magyarra ugyanígy
    page.evaluate("GFI18n.set('en')")
    drained(page)
    tr = eng.locator(".tr")
    tr.wait_for()
    assert eng.locator('button[data-view="tour"]').inner_text() == "Guided schematic"
    assert tr.locator(".tr-kick").inner_text().startswith("6 / 8"), tr.locator(".tr-kick").inner_text()
    assert tr.locator("svg.tr-svg.v-direct").count() == 1
    for i in range(8):
        tr.locator(".tr-dot").nth(i).click()
        text = tr.inner_text() + " " + tr.evaluate("e => [...e.querySelectorAll('svg text, .tr-inset')].map(t => t.textContent).join(' ')")
        assert not hungarian(text), (i, hungarian(text)[:8])
    assert tr.locator('[data-k="next"]').inner_text().startswith("Start over")
    assert tr.locator('[data-k="vv"]').inner_text() == "9.0 m/s", tr.locator('[data-k="vv"]').inner_text()
    assert tr.locator('.tr-seg button[data-d="direct"]').inner_text() == "Direct drive"
    assert tr.locator("svg.tr-svg").get_attribute("aria-label").startswith("Animated drawing")
    assert tr.locator(".tr-dot").first.get_attribute("aria-label") == "Step 1"
    assert "Illustrative example machine" in tr.locator('[data-k="src"]').inner_text()
    tr.locator(".tr-dot").nth(0).click()
    assert tr.locator(".tr-title").inner_text() == "The blade is a wing, not a sail"
    tr.locator(".tr-dot").nth(2).click()
    assert " rpm" in tr.locator('[data-k="calc"]').inner_text()
    no_overflow(page, "angol, vezetett nézet")
    if output and width in (390, 1440) and theme == "dark" and motion:
        tr.locator(".tr-dot").nth(3).click()
        page.wait_for_timeout(1100)  # a kamera átmenete (900 ms) után készül a kép
        eng.screenshot(path=output / f"tour-wind-en-{tag}.png", animations="disabled")
    page.evaluate("GFI18n.set('hu')")
    drained(page)
    tr = eng.locator(".tr")
    tr.wait_for()
    assert eng.locator('button[data-view="tour"]').inner_text() == "Végigvezetett sémarajz"
    assert tr.locator(".tr-kick").inner_text().startswith("3 / 8") or tr.locator(".tr-kick").inner_text().startswith("4 / 8")
    assert tr.locator('[data-k="next"]').inner_text().startswith("Tovább")

    # Újratöltés után a végigvezetés az első lépésről indul; a teljes, álló sémarajz egy kattintás, és típusváltáskor is megmarad.
    page.reload(wait_until="networkidle")
    page.wait_for_selector("#tcNav .gf-eng-types")
    eng = page.locator(".gf-engineering")
    eng.scroll_into_view_if_needed()
    assert eng.locator('.gf-eng-view button[aria-pressed="true"]').get_attribute("data-view") == "tour"
    assert eng.locator(".tr-kick").inner_text().startswith("1 / ")
    eng.locator('button[data-view="schematic"]').click()
    assert eng.locator(".tr-overview").count() == 1
    Tech(eng).select_option("wind")
    assert eng.locator('button[data-view="tour"]').get_attribute("aria-pressed") == "false"
    eng.locator('button[data-view="tour"]').click()
    eng.locator(".tr").wait_for()
    eng.locator('button[data-view="iso"]').click()

    for other in [t for t in WITH_TOUR if t != "wind"]:
        verify_generic(page, eng, other, width, theme, motion, output, tag)

    assert not errors, errors
    ctx.close()
    print(f"OK {tag} · második animált nézet, 8 lépés, kamera, csúszka, kivitel, szünet, HU/EN, állapot, túlcsordulás", flush=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("base")
    ap.add_argument("--screenshots", type=Path)
    a = ap.parse_args()
    if a.screenshots:
        a.screenshots.mkdir(parents=True, exist_ok=True)
    jobs = [(width, theme, True) for width in (1440, 390, 320) for theme in ("dark", "light")] + [(1440, "dark", False)]

    def run(job):
        # a hét beállítás független: mindegyik saját böngészőben fut, négy egyszerre (egymás után 12 perc volt)
        with sync_playwright() as pw:
            try:
                browser = pw.chromium.launch(channel="chrome")
            except Exception:
                browser = pw.chromium.launch()
            try:
                verify(browser, a.base.rstrip("/"), *job, a.screenshots)
            finally:
                browser.close()
    with ThreadPoolExecutor(4) as pool:
        for job, done in [(job, pool.submit(run, job)) for job in jobs]:
            try:
                done.result()
            except BaseException:
                print("HIBA:", job, flush=True)
                raise
