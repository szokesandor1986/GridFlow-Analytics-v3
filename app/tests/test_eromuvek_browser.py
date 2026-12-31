#!/usr/bin/env python3
"""Erőművek és technológiaoldal (E13) böngészőben: a szűrő számai egyeznek a két erőműlistával, a térkép húzható, nagyítható és billentyűzettel is
kezelhető, a kameraút (L3) végigfut, szüneteltethető és csökkentett mozgásnál ugrik, a katalógus és a technológiaoldal minden típussal működik.
Futtatás: python tests/test_eromuvek_browser.py   (mintaadattal, külső hálózat nélkül)"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_menu_browser import serve                                          # noqa: E402  (Playwright nélkül itt lép ki)
from playwright.sync_api import sync_playwright                              # noqa: E402

EU, HU = (json.load(open(os.path.join(ROOT, f), encoding="utf-8")) for f in ("plants-eu.json", "plants3.json"))
EU["plants"] = [x for x in EU["plants"] if x["lat"] is not None]             # az ismeretlen helyűeket a térkép alatti megjegyzés számolja meg
TECHS = ("nuclear", "reactors", "agr", "smr", "ccgt", "ocgt", "coal", "ccs", "wte", "bio", "chp", "hydro", "hydrores", "tidal", "geo", "phs", "wind", "offshore", "solar", "dual", "csp", "battery", "flow", "caes", "laes", "fly", "heat", "h2", "hvdc", "sub", "syn", "inv", "pst")
# ezekhez nincs villamos rajz: hálózati berendezések, és öt tárolófajta, amelyből nincs európai erőmű a listában
NO_EL = {"hvdc", "sub", "syn", "pst", "inv", "laes", "fly", "heat", "flow", "h2"}
FAIL, COUNT = [], 0


def ok(cond, msg):
    global COUNT
    COUNT += 1
    if not cond:
        FAIL.append(msg); print("  HIBA " + msg)


def number(text):
    return int(re.sub(r"[^\d]", "", text))


class Tab:
    """Egy oldal egy nézetben; a JS-hibákat és a külső kéréseket gyűjti."""
    def __init__(self, browser, base, path, width=1440, theme="light", reduced=False, init=""):
        phone = width < 700
        self.ctx = browser.new_context(viewport={"width": width, "height": 844 if phone else 900}, is_mobile=phone, has_touch=phone, reduced_motion="reduce" if reduced else "no-preference")
        self.page, self.errors, self.outside = self.ctx.new_page(), [], []
        self.page.on("pageerror", lambda e: self.errors.append(str(e)[:200]))
        self.page.on("console", lambda m: self.errors.append(m.text[:200]) if m.type == "error" else None)
        self.page.route("**/*", lambda r: r.continue_() if r.request.url.startswith((base, "data:", "blob:")) else (self.outside.append(r.request.url), r.abort()))
        self.page.add_init_script("localStorage.setItem('gf-theme','%s');%s" % (theme, init))
        if path:
            self.page.goto(base + path)

    def close(self, tag):
        ok(not self.errors, tag + ": nincs JS-hiba " + str(self.errors[:2])); ok(not self.outside, tag + ": nincs külső kérés " + str(self.outside[:2]))
        text = self.page.locator("main").inner_text()
        ok(not re.search(r"\b(NaN|undefined|null|Infinity)\b", text), tag + ": nincs NaN, undefined vagy null a szövegben")
        ok(self.page.evaluate("document.documentElement.scrollWidth-innerWidth") <= 0, tag + ": nincs vízszintes túlcsordulás")
        self.ctx.close()


def ready(page):
    page.wait_for_selector("#emHost[data-ready]", timeout=15000)


def tour_at(page, step, timeout=20000):
    page.wait_for_function("i => { const x = GFEromuvek.tour(); return x && x.step === i && x.ready; }", arg=step, timeout=timeout)


def filters(browser, base):
    print("[szűrő, lista, részletek]")
    t = Tab(browser, base, "/eromuvek.html?demo"); p = t.page; ready(p)
    total = len(EU["plants"]) + sum(1 for x in HU["plants"] if (x.get("mw") or 0) > 0)
    chip = lambda g: p.locator('#emG [data-g="%s"]' % g)
    count = lambda: number(p.locator(".em-n b").first.inner_text())
    shown = lambda: p.evaluate("GFEromuvek.map.shown().length")
    ok(number(chip("").locator("small").inner_text()) == total == count() == shown(), "minden erőmű a listában és a térképen: %s" % total)
    sizes = [number(x) for x in p.locator("#emG [data-g]:not([data-g='']) small").all_inner_texts()]
    ok(len(sizes) == 9 and sum(sizes) == total, "a kilenc csoport összege a teljes lista")
    chip("nuclear").click()
    want = [x for x in EU["plants"] if x["t"] == "nuclear"]
    ok(count() == len(want) + 1 == shown() and chip("nuclear").get_attribute("aria-pressed") == "true", "atomerőmű: %d tétel Pakssal együtt" % (len(want) + 1))
    ok(p.evaluate("document.activeElement.dataset.g") == "nuclear", "a fókusz a megnyomott gombon marad")
    chip("hydro").click(); p.locator('#emT [data-t="phs"]').click()
    ok(count() == sum(1 for x in EU["plants"] if x["t"] == "phs"), "altípus: szivattyús tározó")
    p.locator("#emC").select_option("AT")
    ok(count() == sum(1 for x in EU["plants"] if x["t"] == "phs" and x["c"] == "AT"), "ország és típus együtt")
    p.wait_for_function("GFEromuvek.map.zoom() > 3"); ok(True, "országválasztáskor a térkép ráközelít")
    p.locator("#emC").select_option(""); chip("").click(); p.locator("#emM").select_option("2000")
    ok(count() == sum(1 for x in EU["plants"] if x["mw"] >= 2000) + sum(1 for x in HU["plants"] if (x.get("mw") or 0) >= 2000), "legkisebb teljesítmény")
    p.locator("#emM").select_option("0"); p.locator("#emQ").fill("BELCHATOW")
    ok(p.locator(".em-list button").count() >= 1 and "Bełchatów" in p.locator(".em-list").inner_text(), "keresés ékezet és nagybetű nélkül")
    p.keyboard.press("Enter"); p.wait_for_selector(".em-side h3")
    ok("Bełchatów" in p.locator(".em-side h3").inner_text() and "Lengyelország" in p.locator(".em-ty").inner_text() and "MW" in p.locator(".em-side dl").inner_text(), "Enter megnyitja az első találatot")
    ok(p.evaluate("document.activeElement.tagName") == "H3" and p.locator("#emForm").is_hidden(), "a fókusz a részletek címén")
    p.locator(".em-back").click(); p.locator("#emQ").fill("qqqq")
    ok("Nincs ilyen erőmű" in p.locator("#emSide").inner_text() and p.locator(".em-go").count() == 0, "üres találat: magyarázat, kameraút nélkül")
    p.locator("#emQ").fill("Paks"); p.locator('.em-list [data-id="paks"]').click()
    links = p.eval_on_selector_all(".em-side a", "a=>a.map(x=>x.getAttribute('href'))")
    ok(any(x.startswith("technologia.html?t=nuclear") for x in links) and any(x.startswith("magyar-eromuvek.html?p=paks") and x.endswith("#eromuvek") for x in links), "Paks: hivatkozás a technológiára és a magyar adatokra %s" % links)
    h = Tab(browser, base, "/" + next(x for x in links if x.startswith("magyar-eromuvek.html")), reduced=True); h.page.wait_for_function("document.querySelector('#pvSide').innerText.includes('Paksi Atomerőmű')", timeout=20000)
    ok(h.page.locator("#pvSide").is_visible() and not h.errors, "a Magyar erőművek oldalon Paks nyílik meg %s" % h.errors[:2])
    # a működő séma ott a térkép fölött van, és a gomb oda visz
    h.page.locator(".pv-toscene").first.click(); h.page.wait_for_selector("#pvRun .pl", timeout=15000)
    h.page.wait_for_function("()=>{const r=document.querySelector('#pvRun').getBoundingClientRect();return r.top>-60&&r.top<innerHeight/2}", timeout=8000); ok(h.page.locator("#pvScene .pl").is_visible(), "a Működési séma gomb a működő rajzhoz visz"); h.close("magyar erőmű")
    # több reaktortípus egy technológiában: az erőmű a saját típusának rajzához és animációjához visz
    q = Tab(browser, base, "/eromuvek.html?demo", reduced=True); g = q.page; ready(g); g.locator("#emQ").fill("Forsmark"); g.locator('.em-list [data-id="se-forsmark"]').click()
    ln = g.locator(".em-ln a").first; ok("három forralóvizes blokk" in g.locator(".em-side dl").inner_text() and "Forralóvizes reaktor" in ln.inner_text() and "t=reactors&v=bwr" in ln.get_attribute("href"), "Forsmark: a reaktortípus olvasható, a hivatkozás a forralóvizes változatra visz")
    g.locator(".em-go").click(); tour_at(g, 0, 2000); ok("4 erőműben van ilyen reaktor" in g.locator("#emSide").inner_text(), "Forsmark: a kameraút a forralóvizes erőműveket számolja")
    for i in (1, 2, 3):
        g.locator('[data-s="next"]').click(); tour_at(g, i, 4000)
    ok(g.locator(".em-side h3").inner_text() == "Forralóvizes reaktor" and g.evaluate("""() => { const pts = (e) => [].map.call(e.querySelectorAll('[points]'), (x) => x.getAttribute('points')).join('|'), draw = (set) => { const d = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); d.innerHTML = GFIsoReactors.scene(true, { set }); return pts(d); }, now = pts(document.querySelector('#emIso svg'));
        return now.length > 500 && now === draw('bwr') && now !== draw('epr') && now !== draw('cdu'); }"""), "Forsmark: a kameraút végén a forralóvizes rajz látszik")
    g.goto(base + "/technologia.html?demo&t=reactors&v=cdu"); g.wait_for_selector("#engHost .tr-seg"); ok(g.locator('#engHost .tr-seg [aria-pressed="true"]').get_attribute("data-d") == "cdu", "a cím ?v= része a változatot is megadja")
    g.locator('#engHost [data-view="iso"]').click(); ok(g.locator('#engHost [data-set="cdu"]').get_attribute("aria-pressed") == "true" and "CANDU" in g.locator("#engHost h4").first.inner_text(), "a 3D rajz is ugyanazzal a változattal nyílik")
    g.locator('#tcNav [data-tech="hydro"]').click(); ok("v=" not in g.url, "másik technológiára váltva a változat kikerül a címből"); q.close("reaktortípusok")
    state = [x for x in EU["plants"] if x.get("s") == "offline"]
    p.locator("#emQ").scroll_into_view_if_needed() if p.locator("#emQ").is_visible() else p.locator("#emSide .em-back").click()
    p.locator("#emQ").fill(state[0]["n"]); p.locator('.em-list [data-id="%s"]' % state[0]["id"]).click()
    ok("tartósan nem termel" in p.locator("#emSide").inner_text(), "a nem termelő erőmű állapota ki van írva (%s)" % state[0]["n"])
    t.close("szűrő")

    t = Tab(browser, base, "/eromuvek.html?demo&t=wind_off&lang=en", theme="dark"); p = t.page; ready(p)
    ok(p.locator('#emT [data-t="wind_off"]').get_attribute("aria-pressed") == "true" and p.locator('#emG [data-g="wind"]').get_attribute("aria-pressed") == "true", "a cím ?t= része beállítja a szűrőt")
    text = p.locator("#eromuterkep").inner_text() + p.locator("#hogyan").inner_text()
    ok("Every country" in text and "plants" in text and not re.search(r"erőmű(?!v)|teljesítmény|ország|Minden", text), "angolul nincs magyar felirat")
    p.locator("#gfLangBtn").click(); p.wait_for_function("document.querySelector('#emSide').innerText.includes('erőmű')")
    ok(p.locator('#emT [data-t="wind_off"]').get_attribute("aria-pressed") == "true", "nyelvváltás után a szűrő megmarad")
    t.close("angol, sötét")


def mapping(browser, base):
    print("[térkép]")
    t = Tab(browser, base, "/eromuvek.html?demo"); p = t.page; ready(p); box = p.locator("#emMap canvas"); z = lambda: p.evaluate("GFEromuvek.map.zoom()")
    box.scroll_into_view_if_needed(); b = box.bounding_box(); y0 = p.evaluate("scrollY")
    p.mouse.move(b["x"] + 400, b["y"] + 300); p.mouse.wheel(0, 200); p.wait_for_timeout(400)
    ok(p.evaluate("scrollY") > y0 and z() < 1.01 and p.locator("#emMap .pm-hint").is_visible(), "a görgő az oldalt görgeti, a térkép súgót mutat")
    p.evaluate("y => scrollTo({top: y, behavior: 'instant'})", y0); p.wait_for_timeout(200); p.keyboard.down("Control"); p.mouse.wheel(0, -400); p.keyboard.up("Control"); p.wait_for_timeout(300)
    z1 = z(); ok(z1 > 1.2, "Ctrl + görgő nagyít (%.2f)" % z1)
    v0 = p.evaluate("GFEromuvek.map.view()"); p.mouse.down(); p.mouse.move(b["x"] + 300, b["y"] + 260, steps=5); p.mouse.up(); v1 = p.evaluate("GFEromuvek.map.view()")
    ok(abs(v1["x"] - v0["x"]) > 5 and p.locator(".em-side h3").count() == 0, "húzásra mozog, és a húzás vége nem kattintás")
    p.locator('#emZoom [data-z="home"]').click(); p.wait_for_function("GFEromuvek.map.zoom() < 1.01"); ok(p.locator('#emZoom [data-z="home"]').is_hidden(), "Egész Európa: vissza a kezdőnézetre")
    p.locator('#emZoom [data-z="in"]').click(); p.locator('#emZoom [data-z="in"]').click(); p.wait_for_timeout(500); ok(z() > 3, "a + gomb nagyít, gyors egymásutánban is (%.2f)" % z())
    p.locator("#emMap .pm").focus(); p.keyboard.press("0"); p.wait_for_function("GFEromuvek.map.zoom() < 1.01"); x0 = p.evaluate("GFEromuvek.map.view().x"); p.keyboard.press("+"); p.wait_for_timeout(400); p.keyboard.press("ArrowLeft"); p.wait_for_timeout(400); z2 = z(); x2 = p.evaluate("GFEromuvek.map.view().x"); p.keyboard.press("0"); p.wait_for_function("GFEromuvek.map.zoom() < 1.01"); ok(z2 > 1.3 and x2 < x0, "billentyűzettel nagyítható, mozgatható, a 0 visszaállít")
    # buborék és kattintás egy ismert erőművön
    p.locator("#emQ").fill("Turai geo"); p.wait_for_timeout(200); one = p.evaluate("(()=>{const m=GFEromuvek.map;return [m.shown().length,m.point(m.shown()[0])[2]]})()"); ok(one[0] == 1 and one[1] >= 5, "ha csak pár erőmű látszik, a legkisebb pontja is jól látható: %s" % one)
    p.locator("#emQ").fill("Gravelines"); p.wait_for_timeout(200); q = p.evaluate("(()=>{const m=GFEromuvek.map;return m.point(m.shown()[0])})()"); b = box.bounding_box()
    p.mouse.move(b["x"] + q[0], b["y"] + q[1]); p.wait_for_selector(".eu-tip:visible"); ok("Gravelines" in p.locator(".eu-tip:visible").inner_text(), "az egérre a név és a teljesítmény jelenik meg")
    p.mouse.click(b["x"] + q[0], b["y"] + q[1]); ok("Gravelines" in p.locator(".em-side h3").inner_text(), "kattintásra a részletek nyílnak meg")
    ok(p.locator("#emMap .pm").get_attribute("aria-label") and p.locator("#emMap .pm").get_attribute("role"), "a térképnek van neve és szerepe a képernyőolvasónak")
    # rajzolási idő kb. 1900 ponttal, négyszeres processzorlassítással
    p.locator(".em-back").click(); p.locator("#emQ").fill(""); c = t.ctx.new_cdp_session(p); c.send("Emulation.setCPUThrottlingRate", {"rate": 4})
    ms = p.evaluate("""async () => { const m = GFEromuvek.map, a = []; for (let i = 0; i < 30; i++) { m.zoomBy(i % 2 ? 1 / 1.1 : 1.1); const t = performance.now(); m.draw(); a.push(performance.now() - t); await new Promise(r => requestAnimationFrame(r)); } return a.sort((x, y) => x - y)[15]; }""")
    c.send("Emulation.setCPUThrottlingRate", {"rate": 1}); ok(ms < 40, "egy képkocka rajzolása lassított gépen is rövid (%.1f ms)" % ms); print("   képkocka: %.1f ms" % ms)
    t.close("térkép")

    t = Tab(browser, base, "/eromuvek.html?demo", width=390); p = t.page; ready(p); p.locator("#emMap").scroll_into_view_if_needed(); p.wait_for_timeout(200)
    c = t.ctx.new_cdp_session(p); b = p.locator("#emMap canvas").bounding_box(); cx, cy = b["x"] + 180, b["y"] + 200
    touch = lambda kind, pts: c.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [{"x": x, "y": y, "id": i} for i, (x, y) in enumerate(pts)]})
    ok(p.locator("#emMap canvas").evaluate("e=>getComputedStyle(e).touchAction") == "pan-y", "kezdőnézetben az ujj az oldalt görgeti")
    touch("touchStart", [(cx - 30, cy), (cx + 30, cy)])
    for d in (45, 60, 80, 100):
        touch("touchMove", [(cx - d, cy), (cx + d, cy)])
    touch("touchEnd", []); p.wait_for_timeout(200); ok(p.evaluate("GFEromuvek.map.zoom()") > 1.8, "két ujjal nagyítható (%.2f)" % p.evaluate("GFEromuvek.map.zoom()"))
    ok(p.locator("#emMap canvas").evaluate("e=>getComputedStyle(e).touchAction") == "none", "nagyítva az ujj a térképet mozgatja")
    small = p.evaluate("""[...document.querySelectorAll('#eromuterkep :is(button,select,input), #hogyan .pg-card')].filter(e=>e.getClientRects().length&&!e.closest('.eu-tip')).map(e=>[e.className||e.id||e.textContent,e.getBoundingClientRect().height]).filter(x=>x[1]<36)""")
    ok(not small, "telefonon minden gomb legalább 36 képpont magas %s" % small[:3])
    t.close("telefon")


def tour(browser, base):
    print("[kameraút]")
    for width, theme in ((1440, "light"), (390, "dark")):
        tag = "kameraút %d" % width; t = Tab(browser, base, "/eromuvek.html?demo", width=width, theme=theme); p = t.page; ready(p)
        ok("Paksi Atomerőmű" in p.locator(".em-go").inner_text(), tag + ": szűrés nélkül Paks a példa")
        p.locator(".em-go").click(); zooms = []
        for i, title in enumerate(("Európa", "Magyarország", "Paksi Atomerőmű", "Atomerőmű")):
            tour_at(p, i); zooms.append(p.evaluate("GFEromuvek.map.zoom()"))
            ok(p.locator(".em-side h3").inner_text() == title and p.locator('.em-steps [aria-current="step"]').count() == 1, "%s: %d. állomás: %s" % (tag, i + 1, title))
        ok(zooms[0] < 1.01 < zooms[1] < zooms[2] < zooms[3], tag + ": minden állomás közelebb van %s" % [round(x, 1) for x in zooms])
        ok("nem a kiválasztott erőmű rajza" in p.locator("#emSide").inner_text() and p.locator("#emIso.on svg [data-iso-part]").count() >= 8, tag + ": a rajz látszik, és szemléltetőként van jelölve")
        vb = p.locator("#emIso svg").get_attribute("viewBox").split(); full = p.evaluate("GFIsoPWR.viewBox()").split()
        ok(float(vb[2]) < float(full[2]) * 0.9, tag + ": a végén a kiemelt berendezésre közelít")
        box = p.locator("#emStage").bounding_box(); ok(box["y"] >= 40 and box["y"] < 160, tag + ": a térkép a képernyő tetején áll (%d)" % box["y"])
        p.locator('[data-s="prev"]').click(); tour_at(p, 2); p.wait_for_timeout(700); ok(p.locator("#emIso svg").count() == 0 and not p.evaluate("GFEromuvek.tour().run"), tag + ": vissza az erőműhöz, a rajz eltűnik, a lejátszás áll")
        p.locator('.em-steps [data-s="0"]').click(); tour_at(p, 0); ok(p.evaluate("GFEromuvek.map.zoom()") < 1.01, tag + ": az állomásokra közvetlenül is lehet lépni")
        p.wait_for_timeout(3800); ok(p.evaluate("GFEromuvek.tour().step") == 0, tag + ": megállítva nem lép tovább")
        p.locator('[data-s="run"]').click(); tour_at(p, 1); ok(True, tag + ": Lejátszásra folytatja")
        p.keyboard.press("Escape"); ok(p.evaluate("GFEromuvek.tour()") is None and p.locator("#emIso svg").count() == 0 and p.locator(".em-back").is_visible(), tag + ": Escape kilép, az erőmű adatai maradnak")
        t.close(tag)

    t = Tab(browser, base, "/eromuvek.html?demo&lang=en", reduced=True); p = t.page; ready(p); p.locator('#emG [data-g="wind"]').click(); p.locator(".em-go").click(); tour_at(p, 0, 2000)
    p.wait_for_timeout(3800); ok(p.evaluate("GFEromuvek.tour().step") == 0 and p.locator('[data-s="run"]').count() == 0, "csökkentett mozgás: magától nem indul, lejátszás gomb sincs")
    big = max((x for x in EU["plants"] if x["t"] in ("wind_on", "wind_off")), key=lambda x: x["mw"]); ok(big["t"] == "wind_off", "a szél csoport legnagyobbja tengeri, ezért az út a tengeri rajzhoz visz (%s)" % big["n"])
    for i in (1, 2, 3):
        p.locator('[data-s="next"]').click(); tour_at(p, i, 4000)
    ok(p.locator("#emIso.on svg").count() == 1 and p.locator("#emIso svg").get_attribute("viewBox") == p.evaluate("GFIsoOffshore.viewBox()"), "csökkentett mozgás: gombra lép, a rajz mozgás nélkül jelenik meg")
    ok("illustrative" in p.locator("#emSide").inner_text().lower() and not re.search(r"[őűŐŰ]", p.locator("#emSide").inner_text()), "angol kameraút, magyar maradék nélkül")
    p.locator("#gfLangBtn").click(); p.wait_for_function("document.querySelector('.em-side.go h3').textContent==='Tengeri szélerőmű'"); ok(p.evaluate("GFEromuvek.tour().step") == 3, "nyelvváltáskor az út a helyén marad")
    t.close("csökkentett mozgás")


def catalogue(browser, base):
    print("[katalógus: a Tudásbázis nyitóoldala, E57]")
    t = Tab(browser, base, "/eromuvek.html?demo"); p = t.page; ready(p)
    ok(p.eval_on_selector_all("#hogyan .pg-card", "a=>a.map(x=>x.pathname.split('/').pop()+x.hash)") == ["tudasbazis.html", "tudasbazis.html#polc-tar", "tudasbazis.html#polc-hal"], "az Erőművek oldalról mindhárom csoport elérhető: %s" % p.eval_on_selector_all("#hogyan .pg-card", "a=>a.map(x=>x.getAttribute('href'))"))
    ok(p.locator("#emCat, .em-card").count() == 0, "a katalógus nincs kétszer")
    p.locator("#emQ").fill("Karlshamn"); p.locator(".em-list [data-id]").first.click(); link = p.locator('#emSide a[href*="#adatlap-oil"]'); ok(link.count() == 1 and "Olajtüzelésű erőmű" in link.inner_text(), "az olajos erőmű adatlapja a rövid leírásra mutat"); link.click()
    p.wait_for_url("**/tudasbazis.html?demo#adatlap-oil"); p.wait_for_selector("#katalogus[data-ready]"); p.wait_for_timeout(500); ok(p.evaluate("(()=>{const r=document.querySelector('#adatlap-oil').getBoundingClientRect();return r.top>=0&&r.top<innerHeight*.6})()"), "a hivatkozás az adatlaphoz visz")
    p.locator('#adatlap-oil a[href*="t=oil"]').click(); p.wait_for_url("**/eromuvek.html?*t=oil*"); ready(p); ok(p.locator('#emT [data-t="oil"]').get_attribute("aria-pressed") == "true", "a rajz nélküli típus hivatkozása a térképet szűri")
    t.close("az Erőművek és a Tudásbázis között")

    t = Tab(browser, base, "/tudasbazis.html?demo"); p = t.page; p.wait_for_selector("#katalogus[data-ready]")
    shelves = p.evaluate("GFTech.SHELVES.map(g => [g.id, g.has])")
    ok(p.evaluate("[...document.querySelectorAll('.em-cat')].map(c=>[c.dataset.polc,[...c.querySelectorAll('a')].map(a=>a.dataset.tech)])") == shelves and sorted(x for _, h in shelves for x in h) == sorted(TECHS), "minden technológia a maga csoportjában, egyszer")
    ok(p.locator(".em-card:visible").count() == len(TECHS) and p.locator(".em-brief:visible").count() == 3 and p.locator("main [role=tab], main [aria-pressed]").count() == 0, "minden csoport és mindhárom rövid adatlap nyitva áll, gombnyomás nélkül")
    ok(p.evaluate("GFTech.TECHS.every(x=>{const b=document.querySelector('[data-tech=\"'+x.id+'\"] b');return b.textContent===x.t[0]&&b.dataset.en===x.t[1]})"), "a kártyák neve a gftech.js két nyelvű neve")
    ok(p.locator(".em-card .pic svg").count() < len(TECHS), "a lejjebb lévő rajzok csak görgetéskor töltődnek")
    for _ in range(12):
        p.evaluate("scrollBy({top:innerHeight*.8,behavior:'instant'})"); p.wait_for_timeout(120)
    p.wait_for_function("document.querySelectorAll('.em-card .pic svg').length === %d" % len(TECHS), timeout=20000); ok(True, "minden kártyának van rajza")
    ok(p.locator(".em-card [tabindex]").count() == 0, "a kártya rajzán nincs külön billentyűzet-állomás")
    ok("két hálózatot köt össze" in p.locator('[data-tech="hvdc"]').inner_text() and re.search(r"\d+ erőmű, [\d,]+\sGW\s+A legnagyobb: .+\sMW", p.locator('[data-tech="wind"]').inner_text()), "a kártya darabszámot, összteljesítményt és a legnagyobbat írja; az egyenáramú összeköttetésé nem erőműként szól")
    cards = p.eval_on_selector_all(".em-brief", "a=>a.map(x=>[x.id, x.querySelector('.cnt').textContent, x.querySelectorAll('.eu-num').length, x.querySelectorAll('details li a[href^=https]').length])"); ok([c[0] for c in cards] == ["adatlap-gas", "adatlap-oil", "adatlap-oil_shale"] and all(re.match(r"\d+ erőmű, [\d,]+\sGW$", c[1]) and c[2] == 3 and c[3] >= 2 for c in cards), "adatlaponként darabszám, három szám és forráslista: %s" % cards)
    p.locator("#gfLangBtn").click(); p.wait_for_function("document.querySelector('[data-tech=wind] .n').innerText.includes('plants')"); text = p.locator("main").inner_text()
    ok("Storage technologies" in text and "Short data sheets".lower() in text.lower() and not re.search(r"erőmű(?!v)|teljesítmény|legnagyobb|Tárol", text), "angolul nincs magyar felirat"); ok("1 plant, " in p.locator('[data-tech="caes"]').inner_text() and not re.search(r"\b1 plants", text), "angolul egy erőműnél egyes szám áll")
    p.locator('[data-tech="hydro"]').click(); p.wait_for_url("**/technologia.html?t=hydro*"); ok("demo" in p.url, "a kártya a technológiaoldalra visz, a mód megmarad")
    t.close("katalógus")

    t = Tab(browser, base, "/tudasbazis.html?demo", width=390, theme="light"); p = t.page; p.wait_for_selector("#katalogus[data-ready]")
    wide = p.evaluate("[...document.querySelectorAll('.em-card')].filter(a=>{const r=a.getBoundingClientRect();return a.scrollWidth>a.clientWidth+1||r.right>innerWidth}).map(a=>a.dataset.tech)"); ok(not wide and p.evaluate("document.documentElement.scrollWidth<=innerWidth"), "telefonon semmi sem lóg ki a kártyákból %s" % wide)
    small = p.evaluate("[...document.querySelectorAll('#emRest :is(a.ex-chip,summary)')].filter(e=>e.getBoundingClientRect().height<43.5).length"); ok(not small, "telefonon az adatlapok gombjai legalább 44 képpont magasak")
    t.close("katalógus telefonon")

    # erőműlista nélkül is megvan minden kártya, csak a szám hiányzik; nem áll nulla a helyén
    t = Tab(browser, base, None); p = t.page; p.route("**/plants-eu.json*", lambda r: r.abort()); p.goto(base + "/tudasbazis.html?demo"); p.wait_for_selector("#katalogus[data-ready]")
    text = p.locator('[data-tech="wind"]').inner_text(); ok("nem érhető el" in text and not re.search(r"\b0\b", text) and p.locator(".em-card:visible").count() == len(TECHS), "adat nélkül is minden technológia elérhető: %s" % text.replace("\n", " | "))
    t.errors[:] = [e for e in t.errors if "plants-eu.json" not in e and "ERR_FAILED" not in e]; t.close("katalógus adat nélkül")

    # telefonon a 3D nézet régi, közvetlen címe a rajzhoz visz (nem csak a típusválasztóhoz)
    t = Tab(browser, base, "/eromuvek.html?demo&nezet=3d#villamos", width=390); p = t.page; p.wait_for_selector("#emDraw svg", timeout=20000); p.wait_for_timeout(1500)
    seen = p.evaluate("(()=>{const r=[...document.querySelectorAll('#emDraw svg')].sort((a,b)=>b.getBoundingClientRect().height-a.getBoundingClientRect().height)[0].getBoundingClientRect();return Math.round(Math.min(innerHeight,r.bottom)-r.top)})()"); ok(seen >= 150 and p.locator('#emDraw [data-view="iso"]').get_attribute("aria-pressed") == "true", "telefonon a ?nezet=3d#villamos cím a 3D rajzhoz visz (%d képpont látszik belőle)" % seen)
    t.close("3D cím telefonon")


def drawings(browser, base):
    """A működési és a villamos rajz az oldal tetejéről egy kattintás, telefonon is: a magyar és az európai oldalon."""
    print("[rajzok elérése]")
    top = "s=>{const e=document.querySelector(s),r=e.getBoundingClientRect(),h=document.querySelector('header.site').getBoundingClientRect().bottom;return e.getClientRects().length>0&&r.top>=h-60&&r.top<innerHeight/2}"
    for width in (1440, 390):
        t = Tab(browser, base, "/magyar-eromuvek.html?demo=1", width); p = t.page; p.wait_for_selector("#pvElec .pl-svg"); p.wait_for_load_state("networkidle"); tag = "%d képpont: " % width
        chips = p.locator("#pgNav a"); ok(chips.count() == 6 and all(chips.nth(i).bounding_box()["x"] + chips.nth(i).bounding_box()["width"] <= width for i in range(3)), tag + "a magyar oldal ugrósora hat pontos, az első három a képernyőn van")
        ok(p.locator("#pvScene .pl-svg").count() == 1 and p.evaluate(TERM), tag + "a működő erőmű rajza és a mostani termelés gombnyomás nélkül látszik")
        p.click('#pgNav a[href="#pvElec"]'); p.wait_for_timeout(1500); ok(p.evaluate(top, "#pvElec"), tag + "a Villamos rajzok gomb a magyar villamos rajzhoz visz")
        p.evaluate("scrollTo(0,0)"); p.evaluate("location.hash=''"); p.evaluate("location.hash='#pvElec'"); p.wait_for_timeout(1500); ok(p.evaluate(top, "#pvElec"), tag + "a hivatkozás az oldal tetejéről is a rajzhoz visz")
        t.close("magyar rajzok elérése, %d képpont" % width)
        t = Tab(browser, base, "/eromuvek.html?demo=1", width); p = t.page; ready(p); p.wait_for_load_state("networkidle")
        chips = p.locator("#pgNav a"); ok(chips.count() == 3 and all(chips.nth(i).bounding_box()["x"] + chips.nth(i).bounding_box()["width"] <= width for i in range(3)), tag + "az európai oldal mindhárom ugrópontja a képernyőn van")
        ok(p.locator("#pgNav a[aria-current]").get_attribute("href") == "#eromuterkep", tag + "az oldal tetején az első pont az aktív")
        p.click('#pgNav a[href="#villamos"]'); p.wait_for_selector("#emDraw svg"); p.wait_for_timeout(1500); ok(p.evaluate(top, "#villamos") and p.locator("#emDraw svg").first.is_visible() and "Példa:" in p.inner_text("#emPlH"), tag + "a Rajzok gomb a típusválasztóhoz visz, és egy példa rajza rögtön látszik")
        ok(p.locator("#pgNav a[aria-current]").get_attribute("href") == "#villamos", tag + "a Rajzok pont lesz az aktív")
        t.close("európai rajzok elérése, %d képpont" % width)


TERM = "/Az erőművek most/.test(document.querySelector('main').parentElement.innerText)&&/\\d+ MW/.test(document.body.innerText)"
VIEWS = (("schematic", "Sémarajz", None), ("tour", "Végigvezetett sémarajz", "vezetett"), ("iso", "3D animáció", "3d"), ("elec", "Villamos rajz", "villamos"))
LOST = """()=>{const s=document.querySelector('#emDraw .pl-svg'),v=s.viewBox.baseVal;return [...s.querySelectorAll('text')].filter(e=>{const b=e.getBBox();return b.width&&(b.x<v.x-2||b.x+b.width>v.x+v.width+2||b.y<v.y-2||b.y+b.height>v.y+v.height+2)}).map(e=>e.textContent)}"""
WHOLE = {"schematic": "#emDraw svg", "tour": "#emDraw .tr svg", "iso": "#emDraw .gfiso svg, #emDraw svg.gfiso, #emDraw [class*=gfiso] svg", "elec": "#emDraw .pl-svg"}


def view_to(p, v):
    p.click('#emDraw [data-view="%s"]' % v)
    p.wait_for_selector(WHOLE[v], timeout=20000)


def circuits(browser, base):
    """Minden európai erőműhöz négy nézet (E44): sémarajz, végigvezetett sémarajz, 3D animáció, villamos rajz, ahogy a tulajdonos kérte."""
    print("[négy nézet minden erőműhöz]")
    t = Tab(browser, base, "/eromuvek.html?demo"); p = t.page; ready(p); p.wait_for_selector("#emElT button"); p.locator("#villamos").scroll_into_view_if_needed(); p.wait_for_selector("#emDraw .gf-eng-view button")
    kinds = p.eval_on_selector_all("#emElT button", "a=>a.map(x=>x.dataset.el)")
    have = p.evaluate("GFEromuvek.plants().then(L=>[...new Set(L.map(q=>q.t))])"); ok(set(kinds) == set(have) - {"other"} and len(kinds) == 20, "minden típusnak van gombja (%d)" % len(kinds))
    bad = p.evaluate("""GFEromuvek.plants().then(L=>L.filter(q=>{if(q.t==='other')return false;const d=GFTech.drawingOf(q);return !d||!d.tech||!d.tech.iso||!GFPlantScenes.electricFor(q.t,q.n,q.id)}).map(q=>q.id))""")
    count = p.evaluate("GFEromuvek.plants().then(L=>L.filter(q=>q.t!=='other').length)"); ok(bad == [] and count > 1900, "mind a %d erőműhöz megvan a négy rajz %s" % (count, bad[:3]))
    stand = p.evaluate("GFEromuvek.plants().then(L=>[...new Set(L.filter(q=>(GFTech.drawingOf(q)||{}).note).map(q=>q.t))].sort())"); ok(stand == ["gas", "nuclear", "oil", "oil_shale"], "csak a rokon rajzzal szereplő típusoknál van külön megjegyzés %s" % stand)
    seen, shapes = set(), {v: set() for v, _, _ in VIEWS}
    for k in kinds:
        p.click('#emElT [data-el="%s"]' % k); p.wait_for_selector('#emElT [data-el="%s"][aria-pressed="true"]' % k); name = p.locator("#emSide h3").inner_text(); seen.add(name)
        ok(p.locator("#emDraw .gf-eng-view button").all_inner_texts() == [v[1] for v in VIEWS] and name in p.inner_text("#emPlH"), "%s: %s – mind a négy menüpont ott van" % (k, name))
        for v, _, word in VIEWS:
            view_to(p, v); url = p.url; text = p.inner_text("#emDraw"); shapes[v].add(p.locator(WHOLE[v]).first.inner_html())
            good = ("nezet=" + word in url if word else "nezet" not in url) and "e=" in url and p.locator('#emDraw [data-view="%s"]' % v).get_attribute("aria-pressed") == "true" and p.locator(WHOLE[v]).first.bounding_box()["height"] > 180
            if v == "elec":
                good = good and p.locator("#emDraw .pl-run").count() >= 3 and p.locator("#emDraw .pl-part").count() >= 12 and "nem ismerjük" in text and p.evaluate(LOST) == []
            elif k in ("gas", "oil", "oil_shale"):
                good = good and p.locator("#emDraw .gf-eng-note").inner_text() == p.evaluate("k=>GFTech.drawingOf({t:k,id:'',n:''}).note[0]", k)
            else:
                good = good and "nem ismerjük" in p.locator("#emDraw .gf-eng-note").inner_text()
            ok(good, "%s: a(z) %s nézet rajzzal, a címben is, korlátozó mondattal" % (k, v))
    ok(len(seen) == 20 and len(shapes["elec"]) >= 14 and len(shapes["schematic"]) >= 14 and len(shapes["iso"]) >= 14, "típusonként más erőmű, a rajzok a típus szerint különböznek %s" % [len(x) for x in shapes.values()])
    p.locator("#emSide .em-back").click(); ok("Példa:" in p.inner_text("#emPlH") and p.locator('#emDraw [data-view="elec"]').get_attribute("aria-pressed") == "true", "a kijelölés törlésekor egy példa marad, a választott nézettel")
    p.locator("#emQ").fill("Dukovany"); p.locator(".em-list [data-id]").first.click(); p.wait_for_selector("#emDraw .pl-svg"); ok("Dukovany" in p.inner_text("#emPlH") and p.locator("#emDraw .pl-svg").get_attribute("viewBox") == p.evaluate("GFPlantScenes.electricFor('nuclear','Dukovany').viewBox"), "a listából választott erőmű rajza is megjelenik, a villamos nézet marad (VVER-440)")
    view_to(p, "iso"); ok("VVER-440" not in p.locator("#emDraw .gf-eng-note").inner_text(), "a VVER-440 típusú erőműnél nincs eltérésre utaló megjegyzés")
    p.locator("#emSide .em-back").click(); p.locator("#emQ").fill("Gravelines"); p.locator(".em-list [data-id]").first.click(); p.wait_for_function("document.querySelector('#emPlH').innerText.includes('Gravelines')"); ok("VVER-440" in p.locator("#emDraw .gf-eng-note").inner_text() and "más elrendezésű" in p.locator("#emDraw .gf-eng-note").inner_text(), "a más típusú nyomottvizes erőműnél a rajz kimondja, hogy VVER-440 blokkot mutat")
    p.locator('#emSide a[href="#emElec"]').click(); p.wait_for_timeout(900); ok(p.evaluate("(()=>{const r=document.querySelector('#emElec').getBoundingClientRect();return r.top>=0&&r.top<innerHeight/2})()"), "az oldalsáv gombja a rajzhoz visz")
    p.click('#emDraw [data-view="elec"]'); p.click("#emDraw .pl-part >> nth=2"); ok("Kattints egy elemre" not in p.locator("#emDraw .pl-dos").inner_text(), "a villamos rajz elemei kattinthatók")
    t.close("négy nézet minden típusnál")


def down(p):
    """A rajz a képernyő közelébe érve töltődik be: a látogató odagörget."""
    p.wait_for_selector("#emHost[data-ready]", timeout=30000); p.wait_for_selector("#emElT button", state="attached")
    p.locator("#villamos").scroll_into_view_if_needed()


def links_to_views(browser, base):
    """Közvetlen hivatkozás bármelyik erőmű bármelyik nézetére, magyarul és angolul, telefonon is; álló erőmű; hiányzó fájl."""
    print("[hivatkozás a nézetekre]")
    t = Tab(browser, base, "/eromuvek.html?demo"); p = t.page; ready(p); pick = p.evaluate("""GFEromuvek.plants().then(L=>[L.find(q=>q.s==='offline'&&q.t==='nuclear')||L.find(q=>q.s==='offline'),L.find(q=>q.t==='wind_off'&&!q.s),L.find(q=>q.t==='phs'&&!q.s)].map(q=>[q.id,q.n]))""")
    p.goto(base + "/eromuvek.html?demo&nezet=villamos&e=" + pick[0][0]); down(p); p.wait_for_selector("#emDraw .pl-svg"); ok("tartósan nem termel" in p.inner_text("#emElec") and p.locator("#emDraw .pl-paused").count() > 0, "a tartósan álló erőmű villamos rajza áll, és ezt ki is írja")
    view_to(p, "schematic"); ok("tartósan nem termel" in p.locator("#emDraw .gf-eng-note").inner_text(), "a többi nézet is jelzi, hogy az erőmű áll"); t.close("álló erőmű")
    for width, theme in ((390, "light"), (320, "dark")):
        t = Tab(browser, base, "/en/eromuvek.html?demo&nezet=3d&e=" + pick[1][0], width, theme=theme); p = t.page; down(p); p.wait_for_selector(WHOLE["iso"], timeout=30000); tag = "%d képpont: " % width
        ok(pick[1][1] in p.inner_text("#emPlH") and p.locator('#emDraw [data-view="iso"]').get_attribute("aria-pressed") == "true", tag + "az angol hivatkozás a 3D nézetet nyitja")
        for v, _, _ in VIEWS:
            view_to(p, v); p.wait_for_timeout(300); box = [p.locator("#emDraw .gf-eng-view button").nth(i).bounding_box() for i in range(4)]; text = p.inner_text("#emElec") + p.inner_text("#villamos")
            ok(all(b["height"] >= 40 and b["x"] >= 0 and b["x"] + b["width"] <= width for b in box) and p.evaluate("document.documentElement.scrollWidth-innerWidth") <= 0 and not re.search(r"[őűŐŰ]|\bpl\.", text.replace(pick[1][1], "")), tag + v + ": a négy gomb elfér és jól megnyomható, nincs túlcsordulás, a szöveg angol")
        ok("Drawings of every power plant" in p.inner_text("#villamos"), tag + "a fejezet címe angol"); t.close("nézetek telefonon, %d" % width)
    t = Tab(browser, base, "/en/eromuvek.html?demo#villamos"); p = t.page; p.wait_for_selector("#emDraw .pl-svg"); text = p.inner_text("#villamos") + p.inner_text("#emElec"); ok("Example:" in text and "not known to us" in text and not re.search(r"[őűŐŰ]|\bpl\.", text), "a régi #villamos hivatkozás a villamos nézettel nyílik")
    p.goto(base + "/eromuvek.html?demo&nezet=vezetett&e=" + pick[2][0]); down(p); p.wait_for_selector(WHOLE["tour"], timeout=20000); p.evaluate("GFI18n.set('en')"); p.wait_for_timeout(700); ok(p.locator(WHOLE["tour"]).count() >= 1 and p.locator('#emDraw [data-view="tour"]').inner_text() == "Guided schematic", "nyelvváltás után is a végigvezetett sémarajz látszik, angolul"); t.close("közvetlen hivatkozás")
    ctx = browser.new_context(viewport={"width": 1440, "height": 900}); p = ctx.new_page(); errors = []; p.on("pageerror", lambda e: errors.append(str(e)[:160])); p.route(re.compile(r"assets/gfiso-phs\.js"), lambda r: r.abort())
    p.goto(base + "/eromuvek.html?demo&nezet=3d&e=" + pick[2][0]); down(p); p.wait_for_selector("#emDraw .nodata", timeout=20000); view_to(p, "schematic"); ok(not errors, "ha egy rajz fájlja nem tölthető le, a lap ezt kiírja, a többi nézet működik %s" % errors[:1]); ctx.close()


def fourth_view(browser, base):
    """A villamos rajz ugyanott választható, ahol a sémarajz, a végigvezetett sémarajz és a 3D animáció (E42)."""
    print("[villamos rajz a nézetváltóban]")
    lost = """()=>{const s=document.querySelector('#engHost .pl-svg'),v=s.viewBox.baseVal;return [...s.querySelectorAll('text')].filter(e=>{const b=e.getBBox();return b.width&&(b.x<v.x-2||b.x+b.width>v.x+v.width+2||b.y<v.y-2||b.y+b.height>v.y+v.height+2)}).map(e=>e.textContent)}"""
    t = Tab(browser, base, "/technologia.html?demo&t=nuclear"); p = t.page; p.wait_for_selector("#technologia[data-ready]")
    ok(p.locator("#engHost .gf-eng-view button").all_inner_texts() == ["Sémarajz", "Végigvezetett sémarajz", "3D animáció", "Villamos rajz"], "négy nézet, a villamos rajz a negyedik")
    p.click('#engHost [data-view="elec"]'); ok(p.locator("#engHost .pl-svg").is_visible() and p.locator("#engHost .tr").count() == 0 and "nezet=villamos" in p.url and p.evaluate("document.activeElement.dataset.view") == "elec", "gombnyomásra a villamos rajz látszik, a cím követi, a fókusz marad")
    drawings = set()
    for x in TECHS:
        p.locator('#tcNav [data-tech="%s"]' % x).click(); on = p.locator('#engHost .gf-eng-view [aria-pressed="true"]').get_attribute("data-view")
        if x in NO_EL:
            ok(on == "schematic" and p.locator('#engHost [data-view="elec"]').count() == 0 and p.locator("#engHost .pl-svg").count() == 0 and p.locator("#engHost svg").count() > 0 and not p.locator("#tcVil").is_visible() and p.locator("#tcEl a").count() == 0, x + ": nincs villamos rajz, a sémarajz látszik, és a szöveg sem ígér mást"); continue
        text = p.locator("#engHost").inner_text(); drawings.add(p.locator("#engHost .pl-svg").inner_html())
        ok(on == "elec" and p.locator("#engHost .pl-run").count() >= 3 and p.locator("#engHost .pl-part").count() >= 12 and "nem ismerjük" in text and "nem mérés" in text and p.evaluate(lost) == [] and p.locator("#tcVil").is_visible(), x + ": villamos rajz mozgással, elemekkel, korlátozó mondattal; felirat nem lóg ki")
    ok(len(drawings) >= 17, "a rajzok a típus szerint különböznek (%d)" % len(drawings))
    p.locator('#tcNav [data-tech="smr"]').click(); ok("nagy atomerőművi blokké" in p.locator("#engHost .pl-live").inner_text(), "ahol a rajz rokon típusé, ott ezt ki is írja")
    p.click("#engHost .pl-part >> nth=2"); ok("Kattints egy elemre" not in p.locator("#engHost .pl-dos").inner_text(), "az elemek itt is kattinthatók")
    p.click('#engHost [data-view="iso"]'); ok("nezet" not in p.url and p.locator("#engHost .pl-svg").count() == 0 and p.locator("#engHost svg").count() > 0, "másik nézetre váltva a villamos rajz eltűnik, a cím is követi")
    p.goto(base + "/technologia.html?demo&t=phs"); p.wait_for_selector("#tcEl a"); p.click("#tcEl a"); p.wait_for_selector("#engHost .pl-svg"); p.wait_for_timeout(1200)
    ok("motor-generátor" in p.locator("#engHost").inner_text() and p.evaluate("(()=>{const r=document.querySelector('#engHost').getBoundingClientRect(),h=document.querySelector('header.site').getBoundingClientRect().bottom;return r.top>=h-1&&r.top<innerHeight/2})()"), "az oldal tetejéről a villamos rajz egy kattintás")
    p.evaluate("GFI18n.set('en')"); p.wait_for_timeout(500); text = p.locator("#engHead").inner_text(); ok(p.locator("#engHost .pl-svg").is_visible() and "Electrical diagram" in text and "not known to us" in text and not re.search(r"[őűŐŰ]|\bpl\.", text), "nyelvváltás után is a villamos rajz látszik, angolul")
    t.close("villamos rajz a nézetváltóban")
    t = Tab(browser, base, "/en/technologia.html?demo&t=coal&nezet=villamos", 390); p = t.page; p.wait_for_selector("#engHost .pl-svg"); over = p.evaluate("document.documentElement.scrollWidth-innerWidth"); ok(over <= 0 and p.locator('#engHost [data-view="elec"]').get_attribute("aria-pressed") == "true" and all(p.locator("#engHost .gf-eng-view button").nth(i).bounding_box()["height"] >= 40 for i in range(4)), "telefonon közvetlen hivatkozásból is a villamos rajz nyílik, túlcsordulás nélkül (%s)" % over)
    mid = """()=>{const f=document.querySelector('#engHost .pl-fig').getBoundingClientRect(),e=document.querySelector('#engHost [data-part="gen"],#engHost [data-part="gen_gt_el"],#engHost [data-part="dfig"],#engHost [data-part="inverter"],#engHost [data-part="pcs"]').getBoundingClientRect();const m=e.left+e.width/2;return m>=f.left+40&&m<=f.right-40}"""
    for x in ("coal", "nuclear", "ccgt", "wind", "solar", "battery", "offshore"):
        p.locator('#tcNav [data-tech="%s"]' % x).click(); p.wait_for_timeout(150); ok(p.evaluate(mid) and p.locator("#engHost .pl-swipe").is_visible() and "Swipe" in p.locator("#engHost .pl-swipe").inner_text(), x + ": telefonon a generátor vagy az inverter látszik elsőre, és a szöveg szól, hogy a rajz oldalra húzható")
    t.close("villamos rajz telefonon")


def tech_page(browser, base):
    print("[technológiaoldal]")
    t = Tab(browser, base, "/technologia.html?demo&t=nuclear"); p = t.page; p.wait_for_selector("#technologia[data-ready]")
    titles = set()
    for x in TECHS:
        p.locator('#tcNav [data-tech="%s"]' % x).click(); p.wait_for_selector("#tcPic svg")
        ok("t=" + x in p.url and p.locator('#tcNav [aria-pressed="true"]').get_attribute("data-tech") == x and p.evaluate("document.activeElement.dataset.tech") == x, x + ": gombbal váltható, a cím követi, a fókusz marad")
        h1 = p.locator("h1").inner_text(); titles.add((h1, p.title())); ok(h1.endswith("?"), x + ": a cím kérdés: " + h1)
        ok(p.locator("#tcNums .eu-num").count() == 3 and ("Két létező összeköttetés közölt adata" if x == "hvdc" else "Az Andasol 1 közölt adatai" if x == "csp" else "Az Európai Unió 2024-es, közölt adatai" if x == "chp" else "Két létező erőmű közölt adatai" if x == "coal" else "Közölt európai adatok" if x == "wte" else "A La Rance közölt adatai" if x == "tidal" else "Közölt magyar, olasz és európai adatok" if x == "geo" else "Közölt adatok; a hatásfok számolva" if x == "h2" else "Létező készülékek közölt adatai" if x in ("syn", "pst") else "Közölt adatok" if x in ("laes", "fly", "heat", "flow", "dual", "inv") else "Tervezett típus, közölt adatok" if x == "smr" else "Fejlesztés alatt, közölt és számolt adatok" if x == "ccs" else "A Torness 2 közölt adatai" if x == "agr" else "Közölt magyar, lengyel és uniós adatok" if x == "bio" else "Közölt adatok; a példagép a litéri" if x == "ocgt" else "Közölt adatok; a hatásfok ezekből számolva" if x in ("hydrores", "reactors") else "Jellemző értékek") in p.locator("#tcTyp").inner_text(), x + ": három jellemző szám, megjelölve")
        ok(p.locator("#engHost .gf-eng-view button").count() == (3 if x in NO_EL else 4) and p.locator('#engHost [data-view="tour"]').get_attribute("aria-pressed") == "true", x + ": végigvezetett nézet az első")
        ok(p.locator("#tcPro li").count() == 3 == p.locator("#tcCon li").count(), x + ": előnyök és korlátok")
        ok(p.locator("#hol").is_visible() == (x not in ("sub", "h2", "laes", "fly", "heat", "flow", "smr", "ccs", "dual", "syn", "inv", "pst")) and p.locator("#termeles").is_visible() == (x not in ("sub", "syn", "pst")), x + ": térkép és termelés csak erőműnél és tárolónál")
        if x not in ("sub", "h2", "laes", "fly", "heat", "flow", "smr", "ccs", "dual", "syn", "inv", "pst"):
            p.wait_for_function("document.querySelectorAll('#tcTop li').length > 0"); one, few = x in ("caes", "tidal"), {"reactors": 7, "wte": 7, "geo": 2, "agr": 4}.get(x); ok(p.locator("#tcTop li").count() == (1 if one else few or 10) and ("MW" if one or x in ("wte", "geo") else "TWh" if x == "chp" else "GW") in p.locator("#tcCount").inner_text(), x + (": az egyetlen ilyen erőmű" if one else ": mind a %d ilyen erőmű" % few if few else ": a tíz legnagyobb"))
            if x == "offshore":   # az állapot szó szerint a listáé: ami még épül vagy indul, arra nem írjuk, hogy „nem üzemel”
                rows = p.locator("#tcTop").inner_text(); ok("üzembe helyezés alatt" in rows and "nem üzemel" not in rows, "tengeri szél: az induló szélpark állapota pontos")
        ok(p.locator("#tcStore").is_visible() == (x in ("phs", "battery", "flow", "caes", "laes", "fly", "heat", "h2")), x + ": az Energiatárolás oldalra csak a tárolók oldala mutat")
        ok(p.locator("#napkoveto").is_visible() == (x == "solar"), x + ": a napkövető rész csak a naperőműnél látszik")
        if x == "solar":   # napkövető, kétoldalas napelem: második vezetett animáció ugyanazon az oldalon, évszakváltóval
            tk = p.locator("#tkHost"); ok(tk.locator(".tr-dot").count() == 7 and tk.locator(".tr-seg button").all_inner_texts() == ["Június", "December"], "napkövető: hét lépés, két évszak")
            tk.locator(".tr-dot").nth(6).click(); jun = tk.locator(".tr-calc").inner_text(); tk.locator('[data-d="dec"]').click(); dec = tk.locator(".tr-calc").inner_text()
            ok("+42" in jun and "−18" in dec and "kevesebbet" in tk.locator(".tr-title").inner_text(), "napkövető: nyáron többet, télen kevesebbet ad (%s / %s)" % (jun[:60], dec[:60]))
            ok("OSTI 1514849" in p.locator("#tcSrc").text_content(), "napkövető: az éves többlet forrása a listában")
        if x == "ocgt":   # név szerint felvett erőművek: a lista típuskódja nem különbözteti meg őket, ezért a lap kimondja, hogy a térkép nem teljes
            ok("nem teljes" in p.locator("#hol").inner_text() and "24 erőmű" in p.locator("#tcCount").inner_text().replace("\u00a0", " ") and p.locator("#tcTop li").count() == 10, x + ": csak a forrással igazolt erőművek: " + p.locator("#tcCount").inner_text())
        if x == "reactors":   # erőművenként olvasható, hány és milyen blokk van; a termelés az összes atomerőműé
            top = p.locator("#tcTop").inner_text(); ok("egy EPR és két forralóvizes blokk" in top and "két nehézvizes (CANDU) blokk" in top and "teljes erőmű" in p.locator("#hol").inner_text(), x + ": a blokkok az erőmű mellett")
            p.wait_for_selector("#tcNow .hint:has-text('ENTSO-E')"); ok("reaktortípusonként itt nincs külön adat" in p.locator("#tcNow").inner_text(), x + ": a termelés az összes atomerőműé, ez ki van írva")
        if x == "hydrores":   # a norvég és az alpesi tározók; a tartósan álló Dnyiprói erőmű az állapotával együtt szerepel, a turbina fajtáját a lap nem találja ki
            top = p.locator("#tcTop").inner_text(); ok("Bieudron" in top and "Kvilldal" in top and "nem jelöli" in p.locator("#hol").inner_text(), x + ": a legnagyobb tározós erőművek: " + top[:90].replace("\n", " "))
            p.locator('#tcTop [data-id="ua-dnipro"]').click(); ok("tartósan nem termel" in p.locator("#tcSel").inner_text(), x + ": a kiválasztott, tartósan álló erőmű állapota olvasható: " + p.locator("#tcSel").inner_text())
            ok("Átfolyós" in p.locator("#tcNow").inner_text() or "átfolyós" in p.locator("#tcNow").inner_text(), x + ": a termelés az összes vízerőműé, ez ki van írva")
        if x == "coal":   # két típuskód egy térképen: a bontás a térkép alatt olvasható
            see = p.locator("#tcSee").inner_text(); ok("Kőszéntüzelésű" in see and "Lignittüzelésű" in see and "GW" in see, x + ": a kőszén és a lignit külön összege")
            p.wait_for_selector("#tcNow .hint:has-text('ENTSO-E')"); ok("tőzeg" in p.locator("#tcNow").inner_text(), x + ": a mostani termelés csoportja megnevezve")
        if x == "wte":   # a listán csak a nagy művek vannak: a lap megmondja, hogy a budapesti kisebb, és hogy a hulladékról külön nincs termelési adat
            ok("budapesti" in p.locator("#hol").inner_text() and "Edmonton" not in p.locator("#tcTop").inner_text(), x + ": a lista határa kimondva, a még épülő mű nem számít bele")
            p.wait_for_selector("#tcNow .hint:has-text('ENTSO-E')"); ok("Biomassza, biogáz és hulladék együtt" in p.locator("#tcNow").inner_text(), x + ": a mostani termelés csoportja megnevezve")
        if x == "chp":   # országonkénti éves adat: a kör országot jelent, a választott ország gépfajtánként is olvasható
            ok("286 TWh" in p.locator("#tcCount").inner_text().replace("\u00a0", " ") and p.locator("#tcTop li").first.inner_text().startswith("Németország") and "gázmotor" in p.locator("#tcSee").inner_text(), x + ": uniós összeg, Németország az első, bontás gépfajtánként")
            p.locator('#tcTop [data-id="chp-PL"]').click(); ok("Lengyelország" in p.locator("#tcSel").inner_text() and "TWh hő" in p.locator("#tcSel").inner_text().replace("\u00a0", " ") and "gőzelvételes" in p.locator("#tcSel").inner_text(), x + ": a kiválasztott ország adatai olvashatók")
            ok("nrg_chp_cpfe" in p.locator("#tcSrc").text_content() and "CC BY 4.0" in p.locator("#tcSrc").text_content(), x + ": az Eurostat a forráslistában")
        if x in ("battery", "caes", "csp", "chp", "ocgt", "tidal", "geo", "h2", "laes", "fly", "heat", "flow", "smr", "ccs", "dual"):
            ok("nincs adat" in p.locator("#tcNow").inner_text() and p.locator(".tc-bars").count() == 0, x + ": a hiányzó adat ki van írva, nem nulla")
        elif x == "phs":
            p.wait_for_selector("#tcNow .tz-two li"); links = p.eval_on_selector_all("#tcStore a", "a => a.map(x => new URL(x.href).pathname.split('/').pop() + new URL(x.href).hash)"); ok(links == ["tarolas.html#tarozo", "tarolas.html#kerdes-tarozo"], x + ": az élő adatokhoz az Energiatárolás oldal vezet %s" % links); ok(p.locator("#tcNow .tz-two li").count() == 12 and p.locator("#tcWhen .gq-measured").count() == 1 and "Nagy-Britannia" in p.locator("#tcNow").inner_text(), x + ": országonként a termelés és a szivattyúzás külön")
        elif x == "hvdc":   # vonalas térkép és a mért átvitel; a hiányzó határ nem nulla
            p.wait_for_selector("#tcNow .tc-hv li"); ok(p.locator("#h-termeles").inner_text() == "Mennyit visz most?" and p.locator("#tcNow .tc-hv li").count() >= 10 and p.locator("#tcWhen .gq-measured").count() == 1 and "ENTSO-E" in p.locator("#tcNow").inner_text(), x + ": határonkénti átvitel, mértként jelölve")
            ok("35 összeköttetés" in p.locator("#tcCount").inner_text() and p.evaluate("GFHvdc.items(GFEuropa.project).every(o => o.ends.length === 2)") and "nyomvonal" in p.locator("#tcSee").inner_text(), x + ": az összeköttetések vonalként, a jelölés magyarázatával")
            p.locator('#tcTop [data-id="nordlink"]').click(); ok("525 kV" in p.locator("#tcSel").inner_text() and p.locator('#tcTop [aria-pressed="true"]').get_attribute("data-id") == "nordlink", x + ": a kiválasztott összeköttetés adatai olvashatók")
        elif x not in ("sub", "h2", "laes", "fly", "heat", "flow", "smr", "ccs", "dual", "syn", "inv", "pst"):
            ok(p.locator(".tc-bars li").count() == 10 and p.locator("#tcWhen .gq-measured").count() == 1 and "ENTSO-E" in p.locator("#tcNow").inner_text(), x + ": országonkénti termelés, mértként jelölve")
    ok(len(titles) == len(TECHS) == 33, "minden technológiának saját címe van")
    p.go_back(); p.wait_for_function("document.querySelector('#tcNav [aria-pressed=true]').dataset.tech === '%s'" % TECHS[-2]); ok("t=" + TECHS[-2] in p.url, "a Vissza gomb az előző technológiára visz")
    p.locator('#tcNav [data-tech="hvdc"]').click(); p.wait_for_selector('#tcTop [data-id="nordlink"]')   # innen egy térképes, mozgó rajzú oldal kell, bármelyik is volt az utolsó előtti
    # mozgás: gombbal megállítható, és a képernyőn kívül magától áll
    ok("gfiso-playing" in p.locator("#tcPic").get_attribute("class"), "a felső rajz mozog"); p.locator("#tcRun").click(); ok("gfiso-playing" not in p.locator("#tcPic").get_attribute("class"), "és megállítható"); p.locator("#tcRun").click()
    p.locator("#elonyok").scroll_into_view_if_needed(); p.wait_for_function("!document.querySelector('#tcPic').className.includes('gfiso-playing')"); ok(True, "képernyőn kívül nem fut")
    ok(p.locator('nav.mainnav a[aria-current], #tpNav .ta[aria-current]').evaluate_all("a=>a.map(x=>x.getAttribute('href').split('?')[0])") == ["tudasbazis.html", "tudasbazis.html#polc-hal", "tudasbazis.html#polc-hal"], "a menüben és a második sorban a Tudásbázis és a hálózati berendezések a kijelölt (HVDC)")
    p.locator("#tcTop button").first.click(); ok(p.locator('#tcTop [aria-pressed="true"]').count() == 1 and "MW" in p.locator("#tcSel").inner_text(), "névre kattintva a térkép odaközelít")
    p.locator("#tcTyp a").click(); p.wait_for_function("document.querySelector('#forrasok').open"); ok(p.locator("#tcSrc li").count() >= 4, "a Források hivatkozás kinyitja a forráslistát")
    t.close("technológiaoldal")

    for w, theme, lang in ((390, "dark", "en"), (320, "light", "hu")):
        t = Tab(browser, base, "/technologia.html?demo&t=ccgt&lang=" + lang, width=w, theme=theme, reduced=True); p = t.page; p.wait_for_selector("#technologia[data-ready]"); p.wait_for_selector("#tcPic svg")
        ok("gfiso-playing" not in p.locator("#tcPic").get_attribute("class") and p.locator("#tcRun").is_hidden(), "%d: csökkentett mozgásnál álló rajz" % w)
        nav = p.evaluate("(()=>{const o=document.querySelector('#tcNav'),r=o.getBoundingClientRect(),b=o.querySelector('[aria-pressed=true]').getBoundingClientRect();return [r.height,b.left>=0&&b.right<=innerWidth,o.scrollWidth>o.clientWidth]})()"); ok(nav[0] <= 56 and nav[1] and nav[2], "%d: a technológia-választó egy sorban, a kiválasztott látszik %s" % (w, nav))
        h = p.evaluate("document.documentElement.scrollHeight/innerHeight"); ok(h <= 12, "%d: a hossz legfeljebb 12 képernyő (%.1f)" % (w, h))
        if lang == "en":
            text = " ".join(p.locator("#" + i).inner_text() for i in ("technologia", "hol", "termeles", "elonyok")); left = [x for x in re.findall(r"\S*[őűŐŰ]\S*", text)]
            ok(not left and p.title().endswith("| EuroPhase") and "how does it work" in p.title(), "angolul nincs magyar maradék %s" % left[:4])
        t.close("technológiaoldal %d" % w)

    t = Tab(browser, base, "/technologia.html?demo&t=solar&lang=en#napkoveto"); p = t.page; p.wait_for_selector("#technologia[data-ready]"); p.wait_for_function("Math.abs(document.querySelector('#napkoveto').getBoundingClientRect().top)<160"); ok(True, "a #napkoveto cím a napkövető részhez visz")
    text = p.locator("#napkoveto").inner_text(); ok(not re.findall(r"\S*[áéíóöőúüűÁÉÍÓÖŐÚÜŰ]\S*", text), "napkövető angolul: nincs magyar maradék"); t.close("napkövető, angol")
    t = Tab(browser, base, "/technologia.html?demo&t=ismeretlen"); p = t.page; p.wait_for_selector("#technologia[data-ready]"); ok(p.locator('#tcNav [aria-pressed="true"]').get_attribute("data-tech") == "nuclear", "ismeretlen kódnál az atomerőmű nyílik meg"); t.close("ismeretlen kód")
    # hiányzó adat: a termelés és az erőműlista kiesése nem töri el az oldalt
    ctx = browser.new_context(viewport={"width": 1440, "height": 900}); p = ctx.new_page(); errors = []; p.on("pageerror", lambda e: errors.append(str(e)[:160]))
    p.route(re.compile(r"(demo-(countries|europe|engineer)|plants-eu)\.json"), lambda r: r.abort()); p.goto(base + "/technologia.html?demo&t=wind"); p.wait_for_selector("#technologia[data-ready]", timeout=30000)
    ok("nem érhető" in p.locator("#tcNow").inner_text() and "nem érhető el" in p.locator("#tcCount").inner_text() and not errors, "hálózati hiba: kiírva, hiba nélkül %s" % errors[:1])
    p.goto(base + "/eromuvek.html?demo"); p.wait_for_selector('#emSide [role="alert"]', timeout=30000); ok(not errors, "az Erőművek oldal az európai lista nélkül is megáll %s" % errors[:1]); ctx.close()


PARTS = dict(filters=filters, mapping=mapping, tour=tour, catalogue=catalogue, tech_page=tech_page, drawings=drawings, circuits=circuits, links_to_views=links_to_views, fourth_view=fourth_view)


def main():
    want = sys.argv[1:] or list(PARTS)
    with serve() as base, sync_playwright() as pw:
        browser = pw.chromium.launch()
        for k in want:
            PARTS[k](browser, base)
        browser.close()
    print("%d ellenőrzés, %d hiba" % (COUNT, len(FAIL)))
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())
