"""A rajzok videója (E70) valódi böngészőben: a Technológia oldal minden technológiájának minden nézete (Végigvezetett, 3D, Villamos) filmre vihető,
magyarul és angolul, álló és fekvő alakban; a Sémarajz, a hazai erőművek, a tehetetlenségi rajz gombja; egy valódi MP4; és hogy az oldal rajza közben nem változik.
Futtatás:  python -I tests/test_rajzvideo_browser.py   (kb. két és fél perc, négy szálon)"""
import http.server
import re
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


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = "http://127.0.0.1:%d/" % server.server_address[1]
CLIP = '[data-k="clip"]:visible, [data-iso-clip]:visible, .pl-clip:visible'
SPY = "(()=>{const o=CanvasRenderingContext2D.prototype.fillText;window.__txt=new Set();CanvasRenderingContext2D.prototype.fillText=function(s){if(window.__spy){window.__txt.add(s);const m=this.getTransform();if(this.canvas.width>=1080)(window.__pos=window.__pos||[]).push([s,(arguments[2]*m.d+m.f)/this.canvas.height])}return o.apply(this,arguments)}})()"
# a gomb forrása (a párbeszédablak nélkül), aztán egy film: minden lépés közepe és átmenete, a két szélső kép; az összes felirat; hány képpont különbözik a háttértől
GRAB = """async()=>{const b=[...document.querySelectorAll('[data-k="clip"],[data-iso-clip],.pl-clip')].find(x=>x.offsetParent);let src=null;
  b.click();for(let i=0;i<200&&!document.querySelector('.gfv canvas');i++)await new Promise(r=>setTimeout(r,25));
  const close=document.querySelector('.gfv [data-act="close"]');if(!close)return false;close.click();const o=GFVideo.open;GFVideo.open=(s)=>{src=s};b.click();for(let i=0;i<100&&!src;i++)await new Promise(r=>setTimeout(r,20));GFVideo.open=o;window.SRC=src;return !!src}"""
FILM = """([shape,lang])=>{window.__txt.clear();window.__pos=[];window.__spy=true;const f=GFVideo.film(SRC,{shape,lang}),n=f.stage.shots.length,g=f.canvas.getContext('2d'),A=f.stage.area,ink=[];let was=-1;
  for(let i=0;i<f.frames;i++){const p=f.plan.at(i);if(p.k!==was){was=p.k;if(lang==='hu')for(const q of [0,0.25,0.6])f.draw(Math.min(f.frames-1,i+Math.round(q*f.fps)));const j=i+Math.round((p.k>n?3:1.6)*f.fps);f.draw(Math.min(f.frames-1,j));
    if(p.k<=n){const k=f.canvas.width/(shape==='portrait'?540:1280),d=g.getImageData(Math.round(A.x*k),Math.round(A.y*k),Math.round(A.w*k),Math.round(A.h*k)).data,s=new Set();for(let q=0;q<d.length;q+=404)s.add((d[q]>>4)*256+(d[q+1]>>4)*16+(d[q+2]>>4));ink.push(s.size)}}}
  window.__spy=false;const r={n,ink,sec:f.seconds,story:f.story,shots:f.stage.shots.map(s=>[s.title,s.text]),txt:[...window.__txt],pos:window.__pos,still:f.still};f.close();return r}"""


