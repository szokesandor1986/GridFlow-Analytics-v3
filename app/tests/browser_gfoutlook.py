"""Előretekintés (magyar-piac.html, #gfOutlook) és tartalékok (kiegyenlites.html, #gfReserves; E61) valódi böngészőben (demó adat és szándékosan hiányos adat):
termékválasztó, tükrözött fel/le oszlopok, ár- és sávdiagram, "most" jelölő, egérfelirat, billentyű, HU/EN váltás,
hiányzó és megőrzött modul jelzése, szimmetrikus termék, sötét/világos téma, 320/390/1440 px, nincs oldalszintű túlcsordulás és oldalhiba.
Használat: python3 tests/browser_gfoutlook.py http://127.0.0.1:8765 [--screenshots DIR]"""
import argparse
import json
from pathlib import Path
from urllib.request import urlopen
from playwright.sync_api import sync_playwright


def load_demo(base):
    return json.load(urlopen(base.rstrip("/") + "/demo-outlook.json"))


PARTS = {"outlook": ("magyar-piac.html", "#gfOutlook", "[data-h]"), "reserve": ("kiegyenlites.html", "#gfReserves", ".ol-tiles")}      # oldal, doboz, mire várunk


def open_page(browser, base, width, theme, part, route_json=None, motion=False):
    path, box, ready = PARTS[part]
    ctx = browser.new_context(viewport={"width": width, "height": 900 if width > 600 else 844}, reduced_motion="no-preference" if motion else "reduce")
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    if route_json is not None:
        page.route("**/demo-outlook.json", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps(route_json)))
    page.goto(base.rstrip("/") + "/" + path + "?demo&lang=hu" + box, wait_until="networkidle")
    page.wait_for_selector(box + ":not([hidden]) " + ready, state="attached")
    if page.locator("html").get_attribute("data-theme") != theme:
        page.locator("#themeBtn").dispatch_event("click")      # keskeny telefonon a kapcsoló a menü alján van: a helyét a test_menu_browser.py nézi
    assert page.locator("html").get_attribute("data-theme") == theme
    page.locator(box).scroll_into_view_if_needed()
    page.wait_for_timeout(400)
    return ctx, page, errors


def no_overflow(page, tag):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), (tag, "túlcsordulás")


def hover(page, chart_sel):
    """Egér a diagram fölé. A lusta modulok a görgetés UTÁN is betöltődhetnek a diagram felett, és a diagramot több ezer
    képponttal lejjebb tolhatják a nézetből (helyben, 320 px sötét módban mérve: a diagram 300 ms-mal a görgetés után még
    y=21002-n állt, a 844 px-es nézeten kívül; CI-n 320 és 390 px sötét módban a felirat emiatt nem jelent meg). Ezért minden
    próbálkozás előtt újra a nézetbe görgetünk, megvárjuk, hogy a hely két mérésben azonos legyen, és csak akkor mozgatjuk az
    egeret, ha a célpontban tényleg a diagram átlátszó érzékelő téglalapja van (nem fedi el a fejléc, és a nézeten belül van).
    Ha a felirat mégsem jelenik meg, újra célozunk (a diagram újrarajzolásakor a téglalap cserélődik). A felirat megjelenését a
    hívó ettől függetlenül kötelezően ellenőrzi; a szükséges újrapróbálkozást és a végső hibát okával kiírjuk."""
    rect = page.locator(chart_sel + ' svg rect[fill="transparent"]')
    tip = page.locator(chart_sel + " .tip")
    last = None
    for attempt in range(12):
        page.locator(chart_sel).scroll_into_view_if_needed()
        box = rect.bounding_box()
        page.wait_for_timeout(100)
        if box != rect.bounding_box():
            last = ("a hely mozgott", box)
            continue
        x, y = box["x"] + box["width"] * 0.2, box["y"] + box["height"] * 0.5
        hit = page.evaluate("""([x, y]) => { const e = document.elementFromPoint(x, y);
            return e ? e.tagName.toLowerCase() + (e.getAttribute('fill') ? '[fill=' + e.getAttribute('fill') + ']' : '') : null; }""", [x, y])
        if hit != "rect[fill=transparent]":
            last = (f"a célpontban nem a diagram van: {hit}", box, page.evaluate("[scrollY, innerHeight]"))
            page.wait_for_timeout(250)
            continue
        page.mouse.move(x, y)
        page.mouse.move(box["x"] + box["width"] * 0.45, y, steps=3)
        page.wait_for_timeout(120)
        if tip.is_visible():
            if attempt:
                print(f"megjegyzés: {chart_sel} egérfelirat csak a(z) {attempt + 1}. próbára jelent meg ({last[0] if last else 'újrarajzolás'})", flush=True)
            return tip
        last = ("a felirat nem jelent meg az egérmozgatás után", box)
    print(f"hover-hiba: {chart_sel}: {last}", flush=True)
    return tip


