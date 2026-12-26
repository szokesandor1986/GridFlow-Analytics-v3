#!/usr/bin/env python3
"""Négy kérdés Európáról (E26) az Elemzések oldalon, böngészőben: mind a négy válasz, ábra, magyarázat és táblázat megjelenik, a gomb a teljes listát nyitja,
az óra értéke rámutatásra és koppintásra is olvasható, a nyelvváltás a nyitott részeket megtartja, hiányzó adatnál nincs kitalált válasz.
Futtatás: python tests/test_euan_browser.py   (mintaadattal, külső hálózat nélkül)"""
import json, os, re, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_menu_browser import serve                                          # noqa: E402  (Playwright nélkül itt lép ki)
from test_eromuvek_browser import FAIL, Tab, ok                              # noqa: E402
import test_eromuvek_browser as base_test                                    # noqa: E402
from playwright.sync_api import sync_playwright                              # noqa: E402

KEYS = ("pumped", "wave", "trade", "ramps")


def ready(p):
    p.wait_for_selector('#eaHost[data-ready="1"]', timeout=15000)


def show(p, k):
    """Odagörget, és ha zárva van, kinyitja a kérdést."""
    a = p.locator('.ea[data-k="%s"]' % k); a.evaluate("e => e.scrollIntoView({behavior: 'instant'})"); p.wait_for_selector('.ea[data-k="%s"][data-s="1"]' % k, timeout=15000)
    if not a.locator(".ea-q").evaluate("e => e.open"):
        a.locator(".ea-q > summary").click()
    a.locator(".ea-rows").wait_for()
    return a


