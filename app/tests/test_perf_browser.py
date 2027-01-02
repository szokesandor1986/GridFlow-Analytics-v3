"""Betöltési mérés mobil nézetben, lassított hálózaton és processzoron, demó adattal (CI-ben fut).
A legtöbb modult tartalmazó Magyarország oldalt hasonlítja össze azzal a változattal, amelyben a modulszkriptek a <head>-ben blokkolnak (a régi sorrend).
A számokat kiírja; csak oldalhiba, a régihez képest jelentősen rosszabb vagy 0,1 feletti elrendezés-ugrás (CLS) buktatja el
(a demó adatnál a Figyelő jelez, így a telefonos jelzéses eset is benne van).
A CLS-t a mobil nézet többi szélességén is méri (320–1100 px, a menügombos nézet; E00). Széles képernyőn jelzéskor a Figyelő
tulajdonosi döntés szerint a lap tetejére kerül, ez ott ugrást okoz: ezt csak kiírja, nem buktatja.
A többi főoldalt telefonos nézetben egyszer méri: a CLS-határ mindegyikre érvényes, az LCP-határ (E09) a főoldalra; a többi LCP-jét kiírja.
Asztali szélességen és az angol címeken (/en/) is mindegyikre érvényes a CLS-határ (E30); ezek a mérések kettesével futnak.
Futtatás:  python -I tests/test_perf_browser.py"""
import contextlib
import functools
import gzip
import http.server
import os
import re
import socketserver
import statistics
import sys
import threading
from concurrent.futures import ThreadPoolExecutor

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    print("KIHAGYVA: a Playwright nincs telepítve")
    sys.exit(0)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RUNS = 3
PAGE = "magyarorszag.html"
OTHERS = ("index.html", "orszagok.html", "eromuvek.html", "magyar-eromuvek.html", "piac.html", "gaz.html", "gaz-halozat.html", "magyar-piac.html", "magyar-foldgaz.html", "magyar-elemzesek.html", "stabilitas.html", "elemzesek.html", "tudasbazis.html", "egyensuly.html", "kerdesek.html", "orszagok-tablazat.html", "adatok.html", "technologia.html", "egynap.html",
          "magyar-halozat.html", "magyar-idojaras.html", "magyar-aszaly.html", "magyar-evek.html", "frekvencia.html", "kiegyenlites.html", "rampak.html", "tarolas.html", "magyar-rendszerallapot.html", "magyar-kiesesek.html", "adattar.html")
CLS_LIMIT = 0.1            # a koncepció (docs/34) 2. fejezetének határa
LCP_LIMIT = 4000           # ms, lassított mobilon; a koncepció határa a főoldalra
ENGLISH = (("index.html", 390), (PAGE, 390), (PAGE, 1024), (PAGE, 1440), ("stabilitas.html", 1024), ("stabilitas.html", 1440), ("magyar-halozat.html", 1024), ("kiegyenlites.html", 1024), ("technologia.html", 1440), ("piac.html", 1024))
MOBILE_WIDTHS = (320, 600, 820, 1024)   # a 390 px-es telefont a fő mérés adja
OBSERVE = """window.__m={lcp:0,cls:0,shifts:[]};
const nev=n=>{n=n&&n.nodeType!==1?n.parentElement:n; if(!n) return '?'; const h=n.id?n:n.closest('[id]'); return n.tagName.toLowerCase()+(n.id?'#'+n.id:(typeof n.className==='string'&&n.className.trim()?'.'+n.className.trim().split(/[ ]+/)[0]:'')+(h?' @#'+h.id:''))};
new PerformanceObserver(l=>{for(const e of l.getEntries()) window.__m.lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true});
new PerformanceObserver(l=>{for(const e of l.getEntries()) if(!e.hadRecentInput){window.__m.cls+=e.value; if(e.value>0.02) window.__m.shifts.push({v:e.value,t:Math.round(e.startTime),s:[...(e.sources||[])].slice(0,3).map(x=>nev(x.node)+' y '+Math.round(x.previousRect.y)+'->'+Math.round(x.currentRect.y))})}}).observe({type:'layout-shift',buffered:true});"""


