"""Run from the repository root with Python Playwright and local Chrome.
Only local demo fixtures are served. Optional screenshots go to GRIDFLOW_TEST_OUTPUT.
"""
import os
import sys
import xml.etree.ElementTree as ET
import threading
import traceback
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
from playwright.sync_api import sync_playwright, expect
from eng_helper import Tech


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass



def guide(scene, text):
    """Érintőképernyőn az útmutató koppintásról szól (GF.tap, E76)."""
    return scene.page.evaluate("s => GF.touch() ? GF.tap(s) : s", text)


def check_blocked_language_storage(browser, url, width):
    """The actual button must work when only the language preference is denied."""
    p = browser.new_page(viewport={"width": width, "height": 900}, has_touch=True, reduced_motion="reduce")
    p.route("**/*", lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
    p.add_init_script("""for (const method of ['getItem', 'setItem']) {
      const original = Storage.prototype[method];
      Storage.prototype[method] = function(key, ...args) {
        if (key === 'gf-lang') throw new DOMException('language preference denied', 'SecurityError');
        return original.call(this, key, ...args);
      };
    }""")
    p.goto(url + "adattar.html?demo&zone=HU&cat=generation&ser=bio&lang=en#adattar")
    p.wait_for_function("window.GFI18n && document.documentElement.lang === 'en'")
    loc = p.locator
    expect(loc("#gfLangBtn")).to_have_text("HU")
    for lang, label in (("hu", "EN"), ("en", "HU")):
        loc("#gfLangBtn").click()
        expect(loc("html")).to_have_attribute("lang", lang)
        expect(loc("#gfLangBtn")).to_have_text(label)
        parsed = urlsplit(p.url)
        params = parse_qs(parsed.query, keep_blank_values=True)
        for key, value in (("zone", "HU"), ("cat", "generation"), ("ser", "bio")):
            assert params.get(key) == [value], (key, p.url)
        # a nyelvet a cím könyvtára jelzi (E29), nem a ?lang= rész
        assert parsed.path == ("/en/adattar.html" if lang == "en" else "/adattar.html") and "lang" not in params, p.url
        assert "demo" in params and parsed.fragment == "adattar", p.url
        p.reload()
        expect(loc("html")).to_have_attribute("lang", lang)
        expect(loc("#gfLangBtn")).to_have_text(label)
    p.close()
    print(width, "language-storage blocked OK", flush=True)


def check_language_scroll(browser, url, width):
    """Preserve the visible heading, even when the previous deep link is stale."""
    p = browser.new_page(viewport={"width": width, "height": 900}, has_touch=True, reduced_motion="reduce")
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.route("**/*", lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
    p.goto(url + "magyar-halozat.html?demo&zone=HU&cat=generation&lang=hu#hatar-kiesesek")      # az egyik leghosszabb oldal, négy szakasszal
    p.wait_for_selector("#netMap svg")
    p.evaluate("""() => {
      for (const section of document.querySelectorAll('main > section[id]')) GFSpa.ensure(section.id);
      // The promises stay reachable from window. Awaiting them inside one evaluate failed twice in CI with
      // "Resulting promise was garbage collected", which names no module.
      window.__mounts = [...document.querySelectorAll('.mod[data-src]')].filter(e => e.__mounted).map(e => {
        const m = {src: e.dataset.src, promise: e.__mounted, done: false, error: null};
        m.promise.then(() => { m.done = true; }, err => { m.done = true; m.error = String(err); });
        return m;
      });
    }""")
    try:
        p.wait_for_function("window.__mounts.every(m => m.done)", timeout=120000)
    except Exception as exc:
        raise AssertionError(("modules never finished mounting",
                              p.evaluate("window.__mounts.filter(m => !m.done).map(m => m.src)"))) from exc
    failed = p.evaluate("window.__mounts.filter(m => m.error).map(m => [m.src, m.error])")
    assert not failed, ("module mount failed", failed)
    # Mount completion covers the embedded HTML and script invocation, not the
    # asynchronous data rendering inside those scripts. GFSpa also schedules
    # card-nav refreshes 700/2500/6000 ms after a module mounts. Let those
    # pre-existing layout changes settle before testing the LANGUAGE change.
    p.wait_for_load_state("networkidle")
    p.wait_for_timeout(6500)
    # Deterministic late reflow above the reader, even in a browser which would
    # normally compensate through native scroll anchoring. No production data.
    p.add_style_tag(content="html, body { overflow-anchor: none !important; }")
    p.evaluate("""() => {
      const spacer = document.createElement('div');
      spacer.id = 'scroll-regression-fixture';
      document.querySelector('#demoBanner').append(spacer);
      document.addEventListener('gf-language', e => setTimeout(() => {
        spacer.style.height = e.detail.lang === 'en' ? '280px' : '0px';
        spacer.dataset.lang = e.detail.lang;
      }, 120));
    }""")
    # Capture the actual event-time geometry and any JS scroll calls. The
    # diagnostic distinguishes wrong anchor capture, premature cancellation,
    # and later layout movement without altering scroll behavior.
    p.evaluate("""() => {
      const trace = window.__readingTrace = {events: [], scrolls: []};
      const sample = type => {
        if (!trace.section) return;
        const h = document.querySelector('header.site').getBoundingClientRect().bottom;
        const el = document.getElementById('h-' + trace.section);
        trace.events.push({type, ms: Math.round(performance.now()), y: scrollY, offset: el.getBoundingClientRect().top - h,
                           size: [innerWidth, innerHeight]});
        if (trace.events.length > 30) trace.events.splice(8, 1);
      };
      for (const name of ['gf-language-before','gf-language']) document.addEventListener(name, () => sample(name), true);
      for (const name of ['pointerdown','mousedown','touchstart','keydown','hashchange','popstate','resize']) addEventListener(name, () => sample(name), true);
      const originalPreserve = GFReading.preserve;
      GFReading.preserve = function(...args) {
        sample('preserve');
        const stop = originalPreserve.apply(this, args);
        return (...stopArgs) => {sample('explicit stop'); return stop(...stopArgs);};
      };
      const record = (method, args, before) => {
        if (!trace.section) return;
        trace.scrolls.push({method, args, before, after: scrollY, ms: Math.round(performance.now()),
                           caller: String(new Error().stack).split('\\n').slice(2,5).join(' | ')});
        if (trace.scrolls.length > 25) trace.scrolls.splice(8,1);
      };
      for (const method of ['scrollBy','scrollTo']) {
        const original = window[method];
        window[method] = function(...args) {const y = scrollY; const out = original.apply(this,args); record(method,args,y); return out;};
      }
      const si = Element.prototype.scrollIntoView;
      Element.prototype.scrollIntoView = function(...args) {
        const y = scrollY; const out = si.apply(this,args); record('scrollIntoView', [this.id, ...args], y); return out;
      };
    }""")
    # Cancel the initial hash hold, just as a reader does before scrolling.
    p.keyboard.press("Shift")
    for section, lang in (("hatar-kiesesek", "en"), ("fizikai", "hu")):
        # Establish a stable, actually visible starting anchor. Repositioning
        # is only allowed BEFORE clicking; the production helper alone must
        # correct the subsequent injected shift. Require 600 ms of stable
        # geometry rather than trusting a single synchronous measurement.
        initial = p.evaluate("""async id => {
          const heading = document.getElementById('h-' + id);
          const header = document.querySelector('header.site');
          const offset = () => heading.getBoundingClientRect().top - header.getBoundingClientRect().bottom;
          const started = performance.now();
          let stable = 0, previous = offset(), measurements = [];
          while (performance.now() - started < 12000) {
            const now = offset();
            if (Math.abs(now - 8) > 2) {
              window.scrollBy({top: now - 8, behavior: 'instant'});
              stable = 0;
            } else if (Math.abs(now - previous) <= 1) {
              stable += 1;
              if (stable >= 6) return {offset: now, measurements};
            } else stable = 0;
            previous = now;
            measurements.push(Math.round(now));
            if (measurements.length > 12) measurements.shift();
            await new Promise(resolve => setTimeout(resolve, 100));
          }
          return {offset: offset(), unstable: true, measurements};
        }""", section)
        assert not initial.get("unstable") and abs(initial["offset"] - 8) <= 2, (width, section, initial)
        offset = initial["offset"]
        before = p.evaluate("""id => {
          const h = document.querySelector('header.site').getBoundingClientRect().bottom;
          const main = document.querySelector('main').getBoundingClientRect();
          return {offset: document.getElementById('h-'+id).getBoundingClientRect().top - h,
                  y: scrollY, header: h, hit: document.elementsFromPoint((main.left+main.right)/2,h+24).slice(0,6).map(e=>e.tagName+'#'+e.id+'.'+e.className)};
        }""", section)
        assert abs(before["offset"] - offset) <= 2, (section, before)
        p.evaluate("""section => {const t = window.__readingTrace; t.section = section; t.events.length = 0; t.scrolls.length = 0;}""", section)
        # Click the visible sticky control at its actual viewport coordinates.
        # Locator.click can itself scroll an element into view before dispatch
        # (an artificial change to the reading position in this specific test).
        box = p.locator("#gfLangBtn").bounding_box()
        assert box, (width, section, "language button not visible")
        x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
        assert p.evaluate("([x,y])=>!!document.elementFromPoint(x,y)?.closest('#gfLangBtn')", [x,y]), (width, section, box)
        p.mouse.click(x, y)
        expect(p.locator("html")).to_have_attribute("lang", lang)
        expect(p.locator("#scroll-regression-fixture")).to_have_attribute("data-lang", lang)
        # Allow the bounded correction to finish, then report actual geometry
        # rather than hiding a regression behind a generic timeout.
        p.wait_for_timeout(1000)
        after = p.evaluate("""id => {
          const h = document.querySelector('header.site').getBoundingClientRect().bottom;
          return {offset: document.getElementById('h-'+id).getBoundingClientRect().top - h,
                  y: scrollY, header: h, spacer: document.getElementById('scroll-regression-fixture').getBoundingClientRect().height};
        }""", section)
        trace = p.evaluate("window.__readingTrace")
        event_before = [e for e in trace["events"] if e["type"] == "gf-language-before"]
        assert len(event_before) == 1 and abs(event_before[0]["offset"] - offset) <= 2, (width, section, before, trace)
        assert not errors, (width, section, errors, trace)
        assert abs(after["spacer"] - (280 if lang == "en" else 0)) <= 1, (width, section, lang, after)
        assert abs(after["offset"] - offset) <= 12, (width, section, lang, before, after, trace)
        expect(p.locator('#pgNav a[aria-current="location"]')).to_have_attribute("href", "#" + section)
        assert urlsplit(p.url).fragment == "hatar-kiesesek", p.url
    p.close()
    print(width, "language reading-position OK", flush=True)


def check(browser, url, width, theme):
    p = browser.new_page(viewport={"width": width, "height": 900}, has_touch=True, reduced_motion="reduce")
    errors = []
    p.on("pageerror", lambda exc: errors.append(str(exc)))
    p.set_default_timeout(12000)
    p.route("**/*", lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
    loc = p.locator

    def visit(name):
        """A többoldalas váz (E02) egyik főoldala; a téma és az angol nyelv az oldalak között megmarad."""
        p.goto(url + name + ".html?demo")
        expect(loc("html")).to_have_attribute("lang", "en")
        expect(loc("html")).to_have_attribute("data-theme", theme)

    p.goto(url + "magyarorszag.html?demo&lang=en")
    p.wait_for_selector(".network-inspector")
    if loc("html").get_attribute("data-theme") != theme:
        loc("#themeBtn").dispatch_event("click")      # keskeny telefonon a kapcsoló a menü alján van: a helyét a test_menu_browser.py nézi
    assert loc("html").get_attribute("data-theme") == theme
    out = os.environ.get("GRIDFLOW_TEST_OUTPUT")

    def snapshot(sel, name):
        if out:
            loc(sel).first.screenshot(path=str(Path(out) / f"{width}-{theme}-{name}.png"), animations="disabled", style="body>header, .gfbar, #gfbar, .gftop, .topbar { visibility:hidden!important; }")

    def set_lang(code):
        p.evaluate("code => GFI18n.set(code)", code)
        # a képernyő alatti ábrák közvetlenül utána, egyenként rajzolódnak újra (GF.redraw): ezt megvárjuk
        p.wait_for_function("() => !window.GF || !GF.pending || !GF.pending()")

    def settle():
        p.evaluate("()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))")
        assert p.evaluate("document.documentElement.scrollWidth <= innerWidth+1"), (width, theme, "overflow")
        assert not errors, errors

    def check_svg(chart):
        with p.expect_download() as downloaded:
            loc(f"#{chart} button[aria-label^='Download SVG']").click()
        data = downloaded.value.path().read_bytes()
        root = ET.fromstring(data)
        assert root.tag.endswith("svg") and b"DEMO" in data and b"data-cursor" not in data
        assert b"var(--" not in data
        if out and chart == "historyPriceChart":
            downloaded.value.save_as(str(Path(out) / f"demo-{theme}.svg"))

    settle()
    if out:
        p.evaluate("window.scrollTo(0,0)")
        p.screenshot(path=str(Path(out) / f"{width}-{theme}-overview-en.png"), animations="disabled")
    loc("#gfLangBtn").click()
    settle()
    assert "-6,91" in loc("#nowNums > div:last-child dd").text_content()
    if out:
        p.evaluate("window.scrollTo(0,0)")
        p.screenshot(path=str(Path(out) / f"{width}-{theme}-overview-hu.png"), animations="disabled")
    loc("#gfLangBtn").click()
    settle()
    assert "-6.91" in loc("#nowNums > div:last-child dd").text_content()
    assert "System balance" in loc("#nowWhen").inner_text()
    assert "DEMO" in loc("#nowWhen").inner_text()
    assert "Frequency" in loc("#dtFreq .dt-fl").inner_text()
    assert "GMT" in loc("#nowNums > div:last-child dt small").inner_text()
    assert "15-min price" in loc("#nowNums > div:last-child dt small").inner_text()
    assert "Hourly average" in loc("#nowNums > div:last-child dt small").inner_text()
    if width == 1440:
        # E11: a fejléc után a Figyelő doboz (jelzéskor is a helyén marad), közvetlenül utána a Rendszerkép jön; a térkép alatta, a fülek között az első.
        # A rendkívüli jelzés görgetés nélkül látszik (tulajdonosi döntés): ezt a lap tetején az egysoros jelzés adja.
        head, watch, rz = (loc(sel).bounding_box() for sel in ("header.dash-top", "#nowWatch", "#rzHost"))
        assert 0 <= watch["y"] - (head["y"] + head["height"]) < 60 and 0 <= rz["y"] - (watch["y"] + watch["height"]) < 60, (head, watch, rz)
        assert rz["y"] < 960, rz     # E32: a mozgó rajz visszakerült a fejlécbe, ezzel a régi oldal határa (10/K: 960 px) érvényes
        assert loc("#nowStrip").bounding_box()["y"] < 260 and loc("#nowStrip").get_attribute("data-state") == loc("#nowWatch").get_attribute("data-state")
        assert loc("#nowMap").bounding_box()["y"] > rz["y"] + rz["height"] - 1
    # Az animált panoráma a fejlécben áll, ahogy a régi kezdőlapon (tulajdonosi kérés, E32).
    assert loc("header.dash-top #dtPano svg").first.is_visible()
    # Az „Egy nap mozgásban” jelenet (#nowMotion) és a forrásösszetétel kattintás nélkül látszik (E54).
    for part in ("#nowMotion canvas", "#nowPulse"):
        loc(part).first.wait_for(state="visible")
    settle()
    snapshot("#nowMotion", "day")
    # A fejlécpanelben a hét napi összesítő kártya és az aktuális day-ahead ár áll; asztali nézetben a kártyák az első képernyőn.
    assert loc("header.dash-top #nowNums > .nk-day").count() == 7
    assert loc("header.dash-top #nowNums > .nk-price").count() == 1
    if width == 1440:
        p.evaluate("window.scrollTo(0,0)")
        kpis = loc("#nowNums").bounding_box()
        assert kpis["y"] + kpis["height"] < 800, kpis
    snapshot("#nowMapBox", "map")
    loc("#nowWatch summary").first.click()
    p.wait_for_selector("#nowWatch .fg-how", state="attached")
    p.wait_for_function("document.querySelector('#nowWatch .banner.demo')?.textContent.includes('DEMO DATA')")
    loc("#nowWatch .fg-how summary").click()
    settle()
    assert loc("#nowWatch [data-check]").count() == 4
    assert "Unplanned outages" in loc("#nowWatch").inner_text()
    assert loc("#nowWatch [data-check] td").first.get_attribute("data-l") == "Indicator"
    snapshot("#nowWatch", "monitor")
    set_lang("hu")
    assert "Nem tervezett kiesés" in loc("#nowWatch").inner_text()
    assert "Rendszermérleg" in loc("#nowWhen").inner_text()
    assert "Frekvencia" in loc("#dtFreq .dt-fl").inner_text()
    assert "érvényes óra" in loc("#nowNums").inner_text()
    assert "névleges" in loc("#nowMap .gm-p").first.get_attribute("aria-label").lower()
    set_lang("en")
    settle()
    assert loc("#nowWatch .fg-how").evaluate("d=>d.open")
    assert loc("#nowNums > .nk-day").count() == 7
    assert "valid hours" in loc("#nowNums").inner_text()
    assert "Nameplate" in loc("#nowMap .gm-p").first.get_attribute("aria-label")
    loc('#nowMap .gm-p[data-id="paks"]').press("Enter")
    assert "Last reported output" in loc(".network-mode-data").inner_text()
    snapshot("#nowMapBox", "plant")
    loc('[data-mode="grid"]').first.click()
    sel = loc(".network-inspector select")
    sel.select_option("0")
    assert loc("#nowMap path.gm-sel").get_attribute("d") == p.evaluate("GFGridDataHU.lines[0].d")
    loc('#nowGridLg button[data-k="110"]').click()
    assert sel.input_value() == "-1"
    assert not loc(".network-inspector dd").count()
    sub = loc('#nowMap [data-sub-index="0"]')
    sub.evaluate("g=>g.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))")
    assert "Pécs" in loc(".network-inspector dl").inner_text()
    assert sub.get_attribute("aria-pressed") == "true"
    loc("#nlGrid").uncheck()
    assert sel.input_value() == "-1"
    loc("#nlGrid").check()
    # 10/E.4: kereshető lista – ékezet nélküli keresés, Enter, találat nélküli keresés, törlés a térképi kiválasztásra.
    search = loc(".network-inspector input[type=search]")
    search.fill("pecs")
    assert sel.locator("option").count() == 2 and "Pécs" in sel.locator("option").nth(1).inner_text()
    search.press("Enter")
    assert "Pécs" in loc(".network-inspector dl").inner_text() and sel.input_value() != "-1"
    search.fill("zzzz")
    assert loc(".network-inspector .ni-count").inner_text() == "No matches" and sel.locator("option").count() == 2
    search.fill("austria #1")
    sub.evaluate("g=>g.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))")
    search.fill("")
    assert sel.locator("option").count() == 1 + p.evaluate("GFGridDataHU.lines.length + GFGridDataHU.subs.length")
    loc('#nowMap [data-z="in"]').click()
    if width < 500:
        svg = loc("#nowMap .gm-svg")
        assert svg.evaluate("""node=>{
          const v=node.querySelector(".gm-vp");
          const before=v.getAttribute("transform");
          const event=(type,id,x)=>node.dispatchEvent(new PointerEvent(type,{bubbles:true,
            pointerType:"touch",pointerId:id,clientX:x,clientY:100}));
          event("pointerdown",1,100);event("pointerdown",2,140);
          event("pointermove",2,180);
          const changed=v.getAttribute("transform")!==before;
          event("pointerup",1,100);event("pointerup",2,180);
          return changed;
        }""")
    loc('#nowMap [data-z="reset"]').click()
    for mode in ["cnec", "eu", "system"]:
        loc(f'#nowMapBox [data-mode="{mode}"]').click()
        if mode == "eu":
            p.wait_for_function("document.querySelector('.network-mode-data').innerText.includes('Countries with prices')")
        settle()
    # --- Magyar részletes rendszerállapot: a napi elemzések saját oldalon (E55)
    visit("magyar-rendszerallapot")
    loc("#nowGenerationSummary strong").first.wait_for(state="attached")
    assert loc('#reszletes a[href*="magyar-eromuvek.html"][href*="#h-tech"]').count() == 1      # a technológiánkénti termelés egy helyen van (E61)
    assert loc("#nowGenerationSummary strong").count() == 8 and "Daily generation mix" in loc("#nowGenerationSummary").inner_text()
    assert loc("#nowNums > .nk-day").count() == 7 and "valid hours" in loc("#nowNums").inner_text()
    set_lang("hu")
    settle()
    assert "közös óra" in loc("#nowSolarValue").inner_text() and "érvényes óra" in loc("#nowNums").inner_text()
    assert "Napi termelési szerkezet" in loc("#nowGenerationSummary").inner_text()
    set_lang("en")
    settle()
    selected_day = loc("#nowDaySelect").input_value()
    loc("#nowDaySelect").select_option("2026-11-22")
    assert loc("#nowSolarValue .capture-row").count() == 2
    assert "24/24 paired hours" in loc("#nowSolarValue").inner_text()
    snapshot("#nowSolarValue", "solar-price")
    loc("#nowDaySelect").select_option(selected_day)
    settle()
    if width == 1440:
        for chart in ("nowDayPower", "nowDayPrice"):
            check_svg(chart)
    # --- Nettó terhelés és rámpák: mi fedezi az esti emelkedést, napválasztóval (E61)
    visit("rampak")
    loc("#rpHost[data-ready]").wait_for()
    first_day = loc("#rpDay").input_value()
    loc("#rpDay").select_option("2026-11-22")
    ramp = loc("#nowRampComponents")
    slider = ramp.get_by_role("slider", name="Hourly replay")
    expect(slider).to_be_visible()
    expect(ramp.get_by_role("button", name="Play", include_hidden=True)).to_be_hidden()
    full_window = slider.get_attribute("aria-valuetext")
    slider.press("Home")
    assert slider.get_attribute("aria-valuetext") != full_window
    slider.press("End")
    expect(slider).to_have_attribute("aria-valuetext", full_window)
    expect(ramp.locator("dl > div")).to_have_count(3)
    for label in ("Load", "− Solar", "− Wind", "Net"):
        expect(ramp.locator(".ramp-bars svg text").get_by_text(label, exact=True)).to_be_visible()
    snapshot("#nowRampComponents", "ramp")
    assert "Net load rose by" in loc("#nowRamp").inner_text()
    set_lang("hu")
    assert "nőtt a nettó terhelés" in loc("#nowRamp").inner_text() and loc("#rpDay").input_value() == "2026-11-22"
    set_lang("en")
    loc("#rpDay").select_option(first_day)
    settle()
    if width == 1440:
        check_svg("nowRelations")
    # --- Energiatárolás: a csúcscsökkentés szemléltető számítása (E63)
    visit("tarolas")
    loc("#nowBattery [data-storage=power]").wait_for()
    loc("#nowBattery [data-storage=day]").select_option("2026-11-22")
    assert loc("#nowBattery [data-storage=power]").input_value() == "500"
    assert loc("#nowStoragePower svg").count() > 0
    assert "State of charge" in loc("#nowStorageSOC").get_attribute("aria-label")
    loc("#nowBattery [data-storage=power]").select_option("200")
    assert "400 MWh" in loc("#nowBattery .storage-controls").inner_text()
    assert loc("#nowBattery [data-storage=power]").input_value() == "200"
    settle()
    snapshot("#nowBattery", "battery")
    loc("#nowBattery [data-storage=power]").select_option("500")
    settle()
    # --- Időjárás: a térképes előrejelzés és a részletes elemzés külön oldalon (E54)
    visit("magyar-idojaras")
    loc("#wxRange").wait_for()
    rain = loc('#wxHost [data-l="precipitation"]')
    rain.click()
    loc("#wxRange").press("Home")
    loc("#wxParks").check()
    plant = loc("#wxMap .gm-p").first
    plant.press("Enter")
    selected = loc("#wxPick h3").inner_text()
    assert loc("#wxMap .gm-p.gm-sel").count() == 1
    def weather_probe():
        loc("#wxMap .gm-svg").evaluate("""svg=>{
          const pin = svg.querySelector(".gm-wxpin");
          const point = svg.createSVGPoint().matrixTransform(pin.getScreenCTM());
          svg.dispatchEvent(new PointerEvent("pointermove", {
            pointerType:"mouse", clientX:point.x, clientY:point.y, bubbles:true
          }));
        }""")
        return loc("#wxMap .gm-tip").inner_text()

    assert "Precipitation:" in weather_probe()
    assert "Source: synthetic demo data" in loc("#wxSrc").inner_text()
    assert "Precipitation (mm/h)" in loc("#wxLegend").inner_text()
    assert loc("#wxRange").get_attribute("aria-label") == "Forecast time"
    assert "Estimated generation for this hour" in loc("#wxEst").inner_text()
    set_lang("hu")
    assert "Csapadék (mm/óra)" in loc("#wxLegend").inner_text()
    assert "Csapadék:" in weather_probe()
    assert loc("#wxPick h3").inner_text() == selected
    assert loc("#wxMap .gm-p.gm-sel").count() == 1
    assert rain.get_attribute("aria-pressed") == "true"
    assert loc("#wxRange").input_value() == "0"
    assert loc("#wxParks").is_checked()
    set_lang("en")
    assert "national average and selected location" in loc("#wxChart svg").get_attribute("aria-label")
    assert "Precipitation (mm/h)" in loc("#wxLegend").inner_text()
    settle()
    snapshot("#wxHost", "weather")
    weather = loc('#idojaras-termeles .mod[data-src="idojaras.html"]').locator
    # a modul a képernyő közelébe érve töltődik (GFSpa); amíg tölt, a felette lévő ábrák újrarajzolása elcsúsztathatja, ezért a képernyőn tartjuk
    p.wait_for_function("""() => { const m = document.querySelector('#idojaras-termeles .mod[data-src="idojaras.html"]');
        if (m.querySelector('#winChips button')) return true; m.scrollIntoView({ block: 'center' }); return false; }""", polling=250)
    weather("#winChips button").first.wait_for()
    weather("#winChips button").first.click()
    weather("#placeChips button").filter(has_text="Budapest").click()
    assert "Synthetic demo data" in weather("#meta").inner_text()
    assert "Hungary now and over the next 24 hours" in weather("#cNow h2").inner_text()
    assert "Global irradiance" in weather("#sunChart svg[tabindex]").get_attribute("aria-label")
    assert weather("#placeTable th").first.inner_text() == "Location"
    weather("#relBody .relfig").first.wait_for()
    relation_year = weather('#relYears [aria-pressed="true"]').inner_text()
    assert "Weather and electricity system correlations" == weather("#h-rel").inner_text()
    set_lang("hu")
    assert "±1 nap" == weather('#winChips [aria-pressed="true"]').inner_text()
    assert weather("#placeChips button").filter(has_text="Budapest").get_attribute("aria-pressed") == "true"
    assert weather('#relYears [aria-pressed="true"]').inner_text() == relation_year
    assert weather("#placeTable th").first.inner_text() == "Hely"
    set_lang("en")
    assert weather('#winChips [aria-pressed="true"]').inner_text() == "±1 day"
    assert weather("#tempChart svg[tabindex]").get_attribute("aria-label").startswith("Temperature")
    weather("#relBody").get_by_text("Chart data table", exact=True).first.wait_for()
    assert weather("#h-rel").inner_text() == "Weather and electricity system correlations"
    settle()
    snapshot('#idojaras-termeles .mod[data-src="idojaras.html"] #cSun', "weather-analysis")
    # --- Frekvencia: saját oldalon (E54)
    visit("frekvencia")
    technical = loc('.mod[data-src="muszaki.html"]')
    technical.scroll_into_view_if_needed()
    technical.locator("#fq_minLegend").get_by_text("Minute mean", exact=True).wait_for()
    technical.locator('#fq_win [data-k="14"]').click()
    assert technical.locator("#fq_histLegend").get_by_text("Past 14 days", exact=True).count() == 1
    set_lang("hu")
    assert "Percátlag" in technical.locator("#fq_minLegend").inner_text()
    assert technical.locator('#fq_win [data-k="14"]').get_attribute("aria-pressed") == "true"
    set_lang("en")
    assert "Minute mean" in technical.locator("#fq_minLegend").inner_text()
    settle()
    snapshot("#frekvencia #fq_cMin", "frequency")
    # --- Kiegyenlítő energia: a Stresszradar mérőszámai
    visit("kiegyenlites")
    stress = loc('.mod[data-src="stresszradar.html"]')
    stress.scroll_into_view_if_needed()
    indicator = stress.locator('[data-id="imb_short_avg"]')
    p.evaluate("history.replaceState(history.state, '', '#kiegyenlites')")
    indicator.click()
    assert "bal-ind=imb_short_avg" in p.url and p.url.endswith("#kiegyenlites")
    assert stress.locator("#detTitle").inner_text() == "Shortfall imbalance price, daily mean"
    assert "at least 30 prior days are required" in stress.locator("#st_cHow").inner_text()
    assert indicator.get_attribute("aria-pressed") == "true"
    set_lang("hu")
    assert stress.locator("#detTitle").inner_text() == "Hiány-oldali eltérési ár, napi átlag"
    assert indicator.get_attribute("aria-pressed") == "true"
    set_lang("en")
    settle()
    snapshot('#kiegyenlites .mod[data-src="stresszradar.html"] #cDet', "balancing")
    # --- Stabilitás: a Magyarország oldal hivatkozása visz át
    visit("magyar-rendszerallapot")
    loc('.pg-more a[href^="stabilitas.html"]').first.click()
    p.wait_for_url("**/stabilitas.html*")
    expect(loc("html")).to_have_attribute("lang", "en")
    inertia = loc('#forgotomeg .mod[data-src="forgotomeg.html"]')
    inertia.locator("#tourHost .tr").wait_for()
    inertia.locator("#chE svg").first.wait_for()
    # ugrás az oldal távolabbi részére: a hivatkozás a fejléc alá görget
    p.evaluate("""() => { const b = document.createElement('button'); b.id = 'jumpTest'; b.textContent = 'How'; b.setAttribute('data-goto', 'chLong'); document.querySelector('#forgotomeg .sec-head').append(b); }""")
    loc("#jumpTest").click()
    p.wait_for_function("""() => {
        const top = document.querySelector('#forgotomeg #chLong').getBoundingClientRect().top;
        return top >= document.querySelector('header.site').getBoundingClientRect().bottom && top < innerHeight / 2;
    }""")
    p.evaluate("document.getElementById('jumpTest').remove()")
    expect(inertia.locator("#cHow h2")).to_be_visible()
    assert inertia.locator("#cWin").evaluate("e => getComputedStyle(e).position") == "static"
    inertia.locator("#dpChips").get_by_role("button", name="1,000 MW").click()
    assert "inertia-dp=1000" in p.url
    assert "Estimated rotational energy" in inertia.locator("#chE").get_attribute("aria-label")
    assert "The model assigns H = 0 to solar and wind generation" in inertia.locator("#cHow").inner_text()
    assert inertia.locator(".inertia-age").count() == 0
    pair = inertia.locator("#cCompare")
    expect(pair.locator("h2")).to_have_text("Comparable generation, different inertia")
    expect(pair.locator(".pair-hour")).to_have_count(2)
    assert "DEMO · synthetic hours" in pair.inner_text()
    assert "not actual frequency events" in pair.inner_text()
    assert "all points and Pearson correlation use the full valid sample" in inertia.locator("#invCoverage").inner_text()
    expected_points = int(inertia.locator("#invCoverage").inner_text().split(" · ")[-1].split("/")[0])
    expect(inertia.locator("#chInv svg circle")).to_have_count(expected_points)
    before = pair.locator(".pair-response svg.ff").text_content()
    pair.locator("#pairDp").get_by_role("button", name="3,000 MW").click()
    assert "inertia-dp=3000" in p.url and before != pair.locator(".pair-response svg.ff").text_content()
    assert inertia.locator('#dpChips [aria-pressed="true"]').inner_text() == "3,000 MW"
    pair.locator("#pairDp").get_by_role("button", name="1,000 MW").click()
    assert "inertia-dp=1000" in p.url
    assert pair.evaluate("e => e.scrollWidth <= e.clientWidth + 2"), "pair layout overflow"
    snapshot('#forgotomeg #cCompare', "inertia-comparison-en")
    support = inertia.locator("#cSupport")
    expect(support.locator("h2")).to_have_text("Frequency support: physical and controlled response")
    expect(support.locator(".support-tech article")).to_have_count(4)
    expect(support.locator(".support-tech [data-tour-step]")).to_have_count(4)
    assert support.locator(".support-tech").evaluate("e=>getComputedStyle(e).display") == "grid", (width, theme, "support layout")
    assert "DEMO · synthetic hour" in support.inner_text()
    assert "not measured or contracted reserve" in support.inner_text()
    expect(support.locator("#supportPlay")).to_be_disabled()  # reduced motion
    expect(support.locator("#supportTime")).to_have_value("2")
    support.locator("#supportPct").press("Home")
    expect(support.locator("#supportPower")).to_have_text("0 MW")
    assert support.locator("#supportFrequency").inner_text() == support.locator("#supportBaseline").inner_text()
    support.locator("#supportPct").press("End")
    expect(support.locator("#supportDeficit")).to_have_text("0 MW")
    assert support.locator("#supportFrequency").inner_text() != support.locator("#supportBaseline").inner_text()
    support.locator("#supportTime").press("Home")
    expect(support.locator("#supportFrequency")).to_have_text("50.000 Hz")
    expect(support.locator("#supportPower")).to_have_text("0 MW")
    support.locator("#supportTime").press("End")
    support.locator("#supportPct").press("ArrowLeft")
    support.locator("#supportPct").press("ArrowLeft")
    expect(support.locator("#supportPct")).to_have_value("50")
    assert support.evaluate("e => e.scrollWidth <= e.clientWidth + 2"), "support layout overflow"
    expect(support.locator("#supportDelay")).to_have_value("0.2")
    # Előre-hátra állítható késleltetés, a teljesítmény integrálja változik.
    before_energy = support.locator("#supportEnergy").inner_text()
    support.locator("#supportDelay").press("End")
    assert support.locator("#supportEnergy").inner_text() != before_energy
    support.locator("#supportDelay").press("Home")
    support.locator("#supportDelay").press("ArrowRight")
    snapshot('#forgotomeg #cSupport', "inertia-support-en")
    if width == 1440 and theme == "dark":
        p.emulate_media(reduced_motion="no-preference")
        try:
            support.locator("#supportTime").press("Home")
            expect(support.locator("#supportPlay")).to_be_enabled()
            support.locator("#supportPlay").click()
            expect(support.locator("#supportPlay")).to_have_attribute("aria-pressed", "true")
            p.wait_for_function("Number(document.querySelector('#supportTime').value) >= 0.2")
            support.locator("#supportPlay").click()
            expect(support.locator("#supportPlay")).to_have_attribute("aria-pressed", "false")
        finally:
            p.emulate_media(reduced_motion="reduce")
            support.locator("#supportTime").press("End")
        expect(support.locator("#supportPlay")).to_be_disabled()
    set_lang("hu")
    assert "Becsült forgó tömeg" in inertia.locator("#chE").get_attribute("aria-label")
    expect(pair.locator("h2")).to_have_text("Azonos nagyságrendű termelés, eltérő tehetetlenség")
    assert "DEMÓ · szintetikus órák" in pair.inner_text()
    assert "Szinkronkompenzátor" in support.inner_text()
    expect(support.locator("h2")).to_have_text("Frekvenciatámogatás: fizikai és szabályozott válasz")
    expect(support.locator("#supportPct")).to_have_value("50")
    expect(support.locator("#supportDelay")).to_have_value("0.2")
    expect(support.locator("#supportTime")).to_have_value("2")
    snapshot('#forgotomeg #cSupport', "inertia-support-hu")
    snapshot('#forgotomeg #cCompare', "inertia-comparison-hu")
    assert "A modell nap- és széltermeléshez H = 0 értéket rendel" in inertia.locator("#cHow").inner_text()
    assert "1" in inertia.locator('#dpChips [aria-pressed="true"]').inner_text()
    set_lang("en")
    assert "Initial RoCoF" in inertia.locator("#chRoc").get_attribute("aria-label")
    settle()
    snapshot('#forgotomeg .mod[data-src="forgotomeg.html"] #cE', "inertia")
    # --- Piac: az ártérkép (a főoldal új térképét a test_fooldal_browser.py nézi)
    visit("magyar-foldgaz")                                          # a magyar gázoldal (E45); az európai: gaz.html (tests/test_eugaz_browser.py)
    assert "Gas storage, cross-border gas flows" in loc("#gaz .sec-sub").first.text_content()
    loc("#gzRange").wait_for()
    flows = loc('#gzHost [data-t="flows"]')
    pipes = loc('#gzHost [data-t="pipes"]')
    assert loc("#gzHost [data-t]").count() == 2                        # az országok tárolói és az LNG-terminálok a gaz.html-en vannak (E61)
    assert pipes.get_attribute("aria-pressed") == "true"               # az oldal a hazai gázrendszerrel nyílik
    if width < 500:
        flows.tap()
    else:
        flows.click()
    assert "border points reported data" in loc("#gzSel").inner_text()
    assert "GWh/day" in loc("#gzSel").inner_text()
    assert "imports + exports" in loc("#gzChart svg").get_attribute("aria-label")
    assert "Hungarian storage fullness" in loc("#gzRank").inner_text()
    loc("#gzRange").press("ArrowLeft")
    gas_day = loc("#gzRange").input_value()
    set_lang("hu")
    assert "Magyar tárolók töltöttsége" in loc("#gzRank").inner_text()
    assert flows.get_attribute("aria-pressed") == "true"
    assert loc("#gzRange").input_value() == gas_day
    set_lang("en")
    assert loc("#gzRange").get_attribute("aria-label") == "Gas day"
    assert loc('#gzMap .gm-cn[data-c="SK"]').text_content() == "Slovakia"
    pipes.click()
    assert "Actual pipeline flows are unavailable." in loc("#gzSel").inner_text()
    assert loc("#gzMap .gz-pp").count() > 0
    assert "Compressor station" in loc("#gzLegend").inner_text()
    legend = loc("#gzLegend").bounding_box()
    gas_map = loc("#gzMap").bounding_box()
    if width <= 560:
        assert legend["y"] >= gas_map["y"] + gas_map["height"]
    else:
        assert legend["y"] < gas_map["y"] + gas_map["height"]
    assert "synthetic demo data" in loc("#gzSrc").inner_text()
    settle()
    snapshot("#gzHost", "gas-pipes")
    gas_link = loc("#gzRelation")
    gas_link.get_by_role("button", name="Load analysis").click()
    gas_link.locator("#gzLink-generation svg").first.wait_for()
    assert "90/90 complete common gas days" in gas_link.inner_text()
    assert gas_link.locator(".gaslink-grid .chart").count() == 4
    assert gas_link.locator(".gaslink-table tbody tr").count() == 6
    expect(gas_link.locator("#gzLinkScatter svg circle")).to_have_count(90)
    gas_link.locator("#gzLinkPair").select_option("generationWithdrawal")
    expect(gas_link.locator("#gzLinkScatter svg")).to_contain_text("Gas-fired electricity")
    expect(gas_link.locator("#gzLinkScatter circle title").first).to_contain_text("2026-")
    with p.expect_download() as downloaded:
        gas_link.get_by_role("button", name="Download common gas days (CSV)").click()
    assert downloaded.value.suggested_filename.endswith("-DEMO.csv")
    settle()
    snapshot("#gzRelation", "gas-weather-generation")
    set_lang("hu")
    assert "90/90 teljes közös gáznap" in gas_link.inner_text()
    assert "Hőmérséklet / Nettó tárolói kivétel" in gas_link.inner_text()
    expect(gas_link.locator("#gzLinkPair")).to_have_value("generationWithdrawal")
    set_lang("en")
    gas_link.locator("#gzLinkDays").select_option("30")
    gas_link.get_by_role("button", name="Load analysis").click()
    gas_link.locator("#gzLink-generation svg").first.wait_for()
    assert "30/30 complete common gas days" in gas_link.inner_text()
    settle()
    gas = loc('#gaz .mod[data-src="foldgaz.html"]').locator
    loc("#pGzAll").scroll_into_view_if_needed()
    gas("#gz_cSeason svg").first.wait_for()
    for moved in ("#gz_areaChips", "#gz_cNb", "#gz_cLng"):              # egy helyen: gaz.html (E61)
        expect(gas(moved)).to_be_hidden()
    gas('#gz_cWin [data-k="30"]').click()
    assert gas("#gz_cWin").evaluate("e => getComputedStyle(e).position") == ("static" if width <= 640 else "sticky")
    gas("#gz_flowMap > svg[role=img]").wait_for()
    gas("#gz_mapSlider").press("ArrowLeft")
    gas_date = gas("#gz_mapSlider").input_value()
    assert gas("#gz_cSeason h2").inner_text() == "Storage fullness by gas year"
    assert "Source: GIE AGSI+" in gas("#gz_cSeason").evaluate("e => getComputedStyle(e, '::after').content")
    assert gas("#gz_flowTable th").first.inner_text() == "Border point"
    assert "Demo data" in gas("#meta").inner_text()
    set_lang("hu")
    assert gas("#gz_cSeason h2").inner_text() == "Töltöttség gázévenként"
    assert "Forrás: GIE AGSI+" in gas("#gz_cSeason").evaluate("e => getComputedStyle(e, '::after').content")
    assert gas('#gz_cWin [data-k="30"]').get_attribute("aria-pressed") == "true"
    assert gas("#gz_mapSlider").input_value() == gas_date
    set_lang("en")
    assert loc("#gz_cRemit h4").inner_text() == "Gas infrastructure outages reported by HUPX"
    assert loc("#gz_cRemit tbody tr").count() == 5 and "synthetic notices" in loc("#gz_cRemit").inner_text()
    loc("#gaz .fold-nav[data-auto]").get_by_role("button", name="Storage fullness by gas year").wait_for()
    settle()
    snapshot('#gaz .mod[data-src="foldgaz.html"] #gz_cSeason', "gas-year")
    # --- Földgáz Európában: LNG-terminálok térképe, országok és terminálok számokban (E61)
    visit("gaz")
    loc("#lngHost").scroll_into_view_if_needed()
    loc("#gzMap .gz-lng").first.wait_for(state="attached")
    assert "terminals reported data" in loc("#gzSel").inner_text()
    expect(loc('#gzMap .gm-eun[data-c="GB"]')).to_have_text("United Kingdom")
    loc("#gzRange").press("ArrowLeft")
    gas_day = loc("#gzRange").input_value()
    loc("#gaz-szamok").scroll_into_view_if_needed()
    loc("#gz_lngChips button").first.wait_for()
    loc("#gz_lngChips").get_by_role("button", name="Germany", exact=True).click()
    assert loc("#gz_cNb h2").inner_text() == "Storage by country, in numbers"
    assert loc("#gz_lngCountries th").first.inner_text() == "Country"
    set_lang("hu")
    assert loc('#gzMap .gm-eun[data-c="GB"]').text_content() == "Egyesült Királyság"
    assert loc("#gzRange").input_value() == gas_day
    assert loc('#gz_lngChips [aria-pressed="true"]').inner_text() == "Németország"
    assert loc("#gz_cNb h2").inner_text() == "A tárolók országonként, számokban"
    set_lang("en")
    assert loc('#gz_lngChips [aria-pressed="true"]').inner_text() == "Germany"
    settle()
    snapshot("#lngHost", "lng-map")
    visit("magyar-piac")                                             # a magyar ártól való eltérés a magyar oldalon van (E44)
    loc("#pmRange").wait_for()
    loc('#prHuHost [data-t="delta"]').click()
    interval = loc("#pmRange").input_value()
    assert "Hourly price" in loc("#pmSel .sub").inner_text()
    expect(loc("#pmSrc")).to_contain_text("hourly prices")          # friss oldalbetöltés után a forrássor a képernyő alatt, késleltetve készül el
    expect(loc("#pmHelp")).to_contain_text("Physical flows and market constraints require separate data.")
    assert loc("#pmPlay").get_attribute("aria-label") == "Play"
    set_lang("hu")
    assert "piaci kapacitáskorlátokat" in loc("#pmHelp").inner_text()
    assert loc('#prHuHost [data-t="delta"]').get_attribute("aria-pressed") == "true"
    assert loc("#pmRange").input_value() == interval
    set_lang("en")
    assert "Hungary and its neighbours, ranked by price" in loc("#pmRank").inner_text()
    settle()
    # --- Adatok: havi összevetés
    visit("adattar")
    p.wait_for_selector("#gfHistoryCompare input", state="attached")
    loc("#gfHistoryCompare input").fill("2025")
    loc("#gfHistoryCompare > button").click()
    p.wait_for_selector(".history-coverage tr", state="attached")
    loc(".history-coverage summary").click()
    assert loc(".history-coverage tr").count() == 25
    settle()
    snapshot("#gfHistoryCompare", "history")
    if width == 1440:
        assert loc("#historyPriceChart").get_attribute("aria-label").find("last value") >= 0
        check_svg("historyPriceChart")
        p.route("**/demo-hist/manifest.json*", lambda r:r.abort())
        loc("#gfHistoryCompare > button").click()
        p.wait_for_function("document.querySelector('#gfHistoryCompare p').innerText.includes('fallback')")
        assert loc(".history-coverage tr td:last-child").evaluate_all("els=>els.length===24 && els.every(el=>el.textContent==='–')")
    # --- Technológiaoldal: műszaki rajzok (E13 óta itt vannak, a típusgombok az oldal tetején; az első nézet a végigvezetett)
    visit("technologia")
    p.wait_for_selector("#tcNav .gf-eng-types")
    Tech(loc(".gf-engineering").first).select_option("ccgt")
    expect(loc('.gf-engineering [data-view="tour"]')).to_have_attribute("aria-pressed","true")
    loc('.gf-engineering [data-view="schematic"]').click()
    expect(loc('.gf-engineering [data-view="schematic"]')).to_have_attribute("aria-pressed","true")
    expect(loc(".gf-engineering .tr-overview svg")).to_be_visible()
    snapshot(".gf-engineering .tr-overview", "schematic")
    loc('.gf-engineering [data-view="iso"]').click()
    for tech in ["ccgt", "nuclear", "hydro", "wind", "solar", "sub", "battery"]:
        Tech(loc(".gf-engineering").first).select_option(tech)
        assert loc(".gf-engineering svg").first.get_attribute("aria-label")
        settle()
        if tech == "sub":
            panel = loc(".gfiso-sub")
            assert panel.locator("[data-iso-part]").count() == 6
            assert panel.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
            panel.locator('button[data-id="3"]').click()
            assert "Circuit breaker" in panel.locator('[aria-live="polite"]').inner_text()
        if tech != "sub":
            parts = {"ccgt": 9, "nuclear": 10, "hydro": 8, "wind": 6, "solar": 6, "battery": 6}[tech]
            assert loc(".gf-engineering button[data-id]").count() == parts, tech
            assert loc(".gf-engineering svg[role=group] g[role=button]").count() == parts, tech
        if width == 1440:
            snapshot(".gf-engineering", tech)
        if tech == "ccgt":
            # 10/K.4: nincs külön folyamatábra és nincs álló nézet; az animált 3D berendezésnézet az alap
            assert loc(".gfiso-ccgt-flow").count() == 0 and loc("[data-eng-view]").count() == 0
            panel = loc(".gfiso-ccgt")
            assert panel.locator("svg g[role=button]").count() == 9
            panel.locator('button[data-id="5"]').click()
            assert "Heat recovery steam generator" in panel.locator("[aria-live=polite]").inner_text()
            set_lang("hu")
            assert panel.locator('button[data-id="5"]').get_attribute("aria-pressed") == "true"
            assert "Hőhasznosító kazán" in panel.locator("[aria-live=polite]").inner_text()
            set_lang("en")
            assert loc('.gfiso-ccgt button[data-id="5"]').get_attribute("aria-pressed") == "true"
            detailed = loc(".gf-engineering .ccgt-detailed")      # az oldal tetején is van egy ilyen rajz
            toggle = detailed.locator('[data-ccgt-animation="toggle"]')
            expect(toggle).to_be_disabled()
            assert detailed.locator('[data-ccgt-rotor="shaft"]').count() == 22
            assert detailed.locator('[data-ccgt-rotor="fan"]').count() == 1
            assert detailed.locator('[data-ccgt-route="steam"]').count() == 2
            settle()
            if width == 1440:
                snapshot(".gf-engineering", "ccgt-detailed")
                p.emulate_media(reduced_motion="no-preference")
                expect(toggle).to_be_enabled()
                toggle.click()
                detailed.locator("svg").scroll_into_view_if_needed()
                expect(toggle).to_have_attribute("aria-pressed", "true")
                rotor = detailed.locator('[data-ccgt-rotor="shaft"]').first
                expect(rotor).to_have_css("animation-play-state", "running")
                before = rotor.evaluate("e=>getComputedStyle(e).transform")
                p.wait_for_function("([e,old])=>getComputedStyle(e).transform!==old", arg=[rotor.element_handle(), before])   # ugyanazt a forgórészt nézzük, nem az oldal tetején lévő álló rajzét
                toggle.click()
                expect(toggle).to_have_attribute("aria-pressed", "false")
                expect(rotor).to_have_css("animation-play-state", "paused")
                p.emulate_media(reduced_motion="reduce")
                expect(toggle).to_be_disabled()
            settle()
        else:
            assert loc("[data-eng-view]").count() == 0, "10/K.4: nincs álló nézet és nincs nézetváltó"
            chosen = loc(".gf-engineering button[data-id]").last
            part_id = chosen.get_attribute("data-id")
            chosen.click()
            panel = loc(".gf-engineering .gfiso-animated")
            expect(panel.locator(f'button[data-id="{part_id}"]')).to_have_attribute("aria-pressed", "true")
            toggle = panel.locator('[data-iso-animation="toggle"]')
            expect(toggle).to_be_disabled()
            assert panel.locator('[data-iso-route]').count() > 0
            rotor_count = {"nuclear": 22, "hydro": 1, "wind": 1, "solar": 2, "sub": 0, "battery": 10}[tech]
            assert panel.locator('[data-iso-rotor]').count() == rotor_count
            if tech == "sub":
                assert loc(".gf-engineering .engineering-scroll").count() == 0, "10/K.4: az álló egyvonalas rajz kikerült"
            if tech == "battery":
                expect(panel.locator('[data-iso-direction="discharge"]')).to_have_attribute("aria-pressed", "true")
                panel.locator('[data-iso-direction="charge"]').click()
                expect(panel).to_have_attribute("data-iso-direction", "charge")
                expect(panel.locator('[data-iso-direction="charge"]')).to_have_attribute("aria-pressed", "true")
            settle()
            if width == 1440:
                snapshot(".gf-engineering", tech + "-animated")
                set_lang("hu")
                expect(toggle).to_have_text("Animáció indítása")
                expect(panel.locator(f'button[data-id="{part_id}"]')).to_have_attribute("aria-pressed","true")
                if tech == "battery":
                    expect(panel.locator('[data-iso-direction="charge"]')).to_have_text("Töltés")
                    expect(panel).to_have_attribute("data-iso-direction","charge")
                set_lang("en")
                p.emulate_media(reduced_motion="no-preference")
                expect(toggle).to_be_enabled()
                toggle.click()
                panel.locator("svg").scroll_into_view_if_needed()
                expect(toggle).to_have_attribute("aria-pressed","true")
                current=panel.locator('[data-iso-route]').first
                expect(current).to_have_css("animation-play-state","running")
                expect(current).to_have_css("opacity","1")
                if tech == "battery":
                    expect(current).to_have_css("animation-direction","reverse")
                    panel.locator('[data-iso-direction="discharge"]').click()
                    expect(current).to_have_css("animation-direction","normal")
                if rotor_count:
                    rotor = panel.locator('[data-iso-rotor]').first
                    expect(rotor).to_have_css("animation-play-state","running")
                    before = rotor.evaluate("e=>getComputedStyle(e).transform")
                    p.wait_for_function("(old)=>getComputedStyle(document.querySelector('.gf-engineering [data-iso-rotor]')).transform!==old",arg=before)
                toggle.click()
                expect(current).to_have_css("animation-play-state","paused")
                expect(current).to_have_css("opacity","0")
                p.emulate_media(reduced_motion="reduce")
                expect(toggle).to_be_disabled()
            expect(loc(f'.gf-engineering button[data-id="{part_id}"]')).to_have_attribute("aria-pressed","true")
            settle()
    assert loc("#engHost").evaluate("e => !e.closest('details')"), "a műszaki rajzok nem lehetnek lenyílóban"
    for view in ("schematic", "iso", "tour"):
        btn = loc('#engHost .gf-eng-view [data-view="%s"]' % view)
        if view == "tour" and btn.count() == 0:
            Tech(loc("#engHost")).select_option("nuclear")
            btn = loc('#engHost .gf-eng-view [data-view="tour"]')
        btn.click()
        expect(btn).to_have_attribute("aria-pressed", "true")
        settle()

    # A language change keeps the chosen plant type and view.
    engineering = loc(".gf-engineering")
    Tech(engineering).select_option("nuclear")
    engineering.locator('[data-view="schematic"]').click()
    expect(engineering.locator(".tr-overview .tr-svg")).to_be_visible()
    assert engineering.locator(".pl, .gfb").count() == 0, "a térképi sémák saját helyükön maradnak"
    engineering.locator('[data-view="iso"]').click()
    for lang, label in (("hu", "3D animáció"), ("en", "3D animation")):
        loc("#gfLangBtn").click()
        expect(loc("html")).to_have_attribute("lang", lang)
        expect(engineering.locator('[data-view="iso"]')).to_have_text(label)
        expect(loc('.gf-eng-types [data-tech="nuclear"]')).to_have_attribute("aria-pressed", "true")
        expect(engineering.locator('[data-view="iso"]')).to_have_attribute("aria-pressed", "true")
        settle()

    # --- Magyar erőművek: működés közben, térkép és lista, termelési adatok, hő és villamos energia egymás alatt (E54)
    visit("magyar-eromuvek")
    p.wait_for_selector("#pvTypes [data-k]", state="attached")
    assert "reported generation and unit data" in loc("#eromuvek .sec-sub").first.text_content()
    p.evaluate("GFSpa.ensure('eromuvek');GFPlants3.requestSelect('paks')")
    expect(loc('#pvTypes [data-k="gas"] .pn')).to_have_text("Gas-fired")
    expect(loc('#pvTypes [data-k="coal"] .pn')).to_have_text("Coal-fired")
    expect(loc('#pvTypes [data-k="storage"] .pn')).to_have_text("Storage")
    # Energy-Charts types must be localized from the source vocabulary without
    # changing the series ID or its visibility state. The outer module is opened above
    # and the source-comparison disclosure is initially closed.
    # a termelési adatok a képernyő közelébe érve töltődnek
    loc("#plant-production").scroll_into_view_if_needed()
    source = loc('#eromuvek .mod[data-src="modul-eromuvek.html"] #cInst')
    source.locator("#instTbl tbody tr").first.wait_for(state="attached")
    expect(source).to_be_visible()          # kattintás nélkül látszik (E54)
    labels = {
        "en": ["Solar", "Fossil gas", "Nuclear", "Fossil brown coal/lignite", "Wind onshore", "Hydro Run-of-River"],
        "hu": ["Napenergia", "Fosszilis földgáz", "Atomenergia", "Fosszilis barnaszén/lignit", "Szárazföldi szélenergia", "Átfolyásos vízenergia"],
    }
    def verify_source_types(lang, gas_visible):
        expect(source.locator("#instTbl tbody td:first-child")).to_have_text(labels[lang])
        expect(source.locator("#instChart .chips .chip")).to_have_text(labels[lang])
        gas_chip = source.locator("#instChart").get_by_role("button", name=labels[lang][1], exact=True, include_hidden=True)
        expect(gas_chip).to_have_attribute("aria-pressed", "true" if gas_visible else "false")
        return gas_chip
    verify_source_types("en", True).click()
    verify_source_types("en", False)
    p.wait_for_selector("#pvSide .pv-state",state="attached")
    assert "Last reported" in loc("#pvSide .pv-state").text_content()
    scene = loc("#pvScene .pl")
    expect(scene.locator(".pl-dh")).to_have_text(guide(scene, "Click an element"))
    assert "detailed diagram" in scene.locator(".pl-head h3").inner_text()
    scene_id = scene.get_attribute("id")
    loc("#gfLangBtn").click()
    assert "Utolsó közlés" in loc("#pvSide .pv-state").text_content()
    expect(scene.locator(".pl-dh")).to_have_text(guide(scene, "Kattints egy elemre"))
    assert "részletes séma" in scene.locator(".pl-head h3").inner_text()
    verify_source_types("hu", False)

    # With a non-default view, changed slider, layer and guided-tour state,
    # rebuilding the scene for a new language must not reset its interaction.
    variant = scene.locator('.pl-var [data-v="sec"]')
    layer = scene.locator('.pl-layers [data-layer="cool"]')
    slider = scene.locator('input[data-c="pct"]')
    variant.click()
    layer.click()
    slider.press("Home")
    slider.press("ArrowRight")
    slider.press("ArrowRight")
    expect(slider).to_have_value("40")
    scene.locator(".pl-tourbtn").click()
    scene.locator(".pl-tnext").click()
    selected = scene.locator(".pl-part[aria-pressed=true]").get_attribute("data-part")
    assert selected
    dossier_hu = scene.locator(".pl-dh").inner_text()
    tour_step = scene.locator(".pl-tpos").inner_text()
    camera = scene.locator(".pl-svg").get_attribute("viewBox")
    motion = scene.locator(".pl-motion")
    motion_pressed = motion.get_attribute("aria-pressed")
    motion_disabled = motion.is_disabled()
    zoom = scene.locator(".pl-zon").get_attribute("aria-pressed")
    scene.locator(".pl-idx summary").click()
    expect(scene.locator(".pl-idx")).to_have_js_property("open", True)
    for lang in ("en", "hu", "en"):
        loc("#gfLangBtn").click()
        expect(loc("html")).to_have_attribute("lang", lang)
        expect(scene).to_have_attribute("id", scene_id)
        verify_source_types(lang, False)
        expect(variant).to_have_attribute("aria-pressed", "true")
        expect(layer).to_have_attribute("aria-pressed", "true")
        expect(slider).to_have_value("40")
        expect(scene.locator(".pl-part[aria-pressed=true]")).to_have_attribute("data-part", selected)
        expect(scene.locator(".pl-svg")).to_have_attribute("viewBox", camera)
        expect(scene.locator(".pl-zon")).to_have_attribute("aria-pressed", zoom)
        expect(scene.locator(".pl-tourbtn")).to_have_attribute("aria-pressed", "true")
        expect(scene.locator(".pl-tpos")).to_have_text(tour_step)
        expect(scene.locator(".pl-idx")).to_have_js_property("open", True)
        expect(motion).to_have_attribute("aria-pressed", motion_pressed)
        assert motion.is_disabled() == motion_disabled
        if lang == "en":
            expect(variant).to_have_text("Secondary circuit and cooling")
            expect(layer).to_have_text("Cooling water")
            assert "Thermal power of the unit" in scene.locator(".pl-ctl").inner_text()
            assert "Thermal power of the reactor" in scene.locator(".pl-calc").inner_text()
            assert scene.locator(".pl-dh").inner_text() != dossier_hu
        else:
            expect(variant).to_have_text("Szekunder kör és hűtés")
            expect(layer).to_have_text("Hűtővíz")
            assert "Blokk hőteljesítménye" in scene.locator(".pl-ctl").inner_text()
            assert "Reaktor hőteljesítménye" in scene.locator(".pl-calc").inner_text()
            expect(scene.locator(".pl-dh")).to_have_text(dossier_hu)
        settle()
    verify_source_types("en", False).click()
    verify_source_types("en", True)
    scene.locator(".pl-tend").click()
    expect(scene.locator(".pl-dh")).to_have_text(guide(scene, "Click an element"))
    loc("#gfLangBtn").click()
    expect(scene.locator(".pl-dh")).to_have_text(guide(scene, "Kattints egy elemre"))
    loc("#gfLangBtn").click()
    expect(scene.locator(".pl-dh")).to_have_text(guide(scene, "Click an element"))
    settle()

    # 10/F.1 + E02: a fejezetek a főoldalakon, a „Működés közben” rajz erőműtípus-gombokkal is váltható (térképre kattintás nélkül),
    # és a műszaki rajzok (séma, 3D térhatású, vezetett animáció) a technológiaoldalon (fent), lenyíló nélkül. A teljes szakasz- és menürendet a test_oldalak.py méri.
    assert loc("main > section[id]").evaluate_all("els => els.map(e => e.id)") == ["eromuvek"]
    assert loc('nav.mainnav a[aria-current]').evaluate_all("els => els.map(a => a.getAttribute('href').split('?')[0])") == ["eromuvek.html", "magyar-eromuvek.html"]      # a téma és az oldal
    kinds = loc("#pvSceneTypes [data-sk]").evaluate_all("els => els.map(b => b.dataset.sk)")
    assert {"nuclear", "gas", "coal", "solar", "wind", "hydro", "storage"} <= set(kinds), kinds
    seen_scenes = set()
    # a közvetlenül előtte lefutott nyelvváltás olvasási pozíciót állít vissza; ezt megvárjuk, különben visszagörgeti az oldalt a mérés alatt
    p.wait_for_timeout(2500)
    settle()
    for kind in kinds:
        # a gombot a nézet közepére hozzuk (azonnali görgetés), hogy a kattintás ne görgessen: így a mérés csak a váltás hatását mutatja
        loc('#pvSceneTypes [data-sk="%s"]' % kind).evaluate("e => e.scrollIntoView({block: 'center', behavior: 'instant'})")
        p.wait_for_timeout(500)
        y_before = loc("#pvSceneTypes").evaluate("e => e.getBoundingClientRect().top")
        loc('#pvSceneTypes [data-sk="%s"]' % kind).click()
        expect(loc('#pvSceneTypes [data-sk="%s"]' % kind)).to_have_attribute("aria-pressed", "true")
        p.wait_for_timeout(500)
        # a gombsor a képernyőn ugyanott marad (a fölötte lévő részletlap magassága típusonként más, ez korábban elugrasztotta)
        y_after = loc("#pvSceneTypes").evaluate("e => e.getBoundingClientRect().top")
        assert abs(y_after - y_before) <= 3, (kind, y_before, y_after)
        expect(loc("#pvSceneTypes [aria-pressed=true]")).to_have_count(1)
        sid = loc("#pvScene .pl").first.get_attribute("id")
        assert sid and sid not in seen_scenes, (kind, sid)
        seen_scenes.add(sid)
        assert loc("#pvSide .pv-d").count() == 1, kind
    loc('#pvSceneTypes [data-sk="nuclear"]').click()
    p.close()
    print(width, theme, "OK", flush=True)


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(
            executable_path=os.getenv("GRIDFLOW_BROWSER_PATH") or None,
            channel=os.getenv("GRIDFLOW_CHROME") or None, headless=True)
        try:
            for width in [int(w) for w in sys.argv[1:]] or (1440, 390, 320):          # pl.: python tests/browser_gridflow.py 390
                check_blocked_language_storage(browser, f"http://127.0.0.1:{server.server_port}/", width)
                check_language_scroll(browser, f"http://127.0.0.1:{server.server_port}/", width)
                for theme in ("dark", "light"):
                    check(browser, f"http://127.0.0.1:{server.server_port}/", width, theme)
        except Exception as e:                                              # a bukás helye és oka a futás összegzésében is olvasható, a napló nélkül
            if os.environ.get("GITHUB_ACTIONS"):
                where = [f for f in traceback.extract_tb(e.__traceback__) if f.filename == os.path.abspath(__file__) or f.filename == __file__]
                print("::error::browser_gridflow: %s" % ("; ".join("%d. sor: %s" % (f.lineno, f.line) for f in where[-2:]) + " | " + str(e)[:900]).replace("%", "%25").replace("\n", "%0A"), flush=True)
            raise
        browser.close()
        server.shutdown()
