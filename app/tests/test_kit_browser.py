"""A közös géprajz-készlet (assets/gfiso-kit.js) valódi böngészőben, a stilus.html mintalapján, és az átállított két rajz az Erőművek oldalon."""
import http.server
import sys
import threading
from functools import partial
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
bad = 0


def check(cond, what):
    global bad
    print(("  ok   " if cond else "  HIBA ") + what, flush=True)
    bad += not cond


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = "http://127.0.0.1:%d" % server.server_address[1]
# a rajz a saját keretén belül van-e, van-e üres ábra, és mekkora a legkisebb felirat
STATE = """()=>{const f=[...document.querySelectorAll('#kitgrid figure')];return {n:f.length,
  empty:f.filter(x=>x.querySelectorAll('svg polygon,svg polyline').length<2).map(x=>x.dataset.kit),
  out:f.filter(x=>{const s=x.querySelector('svg'),v=s.viewBox.baseVal,b=s.getBBox();return b.x<v.x-.5||b.y<v.y-.5||b.x+b.width>v.x+v.width+.5||b.y+b.height>v.y+v.height+.5}).map(x=>x.dataset.kit),
  small:Math.min(...[...document.querySelectorAll('#keszlet figcaption,#keszlet figcaption b,#keszlet label')].map(e=>parseFloat(getComputedStyle(e).fontSize))),
  over:document.documentElement.scrollWidth-innerWidth}}"""
RUN = "sel=>{const e=document.querySelector(sel),c=getComputedStyle(e);return [c.animationName,c.animationPlayState]}"

with sync_playwright() as p:
    browser = p.chromium.launch()
    for width, height, theme in ((1440, 900, "dark"), (1440, 900, "light"), (390, 844, "dark"), (320, 700, "light")):
        page = browser.new_page(viewport={"width": width, "height": height})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)[:160]))
        page.add_init_script("try{localStorage.setItem('gf-theme','%s')}catch(e){}" % theme)
        page.goto(BASE + "/stilus.html")
        page.wait_for_selector("#kitgrid figure:nth-child(12) svg g, #kitgrid figure:nth-child(12) svg polyline", state="attached")
        tag = "%d px, %s" % (width, theme)
        s = page.evaluate(STATE)
        check(not errors and s["n"] == 12 and not s["empty"], "%s: mind a 12 mintaábra kirajzolódik (%s)" % (tag, errors or s["empty"]))
        check(not s["out"], "%s: egyik rajz sem lóg ki a keretéből (%s)" % (tag, s["out"]))
        check(s["over"] <= 0 and s["small"] >= 12, "%s: nincs vízszintes túlcsordulás, a legkisebb felirat %s px" % (tag, s["small"]))
        page.close()

    page = browser.new_page(viewport={"width": 1440, "height": 900})
    page.goto(BASE + "/stilus.html")
    page.wait_for_selector("#kitgrid .gfiso-stream", state="attached")
    check(page.evaluate(RUN, "#kitgrid .gfiso-stream")[1] == "paused", "a képernyőn kívüli áramlás áll")
    page.locator('#kitgrid figure[data-kit="stream"]').scroll_into_view_if_needed()
    page.wait_for_function("document.querySelector('#kitgrid figure[data-kit=stream]').classList.contains('gfiso-playing')")
    check(page.evaluate(RUN, "#kitgrid .gfiso-stream") == ["gfiso-stream", "running"], "a látható áramlás fut")
    gaps = lambda: page.evaluate("[...document.querySelectorAll('#kitgrid .gfiso-stream')].map(e=>parseFloat(getComputedStyle(e).getPropertyValue('--gap')))")
    page.fill("#kitv", "100")
    full = gaps()
    page.fill("#kitv", "50")
    half = gaps()
    check(full == [10, 20] and half == [20, 40], "a csúszka felénél feleannyi a részecske (%s → %s)" % (full, half))
    page.fill("#kitv", "0")
    check(gaps() == [] and page.locator("#kitgrid .gfiso-nodata").count() == 0 and page.locator("#kitgrid .gfiso-flame").count() == 0, "nullánál nincs áramlás és láng, de ez nem „nincs adat”")
    page.check("#kitn")
    check(gaps() == [] and page.locator("#kitgrid .gfiso-nodata").count() >= 4 and page.locator("#kitv").is_disabled(), "a „nincs adat” rajza más, mint a nulláé")
    page.close()

    for reduced, label in ((True, "csökkentett mozgás"), (False, "a Mozgás gomb kikapcsolva")):
        page = browser.new_context(viewport={"width": 1440, "height": 900}, reduced_motion="reduce" if reduced else "no-preference").new_page()
        if not reduced:
            page.add_init_script("try{localStorage.setItem('gf-motion','off')}catch(e){}")
        page.goto(BASE + "/stilus.html")
        page.wait_for_selector("#kitgrid .gfiso-stream", state="attached")
        page.locator('#kitgrid figure[data-kit="stream"]').scroll_into_view_if_needed()
        page.wait_for_timeout(200)
        names = [page.evaluate(RUN, "#kitgrid " + c)[0] for c in (".gfiso-stream", ".gfiso-flame", ".gfiso-rotor")]
        check(names == ["none"] * 3, "%s: minden áll (%s)" % (label, names))
        check(page.evaluate("getComputedStyle(document.querySelector('#kitgrid .gfiso-stream')).opacity") == "1", "%s: a részecskék állva is látszanak" % label)
        page.close()

    # a két átállított rajz a valódi oldalon: a készlet betöltődik, a rajz megjelenik és mozog
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)[:160]))
    page.goto(BASE + "/eromuvek.html?demo&lang=hu")
    page.wait_for_selector(".gf-engineering .gf-eng-types", state="attached")
    for tech, cls, rotors in (("nuclear", "gfiso-pwr", 22), ("hydro", "gfiso-hydro", 1)):
        got = page.evaluate("""([g,cls])=>{const h=document.createElement('div');document.body.append(h);window[g].mount(h,{animated:true});const w=h.querySelector('.'+cls);
          const r=[w.querySelectorAll('[data-iso-rotor]').length,w.querySelectorAll('[data-iso-part][role=button]').length];h.remove();return r}""", ["GFIsoPWR" if tech == "nuclear" else "GFIsoHydro", cls])
        check(got[0] == rotors and got[1] >= 8, "%s: a készletből rajzolt nézet a valódi oldalon is megjelenik (%s)" % (tech, got))
    check(not errors, "az Erőművek oldalon nincs JS-hiba (%s)" % errors[:2])
    browser.close()
server.shutdown()
print("MINDEN OK" if not bad else "%d hiba" % bad)
sys.exit(bool(bad))