class Case:
    def __init__(self, name):
        self.name, self.out, self.fails, self.errors = name, [], 0, []

    def ok(self, good, text):
        self.out.append(("  OK   " if good else "  HIBA ") + self.name + ": " + text)
        self.fails += 0 if good else 1

    def page(self, browser, url, width=1280, height=900, **ctx):
        page = browser.new_context(viewport={"width": width, "height": height}, accept_downloads=True, **ctx).new_page()
        page.on("pageerror", lambda e: self.errors.append(str(e)))
        page.on("console", lambda m: self.errors.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
        page.add_init_script(SPY)
        page.goto(BASE + url, wait_until="load")
        return page


def sound(film, lang):
    """Mi a baj a filmmel? Üres lista: semmi."""
    T, bad = [t for t in film["txt"] if "Szőke Sándor" not in t], []
    joined = " | ".join(T)
    if not (3 <= film["n"] <= 12 and 15 <= film["sec"] <= 34):
        bad.append("%d lépés, %.1f mp" % (film["n"], film["sec"]))
    if re.search(r"undefined|NaN|null|\[object|€", joined):
        bad.append("hibás szöveg: " + re.search(r".{0,30}(undefined|NaN|null|\[object|€).{0,30}", joined).group(0))
    if "EuroPhase" not in T or not any("europhase.eu" in t for t in T):
        bad.append("nincs rajta a márkanév vagy a cím")
    if not film["story"].get("source") or not film["story"].get("hook") or not film["story"].get("title"):
        bad.append("hiányzik a forrás, a kérdés vagy a cím")
    if any(not t for t, _ in film["shots"]):
        bad.append("lépés cím nélkül")
    if re.search(r"van most|legutóbbi|there now|latest", " ".join([film["story"]["source"], film["story"]["sub"]] + [t for t, _ in film["shots"]])):
        bad.append("friss adatra utal, pedig a videón nincs")
    if lang == "en" and re.search("[őűŐŰ]", joined):
        bad.append("magyar szó az angol videón: " + next(t for t in T if re.search("[őűŐŰ]", t)))
    pos = film["pos"]
    low = max(y for t, y in pos if len(t) > 12 and t in film["story"]["source"] or "Szőke Sándor" in t)      # a rajz saját, levágott feliratai nem számítanak
    end = pos[max(i for i, x in enumerate(pos) if x[0] == "europhase.eu"):]       # a záró kép alja: cím, forrás, készítő
    rows, by = [y for t, y in end if t in film["story"]["source"]], [y for t, y in end if "Szőke Sándor" in t]
    if low > 0.993 or not rows or not by or by[0] - rows[-1] < 0.015 or "".join(t for t, _ in end if t in film["story"]["source"]).replace(" ", "") != film["story"]["source"].replace(" ", ""):
        bad.append("a forrás nem fér ki (alja %.3f, a záró képen %d sor)" % (low, len(rows)))
    if min(film["ink"]) < 6:
        bad.append("üres kép a(z) %d. jelenetben" % film["ink"].index(min(film["ink"])))
    return bad


def every(c, browser, techs):
    """Minden technológia minden nézete."""
    page = c.page(browser, "technologia.html?t=%s&lang=hu" % techs[0])
    for t in techs:
        if t != techs[0]:
            page.goto(BASE + "technologia.html?t=%s&lang=hu" % t, wait_until="load")
        page.wait_for_selector('button[data-view="tour"]')
        views, bad, count = [v for v in ("tour", "iso", "elec") if page.locator('button[data-view="%s"]' % v).count()], [], 0
        for v in views:
            page.click('button[data-view="%s"]' % v)
            try:
                page.wait_for_selector(CLIP, timeout=8000)
            except Exception:
                bad.append(v + ": nincs Videó mentése gomb")
                continue
            if not page.evaluate(GRAB):
                bad.append(v + ": a gomb nem ad forrást")
                continue
            for shape, lang in (("portrait", "hu"), ("landscape", "en")):
                bad += ["%s/%s: %s" % (v, lang, b) for b in sound(page.evaluate(FILM, [shape, lang]), lang)]
                count += 1
        c.ok(not bad and views[:2] == ["tour", "iso"] and page.evaluate("document.documentElement.lang") == "hu", "%s: %d film%s" % (t, count, "" if not bad else " – " + "; ".join(bad[:4])))
    page.context.close()


def save(c, browser):
    """Egy rajz végig: gomb, ablak, MP4, letöltés; az oldal rajza közben érintetlen."""
    page = c.page(browser, "technologia.html?t=nuclear&lang=hu")
    page.click('button[data-view="schematic"]')
    page.wait_for_selector(CLIP)
    c.ok(not page.evaluate("[...document.scripts].some(s=>/gfvideo|gfdrawfilm/.test(s.src))"), "a videókészítő gombnyomásig nem töltődik le")
    state = "()=>{const s=[...document.querySelectorAll('svg')].filter(x=>x.getBoundingClientRect().width>300);return [document.querySelectorAll('svg').length,s.map(x=>x.querySelectorAll('*').length+'/'+x.getAttribute('viewBox'))]}"
    before = page.evaluate(state)
    page.locator(CLIP).first.click()
    page.wait_for_selector(".gfv-pv canvas")
    text = page.input_value("#gfvTxt")
    c.ok("atomerőmű" in text.lower() and "technologia.html?t=nuclear" in text and "szemléltető" in text.lower() and "Adatforrás: Forrás" not in text and "undefined" not in text, "posztszöveg: a technológia, a hivatkozás, és hogy szemléltető rajz")
    page.click('.gfv [data-act="make"]')
    page.wait_for_selector(".gfv-pv video", timeout=180000)
    with page.expect_download() as d:
        page.click('.gfv [data-act="get"]')
    data = Path(d.value.path()).read_bytes()
    page.wait_for_function("document.querySelector('.gfv video').readyState>=1")
    info = page.evaluate("()=>{const v=document.querySelector('.gfv video');return [v.videoWidth,v.videoHeight,v.duration]}")
    c.ok(data[4:8] == b"ftyp" and d.value.suggested_filename.endswith(".mp4") and info[:2] == [1080, 1350] and 15 <= info[2] <= 34 and 5e5 < len(data) < 3e7, "lejátszható MP4: %s, %.1f mp, %.1f MB" % (d.value.suggested_filename, info[2], len(data) / 1e6))
    page.keyboard.press("Escape")
    # a 3D és a villamos film végig kódolható: a tartalék felvétel kikapcsolva, hogy ne fedje el, ha a kódolás közben hiba van
    for view in ("iso", "elec"):
        page.click('button[data-view="%s"]' % view)
        page.wait_for_selector(CLIP)
        r = page.evaluate("async()=>{const ok=await (" + GRAB + ")(),keep=window.MediaRecorder;if(!ok)return ['nincs forrás'];window.MediaRecorder=undefined;try{const V=await GFVideo.render(SRC,{shape:'portrait',lang:'hu',fps:5}),v=document.createElement('video');v.muted=true;v.src=URL.createObjectURL(V.blob);await new Promise((r,j)=>{v.onloadeddata=r;v.onerror=j});return [V.ext,v.videoWidth,v.duration]}catch(e){return [String(e)]}finally{window.MediaRecorder=keep}}")
        c.ok(r[0] == "mp4" and r[1] == 1080 and 15 <= r[2] <= 34, "%s: a teljes film kódolható: %s" % (view, r))
    page.click('button[data-view="schematic"]')
    page.wait_for_selector(CLIP)
    c.ok(page.evaluate(state) == before and page.evaluate("document.documentElement.lang") == "hu", "bezárás után az oldal rajza és nyelve a régi, rejtett rajz nem maradt")
    page.context.close()


def places(c, browser):
    """A gomb a rajzé, nem az oldalé: ott van minden helyen, ahol a rajz megjelenik, telefonon is elfér."""
    for url, view in (("technologia.html?t=nuclear&lang=hu", "schematic"), ("technologia.html?t=nuclear&lang=hu", "tour"), ("technologia.html?t=ccgt&lang=hu", "iso"), ("technologia.html?t=sub&lang=en", "iso"), ("technologia.html?t=phs&lang=hu", "elec")):
        page = c.page(browser, url, width=390, height=844, is_mobile=True, has_touch=True)
        page.click('button[data-view="%s"]' % view)
        page.wait_for_selector(CLIP)
        b = page.locator(CLIP).first
        box = b.bounding_box()
        c.ok(page.locator(CLIP).count() == 1 and b.inner_text() == ("Save video" if "en" in url.split("lang=")[1] else "Videó mentése") and box["x"] >= 0 and box["x"] + box["width"] <= 390 and box["height"] >= 32 and page.evaluate("document.documentElement.scrollWidth<=innerWidth"), "telefonon: %s, %s" % (url.split("=")[1].split("&")[0], view))
        page.context.close()
    page = c.page(browser, "forgotomeg.html?demo&lang=hu")
    page.wait_for_selector(CLIP)
    c.ok(page.evaluate(GRAB) and not sound(page.evaluate(FILM, ["portrait", "hu"]), "hu"), "a rendszer-tehetetlenség rajza is menthető")
    page.context.close()
    page = c.page(browser, "technologia.html?t=nuclear&lang=hu", reduced_motion="reduce")
    page.click('button[data-view="tour"]')
    page.wait_for_selector(CLIP)
    page.locator(CLIP).first.click()
    page.wait_for_selector(".gfv-pv canvas")
    c.ok("áll" in page.inner_text(".gfv"), "kikapcsolt mozgásnál az ablak megmondja, hogy a rajz a videón is áll")
    page.context.close()


def run(job):
    c, case, args = Case(job[0]), job[1], job[2:]
    with sync_playwright() as p:
        browser = p.chromium.launch()
        try:
            case(c, browser, *args)
            c.ok(not c.errors, "nincs hiba a konzolon" + ("" if not c.errors else ": " + "; ".join(c.errors[:3])))
        except Exception as e:                                                # a többi eset akkor is lefut
            c.ok(False, "váratlan hiba: " + str(e).split("\n")[0])
        finally:
            browser.close()
    return c


with sync_playwright() as p:                                                  # a technológiák az oldal saját listájából, így az új is bekerül
    b = p.chromium.launch()
    pg = b.new_page()
    pg.goto(BASE + "technologia.html?lang=hu", wait_until="load")
    TECHS = pg.evaluate("[...new Set(GFTech.TECHS.map(x=>x.id))]")
    b.close()
jobs = [("mentés", save), ("helyek", places)] + [("rajzok %d" % (i + 1), every, TECHS[i::6]) for i in range(6)]
with ThreadPoolExecutor(4) as pool:
    done = list(pool.map(run, jobs))
for c in done:
    print("\n".join(c.out))
bad = sum(c.fails for c in done)
if len(TECHS) < 33:
    bad += 1
    print("  HIBA csak %d technológia" % len(TECHS))
print("Rajzok videója: %d technológia, %d ellenőrzés, %d hiba" % (len(TECHS), sum(len(c.out) for c in done), bad))
sys.exit(1 if bad else 0)
