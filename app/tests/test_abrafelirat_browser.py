"""Az oldalak ábráinak feliratai telefonon (E31), demó adattal. A technológiai rajzokat a test_felirat_browser.py nézi.
  - 390 px szélességen egyetlen látható ábrafelirat sem kisebb 11 képernyőpontnál (koncepció, 2. fejezet), a lenyíló részekben sem;
  - a két magyar idősor napjai és évei nem csúsznak egymásra, és nem lógnak ki;
  - a frekvencia magyarázó ábrájának telefonos elrendezése ugyanazokat a lépéseket mutatja, elforgatáskor a lépés megmarad, a görbe pedig végig látszik.
Futtatás:  python -I tests/test_abrafelirat_browser.py   (Playwright nélkül kihagyja magát; négy folyamatban, kb. 1 perc)"""
import concurrent.futures
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_menu_browser import serve                                          # noqa: E402  (Playwright nélkül itt lép ki)
from playwright.sync_api import sync_playwright                              # noqa: E402

PAGES = ("index.html", "orszagok.html", "magyarorszag.html", "magyar-eromuvek.html", "magyar-piac.html", "eromuvek.html", "egynap.html", "piac.html", "gaz.html", "gaz-halozat.html", "magyar-foldgaz.html", "magyar-elemzesek.html", "stabilitas.html", "elemzesek.html", "tudasbazis.html", "egyensuly.html", "kerdesek.html", "orszagok-tablazat.html", "adatok.html",
         "magyar-halozat.html", "magyar-idojaras.html", "magyar-aszaly.html", "magyar-evek.html", "frekvencia.html", "kiegyenlites.html", "rampak.html", "tarolas.html")
PLAIN = {"tudasbazis.html": ".em-card .pic svg",                          # a katalógus kis rajzain szándékosan nincs felirat
         "kerdesek.html": "#kqList .pic > *", "orszagok-tablazat.html": "#frHost tbody tr"}   # kis képek felirat nélkül; táblázat (E81, E84)
MIN = 10.9                                                                  # 11 px, kerekítési ráhagyással
SMALL = """min => { const out = {}; let n = 0;
  for (const t of document.querySelectorAll('svg text')) {
    const s = t.textContent.trim(), r = t.getBoundingClientRect(); if (!s || !r.width || !t.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
    const m = t.getScreenCTM(), px = parseFloat(getComputedStyle(t).fontSize) * Math.hypot(m.b, m.d); n++; if (px >= min) continue;
    const h = t.closest('[id]'), k = (h ? '#' + h.id : '?') + ' .' + (t.getAttribute('class') || '-'); out[k] = out[k] || px.toFixed(1) + ' px: ' + s.slice(0, 24); }
  return { n, small: out }; }"""
# egy ábra egy sorban álló feliratai: átfedés és kilógás
ROW = """sel => { const svg = document.querySelector(sel + ' svg.wxc'), b = svg.getBoundingClientRect(), r = [...svg.querySelectorAll('.dl')].map(t => t.getBoundingClientRect());
  return { n: r.length, w: Math.round(b.width), out: r.some(x => x.left < b.left - 1 || x.right > b.right + 1), hit: r.some((x, i) => r.some((y, j) => j < i && x.left < y.right + 2 && y.left < x.right + 2)) }; }"""


