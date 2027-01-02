"""Axonometric plant views in a real browser: chips, clicks, keyboard, close-up zoom, HU/EN, no overflow."""
import argparse
import re
from pathlib import Path
from playwright.sync_api import sync_playwright
from eng_helper import Tech

# (select value, class, parts, EN title start, HU title start, compact part used for the close-up check)
VIEWS = [
    ("ccgt", "gfiso-ccgt", 9, "Combined-cycle", "Kombinált", "9"),
    ("nuclear", "gfiso-pwr", 10, "Pressurised-water", "Nyomottvizes", "1"),
    ("reactors", "gfiso-reactors", 9, "Third-generation pressurised-water unit (EPR)", "Harmadik generációs nyomottvizes blokk (EPR)", "1"),
    ("agr", "gfiso-agr", 8, "Advanced gas-cooled reactor (AGR)", "Gázhűtésű reaktor (AGR)", "1"),
    ("laes", "gfiso-laes", 7, "Liquid air energy storage", "Folyékonylevegős tároló", "5"),
    ("fly", "gfiso-fly", 7, "Flywheel energy store", "Lendkerekes tároló", "1"),
    ("heat", "gfiso-heat", 7, "Heat store (rock tower)", "Hőtároló (kőtorony)", "1"),
    ("flow", "gfiso-flow", 7, "Flow battery", "Folyadékáramos akkumulátor", "4"),
    ("smr", "gfiso-smr", 7, "Small modular reactor (SMR)", "Kis moduláris reaktor (SMR)", "2"),
    ("ccs", "gfiso-ccs", 7, "Carbon capture and storage (CCS)", "Szén-dioxid-leválasztás és -tárolás (CCS)", "4"),
    ("dual", "gfiso-dual", 7, "Floating solar and agrivoltaics", "Úszó naperőmű és agrár-napelem", "6"),
    ("inv", "gfiso-inv", 7, "Grid-following and grid-forming inverter", "Hálózatkövető és hálózatképző inverter", "3"),
    ("wind", "gfiso-wind", 6, "Wind turbine", "Szélerőmű", "2"),
    ("solar", "gfiso-solar", 6, "Solar power plant", "Naperőmű", "4"),
    ("battery", "gfiso-bess", 6, "Battery energy", "Akkumulátoros", "3"),
    ("hydro", "gfiso-hydro", 8, "Hydropower plant", "Vízerőmű", "3"),
    ("hydrores", "gfiso-hydrores", 8, "Reservoir hydropower plant with a Francis turbine", "Tározós vízerőmű Francis-turbinával", "3"),
    ("phs", "gfiso-phs", 7, "Pumped storage", "Szivattyús tározó", "3"),
    ("caes", "gfiso-caes", 7, "Compressed-air storage", "Sűrített levegős tározó", "1"),
    ("offshore", "gfiso-offshore", 7, "Offshore wind turbine", "Tengeri szélerőmű", "2"),
    ("csp", "gfiso-csp", 8, "Parabolic trough", "Parabolavályús", "5"),
    ("ocgt", "gfiso-ocgt", 7, "Industrial gas turbine in open cycle", "Ipari gázturbina nyílt ciklusban", "2"),
    ("coal", "gfiso-coal", 8, "Hard coal power unit", "Kőszéntüzelésű erőműblokk", "3"),
    ("geo", "gfiso-geo", 8, "Geothermal power plant", "Geotermikus erőmű", "3"),
    ("bio", "gfiso-bio", 8, "Biomass power plant and biogas", "Biomassza-erőmű és biogáz", "3"),
    ("h2", "gfiso-h2", 7, "Hydrogen chain", "Hidrogénlánc", "5"),
    ("syn", "gfiso-syn", 6, "Synchronous condenser and STATCOM", "Szinkronkompenzátor és STATCOM", "2"),
    ("pst", "gfiso-pst", 6, "Phase-shifting transformer", "Fázistoló transzformátor", "1"),
    ("tidal", "gfiso-tidal", 8, "Tidal power plant", "Árapály-erőmű", "5"),
    ("wte", "gfiso-wte", 8, "Waste-to-energy plant", "Hulladékhasznosító mű", "2"),
    ("chp", "gfiso-chp", 8, "Combined heat and power", "Kapcsolt erőmű", "3"),
    ("hvdc", "gfiso-hvdc", 7, "Modular (VSC)", "Modulos (VSC)", "2"),
]