def language(page, host, tag, hu, en, tables):
    """HU -> EN -> HU: a címek, a táblák felirata és száma mindkét nyelven."""
    page.evaluate("GFI18n.set('en')")
    page.wait_for_timeout(300)
    text = host.inner_text()
    assert all(x in text for x in en), (tag, "angol", [x for x in en if x not in text])
    assert "DEMO" in text and "synthetic" in text, tag
    summaries = host.locator("details.tview > summary")
    assert summaries.count() == tables, (tag, summaries.all_inner_texts())
    assert all(t.startswith("Data table (") for t in summaries.all_inner_texts()), (tag, summaries.all_inner_texts())
    summaries.first.click()
    assert host.locator("details.tview[open] thead th").first.inner_text() == "Time / row", tag
    yield
    page.evaluate("GFI18n.set('hu')")
    page.wait_for_timeout(300)
    text = host.inner_text()
    assert all(x in text for x in hu), (tag, "magyar", [x for x in hu if x not in text])
    assert summaries.count() == tables and all(t.startswith("Adatok táblázatban (") for t in summaries.all_inner_texts()), (tag, summaries.all_inner_texts())
    if not summaries.first.locator("..").evaluate("(el) => el.open"):
        summaries.first.click()
    assert host.locator("details.tview[open] thead th").first.inner_text() == "Időpont / sor", tag


def finish(ctx, page, host, errors, tag, shots):
    no_overflow(page, tag)
    assert not errors, (tag, errors)
    if shots:
        host.screenshot(path=str(Path(shots) / f"outlook-{tag}.png"), animations="disabled")
    ctx.close()
    print("OK demó", tag)


def verify_outlook(browser, base, width, theme, shots):
    """Magyar piac: a fogyasztás és a másnapi termelés előrejelzése; a tartalékok a Kiegyenlítő energia oldalon vannak."""
    ctx, page, errors = open_page(browser, base, width, theme, "outlook")
    tag = f"elore-{width}-{theme}"
    host = page.locator("#gfOutlook")
    for sel in ("#olLoad", "#olGen"):
        assert page.locator(sel + " svg").count() == 1, (tag, sel)
    assert page.locator("#olResMw, #olResPrice, #olBal").count() == 0, (tag, "a tartalékok ábrái egy helyen vannak: kiegyenlites.html")
    assert page.locator('main a[href*="kiegyenlites.html"][href*="#gfReserves"]').count() >= 1, (tag, "hivatkozás a tartalékokra")
    assert host.locator(".ol-warn").count() == 0, (tag, "demó adatnál nincs megőrzött modul")
    # "most" jelölő felirattal
    assert page.locator("#olGen svg text", has_text="most").count() == 1, tag

    # fogyasztás: heti -> havi -> éves; a sáv (kitöltött út) és két vonal; éves nézetben hónapnevek
    for h, pts in (("month", 5), ("year", 52), ("week", 7)):
        host.locator(f'[data-h="{h}"]').click()
        assert host.locator(f'[data-h="{h}"]').get_attribute("aria-pressed") == "true", (tag, h)
        assert page.locator("#olLoad svg path[data-series]").count() == 2, (tag, h)
        assert page.locator("#olLoad svg path[style*='fill-opacity']").count() == 1, (tag, h, "sáv")
        assert page.locator("#olLoad + .tview summary").inner_text().find(f"{pts} pont") >= 0, (tag, h, page.locator("#olLoad + .tview summary").inner_text())
    tip = hover(page, "#olLoad")
    assert tip.is_visible() and "MW" in tip.inner_text(), tag

    # angol nyelv és vissza
    both = language(page, host, tag, ["Előretekintés: fogyasztás és termelés"], ["Outlook: demand and generation"], 2)
    next(both)
    assert page.locator("#olGen svg text", has_text="now").count() == 1, (tag, "most -> now")
    next(both, None)
    finish(ctx, page, host, errors, tag, shots)


