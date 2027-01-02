"""Telefonos használhatóság (E76) valódi böngészőben, érintőképernyővel, demó adattal: nincs ismétlődő menüpont, a húzható sorok széle jelez, a térképek feliratai nem érnek
össze, a jelmagyarázat nem takar, a kezdőlapi térkép ujjal nagyítható, az útmutatók koppintásról szólnak; egérrel minden marad, ahogy volt.
Futtatás:  python -I tests/test_mobil_browser.py [eset …]   (kb. egy perc, négy szálon)"""
import http.server
import re
import subprocess
import sys
import tempfile
import threading
from concurrent.futures import ThreadPoolExecutor
from functools import partial
from pathlib import Path

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    print("KIHAGYVA: a Playwright nincs telepítve")
    sys.exit(0)

ROOT = Path(__file__).resolve().parents[1]
PAGES = sorted(p.name for p in ROOT.glob("*.html") if (ROOT / "en" / p.name).exists())


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
URL = "http://127.0.0.1:%d/" % server.server_address[1]
SHOWN = "const shown = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };"
# feliratok, amelyek kerete legalább 1 képponttal egymásba ér
CROSS = """(sel) => { const b = [...document.querySelectorAll(sel)].map(e => [e.textContent, e.getBoundingClientRect()]).filter(x => x[1].width), out = [];
  b.forEach((x, i) => b.slice(i + 1).forEach(y => { if (Math.min(x[1].right, y[1].right) - Math.max(x[1].left, y[1].left) > 1 && Math.min(x[1].bottom, y[1].bottom) - Math.max(x[1].top, y[1].top) > 3) out.push(x[0] + ' × ' + y[0]); })); return { n: b.length, out }; }"""


def opened(browser, path, width=390, touch=True, query=""):
    ctx = browser.new_context(viewport={"width": width, "height": 844 if width < 800 else 900}, is_mobile=touch, has_touch=touch)
    p = ctx.new_page(); p.errors = []; p.set_default_timeout(10000)
    p.on("pageerror", lambda e: p.errors.append(str(e)[:200]))
    p.goto(URL + path + "?demo" + query, wait_until="load"); p.wait_for_timeout(500)
    return p


def menu(browser, ok):
    """Minden oldal: a második sor és az ugrósor nem ismétli egymást; ami nem fér ki, annak a széle jelez, és a végén is elérhető."""
    for name in PAGES:
        p = opened(browser, name, 360)
        r = p.evaluate("""async () => { %s
          const U = a => { const u = new URL(a.href); return u.pathname.split('/').pop() + u.hash; }, bar = [...document.querySelectorAll('#tpNav a')].filter(shown).map(U), nav = [...document.querySelectorAll('.pg-nav a')].filter(shown);
          const rows = [...document.querySelectorAll('#tpNav,.pg-nav,.tc-nav,#emG')].filter(shown), edge = []; const wait = () => new Promise(r => setTimeout(r, 120));
          for (const e of rows) { const long = e.scrollWidth - e.clientWidth > 6; e.scrollLeft = 0; await wait(); const a = e.dataset.more; e.scrollLeft = 1e5; await wait(); const z = e.dataset.more; if (a !== (long ? 'r' : '') || z !== (long ? 'l' : '')) edge.push((e.id || e.className) + ' ' + long + ' ' + a + ' ' + z); }
          return { same: nav.filter(a => bar.includes(U(a))).map(U), hidden: document.querySelectorAll('.pg-nav a.dup').length, edge, wide: document.documentElement.scrollWidth - innerWidth }; }""" % SHOWN)
        ok(not r["same"], "%s: telefonon az ugrósor nem ismétli a fölötte lévő sort %s" % (name, r["same"]))
        ok(not r["edge"], "%s: a húzható sor széle jelzi, merre van tovább %s" % (name, r["edge"]))
        ok(r["wide"] <= 0 and not p.errors, "%s: nincs vízszintes túlcsordulás, sem hiba %s" % (name, p.errors[:2]))
        p.context.close()
    p = opened(browser, "eromuvek.html"); ok(p.locator("#pgNav a[href='#villamos']").is_visible() and not p.locator("#tpNav a[href$='#villamos']").is_visible(), "Erőművek: a Rajzok gomb az oldal tetején marad, a felső sor példánya marad el"); p.context.close()
    p = opened(browser, "magyar-foldgaz.html", 1366, False); ok(p.locator("#pgNav a[href='#pGzOut']").is_visible(), "asztali gépen az ugrósor teljes"); p.context.close()


