"""Menü minden szélességen (E00): 320 és 1440 px között mindig látszik a főmenü VAGY a menügomb, és a gomb tényleg kinyitja a menüt.
Előzmény: 981 és 1100 px között egyik sem látszott (a gomb 980 px-ig, a rejtett menü 1100 px-ig tartott).
A szélességeket 20 px-enként járja végig, a töréspontok két oldalát külön is (980/981, 1100/1101), magyar és angol felirattal.
Futtatás:  python -I tests/test_menu_browser.py   (Playwright nélkül kihagyja magát)"""
import contextlib
import functools
import http.server
import os
import socketserver
import sys
import threading

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    print("KIHAGYVA: a Playwright nincs telepítve")
    sys.exit(0)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WIDTHS = sorted(set(range(320, 1441, 20)) | {980, 981, 1100, 1101})
FAIL = []

# A menü pontjai közül hány látszik ténylegesen (van mérete, nem rejtett, és vízszintesen a képernyőn belül van).
STATE = """() => {
  const seen = el => { if (!el) return false; const s = getComputedStyle(el), r = el.getBoundingClientRect();
    return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 1 && r.height > 1 && r.left >= -1 && r.right <= innerWidth + 1; };
  const links = [...document.querySelectorAll('header.site nav.mainnav > ul > li > a')], btn = document.querySelector('header.site .menu-toggle');
  // almenük: asztalin a nyíl gombjuk látszik, a nyitott mobil menüben maguk a pontjaik
  const subs = [...document.querySelectorAll('header.site nav.mainnav .sub a')], arrows = [...document.querySelectorAll('header.site nav.mainnav .sub-toggle')];
  return { total: links.length, links: links.filter(seen).length, button: seen(btn), subs: subs.length, subsSeen: subs.filter(seen).length, arrows: arrows.length, arrowsSeen: arrows.filter(seen).length,
           expanded: btn && btn.getAttribute('aria-expanded'), over: document.documentElement.scrollWidth - innerWidth };
}"""


def check(ok, msg):
    print(("  ok   " if ok else "  HIBA ") + msg)
    if not ok:
        FAIL.append(msg)


class Server(socketserver.ThreadingTCPServer):
    daemon_threads = True
    request_queue_size = 64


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


def frames(page):
    """Két képkocka: az átméretezés utáni elrendezés és a menü illesztése (gf.js, data-nav-fit) is lefut."""
    page.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")


def sweep(page, lang):
    missing, broken, partial, over = [], [], [], []
    for width in WIDTHS:
        page.set_viewport_size({"width": width, "height": 900})
        frames(page)
        s = page.evaluate(STATE)
        if s["over"] > 0:
            over.append((width, s["over"]))
        if s["links"] == s["total"]:
            if s["arrowsSeen"] != s["arrows"]:
                partial.append((width, "almenü gombja: %d/%d" % (s["arrowsSeen"], s["arrows"])))
            continue
        if s["links"]:
            partial.append((width, "%d/%d" % (s["links"], s["total"])))
        if not s["button"]:
            missing.append(width)
            continue
        page.click("header.site .menu-toggle")
        opened = page.evaluate(STATE)
        if opened["links"] != opened["total"] or opened["subsSeen"] != opened["subs"] or opened["expanded"] != "true":
            broken.append((width, "%d/%d" % (opened["links"], opened["total"])))
        page.click("header.site .menu-toggle")
        closed = page.evaluate(STATE)
        if closed["links"] or closed["expanded"] != "false":
            broken.append((width, "nem csukódik be"))
    check(not missing, "%s: %d–%d px között mindig van menü vagy menügomb (hiányzik: %s)" % (lang, WIDTHS[0], WIDTHS[-1], missing or "sehol"))
    check(not partial, "%s: a nyitott főmenü minden pontja a képernyőn van (részben látszik: %s)" % (lang, partial or "sehol"))
    check(not broken, "%s: a menügomb kinyitja és becsukja a teljes menüt (hibás: %s)" % (lang, broken or "sehol"))
    check(not over, "%s: nincs vízszintes túlcsordulás (szélesség, px: %s)" % (lang, over or "sehol"))


def main():
    with sync_playwright() as p, serve() as base:
        browser = p.chromium.launch()
        for lang in ("hu", "en"):
            page = browser.new_page(viewport={"width": 1440, "height": 900})
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(base + "/index.html?demo&lang=" + lang, wait_until="load")
            page.wait_for_function("document.documentElement.lang === '%s' && !!document.querySelector('header.site nav.mainnav a')" % lang)
            first = page.evaluate(STATE)
            check(first["total"] == 8 and first["subs"] == 4, "%s: a főmenünek nyolc pontja és négy alpontja van (%d, %d)" % (lang, first["total"], first["subs"]))
            sweep(page, lang)
            check(not errors, "%s: nincs oldalhiba (%s)" % (lang, errors[:3]))
            page.close()
        browser.close()
    print("\n%s" % ("%d HIBA" % len(FAIL) if FAIL else "MINDEN OK"))
    sys.exit(1 if FAIL else 0)


if __name__ == "__main__":
    main()
