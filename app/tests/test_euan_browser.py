#!/usr/bin/env python3
"""Kérdések Európáról (E26, E27) az Elemzések oldalon, böngészőben (a szivattyús tározóké az Energiatárolás oldalon, E63): mind a hét válasz, ábra, magyarázat és táblázat megjelenik, a gomb a teljes listát nyitja,
az óra értéke rámutatásra és koppintásra is olvasható, a nyelvváltás a nyitott részeket megtartja, hiányzó adatnál nincs kitalált válasz.
Futtatás: python tests/test_euan_browser.py   (mintaadattal, külső hálózat nélkül)"""
import json, os, re, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_menu_browser import serve                                          # noqa: E402  (Playwright nélkül itt lép ki)
from test_eromuvek_browser import FAIL, Tab, ok                              # noqa: E402
import test_eromuvek_browser as base_test                                    # noqa: E402
from playwright.sync_api import sync_playwright                              # noqa: E402

KEYS = ("wave", "trade", "ramps", "prices", "carbon", "mass")


def ready(p):
    p.wait_for_selector('#eaHost[data-ready="1"]', timeout=15000)
    p.wait_for_selector('.ea[data-k="prices"][data-s="1"] .ea-rows', timeout=15000, state="attached")


def show(p, k):
    """Odagörget; a forgó tömeg adatai csak ekkor töltődnek."""
    a = p.locator('.ea[data-k="%s"]' % k); a.evaluate("e => e.scrollIntoView({behavior: 'instant'})"); p.wait_for_selector('.ea[data-k="%s"][data-s="1"]' % k, timeout=15000)
    if not a.locator(".ea-q").evaluate("e => e.open"):
        a.locator(".ea-q > summary").click()
    a.locator(".ea-rows").wait_for()
    return a


def pumped(browser, base):
    """Az Energiatárolás oldalon a kérdés maga a szakasz: a válasz, az ábra és a magyarázat kattintás nélkül látszik."""
    print("[szivattyús tározók az Energiatárolás oldalon]")
    for width, theme in ((1440, "light"), (390, "dark"), (320, "light")):
        tag = "%d %s tározók" % (width, theme); t = Tab(browser, base, "/tarolas.html?demo#kerdes-tarozo", width=width, theme=theme); p = t.page; asked = []; p.on("request", lambda r: asked.append(r.url)); p.wait_for_selector('#tlPumped[data-ready="1"] .ea-rows')
        a = p.locator("#tlPumped .ea"); ok(a.count() == 1 and a.locator(".ea-q, .ea-m, h3").count() == 0 and len(a.locator(".ea-a").inner_text()) > 30 and a.locator(".ea-rows").is_visible() and a.locator(".ea-t p").count() >= 2, tag + ": a válasz, az ábra és a magyarázat nyitva áll, kártya nélkül")
        rows = a.locator(".ea-rows li:not(.hd)"); n = rows.count(); ok(n >= 4 and all(x.strip() for x in a.locator(".ea-rows li:not(.hd) .vl b").all_inner_texts()), "%s: %d sor, mindnek van értéke" % (tag, n))
        out = a.evaluate("e => [...e.querySelectorAll('.ea-rows li:not(.hd) .pl')].filter(p => { const b = p.getBoundingClientRect(); return [...p.children].some(c => { const q = c.getBoundingClientRect(); return q.left < b.left - 8 || q.right > b.right + 8; }); }).length"); ok(out == 0, tag + ": egyik jel sem lóg ki az ábrából")
        more = a.locator(".ea-more")
        if more.count():
            total = int(re.search(r"\d+", more.inner_text()).group()); more.click(); ok(rows.count() == total > n and p.evaluate("document.activeElement.dataset.more") == "pumped", "%s: a gomb mind a %d sort megmutatja, a fókusz marad" % (tag, total)); more.click(); ok(rows.count() == n, tag + ": vissza a rövid listára")
        a.locator('details[data-d="h-pumped"] summary').click(); how = a.locator(".ea-how dl").inner_text(); ok(all(w in how for w in ("Időszak", "Lefedettség", "Számítás", "ENTSO-E")), tag + ": időszak, lefedettség, számítás, forrás")
        cell = a.locator('li[data-z="AT"] rect[data-h="19"]'); cell.scroll_into_view_if_needed(); cell.hover() if width > 700 else cell.tap(); tip = a.locator(".eu-tip.on"); text = tip.inner_text()
        want = p.evaluate("fetch('demo-storage.json').then(r => r.json()).then(S => GF.getJson('demo-countries.json').then(C => GF.getJson('demo-europe.json').then(E => { const m = GFEuropa.addStorage(GFEuropa.model(C, E, null), S); return Math.round(GFEuAn.pumped(m).rows.find(r => r.z === 'AT').net[19]); })))")
        ok("Ausztria" in text and "19–20" in text and "termelés" in text and int(re.sub(r"\D", "", tip.locator(".v").inner_text().split("MW")[0])) == abs(want), "%s: az óra értéke a számolt érték, %s MW: %s" % (tag, want, text.replace("\n", " ")))
        p.mouse.move(2, 2); a.locator('details[data-d="t-pumped"] summary').click(); a.locator(".ea-tab table").wait_for()
        ok(not any("demo-history" in u or "demo-hist/" in u or "demo-data" in u for u in asked), tag + ": a többi kérdés adata itt nem töltődik le")
        p.evaluate("GFI18n.set('en')"); p.wait_for_function("/pumped most|generated most|between/.test(document.querySelector('#tlPumped .ea-a').textContent)"); ok(not re.search(r"[őűŐŰ]", p.locator("#tlPumped").text_content()) and a.locator('details[data-d="t-pumped"][open] table').count() == 1, tag + ": angolul is teljes, a nyitott táblázat nyitva marad"); t.close(tag)