# a nyíl csúcsa (az útvonal első pontja) egyetlen országkód betűin sincs rajta
HEADS = """() => { const L = [...document.querySelectorAll('#euLb text.c')].map(t => [t.textContent, t.getBoundingClientRect()]), H = [...document.querySelectorAll('#euFl .eu-ar')].map(a => { const m = a.getAttribute('d').match(/M([-\\d.]+) 0/), q = new DOMPoint(+m[1], 0).matrixTransform(a.getScreenCTM()); return [a.closest('[data-f]').dataset.f, q.x, q.y]; });
  return { n: H.length, out: H.flatMap(([f, x, y]) => L.filter(([, b]) => x > b.left + 1.5 && x < b.right - 1.5 && y > b.top + 3 && y < b.bottom - 3).map(([c]) => f + ' → ' + c)) }; }"""


def home(browser, ok):
    """A kezdőlap térképe: feliratok minden rétegen, nagyítás gombbal és két ujjal, húzás, kijelölés."""
    for width in (360, 390):
        p = opened(browser, "index.html", width); p.wait_for_selector("#europa-most[data-ready], .eu-base [data-z]"); p.wait_for_function("document.querySelectorAll('#euSeg button').length === 6")
        ok(p.locator("#euSeg [aria-pressed='true']").inner_text() == "Erőművek", "%d: az Erőművek a nyitóréteg" % width)
        for layer in ("Áramlás", "Ár", "Termelés", "CO₂"):
            p.locator("#euSeg button", has_text=re.compile("^%s$" % layer)).tap(); p.wait_for_timeout(500)
            for z in (1, 2):
                r = p.evaluate(CROSS, "#euLb text"); ok(r["n"] > 5 and not r["out"], "%d %s, %d. nagyítás: %d felirat, egyik sem ér a másikba %s" % (width, layer, z, r["n"], r["out"][:4]))
                if layer == "Áramlás" and z == 1:
                    r = p.evaluate(HEADS); ok(r["n"] > 5 and not r["out"], "%d: %d nyílhegy, egyik sem takar országkódot %s" % (width, r["n"], r["out"][:4]))
                if z == 1:
                    p.tap("#euZoom [data-zoom='in']"); p.tap("#euZoom [data-zoom='in']"); p.wait_for_timeout(350)
            p.tap("#euZoom button:last-child"); p.wait_for_timeout(200)
        p.context.close()
    p = opened(browser, "index.html"); p.wait_for_selector(".eu-base [data-z]"); p.locator("#euMap").scroll_into_view_if_needed()
    box = p.locator("#euMap").bounding_box(); cdp = p.context.new_cdp_session(p); view = lambda: [float(v) for v in p.locator(".eu-base").get_attribute("viewBox").split()]
    touch = lambda kind, pts: cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [{"x": box["x"] + x, "y": box["y"] + y, "id": i} for i, (x, y) in enumerate(pts)]})
    ok(p.evaluate("[...document.querySelectorAll('#euZoom button')].filter(b => b.offsetParent).length") == 1, "nagyítás előtt csak a plusz gomb látszik")
    a = view(); touch("touchStart", [(150, 200), (210, 200)])
    for i in range(1, 7):
        touch("touchMove", [(150 - i * 8, 200), (210 + i * 8, 200)])
    touch("touchEnd", []); p.wait_for_timeout(300); b = view(); ok(b[2] < a[2] * 0.6, "két ujjal nagyít (%.0f → %.0f)" % (a[2], b[2]))
    touch("touchStart", [(200, 250)])
    for i in range(1, 7):
        touch("touchMove", [(200 - i * 10, 250 - i * 6)])
    touch("touchEnd", []); p.wait_for_timeout(300); c = view(); ok(c[0] > b[0] + 5 and c[1] > b[1] + 3 and c[2] == b[2], "nagyítva egy ujjal húzható");
    p.tap("#euZoom button:last-child"); p.wait_for_timeout(300); ok(view()[2] == a[2], "a harmadik gomb az egész Európát mutatja")
    p.touchscreen.tap(box["x"] + 170, box["y"] + 230); p.wait_for_timeout(400); ok(len(p.locator(".eu-tip").inner_text()) > 10, "koppintásra megnyílik az ország vagy az erőmű kártyája")
    ok(not p.errors, "nincs hiba %s" % p.errors[:2]); p.context.close()