def verify_reserve(browser, base, width, theme, shots):
    """Kiegyenlítő energia: lekötött tartalékok termékenként, és a rendszer egyensúlya negyedóránként."""
    ctx, page, errors = open_page(browser, base, width, theme, "reserve")
    tag = f"tartalek-{width}-{theme}"
    host = page.locator("#gfReserves")
    for sel in ("#olResMw", "#olResPrice", "#olBal"):
        assert page.locator(sel + " svg").count() == 1, (tag, sel)
    assert host.locator("#olLoad, #olGen").count() == 0, (tag, "az előrejelzés a Magyar piac oldalon van")
    assert host.locator(".ol-warn").count() == 0, (tag, "demó adatnál nincs megőrzött modul")

    # termékválasztó: három csempe, az első kiválasztva; fel/le két színnel és szöveggel
    tiles = host.locator(".ol-tiles button")
    assert tiles.count() == 3 and tiles.nth(0).get_attribute("aria-pressed") == "true", tag
    assert "FCR" in tiles.nth(0).inner_text() and "fel" in tiles.nth(0).inner_text() and "le" in tiles.nth(0).inner_text()
    chips = page.locator("#olResMw .chip")
    assert chips.count() == 2 and chips.nth(0).inner_text().strip() == "fel", tag
    assert page.locator("#olResMw svg rect[style*='var(--c2)']").count() > 0 and page.locator("#olResMw svg rect[style*='var(--c1)']").count() > 0, (tag, "fel/le színe")
    # a fel oszlopok a nulla fölött, a le oszlopok alatta (tükrözés)
    up_y = float(page.locator("#olResMw svg rect[style*='var(--c2)']").first.get_attribute("y"))
    dn_y = float(page.locator("#olResMw svg rect[style*='var(--c1)']").first.get_attribute("y"))
    assert dn_y > up_y, (tag, "a le oszlop a fel alatt van")
    # "most" jelölő felirattal
    assert page.locator("#olResMw svg text", has_text="most").count() == 1, tag

    # egérfelirat: a le érték pozitív számként látszik (abszolút érték), mindkét irány soraival
    tip = hover(page, "#olResMw")
    assert tip.is_visible(), tag
    txt = tip.inner_text()
    assert "fel" in txt and "le" in txt and "-" not in txt.replace("–", "") and "Összesen" not in txt, (tag, txt)
    # billentyű: a diagram fókuszálható, a nyíl léptet
    page.locator("#olResPrice").focus()
    page.keyboard.press("Home")
    assert page.locator("#olResPrice .tip").is_visible(), tag

    # termékváltás: aFRR kiválasztva, a diagramok újrarajzolódnak, a fókusz a gombon marad
    tiles.nth(1).click()
    assert page.locator('.ol-tiles button[data-p="reserve_afrr"]').get_attribute("aria-pressed") == "true", tag
    assert page.evaluate("document.activeElement && document.activeElement.getAttribute('data-p')") == "reserve_afrr", tag
    assert page.locator("#olResMw svg").count() == 1 and page.locator("#olResPrice svg").count() == 1, tag

    # egyensúly: fel/le oszlopok, hiányos negyedóra pontszáma az egérfeliratban
    assert page.locator("#olBal svg rect[style*='var(--c2)']").count() > 0 and page.locator("#olBal svg rect[style*='var(--c1)']").count() > 0, tag
    tip = hover(page, "#olBal")
    assert "/" in tip.inner_text() and "közölt pontok" in tip.inner_text(), (tag, tip.inner_text())

    # angol nyelv és vissza
    both = language(page, host, tag, ["Lekötött tartalékok és a rendszer egyensúlya"], ["Contracted reserves and balancing state", "Contracted balancing reserves"], 3)
    next(both)
    assert page.locator("#olResMw svg text", has_text="now").count() == 1, (tag, "most -> now")
    assert "up" in tiles.nth(0).inner_text() and "frekvenciatartási" not in host.inner_text(), tag
    tip = hover(page, "#olBal")
    assert "published points" in tip.inner_text(), (tag, tip.inner_text())
    next(both, None)
    finish(ctx, page, host, errors, tag, shots)