class Server(socketserver.ThreadingMixIn, socketserver.TCPServer):
    daemon_threads = True
    allow_reuse_address = True


@contextlib.contextmanager
def serve(old_html):
    """Úgy szolgál ki, mint a GitHub Pages: a szöveges fájlokat tömörítve. A ?variant=regi a régi sorrendű oldal."""
    cache = {}

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def do_GET(self):
            path = self.translate_path(self.path)
            variant = "variant=regi" in self.path
            zipped = "gzip" in self.headers.get("Accept-Encoding", "")
            if not (zipped and path.endswith((".js", ".css", ".json", ".html", ".svg")) and os.path.isfile(path)):
                return super().do_GET()
            key = (path, variant)
            if key not in cache:
                if variant and path.endswith(PAGE):
                    data = old_html.encode("utf-8")
                else:
                    with open(path, "rb") as fh:
                        data = fh.read()
                cache[key] = gzip.compress(data, 6)
            self.send_response(200)
            self.send_header("Content-Type", self.guess_type(path))
            self.send_header("Content-Encoding", "gzip")
            self.send_header("Content-Length", str(len(cache[key])))
            self.end_headers()
            self.wfile.write(cache[key])

    server = Server(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        yield "http://127.0.0.1:%d" % server.server_address[1]
    finally:
        server.shutdown()


def blocking_variant(html):
    """A régi sorrend: a törzs végére tett modulszkriptek vissza a <head> végére."""
    pattern = re.compile(r'^<script src="assets/(?!gf\.js|gfquality\.js|gfpage\.js)[\w.-]+\.js"></script>\n', re.M)
    head, body = html.split("</head>", 1)
    moved = pattern.findall(body)
    return head + "".join(moved) + "</head>" + pattern.sub("", body), len(moved)


def measure(browser, base, query="", width=390, name=PAGE):
    size = {"width": width, "height": 844 if width <= 600 else 1024 if width <= 1100 else 900}
    context = browser.new_context(viewport=size, is_mobile=width <= 1100, has_touch=width <= 1100)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    cdp = context.new_cdp_session(page)
    cdp.send("Network.enable")
    cdp.send("Network.emulateNetworkConditions", {"offline": False, "latency": 150, "downloadThroughput": 200_000, "uploadThroughput": 100_000})
    cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})
    page.add_init_script(OBSERVE)
    page.goto(base + "/" + name + "?demo=1" + query, wait_until="load", timeout=120_000)
    page.wait_for_timeout(4000)
    result = page.evaluate("""() => ({fcp: (performance.getEntriesByName('first-contentful-paint')[0] || {}).startTime || 0,
      lcp: window.__m.lcp, cls: window.__m.cls, shifts: window.__m.shifts, dcl: performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd,
      main: document.querySelector('main > section.spa-sec, #most').innerText.length})""")
    context.close()
    return result, errors