def figure(browser, ok):
    """A három elemzőtérkép fő értéke telefonon a térkép fölött is látszik, azonos a panelével, és követi a választást; asztalin nincs külön sor."""
    for page, host in (("index.html", "#szel-nap"), ("index.html", "#gaz-tarolok"), ("gaz-halozat.html", "#gaz-halozat")):
        for width in (360, 390, 1440):
            p = opened(browser, page, width)
            for _ in range(3):
                p.evaluate("(s) => document.querySelector(s).scrollIntoView()", host); p.wait_for_timeout(500)
            p.wait_for_selector(host + " .at-map canvas"); now = p.locator(host + " .at-now")
            if width > 900:
                ok(not now.is_visible(), "%s %d: nincs külön sor" % (host, width)); p.context.close(); continue
            same = lambda: now.locator("b").inner_text() == p.locator(host + " .at-side .at-big b").first.inner_text()
            b, m = now.bounding_box(), p.locator(host + " .at-map").bounding_box()
            ok(same() and b["y"] + b["height"] <= m["y"] + 1 and b["x"] >= 0 and b["x"] + b["width"] <= width and b["height"] < 56, "%s %d: %s" % (host, width, " ".join(now.inner_text().split())))
            was = now.inner_text(); p.select_option(host + " .at-side select >> nth=0", "HU"); p.wait_for_timeout(400); ok(same() and now.inner_text() != was, "%s %d, Magyarország: %s" % (host, width, " ".join(now.inner_text().split())))
            p.context.close()


def market(browser, ok):
    """A Piac árképe: a jelmagyarázat a térkép alatt áll, a feliratok nem érnek össze; asztali gépen a térképen marad."""
    gap = "() => { const a = document.querySelector('#pmMap svg').getBoundingClientRect(), b = document.querySelector('#pmLegend').getBoundingClientRect(); return [Math.round(b.top - a.bottom), a.width / a.height]; }"
    for width in (360, 390):
        p = opened(browser, "piac.html", width); p.wait_for_selector("#pmLegend .bar"); p.locator("#pmMap").scroll_into_view_if_needed(); p.wait_for_timeout(1000)
        g = p.evaluate(gap); ok(g[0] >= 0 and g[1] < 1.1, "%d: a jelmagyarázat nem takarja a térképet, a kivágás közel négyzetes %s" % (width, g))
        r = p.evaluate(CROSS, "#pmMap .mk-labs g[data-c]"); ok(r["n"] >= 10 and not r["out"], "%d: %d árfelirat, egyik sem ér a másikba %s" % (width, r["n"], r["out"][:4]))
        p.context.close()
    p = opened(browser, "piac.html", 1440, False); p.wait_for_selector("#pmLegend .bar"); g = p.evaluate(gap); ok(g[0] < 0 and g[1] > 1.4, "asztali gépen a térkép és a jelmagyarázat változatlan %s" % g); p.context.close()


