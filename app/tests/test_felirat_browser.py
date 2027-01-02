#!/usr/bin/env python3
"""A technológiai rajzok feliratai kis kijelzőn (E15a): minden látszó felirat legalább 10 képpontos, nem érnek össze és nem lógnak ki,
minden lépésben marad felirat; nagy kijelzőn semmi nem változik. Mind a tíz technológia, a sémarajz és a vezetett animáció, és a forgó tömeg animációja.
Futtatás:  python -I tests/test_felirat_browser.py   (kb. fél perc, négy szálon)"""
import http.server
import sys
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
TECH = ["nuclear", "reactors", "agr", "ccgt", "ocgt", "coal", "wte", "bio", "chp", "hydro", "hydrores", "tidal", "geo", "phs", "wind", "offshore", "solar", "csp", "battery", "caes", "laes", "fly", "heat", "flow", "smr", "ccs", "dual", "h2", "hvdc", "sub", "syn", "inv", "pst"]
# a látszó feliratok: méret a képernyőn, átfedés, kilógás; és amit a rendezés elmozdított vagy elrejtett
LABELS = """(host) => { const s = document.querySelector(host + ' .tr-svg'), R = s.getBoundingClientRect(), k = s.getScreenCTM().a, all = [...s.querySelectorAll('text')];
  const see = (e) => { let o = 1; for (let x = e; x && x !== s; x = x.parentElement) o *= +getComputedStyle(x).opacity; return o > .5 && getComputedStyle(e).visibility === 'visible' && e.textContent.trim() && e.getBoundingClientRect().width > 0; };
  const v = all.filter(see).map((e) => ({ t: e.textContent.trim(), f: parseFloat(getComputedStyle(e).fontSize) * k, b: e.getBoundingClientRect() })), hit = [];
  v.forEach((a, i) => v.slice(i + 1).forEach((b) => { const x = Math.min(a.b.right, b.b.right) - Math.max(a.b.left, b.b.left), y = Math.min(a.b.bottom, b.b.bottom) - Math.max(a.b.top, b.b.top); if (x > 1 && y > 1) hit.push(a.t + ' × ' + b.t); }));
  return { n: v.length, min: v.length ? +Math.min(...v.map((a) => a.f)).toFixed(1) : null, hit, out: v.filter((a) => a.b.left < R.left - 1 || a.b.right > R.right + 1 || a.b.top < R.top - 1 || a.b.bottom > R.bottom + 1).map((a) => a.t),
    moved: all.filter((e) => e.style.translate || e.style.visibility).length, seg: [...document.querySelectorAll(host + ' .tr-seg')].filter((e) => e.getBoundingClientRect().bottom > R.top + 1).length, near: v.filter((a) => a.b.right > R.left && a.b.left < R.right && a.b.bottom > R.top && a.b.top < R.bottom).length }; }"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = "http://127.0.0.1:%d/" % server.server_address[1]


def check(browser, tech, width, lang, motion):
    """Egy technológia egy méreten: a sémarajz és a vezetett animáció minden lépése. A hibák listáját adja vissza."""
    page = browser.new_context(viewport={"width": width, "height": 900}, reduced_motion="no-preference" if motion else "reduce").new_page()
    bad, seen, small = [], [], width < 821
    page.on("pageerror", lambda e: bad.append("oldalhiba: " + str(e)[:160]))
    inertia, track = tech == "inertia", tech == "solartrack"                        # a forgó tömeg: ugyanaz a motor, másik oldal; a napkövető: a naperőmű oldalának második animációja; egyiknek sincs sémarajza
    host = "#forgotomeg" if inertia else "#tkHost" if track else "#engHost"
    page.goto(BASE + ("stabilitas.html?demo&lang=%s#forgotomeg" % lang if inertia else "technologia.html?demo&t=%s&lang=%s" % ("solar" if track else tech, lang)), wait_until="load")
    page.wait_for_selector(host + " .tr-svg", timeout=20000)

    def look(what):
        page.wait_for_timeout(1500 if motion else 160)
        r = page.evaluate(LABELS, host)
        seen.append(r["n"])
        if small and r["n"] and r["min"] < 10.9:
            bad.append("%s: %.1f px-es felirat" % (what, r["min"]))
        if small and (r["hit"] or r["out"]):
            bad.append("%s: összeér %s, kilóg %s" % (what, r["hit"][:3], r["out"][:3]))
        if small and r["seg"]:
            bad.append("%s: a választógomb a rajzra lóg" % what)
        if not small and r["moved"]:
            bad.append("%s: nagy kijelzőn is mozdult %d felirat" % (what, r["moved"]))
        return r

    names = {"hu": ("Sémarajz", "Végigvezetett sémarajz"), "en": ("Schematic", "Guided schematic")}[lang]
    if not inertia and not track:
        page.get_by_role("button", name=names[0], exact=True).click()
        look("sémarajz")
        page.get_by_role("button", name=names[1], exact=True).click()
    dots = page.locator(host + " .tr-dot")
    for i in range(dots.count()):
        dots.nth(i).click()
        look("%d. lépés" % (i + 1))
    box = page.locator(host + " .tr-ctl input[type=range]").first                          # a csúszka után is rendben: változó szövegek
    for edge in ("min", "max"):
        box.evaluate("(e, k) => { e.value = e[k]; e.dispatchEvent(new Event('input', { bubbles: true })); }", edge)
        page.wait_for_timeout(500)
        look("csúszka " + edge)
    if small:                                                                       # elforgatott telefon: a méret az új szélességhez igazodik
        page.set_viewport_size({"width": 740, "height": 390})
        page.wait_for_timeout(300)
        look("elforgatva")
    page.context.close()
    return bad, seen


def main():
    jobs = [(t, w, lang, False) for w, lang in ((390, "hu"), (320, "en"), (1440, "hu")) for t in TECH + ["inertia", "solartrack"]] + [("phs", 390, "hu", True)]
    n, fails = 0, 0

    def run(part):
        with sync_playwright() as p:
            browser = p.chromium.launch()
            try:
                return [(job, *check(browser, *job)) for job in part]
            finally:
                browser.close()
    with ThreadPoolExecutor(4) as pool:
        every = [r for done in pool.map(run, [jobs[i::4] for i in range(4)]) for r in done]
        wide = {job[0]: seen for job, _, seen in every if job[1] == 1440}
    for (tech, width, lang, motion), bad, seen in every:
        lost = [i for i, k in enumerate(wide[tech]) if k and not seen[i]]                      # ahol nagy kijelzőn van felirat, kicsin is marad legalább egy
        bad += ["%d. nézet: egyetlen felirat sem maradt" % i for i in lost] + (["a sémarajzon csak %d felirat maradt" % seen[0]] if seen[0] < (3 if tech == "solartrack" else 8) else [])      # a forgó tömegnél és a napkövetőnél az első nézet az első lépés
        n += 1
        fails += bool(bad)
        print("%s %-8s %4d %s%s  feliratok: %s" % ("HIBA" if bad else "ok  ", tech, width, lang, " mozgással" if motion else "", seen))
        for b in bad[:6]:
            print("       " + b)
    print("\n%d eset, %d hibás" % (n, fails) if fails else "\nMINDEN OK (%d eset)" % n)
    sys.exit(1 if fails else 0)


main()