def main():
    with serve() as base, sync_playwright() as pw:
        browser = pw.chromium.launch()
        for width, theme in ((1440, "dark"), (390, "light"), (320, "dark")):
            tag = "%d %s" % (width, theme); print("[%s]" % tag)
            t = Tab(browser, base, "/elemzesek.html?demo", width=width, theme=theme); p = t.page; ready(p)
            shut = p.eval_on_selector_all(".ea-q", "a => a.map(d => d.open)"); ok(shut == [width > 700] + [False] * (len(shut) - 1) and len(shut) >= 4, "%s: nagy képernyőn az első kérdés van nyitva, telefonon mind zárva indul: %s" % (tag, shut))
            closed = p.locator('.ea[data-k="ramps"]'); ok(closed.locator(".ea-a").is_visible() and not closed.locator(".ea-c").is_visible() and closed.bounding_box()["height"] < 260, tag + ": zárva is látszik a kérdés és a válasz")
            for k in KEYS:
                a = show(p, k)
                ok(a.locator("h3").count() == 1 and len(a.locator(".ea-a").inner_text()) > 30, "%s %s: van kérdés és válasz" % (tag, k))
                rows = a.locator(".ea-rows li:not(.hd)"); n = rows.count(); ok(n >= 4, "%s %s: %d sor" % (tag, k, n))
                ok(all(x.strip() for x in a.locator(".ea-rows li:not(.hd) .vl b").all_inner_texts()), "%s %s: minden sornak van kiírt értéke" % (tag, k))
                # a jelek a saját mezőjükben maradnak: a tengely az összes sorhoz elég nagy
                out = a.evaluate("e => [...e.querySelectorAll('.ea-rows li:not(.hd) .pl')].filter(p => { const b = p.getBoundingClientRect(); return [...p.children].some(c => { const q = c.getBoundingClientRect(); return q.left < b.left - 8 || q.right > b.right + 8; }); }).length")
                ok(out == 0, "%s %s: egyik jel sem lóg ki az ábrából" % (tag, k))
                more = a.locator(".ea-more")
                if more.count():
                    total = int(re.search(r"\d+", more.inner_text()).group()); more.click()
                    ok(rows.count() == total > n and more.get_attribute("aria-expanded") == "true", "%s %s: a gomb mind a %d sort megmutatja" % (tag, k, total))
                    ok(p.evaluate("document.activeElement.dataset.more") == k, "%s %s: a fókusz a gombon marad" % (tag, k)); more.click(); ok(rows.count() == n, "%s %s: vissza a rövid listára" % (tag, k))
                a.locator('details[data-d="h-%s"] summary' % k).click(); how = a.locator(".ea-how dl").inner_text()
                ok(all(w in how for w in ("Időszak", "Lefedettség", "Számítás", "ENTSO-E")), "%s %s: időszak, lefedettség, számítás, forrás" % (tag, k))
            small = [float(x) for x in p.evaluate("[...document.querySelectorAll('#eaHost *')].filter(e => e.childNodes.length && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && e.offsetParent).map(e => parseFloat(getComputedStyle(e).fontSize))")]
            ok(min(small) >= 12, "%s: a legkisebb betű %s px" % (tag, min(small)))
            ok(p.locator("#pgNav a").count() == 2 and p.locator("#elemzesek").count() == 1, tag + ": az oldal két része az ugrósorban")
            t.close(tag)

        print("[óra értéke, táblázat, nyelv]")
        t = Tab(browser, base, "/elemzesek.html?demo"); p = t.page; ready(p)
        [show(p, k) for k in KEYS]; cell = p.locator('.ea[data-k="pumped"] li[data-z="AT"] rect[data-h="19"]'); cell.scroll_into_view_if_needed(); cell.hover(); tip = p.locator('.ea[data-k="pumped"] .eu-tip')
        ok("on" in tip.get_attribute("class") and "Ausztria" in tip.inner_text() and "19–20" in tip.inner_text() and "termelés" in tip.inner_text(), "rámutatásra az óra értéke: " + tip.inner_text().replace("\n", " "))
        want = p.evaluate("fetch('demo-storage.json').then(r => r.json()).then(S => GF.getJson('demo-countries.json').then(C => GF.getJson('demo-europe.json').then(E => { const m = GFEuropa.addStorage(GFEuropa.model(C, E, null), S); return Math.round(GFEuAn.pumped(m).rows.find(r => r.z === 'AT').net[19]); })))")
        ok(int(re.sub(r"\D", "", tip.locator(".v").inner_text().split("MW")[0])) == abs(want), "a buborék a számolt érték: %s MW" % want)
        s = p.locator('.ea[data-k="wave"] li[data-z="HU"] rect[data-h]').nth(6); s.scroll_into_view_if_needed(); s.hover(); w = p.locator('.ea[data-k="wave"] .eu-tip'); hour = int(re.search(r"(\d\d)–\d\d", w.inner_text()).group(1))
        ax = p.evaluate("""() => { const a = document.querySelector('.ea[data-k="wave"]'), r = a.querySelectorAll('li[data-z="HU"] rect[data-h]')[6].getBoundingClientRect(), t = [...a.querySelectorAll('.hd .pl:nth-child(2) .ea-ax span')].slice(1, -1).map(e => { const b = e.getBoundingClientRect(); return [+e.textContent, b.left + b.width / 2]; }), k = (t[1][1] - t[0][1]) / (t[1][0] - t[0][0]); return t[0][0] + (r.left - t[0][1]) / k; }""")
        ok(abs(ax - hour) < 0.15, "a naphullám buboréka és a tengely ugyanazt az órát mondja: %s, %.2f" % (hour, ax))
        p.mouse.move(2, 2); p.locator('.ea[data-k="trade"] details[data-d="t-trade"] summary').click(); tb = p.locator('.ea[data-k="trade"] .ea-tab table'); tb.wait_for()
        ok(tb.locator("tbody tr, tr:has(th[scope=row])").count() == p.locator('.ea[data-k="trade"] .ea-rows li:not(.hd)').count(), "a táblázatban minden ország benne van")
        p.locator("#gfLangBtn").click(); p.wait_for_function("GFI18n.language === 'en'")
        p.mouse.wheel(0, 40)          # a nyelvváltás 0,8 mp-ig tartja az olvasási helyet; valódi görgetés azonnal feloldja (gfreading.js)
        ok("How dependent" in p.locator('.ea[data-k="trade"] h3').inner_text() and p.locator('details[data-d="t-trade"][open] table').count() == 1, "nyelvváltás után angol, a nyitott táblázat nyitva marad")
        ok(p.locator("#h-europai-kerdesek").inner_text() == "Four questions about Europe" and not re.search(r"[őűŐŰ]", p.locator("#eaHost").text_content()), "a rész címe és szövege is angol")
        t.close("nyelv")

        t = Tab(browser, base, "/elemzesek.html?demo#kerdes-rampa"); p = t.page; ready(p); p.wait_for_timeout(300)
        ok(-20 <= p.locator("#kerdes-rampa").evaluate("e => e.getBoundingClientRect().top") <= 400, "egy kérdésre mutató cím a kérdéshez visz"); t.close("horgony")

        print("[koppintás telefonon]")
        t = Tab(browser, base, "/elemzesek.html?demo", width=390); p = t.page; ready(p); show(p, "pumped"); c = p.locator('.ea[data-k="pumped"] rect[data-h="13"]').first; c.scroll_into_view_if_needed(); c.tap()
        ok("13–14" in p.locator('.ea[data-k="pumped"] .eu-tip.on').inner_text(), "koppintásra is megjelenik az óra értéke"); t.close("koppintás")

        print("[hiányzó adat]")
        t = Tab(browser, base, "/stilus.html"); p = t.page
        p.route("**/demo-*.json", lambda r: r.fulfill(status=404, body="") if re.search(r"demo-(storage|data)\.json", r.request.url) else r.fallback())
        p.goto(base + "/elemzesek.html?demo"); ready(p); a = p.locator('.ea[data-k="pumped"]')
        ok("nincs elég adat" in a.inner_text() and a.locator(".ea-rows, details, summary").count() == 0, "tárolási fájl nélkül nincs válasz és nincs ábra"); ok(p.locator('.ea[data-k="ramps"] .ea-rows').count() == 1, "a többi kérdés ettől még működik"); t.ctx.close()
        t = Tab(browser, base, "/stilus.html"); p = t.page
        p.route("**/demo-*.json", lambda r: r.fulfill(status=404, body="") if re.search(r"demo-(countries|europe|engineer|storage|data)\.json", r.request.url) else r.fallback())
        p.goto(base + "/elemzesek.html?demo"); p.wait_for_function("document.querySelectorAll('#eaHost .ea-w').length === 4 && /nincs elég adat/.test(document.getElementById('eaHost').textContent)", timeout=15000); ok(True, "adat nélkül mind a négy kérdés jelzi a hiányt"); t.ctx.close()
        browser.close()


if __name__ == "__main__":
    main()
    print("%d ellenőrzés, %d hiba" % (base_test.COUNT, len(FAIL)))
    sys.exit(1 if FAIL else 0)