def words(browser, ok):
    """Érintőképernyőn koppintásról szól az útmutató, egérrel kattintásról, mindkét nyelven; a térkép jelzése az első koppintás után eltűnik."""
    text = "() => { %s const w = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT), out = []; let n; while ((n = w.nextNode())) if (n.parentElement && shown(n.parentElement) && !n.parentElement.closest('script,style')) out.push(n.nodeValue); return out.join(' | '); }" % SHOWN
    for name in ("magyar-eromuvek.html", "magyar-halozat.html", "gaz-halozat.html", "egynap.html", "index.html"):
        for lang, bad, good in (("hu", r"[Kk]attin(ts|tv)", r"[Kk]oppin(ts|tv)"), ("en", r"\b[Cc]lick\b", r"\b[Tt]ap\b")):
            p = opened(browser, ("en/" if lang == "en" else "") + name)
            p.evaluate("async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 700) { scrollTo(0, y); await new Promise(r => setTimeout(r, 90)); } }"); p.wait_for_timeout(900)
            if name == "index.html":
                p.evaluate("[...document.querySelectorAll('#euSeg button')][2].click()"); p.wait_for_timeout(300)
            s = p.evaluate(text); m = re.search(".{30}%s.{20}" % bad, s, re.S); ok(not m and re.search(good, s), "%s %s: az útmutató koppintásról szól (%s)" % (name, lang, m and m.group(0)))
            p.context.close()
    p = opened(browser, "en/magyar-eromuvek.html"); said = lambda: p.evaluate("[...document.querySelectorAll('.pl-dh')].map(e => e.textContent)[0]"); p.wait_for_selector(".pl-dh", state="attached")
    p.wait_for_timeout(500); a = said(); p.evaluate("gfLangBtn.click()"); p.wait_for_timeout(500); b = said(); p.evaluate("gfLangBtn.click()"); p.wait_for_timeout(500); ok((a, b, said()) == ("Tap an element", "Koppints egy elemre", "Tap an element"), "nyelvváltás után is koppintásról szól (%s, %s)" % (a, b)); p.context.close()
    p = opened(browser, "index.html"); p.wait_for_selector("#euMap .gf-tapnote"); ok(p.locator("#euMap .gf-tapnote").is_visible(), "a térképen rövid útmutató áll")
    p.locator(".eu-base").tap(position={"x": 170, "y": 230}); p.wait_for_timeout(300); ok(not p.locator(".gf-tapnote").count(), "az első koppintás után eltűnik")
    p.goto(URL + "gaz.html?demo"); p.wait_for_selector(".at-map canvas"); p.wait_for_timeout(600); ok(not p.locator(".gf-tapnote").count(), "a látogatás végéig más oldalon sem jön vissza"); p.context.close()
    p = opened(browser, "index.html", 1440, False); p.evaluate("[...document.querySelectorAll('#euSeg button')][2].click()"); p.wait_for_timeout(400); ok(not p.locator(".gf-tapnote").count() and "Kattints egy országra" in p.locator("#euUnder").inner_text(), "egérrel kattintásról szól, jelzés nélkül"); p.context.close()
    p = opened(browser, "index.html", 1440, False); ok(p.evaluate("['Kattints egy pontra; a névre kattintva. Click it, click.', 'Óránként. Egérrel húzd végig a szakaszt, dupla kattintással vissza. Vége.', 'Nagyítás: +/− gombok, Ctrl + görgő, dupla kattintás vagy két ujjas csippentés; húzással mozgatás.', 'Zalaegerszegi naperőmű'].map(GF.tap)") == ["Koppints egy pontra; a névre koppintva. Tap it, tap.", "Óránként. Vége.", "Nagyítás: +/− gombok vagy két ujjas csippentés; húzással mozgatás.", "Zalaegerszegi naperőmű"], "GF.tap: koppintás kattintás helyett, az érintéssel nem működő mozdulat kimarad"); p.context.close()