def main():
    with serve() as base, sync_playwright() as pw:
        browser = pw.chromium.launch(); pumped(browser, base)
        for width, theme in ((1440, "dark"), (390, "light"), (320, "dark")):
            tag = "%d %s" % (width, theme); print("[%s]" % tag)
            t = Tab(browser, base, "/elemzesek.html?demo", width=width, theme=theme); p = t.page; asked = []; p.on("request", lambda r: asked.append(r.url)); ready(p)
            ok(not any("demo-hist/" in u or "storage.json" in u for u in asked) and p.locator('.ea[data-k="mass"]').get_attribute("data-s") == "0", tag + ": a sok kis fájlból álló kérdés nem töltődik előre, a tárolási adat ide nem kell")
            shut = p.eval_on_selector_all(".ea-q", "a => a.map(d => d.open)"); ok(not any(shut) and len(shut) >= 4, "%s: a kérdések kártyái zárva indulnak, így mind a hat egyszerre látszik: %s" % (tag, shut))
            cards = p.evaluate("""() => [...document.querySelectorAll('.ea')].map(e => { const c = e.querySelector('.ea-m canvas'), x = c.getContext('2d'), d = c.width ? x.getImageData(0, 0, c.width, c.height).data : [], q = new Set(); for (let i = 0; i < d.length; i += 4 * 37) if (d[i + 3] > 40) q.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4)); const b = e.getBoundingClientRect(); return [e.dataset.k, q.size, e.querySelector('.ea-m small').textContent.trim().length, Math.round(b.left), Math.round(b.top)]; })""")
            ok(len(cards) == 6 and all(n >= 3 and cap > 10 for k, n, cap, *_ in cards if k != "mass"), "%s: minden kártyán van kis kép és jelmagyarázat %s" % (tag, [c[:3] for c in cards])); ok(len({c[3] for c in cards}) == (2 if width > 700 else 1), tag + ": a kártyák asztalin két, telefonon egy oszlopban")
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
            ok(p.locator("#tpNav .ta").count() == 4 and p.locator("#tpNav .ar.on").count() == 1 and p.locator("#elemzesek").count() == 0, tag + ": a második sorban az európai elemzések és a területválasztó, magyar elemzés nincs köztük")
            t.close(tag)

        print("[óra értéke, táblázat, nyelv]")
        t = Tab(browser, base, "/elemzesek.html?demo"); p = t.page; ready(p)
        [show(p, k) for k in KEYS[:-1]]
        s = p.locator('.ea[data-k="wave"] li[data-z="HU"] rect[data-h]').nth(6); s.scroll_into_view_if_needed(); s.hover(); w = p.locator('.ea[data-k="wave"] .eu-tip'); hour = int(re.search(r"(\d\d)–\d\d", w.inner_text()).group(1))
        ax = p.evaluate("""() => { const a = document.querySelector('.ea[data-k="wave"]'), r = a.querySelectorAll('li[data-z="HU"] rect[data-h]')[6].getBoundingClientRect(), t = [...a.querySelectorAll('.hd .pl:nth-child(2) .ea-ax span')].slice(1, -1).map(e => { const b = e.getBoundingClientRect(); return [+e.textContent, b.left + b.width / 2]; }), k = (t[1][1] - t[0][1]) / (t[1][0] - t[0][0]); return t[0][0] + (r.left - t[0][1]) / k; }""")
        ok(abs(ax - hour) < 0.15, "a naphullám buboréka és a tengely ugyanazt az órát mondja: %s, %.2f" % (hour, ax))
        p.mouse.move(2, 2); p.locator('.ea[data-k="trade"] details[data-d="t-trade"] summary').click(); tb = p.locator('.ea[data-k="trade"] .ea-tab table'); tb.wait_for()
        ok(tb.locator("tbody tr, tr:has(th[scope=row])").count() == p.locator('.ea[data-k="trade"] .ea-rows li:not(.hd)').count(), "a táblázatban minden ország benne van")
        p.locator("#gfLangBtn").click(); p.wait_for_function("GFI18n.language === 'en'")
        p.mouse.wheel(0, 40)          # a nyelvváltás 0,8 mp-ig tartja az olvasási helyet; valódi görgetés azonnal feloldja (gfreading.js)
        show(p, "mass"); ok("How dependent" in p.locator('.ea[data-k="trade"] h3').inner_text() and p.locator('details[data-d="t-trade"][open] table').count() == 1, "nyelvváltás után angol, a nyitott táblázat nyitva marad")
        ok(p.locator("#h-europai-kerdesek").inner_text() == "Questions about Europe" and not re.search(r"[őűŐŰ]", p.locator("#eaHost").text_content()), "a rész címe és szövege is angol")
        t.close("nyelv")

        t = Tab(browser, base, "/elemzesek.html?demo#kerdes-rampa"); p = t.page; ready(p); p.wait_for_timeout(300)
        ok(-20 <= p.locator("#kerdes-rampa").evaluate("e => e.getBoundingClientRect().top") <= 400, "egy kérdésre mutató cím a kérdéshez visz"); t.close("horgony")

        print("[hónapsáv, késve töltődő kérdés]")
        t = Tab(browser, base, "/elemzesek.html?demo"); p = t.page; ready(p); a = show(p, "prices"); z = a.locator(".ea-rows li:not(.hd)").first.get_attribute("data-z"); c = a.locator('li[data-z="%s"] rect[data-h]' % z).last; c.scroll_into_view_if_needed(); c.hover()
        key, want = p.evaluate("z => GF.getJson('demo-history.json').then(H => { const Q = GFEuAn2.prices(H), r = Q.rows.find(x => x.z === z); let i = r.cells.length - 1; while (r.cells[i] == null) i--; return [Q.keys[i], r.cells[i]]; })", z)
        tip = a.locator(".eu-tip.on").inner_text(); ok(("%.2f" % want).replace(".", ",") in tip and key[:4] in tip and "együttmozgás" in tip, "a hónapsávra mutatva a hónap és az érték: " + tip.replace("\n", " "))
        a = show(p, "mass"); ok(p.evaluate("performance.getEntriesByType('resource').filter(e => /demo-hist\\/m\\//.test(e.name)).length") >= 40 and a.locator(".ea-rows li.hu").count() == 1, "a forgó tömeg havi táblái letöltődtek, Magyarország is látszik")
        show(p, "carbon"); bars = a.page.evaluate("[...document.querySelectorAll('.ea[data-k=carbon] .ea-rows li:not(.hd)')].map(l => { const p = l.querySelector('.pl').getBoundingClientRect(), s = [...l.querySelectorAll('.sg')].reduce((a, e) => a + e.getBoundingClientRect().width, 0); return [parseFloat(l.querySelector('.vl b').textContent.replace(/[^0-9]/g, '')), s / p.width]; })")
        k = [b / v for v, b in bars if v >= 100]; ok(len(k) >= 3 and max(k) / min(k) < 1.02, "a halmozott oszlop hossza az intenzitással arányos (%s)" % [round(x, 6) for x in k[:3]]); t.close("hónapsáv")
        t = Tab(browser, base, "/elemzesek.html?demo&lang=en"); p = t.page; ready(p); show(p, "prices").locator('a[href*="arak-europaban"]').click(); p.wait_for_url("**/adatelemzesek/arak-europaban.html*"); p.locator("main.an .an-hero h1").wait_for()
        ok("demo" in p.url and p.evaluate("GFI18n.language") == "en", "a részletes elemzés saját oldalán nyílik, a nyelv és a demó megmarad"); t.close("részletes elemzés")
        t = Tab(browser, base, "/elemzesek.html?demo#kerdes-forgotomeg"); p = t.page; ready(p); p.wait_for_selector('.ea[data-k="mass"][data-s="1"] .ea-rows', timeout=15000); p.wait_for_timeout(300)
        ok(-20 <= p.locator("#kerdes-forgotomeg").evaluate("e => e.getBoundingClientRect().top") <= 400, "a később töltődő kérdésre mutató cím is a kérdéshez visz"); t.close("késő horgony")

        print("[koppintás telefonon]")
        t = Tab(browser, base, "/elemzesek.html?demo", width=390); p = t.page; ready(p); show(p, "wave"); c = p.locator('.ea[data-k="wave"] li[data-z="HU"] rect[data-h]').nth(6); c.scroll_into_view_if_needed(); c.tap()
        ok(re.search(r"\d\d–\d\d", p.locator('.ea[data-k="wave"] .eu-tip.on').inner_text()), "koppintásra is megjelenik az óra értéke"); t.close("koppintás")

        print("[betöltés közben]")
        for w, h in ((390, 844), (1440, 900)):         # az indító szkript nélkül: ez látszik az első pillanatban
            p = browser.new_page(viewport={"width": w, "height": h}); p.route("**/assets/gfpage.js", lambda r: r.abort()); p.goto(base + "/elemzesek.html?demo")
            y = p.evaluate("document.querySelector('#eaHost + a').getBoundingClientRect().top - document.getElementById('eaHost').getBoundingClientRect().top")
            ok(p.locator("#eaHost > p.hint").count() == 1 and y >= h, "%d px: a kérdésekre várva egy teljes képernyőnyi hely marad, így betöltéskor nem ugrik el, ami alatta van (%d / %d)" % (w, y, h)); p.close()

        print("[hiányzó adat]")
        t = Tab(browser, base, "/stilus.html"); p = t.page
        p.route("**/demo-*.json", lambda r: r.fulfill(status=404, body="") if re.search(r"demo-(storage|data)\.json", r.request.url) else r.fallback())
        p.goto(base + "/tarolas.html?demo"); p.wait_for_selector('#tlPumped[data-ready="1"]'); a = p.locator("#tlPumped .ea")
        ok("nincs elég adat" in a.inner_text() and a.locator(".ea-rows, details, summary").count() == 0, "tárolási fájl nélkül nincs válasz és nincs ábra")
        p.goto(base + "/elemzesek.html?demo"); ready(p); ok(p.locator('.ea[data-k="ramps"] .ea-rows').count() == 1, "a többi kérdés ettől még működik"); t.ctx.close()
        t = Tab(browser, base, "/stilus.html"); p = t.page
        p.route("**/demo-*.json", lambda r: r.fulfill(status=404, body="") if re.search(r"demo-(countries|europe|engineer|storage|data|history)\.json", r.request.url) else r.fallback())
        p.goto(base + "/elemzesek.html?demo"); p.wait_for_function("document.querySelectorAll('#eaHost .ea-w').length === 6 && /nincs elég adat/.test(document.getElementById('eaHost').textContent)", timeout=15000); ok(True, "adat nélkül mind a hat kérdés jelzi a hiányt"); t.ctx.close()
        browser.close()


if __name__ == "__main__":
    main()
    print("%d ellenőrzés, %d hiba" % (base_test.COUNT, len(FAIL)))
    sys.exit(1 if FAIL else 0)