def main():
    with open(os.path.join(ROOT, PAGE), encoding="utf-8") as fh:
        html = fh.read()
    old, count = blocking_variant(html)
    assert count >= 29, "a modulszkripteknek a törzs végén kell lenniük (%d)" % count      # E61: 30 helyett 29, az energiamérleg rajzolója (gfsankey.js) már csak a saját oldalán töltődik
    failures = []
    with sync_playwright() as p, serve(old) as base:
        browser = p.chromium.launch()
        results = {}
        for name, query in (("regi (head, blokkolo)", "&variant=regi"), ("uj (torzs vege)", "")):
            runs = []
            for _ in range(RUNS):
                result, errors = measure(browser, base, query)
                runs.append(result)
                if errors:
                    failures.append("%s: %s" % (name, errors[:3]))
                if result["main"] < 200:
                    failures.append("%s: az attekintes nem toltodott be" % name)
            results[name] = {k: statistics.median(r[k] for r in runs) for k in runs[0] if k != "shifts"}
            print("--- %s: a legnagyobb elrendezés-ugrások (utolsó futás)" % name)
            for shift in sorted(runs[-1]["shifts"], key=lambda x: -x["v"])[:8]:
                print("   %.3f  %6d ms  %s" % (shift["v"], shift["t"], " | ".join(shift["s"])))
        for width, lang, strict in [(w, "hu", True) for w in MOBILE_WIDTHS] + [(1440, "hu", False)]:
            result, errors = measure(browser, base, "&lang=" + lang, width)
            print("CLS %4d px, %s%s: %.3f %s" % (width, lang, "" if strict else " (tájékoztató)", result["cls"], [(round(x["v"], 3), x["s"]) for x in result["shifts"]]))
            if errors:
                failures.append("%d px, %s: %s" % (width, lang, errors[:3]))
            if strict and result["cls"] > CLS_LIMIT:
                failures.append("nagy elrendezés-ugrás %d px szélességen: %.3f (határ: %.2f)" % (width, result["cls"], CLS_LIMIT))
        for name in OTHERS:
            result, errors = measure(browser, base, "&lang=hu", 390, name)
            print("CLS  390 px, %-16s %.3f  LCP %5.0f ms  %s" % (name, result["cls"], result["lcp"], [(round(x["v"], 3), x["s"]) for x in result["shifts"]]))
            if errors or result["main"] < 60:
                failures.append("%s: %s (szoveg: %d)" % (name, errors[:3], result["main"]))
            if result["cls"] > CLS_LIMIT:
                failures.append("nagy elrendezés-ugrás: %s, 390 px: %.3f (határ: %.2f)" % (name, result["cls"], CLS_LIMIT))
            if name == "index.html" and not 0 < result["lcp"] < LCP_LIMIT:
                failures.append("lassú főoldal: a legnagyobb elem %.0f ms alatt jelenik meg (határ: %d ms)" % (result["lcp"], LCP_LIMIT))
        browser.close()

        def shift(tasks):
            out = []
            with sync_playwright() as own:
                b = own.chromium.launch()
                for name, width in tasks:
                    out.append((name, width) + measure(b, base, "", width, name))
                b.close()
            return out
        tasks = [(n, 1440) for n in OTHERS] + [("en/" + n, w) for n, w in ENGLISH]
        with ThreadPoolExecutor(2) as pool:
            for name, width, result, errors in sum(pool.map(shift, (tasks[0::2], tasks[1::2])), []):
                print("CLS %4d px, %-19s %.3f  %s" % (width, name, result["cls"], [(round(x["v"], 3), x["s"]) for x in result["shifts"]]))
                if errors or result["cls"] > CLS_LIMIT:
                    failures.append("%s, %d px: elrendezés-ugrás %.3f (határ: %.2f), oldalhiba: %s" % (name, width, result["cls"], CLS_LIMIT, errors[:3]))
    print("%-24s %8s %8s %8s %8s" % ("valtozat (median/%d)" % RUNS, "FCP ms", "LCP ms", "DCL ms", "CLS"))
    for name, r in results.items():
        print("%-24s %8.0f %8.0f %8.0f %8.3f" % (name, r["fcp"], r["lcp"], r["dcl"], r["cls"]))
    if os.environ.get("GITHUB_ACTIONS"):   # a számok a futás összefoglalójában is látszanak, napló megnyitása nélkül
        print("::notice title=Betöltés mérése (mobil, lassított)::" + "%0A".join(
            "%s: FCP %.0f ms, LCP %.0f ms, DCL %.0f ms, CLS %.3f" % (name, r["fcp"], r["lcp"], r["dcl"], r["cls"]) for name, r in results.items()))
    old_r, new_r = results["regi (head, blokkolo)"], results["uj (torzs vege)"]
    if new_r["cls"] > old_r["cls"] + 0.1:
        failures.append("a CLS romlott: %.3f -> %.3f" % (old_r["cls"], new_r["cls"]))
    if new_r["cls"] > CLS_LIMIT:
        failures.append("nagy elrendezés-ugrás telefonos nézetben: %.3f (határ: %.2f)" % (new_r["cls"], CLS_LIMIT))
    for f in failures:
        print("HIBA " + f)
    sys.exit(1 if failures else 0)


if __name__ == "__main__":
    main()