def box(page):
    return [float(v) for v in page.locator(".gf-engineering svg[role=group]").first.get_attribute("viewBox").split()]


def verify(browser, base, width, output):
    page = browser.new_page(viewport={"width": width, "height": 900 if width > 600 else 844}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.route("**/*",lambda r:r.continue_() if r.request.url.startswith(base+"/") else r.abort())
    page.goto(base + "/technologia.html?t=ccgt&demo&lang=hu", wait_until="networkidle")
    page.wait_for_selector("#tcNav .gf-eng-types")
    select = Tech(page.locator(".gf-engineering"))
    select.scroll_into_view_if_needed()
    page.locator('.gf-engineering button[data-view="iso"]').click()
    for value, cls, count, en_title, hu_title, compact in VIEWS:
        if value != "ccgt":
            select.select_option(value)
        # The axonometric equipment view stays accessible for every type.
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

def verify_parameters(browser, base, width, theme, motion, output):
    page=browser.new_page(viewport={"width":width,"height":900},reduced_motion="no-preference" if motion else "reduce")
    errors=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.route("**/*",lambda r:r.continue_() if r.request.url.startswith(base+"/") else r.abort())
    page.goto(base+"/technologia.html?t=ccgt&demo&lang=hu")
    page.wait_for_selector("#tcNav .gf-eng-types")
    if page.locator("html").get_attribute("data-theme")!=theme:
        page.locator("#themeBtn").dispatch_event("click")      # keskeny telefonon a kapcsoló a menü alján van: a helyét a test_menu_browser.py nézi
    eng=page.locator(".gf-engineering")
    eng.locator('button[data-view="iso"]').click()
    for tech in ["ccgt","ocgt","nuclear","reactors","agr","coal","wte","bio","chp","hydro","hydrores","tidal","geo","phs","wind","offshore","solar","csp","battery","caes","laes","fly","heat","flow","smr","ccs","dual","inv","h2","hvdc","sub","syn","pst"]:
        Tech(eng).select_option(tech)
        assert eng.locator("[data-eng-view], .engineering-modes [data-eng-view]").count()==0, "no static-vs-animated switch"
        panel=eng.locator(".ccgt-detailed, .gfiso-animated")
        slider=panel.locator("[data-iso-parameter]")
        toggle=panel.locator("[data-iso-animation], [data-ccgt-animation]")
        assert toggle.is_disabled()==(not motion)
        if width<=600 and tech!="sub":
            assert panel.locator("svg").evaluate("e=>e.getBoundingClientRect().width <= e.parentElement.clientWidth+1"), (tech,width,"full overview fits")
        if tech=="phs":
            # szivattyús tározó: csúszka helyett elrendezés és üzemmód; a hidraulikus rövidzár csak a háromgépes gépcsoportnál választható
            assert slider.count()==0
            rev=lambda: panel.locator("svg [data-iso-rotor]").first.evaluate("e=>e.classList.contains('gfiso-rev')")
            assert eng.locator('[data-mode]').count()==2 and not rev()
            eng.locator('[data-mode="pump"]').click()
            assert rev() and eng.locator('[data-mode="pump"]').evaluate("e=>e===document.activeElement")
            eng.locator('[data-set="tern"]').click()
            assert not rev() and eng.locator('[data-mode]').count()==3 and "háromgépes" in panel.locator("h4").inner_text()
            eng.locator('[data-mode="short"]').click()
            eng.locator('[data-set="rev"]').click()
            assert eng.locator('[data-mode="pump"]').get_attribute("aria-pressed")=="true"
        elif tech=="offshore":
            # tengeri szél: két alap, üzemmód nincs; a választás után a fókusz a gombon marad
            assert slider.count()==0
            assert eng.locator('[data-set]').count()==2 and eng.locator('[data-mode]').count()==0
            fixed=panel.locator("h4").inner_text()
            eng.locator('[data-set="flo"]').click()
            assert "Úszó" in panel.locator("h4").inner_text() and fixed!=panel.locator("h4").inner_text() and eng.locator('[data-set="flo"]').evaluate("e=>e===document.activeElement")
            assert panel.locator("svg .gfiso-rotor").count()==1 and panel.locator('[data-iso-part="4"]').count()>=1
            eng.locator('[data-set="fix"]').click()
            assert panel.locator("h4").inner_text()==fixed
        elif tech=="csp":
            # naphőerőmű: két tükörmező, üzemmód nincs; a hőcserélő helyett a tornyosnál sóvezeték
            assert slider.count()==0
            assert eng.locator('[data-set]').count()==2 and eng.locator('[data-mode]').count()==0
            name=lambda: panel.locator('[data-iso-part="3"]').first.get_attribute("aria-label")
            oil=name(); eng.locator('[data-set="tower"]').click()
            assert name()!=oil and "toronnyal" in panel.locator("h4").inner_text() and eng.locator('[data-set="tower"]').evaluate("e=>e===document.activeElement")
            eng.locator('[data-set="trough"]').click()
            assert name()==oil
        elif tech=="reactors":
            # atomerőmű-család: három reaktor, üzemmód nincs; mind a hét reaktoroldali rész neve vált, a turbinacsarnok közös
            assert slider.count()==0
            assert eng.locator('[data-set]').count()==3 and eng.locator('[data-mode]').count()==0
            names=lambda: [panel.locator(f'[data-iso-part="{i}"]').first.get_attribute("aria-label") for i in range(1,10)]
            seen=[names()]
            for key,word in (("bwr","Forralóvizes"),("cdu","CANDU")):
                eng.locator(f'[data-set="{key}"]').click(); seen.append(names())
                assert word in panel.locator("h4").inner_text() and eng.locator(f'[data-set="{key}"]').evaluate("e=>e===document.activeElement")
            assert all(len({s[i] for s in seen})>1 for i in range(6)) and all(s[7:]==seen[0][7:] for s in seen)
            eng.locator('[data-set="epr"]').click()
            assert names()==seen[0]
        elif tech=="hydrores":
            # tározós vízerőmű: két turbina, üzemmód nincs; a turbina, az alvíz és a vízbevezetés leírása is vált
            assert slider.count()==0
            assert eng.locator('[data-set]').count()==2 and eng.locator('[data-mode]').count()==0
            names=lambda: [panel.locator(f'[data-iso-part="{i}"]').first.get_attribute("aria-label") for i in (3,6,8)]
            first=names(); eng.locator('[data-set="pelton"]').click(); other=names()
            assert all(a!=b for a,b in zip(first,other)) and "Pelton" in panel.locator("h4").inner_text() and eng.locator('[data-set="pelton"]').evaluate("e=>e===document.activeElement")
            eng.locator('[data-set="francis"]').click()
            assert names()==first
        elif tech=="ocgt":
            # gázturbina: két géptípus, üzemmód nincs; a hajtóműből készültnél nyolc elem, a gép neve is más
            assert slider.count()==0
            assert eng.locator('[data-set]').count()==2 and eng.locator('[data-mode]').count()==0
            name=lambda: panel.locator('[data-iso-part="2"]').first.get_attribute("aria-label")
            first=name(); assert panel.locator("svg .gfiso-flame").count()>0 and panel.locator('[data-iso-part="8"]').count()==0
            eng.locator('[data-set="aero"]').click()
            assert name()!=first and panel.locator('[data-iso-part="8"]').count()>0 and eng.locator('[data-set="aero"]').evaluate("e=>e===document.activeElement")
            eng.locator('[data-set="frame"]').click()
            assert name()==first
        elif tech=="coal":
            # szénblokk: két tüzelő, üzemmód nincs; a malmok leírása és a kazán neve is vált
            assert slider.count()==0
            assert eng.locator('[data-set]').count()==2 and eng.locator('[data-mode]').count()==0
            name=lambda: panel.locator('[data-iso-part="2"]').first.get_attribute("aria-label")
            first=name(); assert panel.locator("svg .gfiso-flame").count()>0
            eng.locator('[data-set="lig"]').click()
            assert name()!=first and "lignittüzelésű" in panel.locator("h4").inner_text().lower() and eng.locator('[data-set="lig"]').evaluate("e=>e===document.activeElement")
            eng.locator('[data-set="hard"]').click()
            assert name()==first
        elif tech in ("tidal","geo","bio","h2","syn","pst","agr","laes","fly","heat","flow","smr","ccs","dual","inv"):
            # egyetlen változat, csúszka és üzemmód nélkül; a forgó rész és a rajz minden eleme látszik
            assert slider.count()==0
            assert eng.locator('[data-set]').count()==0 and eng.locator('[data-mode]').count()==0
            assert (panel.locator("svg .gfiso-rotor").count()>0)==(tech not in ("dual","inv")), tech   # a napelemes telepen és az invertereknél nincs forgó gép
            count=next(v[2] for v in VIEWS if v[0]==tech); names=[panel.locator(f'[data-iso-part="{i}"]').first.get_attribute("aria-label") for i in range(1,count+1)]
            assert len(set(names))==count and all(names), names
        elif tech=="wte":
            # hulladékhasznosító mű: egy változat, csúszka és üzemmód nélkül; a tűz és mind a nyolc elem látszik
            assert slider.count()==0
            assert eng.locator('[data-set]').count()==0 and eng.locator('[data-mode]').count()==0
            assert panel.locator("svg .gfiso-flame").count()>0
            names=[panel.locator(f'[data-iso-part="{i}"]').first.get_attribute("aria-label") for i in range(1,9)]
            assert len(set(names))==8 and all(names), names
        elif tech=="chp":
            # kapcsolt termelés: három gép, üzemmód nincs; kazánláng csak a gőzös gépeknél
            assert slider.count()==0
            assert eng.locator('[data-set]').count()==3 and eng.locator('[data-mode]').count()==0
            name=lambda: panel.locator('[data-iso-part="4"]').first.get_attribute("aria-label")
            seen=[name()]; assert panel.locator("svg .gfiso-flame").count()>0
            eng.locator('[data-set="ext"]').click(); seen.append(name())
            assert "gőzelvételes" in panel.locator("h4").inner_text() and eng.locator('[data-set="ext"]').evaluate("e=>e===document.activeElement")
            eng.locator('[data-set="eng"]').click(); seen.append(name())
            assert len(set(seen))==3 and "gázmotorok" in panel.locator("h4").inner_text() and panel.locator("svg .gfiso-flame").count()==0
            eng.locator('[data-set="bp"]').click()
            assert name()==seen[0]
        elif tech=="hvdc":
            # egyenáramú összeköttetés: két átalakító, üzemmód nincs; a szűrők és a simítótekercs csak a tirisztorosnál
            assert slider.count()==0
            assert eng.locator('[data-set]').count()==2 and eng.locator('[data-mode]').count()==0
            name=lambda: panel.locator('[data-iso-part="3"]').first.get_attribute("aria-label")
            vsc=name(); eng.locator('[data-set="lcc"]').click()
            assert name()!=vsc and "irisztor" in panel.locator("h4").inner_text() and eng.locator('[data-set="lcc"]').evaluate("e=>e===document.activeElement")
            eng.locator('[data-set="vsc"]').click()
            assert name()==vsc
        elif tech=="caes":
            # sűrített levegő: változat és üzemmód; láng csak a földgázos változat kisütésekor, az energia iránya az üzemmódé
            assert slider.count()==0
            assert eng.locator('[data-mode]').count()==2 and panel.locator("svg .gfiso-flame").count()==2
            idle=lambda: panel.locator("svg .gfiso-idle").count()
            assert idle()>0
            eng.locator('[data-mode="charge"]').click()
            assert panel.locator("svg .gfiso-flame").count()==0 and idle()>0 and eng.locator('[data-mode="charge"]').evaluate("e=>e===document.activeElement")
            eng.locator('[data-set="adi"]').click()
            assert "hőtárolóval" in panel.locator("h4").inner_text() and eng.locator('[data-mode]').count()==2
            eng.locator('[data-mode="run"]').click()
            assert panel.locator("svg .gfiso-flame").count()==0
            eng.locator('[data-set="dia"]').click()
            assert panel.locator("svg .gfiso-flame").count()==2
        elif tech!="sub":
            assert slider.count()==1
            shape=panel.locator("[data-iso-demo]").first
            has_shape=shape.count()>0
            before=shape.inner_html() if has_shape else panel.evaluate("e=>e.style.getPropertyValue('--iso-flow-weight')")
            slider.focus()
            slider.press("End")
            for _ in range(4): slider.press("ArrowLeft")
            after=shape.inner_html() if has_shape else panel.evaluate("e=>e.style.getPropertyValue('--iso-flow-weight')")
            assert before!=after,(tech,before,after)
            page.evaluate("GFI18n.set('en')")
            assert slider.input_value()=="80"
            assert "Relative" in panel.locator(".gfiso-parameter span").inner_text() or tech in ("solar","battery")
            page.evaluate("GFI18n.set('hu')")
            assert slider.input_value()=="80"
        if tech=="solar":   # a napszak csúszkája a napkövető táblákat is elfordítja, a rögzítetteket nem
            assert eng.locator('[data-set]').count()==2 and eng.locator('[data-mode]').count()==0
            def tables(v):
                panel.locator('[data-iso-parameter]').evaluate("(e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}",v)
                return panel.locator('[data-iso-part="1"] polygon').evaluate_all("a=>a.map(e=>e.getAttribute('points')).join('|')")
            assert tables("10")==tables("90")
            eng.locator('[data-set="track"]').click()
            assert "napkövető" in panel.locator("h4").inner_text() and eng.locator('[data-set="track"]').evaluate("e=>e===document.activeElement")
            morning=tables("10");assert morning and morning!=tables("90")
            eng.locator('[data-set="fix"]').click()
        if motion:
            # 10/K.4: the animation runs by default; the layout above may still shift, so the drawing is scrolled into view again until it plays
            for _ in range(20):
                panel.locator("svg").scroll_into_view_if_needed()
                if page.evaluate("document.querySelector('.ccgt-playing,.gfiso-playing')!==null"):
                    break
                page.wait_for_timeout(500)
            page.wait_for_function("document.querySelector('.ccgt-playing,.gfiso-playing')!==null", timeout=5000)
            assert toggle.get_attribute("aria-pressed")=="true"
            toggle.click()
            assert toggle.get_attribute("aria-pressed")=="false"
            toggle.click()
            assert toggle.get_attribute("aria-pressed")=="true"
        if output:
            panel.screenshot(path=output/f"parameter-{tech}-{width}-{theme}-{motion}.png",animations="disabled")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1"),(tech,width,theme)
    assert not errors,errors
    page.close()
    print(f"OK parameter {width} {theme} motion={motion}",flush=True)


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
        for width in (320,390,1440):
            for theme in ("dark","light"):
                for motion in (False,True):
                    verify_parameters(browser,args.base.rstrip("/"),width,theme,motion,args.screenshots)
        browser.close()