def load(browser, ok):
    """A kezdőlap nem tölti le a gázhálózat adatát, a két elemzőtérképet is csak a közelükben; a lejátszás másodpercenként legfeljebb 30 képet rajzol, kigörgetve leáll."""
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True); p = ctx.new_page(); p.set_default_timeout(10000); asked = []; p.on("request", lambda r: asked.append(r.url.split("?")[0].rsplit("/", 1)[-1]))
    p.goto(URL + "index.html?demo", wait_until="load"); p.wait_for_timeout(1500); early = {"gfatlas.js", "gfeuwx.js", "gfgazmap.js", "gfgassites.js", "gfeumap10.js"} & set(asked)
    ok(not early, "görgetés nélkül a két térkép kódja nem töltődik be %s" % sorted(early))
    for _ in range(3):
        p.evaluate("document.getElementById('gaz-tarolok').scrollIntoView()"); p.wait_for_timeout(600)
    p.wait_for_selector("#gaz-tarolok .at-map canvas")
    # a térkép egy kirajzolása két réteget másol: az alaptérképet és a határvonalakat
    p.evaluate("() => { const q = CanvasRenderingContext2D.prototype, f = q.drawImage; window.__n = 0; q.drawImage = function () { if (this.canvas.closest && this.canvas.closest('#gaz-tarolok .at-map')) window.__n++; return f.apply(this, arguments); }; }")
    frames = lambda ms: p.evaluate("(ms) => new Promise(r => { const a = window.__n, t = performance.now(); setTimeout(() => r((window.__n - a) / (performance.now() - t) * 1000), ms); })", ms)
    p.click("#gaz-tarolok button[aria-label='Lejátszás']"); n = frames(1500) / 2; ok(3 < n < 34, "lejátszás: másodpercenként %.0f kép" % n)
    p.evaluate("scrollTo(0, 0)"); p.wait_for_timeout(500); ok(frames(800) == 0 and p.locator("#gaz-tarolok button[aria-label='Lejátszás']").count() == 1, "kigörgetve leáll")
    p.evaluate("async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 700) { scrollTo(0, y); await new Promise(r => setTimeout(r, 90)); } }"); p.wait_for_timeout(500)
    ok(not {"gfgasnet.js", "gfgazhalo.js"} & set(asked), "végiggörgetve sem kéri le a gázhálózat adatát"); ctx.close()


def badge(browser, ok):
    """Az előnézet (/uj/) jelzése: keskeny sáv a fejléc fölött, a lappal elgördül; görgetés közben semmi nem lebeg a gombok fölött."""
    with tempfile.TemporaryDirectory() as tmp:
        dist = Path(tmp) / "dist"; dist.mkdir(); (dist / "index.html").write_text("<html><head></head><body></body></html>", encoding="utf-8")
        r = subprocess.run([sys.executable, "-I", str(ROOT / "scripts" / "build_preview.py"), "--src", str(ROOT), "--dist", str(dist)], capture_output=True, text=True, encoding="utf-8")
        ok(r.returncode == 0, "az előnézet elkészül %s" % r.stdout[-200:])
        srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(dist))); threading.Thread(target=srv.serve_forever, daemon=True).start()
        for width, path in ((360, "index.html"), (390, "en/gaz-halozat.html"), (1440, "index.html")):
            ctx = browser.new_context(viewport={"width": width, "height": 800}, is_mobile=width < 800, has_touch=width < 800); p = ctx.new_page(); p.goto("http://127.0.0.1:%d/uj/%s" % (srv.server_address[1], path), wait_until="load"); p.wait_for_timeout(400)
            look = lambda: p.evaluate("() => { const b = document.getElementById('gfPreviewBadge').getBoundingClientRect(), h = document.querySelector('header.site').getBoundingClientRect(); return [b.top, b.bottom, b.width, h.top, document.documentElement.scrollWidth - innerWidth]; }")
            a = look(); p.evaluate("scrollTo(0, 600)"); p.wait_for_timeout(200); b = look()
            ok(a[0] == 0 and a[1] <= a[3] + 1 and a[2] == width and a[4] <= 0, "%d %s: a jelzés a fejléc fölött áll, nem takarja %s" % (width, path, a)); ok(b[1] < 0 and b[3] == 0, "%d %s: görgetve eltűnik %s" % (width, path, b)); ctx.close()
        srv.shutdown()


CASES = {"badge": badge, "load": load, "figure": figure, "menu": menu, "home": home, "market": market, "words": words}


def run(name):
    out = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        try:
            CASES[name](b, lambda c, m: out.append((bool(c), m)))
        except Exception as e:      # noqa: BLE001
            out.append((False, "%s: megszakadt: %s" % (name, str(e)[:300])))
        b.close()
    return name, [x for x in out if x[1]]


if __name__ == "__main__":
    bad = count = 0
    with ThreadPoolExecutor(4) as pool:
        for name, out in pool.map(run, [c for c in CASES if not sys.argv[1:] or c in sys.argv[1:]]):
            print("[%s]" % name)
            for good, msg in out:
                count += 1; bad += not good; print(("  ok   " if good else "  HIBA ") + msg, flush=True)
    print("%d ellenőrzés, %d hiba" % (count, bad)); sys.exit(1 if bad or not count else 0)