def verify_partial(browser, base, width, theme, shots):
    """Szándékosan hiányos fájl: szimmetrikus FCR, az aFRR csak korábbi lekérésből, mFRR és egyensúly nincs, a fogyasztás éves része hiányzik."""
    j = load_demo(base)
    j["demo"] = True
    d = j["data"]
    d["reserve_fcr"]["rows"] = [{"ts": r["ts"], "dir": "symmetric", "mw": r["mw"], "price": r["price"]} for r in d["reserve_fcr"]["rows"] if r["dir"] == "up"]
    d.pop("reserve_mfrr")
    d.pop("balancing_state")
    d.pop("load_year")
    d["reserve_fcr"]["rows"][3]["mw"] = None          # közöletlen óra
    j["held"] = {"reserve_afrr": "2026-11-22T17:30Z"}
    ctx, page, errors = open_page(browser, base, width, theme, "reserve", route_json=j)
    tag = f"részleges-{width}-{theme}"
    host = page.locator("#gfReserves")
    assert "Korábbi lekérésből megőrzött adat" in host.locator(".ol-warn").inner_text() and "aFRR" in host.locator(".ol-warn").inner_text(), tag
    assert "Most nem érkezett" in host.inner_text() and "mFRR" in host.inner_text() and "egyensúlyi állapot" in host.inner_text(), tag
    tiles = host.locator(".ol-tiles button")
    assert tiles.nth(2).is_disabled() and "nincs adat" in tiles.nth(2).inner_text(), tag
    # szimmetrikus termék: egy sorozat, nincs jelmagyarázat, szimmetrikus felirat a csempén
    assert "szimmetrikus" in tiles.nth(0).inner_text(), tag
    assert page.locator("#olResMw .chip").count() == 0 and page.locator("#olResMw svg rect[style*='var(--c2)']").count() == 0, (tag, "szimmetrikus: nincs fel/le szín")
    assert page.locator("#olBal").count() == 0 and host.locator("p.ol-nd", has_text="nincs adat").count() >= 1, tag
    # a közöletlen óra az ábrán hézag (nincs oszlop), nem nulla: az oszlopszám eggyel kevesebb az órák számánál
    n_rect = page.locator("#olResMw svg rect[style*='var(--ink2)']").count()
    assert n_rect == 23, (tag, n_rect)
    no_overflow(page, tag)
    assert not errors, (tag, errors)
    if shots:
        host.screenshot(path=str(Path(shots) / f"outlook-{tag}.png"), animations="disabled")
    ctx.close()
    # ugyanez a fájl a Magyar piac oldalon: az éves fogyasztás hiányzik, a hiányzó tartalék ott nem szerepel az üzenetben
    ctx, page, errors = open_page(browser, base, width, theme, "outlook", route_json=j)
    host = page.locator("#gfOutlook")
    host.locator('[data-h="year"]').click()
    assert page.locator("#olLoad").count() == 0 and "Fogyasztás-előrejelzés: nincs adat" in host.inner_text(), tag
    assert "mFRR" not in host.inner_text() and "aFRR" not in host.inner_text(), (tag, "a tartalékok hiánya a másik oldal dolga")
    no_overflow(page, tag)
    assert not errors, (tag, errors)
    ctx.close()
    print("OK", tag)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("base")
    ap.add_argument("--screenshots")
    a = ap.parse_args()
    if a.screenshots:
        Path(a.screenshots).mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True)
        for width in (1440, 390, 320):
            for theme in ("dark", "light"):
                verify_outlook(browser, a.base, width, theme, a.screenshots)
                verify_reserve(browser, a.base, width, theme, a.screenshots)
        verify_partial(browser, a.base, 1440, "dark", a.screenshots)
        verify_partial(browser, a.base, 320, "light", a.screenshots)
        browser.close()


if __name__ == "__main__":
    main()
