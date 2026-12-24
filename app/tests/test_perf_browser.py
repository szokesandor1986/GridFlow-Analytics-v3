"""Betöltési mérés mobil nézetben, lassított hálózaton és processzoron, demó adattal (CI-ben fut).
Összehasonlítja a mostani index.html-t azzal a változattal, amelyben a modulszkriptek a <head>-ben blokkolnak (a régi sorrend).
A számokat kiírja; csak oldalhiba, vagy a régihez képest jelentősen rosszabb elrendezés-ugrás (CLS) buktatja el.
Futtatás:  python -I tests/test_perf_browser.py"""
import contextlib
import functools
import http.server
import os
import re
import socketserver
import statistics
import sys
import threading

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    print("KIHAGYVA: a Playwright nincs telepítve")
    sys.exit(0)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RUNS = 3
OBSERVE = """window.__m={lcp:0,cls:0,shifts:[]};
const nev=n=>{n=n&&n.nodeType!==1?n.parentElement:n; if(!n) return '?'; const h=n.id?n:n.closest('[id]'); return n.tagName.toLowerCase()+(n.id?'#'+n.id:(typeof n.className==='string'&&n.className.trim()?'.'+n.className.trim().split(/[ ]+/)[0]:'')+(h?' @#'+h.id:''))};
new PerformanceObserver(l=>{for(const e of l.getEntries()) window.__m.lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true});
new PerformanceObserver(l=>{for(const e of l.getEntries()) if(!e.hadRecentInput){window.__m.cls+=e.value; if(e.value>0.02) window.__m.shifts.push({v:e.value,t:Math.round(e.startTime),s:[...(e.sources||[])].slice(0,3).map(x=>nev(x.node)+' y '+Math.round(x.previousRect.y)+'->'+Math.round(x.currentRect.y))})}}).observe({type:'layout-shift',buffered:true});"""


class Server(socketserver.ThreadingMixIn, socketserver.TCPServer):
    daemon_threads = True
    allow_reuse_address = True


@contextlib.contextmanager
def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    server = Server(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        yield "http://127.0.0.1:%d" % server.server_address[1]
    finally:
        server.shutdown()


def blocking_variant(html):
    """A régi sorrend: a törzs végére tett modulszkriptek vissza a <head> végére."""
    pattern = re.compile(r'^<script src="assets/(?!gf\.js|gfquality\.js)[\w.-]+\.js"></script>\n', re.M)
    head, body = html.split("</head>", 1)
    moved = pattern.findall(body)
    return head + "".join(moved) + "</head>" + pattern.sub("", body), len(moved)


def measure(browser, base, html=None):
    context = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    if html is not None:
        page.route("**/index.html*", lambda route: route.fulfill(status=200, content_type="text/html; charset=utf-8", body=html))
    cdp = context.new_cdp_session(page)
    cdp.send("Network.enable")
    cdp.send("Network.emulateNetworkConditions", {"offline": False, "latency": 150, "downloadThroughput": 200_000, "uploadThroughput": 100_000})
    cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})
    page.add_init_script(OBSERVE)
    page.goto(base + "/index.html?demo=1", wait_until="load", timeout=120_000)
    page.wait_for_timeout(4000)
    result = page.evaluate("""() => ({fcp: (performance.getEntriesByName('first-contentful-paint')[0] || {}).startTime || 0,
      lcp: window.__m.lcp, cls: window.__m.cls, shifts: window.__m.shifts, dcl: performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd,
      main: document.querySelector('#most') ? document.querySelector('#most').innerText.length : 0})""")
    context.close()
    return result, errors


def main():
    with open(os.path.join(ROOT, "index.html"), encoding="utf-8") as fh:
        html = fh.read()
    old, count = blocking_variant(html)
    assert count > 50, "a modulszkripteknek a törzs végén kell lenniük (%d)" % count
    failures = []
    with sync_playwright() as p, serve() as base:
        browser = p.chromium.launch()
        results = {}
        for name, variant in (("regi (head, blokkolo)", old), ("uj (torzs vege)", None)):
            runs = []
            for _ in range(RUNS):
                result, errors = measure(browser, base, variant)
                runs.append(result)
                if errors:
                    failures.append("%s: %s" % (name, errors[:3]))
                if result["main"] < 200:
                    failures.append("%s: az attekintes nem toltodott be" % name)
            results[name] = {k: statistics.median(r[k] for r in runs) for k in runs[0] if k != "shifts"}
            print("--- %s: a legnagyobb elrendezés-ugrások (utolsó futás)" % name)
            for shift in sorted(runs[-1]["shifts"], key=lambda x: -x["v"])[:8]:
                print("   %.3f  %6d ms  %s" % (shift["v"], shift["t"], " | ".join(shift["s"])))
        browser.close()
    print("%-24s %8s %8s %8s %8s" % ("valtozat (median/%d)" % RUNS, "FCP ms", "LCP ms", "DCL ms", "CLS"))
    for name, r in results.items():
        print("%-24s %8.0f %8.0f %8.0f %8.3f" % (name, r["fcp"], r["lcp"], r["dcl"], r["cls"]))
    if os.environ.get("GITHUB_ACTIONS"):   # a számok a futás összefoglalójában is látszanak, napló megnyitása nélkül
        print("::notice title=Betöltés mérése (mobil, lassított)::" + "%0A".join(
            "%s: FCP %.0f ms, LCP %.0f ms, DCL %.0f ms, CLS %.3f" % (name, r["fcp"], r["lcp"], r["dcl"], r["cls"]) for name, r in results.items()))
    old_r, new_r = results["regi (head, blokkolo)"], results["uj (torzs vege)"]
    if new_r["cls"] > old_r["cls"] + 0.1:
        failures.append("a CLS romlott: %.3f -> %.3f" % (old_r["cls"], new_r["cls"]))
    for f in failures:
        print("HIBA " + f)
    sys.exit(1 if failures else 0)


if __name__ == "__main__":
    main()