def one(args):
    base, name = args
    bad = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        page = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True).new_page()
        page.on("pageerror", lambda e: bad.append("oldalhiba: " + str(e)[:200]))
        page.goto("%s/%s?demo" % (base, name), wait_until="load")
        page.wait_for_timeout(600)
        page.evaluate("document.querySelectorAll('details:not([open])').forEach(d => { d.open = true; })")
        last = -1
        for _ in range(12):                                                 # a lusta modulok és a lenyílók ábrái görgetéskor töltődnek
            page.evaluate("async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 600) { scrollTo(0, y); await new Promise(r => setTimeout(r, 70)); } }")
            page.wait_for_timeout(500)
            now = page.evaluate("document.documentElement.scrollHeight")
            if now == last:
                break
            last = now
        r = page.evaluate(SMALL, MIN)
        if name == "index.html":                                            # az alapréteg (erőművek) felirat nélküli: a többi réteget egyenként kell megmérni
            page.evaluate("scrollTo(0, 0)")
            for layer in ("grid", "flow", "price", "gen", "co2"):
                page.locator("#euSeg [data-layer='%s']" % layer).click()
                page.wait_for_timeout(900)
                x = page.evaluate(SMALL, MIN)
                r["small"].update(x["small"])
                if layer in ("flow", "price") and x["n"] < 5:
                    bad.append("a térkép %s rétegén csak %d felirat van" % (layer, x["n"]))
                r["n"] += x["n"]
        bad += ["%s %s" % kv for kv in r["small"].items()]
        if name in PLAIN:                                                   # nincs mit mérni, de a rajzoknak meg kell érkezniük
            if page.locator(PLAIN[name]).count() < 30 or r["n"]:
                bad.append("a kártyák rajzai nem töltődtek be, vagy felirat került rájuk")
        elif not r["n"]:
            bad.append("egyetlen ábrafelirat sincs: a mérés nem ért véget")
        own = {"magyar-idojaras.html": "#wxChart", "magyar-foldgaz.html": "#gzChart", "gaz.html": "#gzChart"}.get(name)
        if own:
            page.wait_for_selector(own + " svg.wxc", timeout=15000)
            for sel in (own,):
                x = page.evaluate(ROW, sel)
                if x["n"] < 2 or x["out"] or x["hit"]:
                    bad.append("%s: a nap- vagy évfeliratok hibásak: %s" % (sel, x))
            page.set_viewport_size({"width": 700, "height": 390})           # elforgatva a rajz újra a tényleges szélességre készül
            page.wait_for_timeout(500)
            w = page.evaluate("s => [...document.querySelectorAll(s + ' svg')].map(s => [s.viewBox.baseVal.width, Math.min(640, s.clientWidth)])", own)
            if not w or any(abs(a - c) > 1 for a, c in w):
                bad.append("elforgatás után nem igazodott: %s" % w)
        b.close()
    return name, r["n"], bad


def balance(base):
    """A frekvencia ábrája: telefonon saját elrendezés, asztalin a részletes rajz; a hét lépés mindkettőn ugyanaz."""
    bad = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        for lang in ("hu", "en"):
            page = b.new_context(viewport={"width": 320, "height": 700}, reduced_motion="reduce").new_page()
            page.on("pageerror", lambda e: bad.append("oldalhiba: " + str(e)[:200]))
            page.goto("%s/egyensuly.html?demo&lang=%s#magyarazo" % (base, lang), wait_until="load")
            page.wait_for_selector("#x_balance .ex-svg.ex-phone", timeout=15000)
            for i in range(1, 8):
                page.locator("#x_balance .ex-dot[data-i='%d']" % i).click()
                page.wait_for_timeout(450)                                  # a halványítás átmenete
                r = page.evaluate(SMALL, MIN)
                if r["small"]:
                    bad.append("%s, %d. lépés: %s" % (lang, i, r["small"]))
                x = page.evaluate("""() => { const s = document.querySelector('#x_balance .ex-svg'), b = s.getBoundingClientRect(), t = [...s.querySelectorAll('text')].map(e => [e.textContent, e.getBoundingClientRect()]);
                    return { out: t.filter(([, r]) => r.left < b.left - 1 || r.right > b.right + 1).map(e => e[0]),
                        hit: t.filter(([, r], i) => t.some(([, q], j) => j < i && r.left + 1 < q.right && q.left + 1 < r.right && r.top + 4 < q.bottom && q.top + 4 < r.bottom)).map(e => e[0]),
                        curve: [...s.querySelectorAll('.ex-balance-trace')].filter(e => getComputedStyle(e).opacity > 0 && parseFloat(getComputedStyle(e).strokeDashoffset) === 0).length }; }""")
                want = (1, 2, 2, 3, 4, 5, 5)[i - 1]                         # a görbe lépésenként hosszabbodik, a megrajzolt rész megmarad
                if x["out"] or x["hit"] or x["curve"] != want:
                    bad.append("%s, %d. lépés: %s (a görbe %d része várt)" % (lang, i, x, want))
            page.set_viewport_size({"width": 1200, "height": 800})
            page.wait_for_timeout(400)
            y = page.evaluate("(() => { const s = document.querySelector('#x_balance .ex-svg'); return [s.classList.contains('ex-phone'), document.querySelector('#x_balance .ex').dataset.step, s.querySelectorAll('.ex-balance-trace').length]; })()")
            if y != [False, "7", 5]:
                bad.append("%s: elforgatás után %s" % (lang, y))
            page.context.close()
        b.close()
    return "a frekvencia ábrája", 14, bad


if __name__ == "__main__":
    fails = 0
    with serve() as base, concurrent.futures.ProcessPoolExecutor(int(os.environ.get("GF_WORKERS", "4"))) as pool:
        jobs = [pool.submit(balance, base)] + [pool.submit(one, (base, n)) for n in PAGES]
        for j in jobs:
            name, n, bad = j.result()
            print("  %s %s: %d felirat" % ("HIBA" if bad else "ok  ", name, n) + "".join("\n       " + b for b in bad), flush=True)
            fails += len(bad)
    print("%d hiba" % fails)
    sys.exit(1 if fails else 0)
