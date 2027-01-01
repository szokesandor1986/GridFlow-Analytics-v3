"""Videó mentése (E68) valódi böngészőben, demó adattal: az „egy nap mozgásban” jelenetek (európai, magyar) gombja, ablaka, a kész MP4,
a képre írt szövegek, a hiányok jelölése, a tartalék felvétel, a megszakítás, és hogy az oldalon látható jelenet közben sem változik.
Futtatás:  python -I tests/test_video_browser.py   (kb. fél perc, négy szálon)"""
import http.server
import json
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
# a képre írt szövegek gyűjtése (csak a videó vásznáról)
SPY = "(()=>{const o=CanvasRenderingContext2D.prototype.fillText;window.__txt=new Set();CanvasRenderingContext2D.prototype.fillText=function(s){if(window.__spy&&!this.canvas.isConnected)window.__txt.add(s);return o.apply(this,arguments)}})()"


class Case:
    def __init__(self, browser, name):
        self.browser, self.name, self.out, self.fails, self.errors = browser, name, [], 0, []

    def ok(self, good, text):
        self.out.append(("  OK   " if good else "  HIBA ") + self.name + ": " + text)
        self.fails += 0 if good else 1

    def page(self, url, sel, width=1280, height=900, init=None, routes=None, **ctx):
        context = self.browser.new_context(viewport={"width": width, "height": height}, accept_downloads=True, **ctx)
        page = context.new_page()
        page.on("pageerror", lambda e: self.errors.append(str(e)))
        page.on("console", lambda m: self.errors.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
        page.add_init_script(SPY + ";" + (init or ""))
        for pattern, handler in (routes or {}).items():
            page.route(pattern, handler)
        page.goto(BASE + url, wait_until="load")
        page.wait_for_function("s=>{const h=document.querySelector(s);if(h&&!h.scene)h.scrollIntoView({block:'center'});return h&&h.scene}", arg=sel, timeout=40000)
        page.evaluate("s=>{window.S=document.querySelector(s).scene}", sel)
        return page


def europe(c):
    page = c.page("index.html?demo&lang=hu", "#euScene")
    c.ok(page.locator(".sc-video").count() == 1 and page.inner_text("#euScene .sc-video") == "Videó mentése", "a gomb a jeleneté; az időjárási és a hálózati térképen nincs")
    c.ok(not page.evaluate("[...document.scripts].some(s=>/gfvideo/.test(s.src))"), "a videókészítő gombnyomásig nem töltődik le")
    page.evaluate("()=>{S.userPaused=false;S.setPlaying(true)}")
    page.click("#euScene .sc-video")
    page.wait_for_selector(".gfv-pv canvas")
    size = "()=>{const c=document.querySelector('.gfv-pv canvas');return [c.width,c.height]}"
    c.ok(page.evaluate(size) == [1080, 1350] and page.is_checked('.gfv [value="portrait"]') and page.is_checked('.gfv [value="hu"]'), "alapból álló 4:5 kép, az oldal nyelvén, azonnali nyitóképpel")
    c.ok(page.evaluate("[S.playing,document.querySelector('.gfv').contains(document.activeElement)]") == [False, True], "közben az oldal jelenete áll, a fókusz az ablakban van")
    text = page.input_value("#gfvTxt")
    c.ok("Honnan jött Európa villamos energiája" in text and "ENTSO-E Transparency Platform" in text and "#nap" in text and "demo" not in text and "budapesti idő" in text, "posztszöveg: kérdés, időszak, forrás, hivatkozás")
    page.check('.gfv [value="landscape"]')
    page.check('.gfv [value="en"]')
    c.ok(page.evaluate(size) == [1920, 1080] and "Where did Europe" in page.input_value("#gfvTxt") and page.get_attribute('.gfv [data-act="li"]', "href").startswith("https://www.linkedin.com/"), "fekvő 16:9 és angol változat; a posztszöveg is vált")
    c.ok(page.evaluate("[GFScene.lang||null,document.documentElement.lang]") == [None, "hu"] and "Videó mentése" in page.inner_text(".gfv h2"), "az oldal nyelve közben magyar marad")
    page.check('.gfv [value="portrait"]')
    page.check('.gfv [value="hu"]')
    page.click('.gfv [data-act="make"]')
    c.ok(page.is_visible(".gfv progress") and page.is_visible('.gfv [data-act="stop"]'), "készülés közben haladásjelző és Mégse gomb")
    page.click('.gfv [data-act="stop"]')
    page.wait_for_function("document.querySelector('.gfv .gfsh-note').textContent==='Megszakítva.'")
    c.ok(page.is_visible('.gfv [data-act="make"]') and not page.is_visible(".gfv progress"), "megszakítható, utána újraindítható")
    page.click('.gfv [data-act="make"]')
    page.wait_for_selector(".gfv-pv video", timeout=120000)
    with page.expect_download() as d:
        page.click('.gfv [data-act="get"]')
    data = Path(d.value.path()).read_bytes()
    c.ok(re.fullmatch(r"europhase-europa-egy-nap-4x5-hu-\d{4}-\d\d-\d\d\.mp4", d.value.suggested_filename) is not None and data[4:8] == b"ftyp" and 1e6 < len(data) < 2e7, "letölthető MP4: %s, %.1f MB" % (d.value.suggested_filename, len(data) / 1e6))
    page.wait_for_function("document.querySelector('.gfv video').readyState>=1")
    info = page.evaluate("()=>{const v=document.querySelector('.gfv video');return [v.videoWidth,v.videoHeight,v.duration,v.muted]}")
    c.ok(info[:2] == [1080, 1350] and 15 <= info[2] <= 25 and info[3], "a kész videó lejátszható: %s × %s, %.1f mp" % tuple(info[:3]))
    page.keyboard.press("Escape")
    c.ok(page.evaluate("[!document.querySelector('.gfv'),document.activeElement.className,S.playing]") == [True, "sc-video", True], "Esc: bezár, a fókusz visszakerül, és a jelenet folytatódik")
    page.context.close()


def picture(c):
    """A kódolt kép ugyanaz, mint a rajzolt; a szövegek teljesek; az oldal jelenete érintetlen."""
    def gap(route):                                                           # a forrás a német naptermelést nappal is 0-nak közli
        body = json.loads((ROOT / "demo-countries.json").read_text(encoding="utf-8"))
        g = body["zones"]["DE_LU"]["generation"]
        g["solar"] = [0] * len(g["solar"])
        route.fulfill(status=200, content_type="application/json", body=json.dumps(body))
    page = c.page("index.html?demo&lang=hu", "#euScene", routes={"**/demo-countries.json*": gap})
    page.add_script_tag(url=BASE + "assets/gfvideo.js")
    r = page.evaluate("""async()=>{
      S.userPaused=true;S.setPlaying(false);const before=[S.t,S.anim,S.canvas.toDataURL(),S.host.querySelector('.sc-clock').textContent];window.__spy=true;
      const o={shape:'portrait',lang:'hu',fps:6},V=await GFVideo.render(S,o),f=GFVideo.film(S,o);window.__spy=false;
      const v=document.createElement('video');v.muted=true;v.src=URL.createObjectURL(V.blob);await new Promise((r,j)=>{v.onloadeddata=r;v.onerror=j});
      const at=Math.round(f.frames*0.45);v.currentTime=(at+0.5)/f.fps;await new Promise(r=>{v.onseeked=r});f.draw(at);
      const px=(s)=>{const c=document.createElement('canvas');c.width=54;c.height=68;const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(s,0,0,54,68);return g.getImageData(0,0,54,68).data},a=px(v),b=px(f.canvas);let d=0;for(let i=0;i<a.length;i++)d+=Math.abs(a[i]-b[i]);
      const after=[S.t,S.anim,S.canvas.toDataURL(),S.host.querySelector('.sc-clock').textContent];
      return {ext:V.ext,diff:d/a.length,same:JSON.stringify(before)===JSON.stringify(after),txt:[...window.__txt],story:f.story.foot,stars:f.story.stars,lang:GFScene.lang||null,hours:S.frames.map(x=>GFScene.kit.clock(Date.parse(x.ts))),top:GFVideo.peak(S.frames,x=>x.load).v,sun:GFVideo.peak(S.frames,x=>x.gen.solar).v}}""")
    T = r["txt"]
    joined = " | ".join(T)
    c.ok(r["ext"] == "mp4" and r["diff"] < 6, "a visszajátszott képkocka megegyezik a rajzolttal (átlagos eltérés %.1f / 255)" % r["diff"])
    c.ok(r["same"] and r["lang"] is None, "az oldalon látható jelenet órája, állása és képe nem változott")
    c.ok(set(r["hours"]) <= set(T), "mind a 24 óra szerepel a képen")
    c.ok("EuroPhase" in T and any("ENTSO-E Transparency Platform" in t for t in T) and any("europhase.eu" in t for t in T) and "szemléltető rajz" in joined and "közölt mérései" in joined, "márkanév, forrás, országszám és a „szemléltető rajz” jelzés a képen")
    c.ok("€" not in joined and "nincs adat" not in joined and "undefined" not in joined and "NaN" not in joined, "ár nincs a videón (a tőzsdei ár továbbadása nem tisztázott)")
    gw = lambda v: re.sub(r"\s", " ", page.evaluate("v=>GFEuropa.nf(v/1000,Math.abs(v)<9950?1:0,false)+' GW'", v))
    c.ok(gw(r["top"]) in [re.sub(r"\s", " ", t) for t in T] and "Legnagyobb fogyasztás" in joined, "záró kép: a legnagyobb fogyasztás a nyers sorból: " + gw(r["top"]))
    c.ok("solar" in r["stars"] and "Nap*" in T and "Legtöbb napenergia*" in T and "Németország" in r["story"] and r["story"] in T, "a hiányzó német naptermelés a képen is jelölve van: " + r["story"])
    page.context.close()


def hungary(c):
    page = c.page("magyarorszag.html?demo&lang=hu", "#nowMotion", width=390, height=844, is_mobile=True, has_touch=True, device_scale_factor=2)
    page.click("#nowMotion .sc-video")
    page.wait_for_selector(".gfv-pv canvas")
    box = page.evaluate("()=>{const f=document.querySelector('.gfsh').getBoundingClientRect(),p=document.querySelector('.gfv-pv canvas').getBoundingClientRect();return [document.documentElement.scrollWidth<=innerWidth,f.left>=0&&f.right<=innerWidth,Math.abs(p.width/p.height-0.8)<0.01,[...document.querySelectorAll('.gfv button,.gfv a,.gfv label')].filter(e=>e.offsetParent&&e.classList.length&&!e.classList.contains('gfsh-tl')).every(e=>e.getBoundingClientRect().height>=36)]}")
    c.ok(all(box), "telefonon is elfér, az előnézet arányos, a gombok elég nagyok")
    c.ok("magyar villamos energia" in page.input_value("#gfvTxt"), "a magyar jelenet saját szöveget kap")
    r = page.evaluate("""()=>{window.__txt.clear();window.__spy=true;for(const shape of ['portrait','landscape'])for(const lang of ['hu','en']){const f=GFVideo.film(S,{shape,lang});for(const i of [0,200,400,f.frames-1])f.draw(i)}window.__spy=false;return [[...window.__txt],S.frames.map(f=>f.load)]}""")
    joined = " | ".join(r[0])
    c.ok("Legnagyobb fogyasztás" in joined and "Highest demand" in joined and "Magyarország egy nap mozgásban" in joined and "Hungary: a day in motion" in joined and "€" not in joined and "NaN" not in joined, "mindkét nyelven és alakban kirajzolódik, ár nélkül")
    c.ok("nettó import" not in joined and "Import | –" in joined, "a mintaadatban nincs import: a képen „–”, a záró képen nincs ilyen sor (nem 0)")
    c.ok("Honnan jött a magyar villamos energia egy nap alatt?" in r[0], "a nyitókérdés széles betűvel is kifér (fekvő képen egy sorban)")
    r = page.evaluate("""()=>{window.__txt.clear();window.__spy=true;S.frames.forEach((f,i)=>{f.net=i*100-500});const f=GFVideo.film(S,{shape:'portrait',lang:'hu'});f.draw(f.frames-1);window.__spy=false;return [...window.__txt]}""")
    c.ok("Legnagyobb nettó import" in r and "1800 MW" in r, "import adattal a legnagyobb nettó import is szerepel")
    page.keyboard.press("Escape")
    page.context.close()


def flows(c):
    """Az áramlási térkép 24 órája (E70): csak az Áramlás rétegen, teljes sorú határokkal; a hiányos határ meg van nevezve."""
    page = c.page("index.html?demo&lang=hu&r=flow", "#euScene")
    page.wait_for_selector(".eu-opt .eu-clip")
    c.ok(page.inner_text(".eu-clip") == "Videó mentése" and not page.evaluate("[...document.scripts].some(s=>/gfflowfilm|gfvideo/.test(s.src))"), "a gomb az Áramlás rétegen ott van, a videókészítő gombnyomásig nem töltődik le")
    page.evaluate("()=>{const r=document.querySelector('#euPlay input');r.value=+r.value-3;r.dispatchEvent(new Event('input',{bubbles:true}))}")
    c.ok(page.locator(".eu-clip").count() == 1, "másik órára állítva is egy gomb van")
    page.click(".eu-clip")
    page.wait_for_selector(".gfv-pv canvas")
    text = page.input_value("#gfvTxt")
    c.ok("Merre folyt Európa villamos energiája" in text and "ENTSO-E Transparency Platform" in text and "r=flow" in text and "budapesti idő" in text, "posztszöveg: kérdés, időszak, forrás, hivatkozás a rétegre")
    page.click('.gfv [data-act="close"]')
    c.ok(page.evaluate("document.activeElement.className") == "eu-clip" and page.evaluate("[...document.scripts].filter(s=>/gfscene/.test(s.src)).length") == 1, "bezárás után a fókusz a gombon; a közös készlet egyszer töltődik be")
    r = page.evaluate("""async()=>{let s;const o=GFVideo.open;GFVideo.open=x=>{s=x};document.querySelector('.eu-clip').click();await new Promise(r=>setTimeout(r,300));GFVideo.open=o;window.SRC=s;window.__txt.clear();window.__spy=true;const H={};
      for(const [shape,lang] of [['portrait','hu'],['landscape','en']]){const f=GFVideo.film(s,{shape,lang});for(let i=0;i<f.frames;i+=7)f.draw(i);f.draw(f.frames-1);H[lang]={story:{...f.story,value:f.story.value(12345),facts:f.story.facts.map(x=>[x[0],x[1](s.frames[5]),x[3]||''])},txt:[...window.__txt]};window.__txt.clear()}window.__spy=false;
      const V=await GFVideo.render(s,{shape:'portrait',lang:'hu',fps:6}),v=document.createElement('video');v.muted=true;v.src=URL.createObjectURL(V.blob);await new Promise((r,j)=>{v.onloadeddata=r;v.onerror=j});
      return {H,ext:V.ext,size:[v.videoWidth,v.videoHeight,v.duration],frames:s.frames.map(f=>({ts:f.ts,sum:f.gen.flow,mw:f.mw})),pairs:s.day.pairs.map(p=>p.key),left:s.day.left,lang:document.documentElement.lang}}""")
    hu, en = r["H"]["hu"], r["H"]["en"]
    joined, jen = " | ".join(hu["txt"]), " | ".join(t for t in en["txt"] if "Szőke Sándor" not in t)
    c.ok(r["ext"] == "mp4" and r["size"][:2] == [1080, 1350] and 15 <= r["size"][2] <= 25, "kész MP4, %.1f mp" % r["size"][2])
    c.ok(all("%02d:00" % h in hu["txt"] for h in range(24)) and "többet ad, mint kap" in hu["txt"] and "sends out more" in en["txt"] and "Largest flows in this hour" in en["txt"], "mind a 24 óra, a jelmagyarázat, fekvő képen az óra legnagyobb áramlásai")
    c.ok(not re.search("undefined|NaN|null|€", joined + jen) and not re.search("[őűŐŰ]", jen) and r["lang"] == "hu", "nincs ár, hibás szöveg vagy magyar szó az angol videón")
    # a nyers fájlból, a programtól függetlenül: a teljes sorú határok óránkénti összege
    for f in r["frames"]:
        f["sum2"] = sum(abs(v) for v in f["mw"].values())
    c.ok(len(r["frames"]) == 24 and all(abs(f["sum"] - f["sum2"]) < 0.5 and len(f["mw"]) == len(r["pairs"]) for f in r["frames"]) and "%d határ" % len(r["pairs"]) in joined, "az összes áramlás a látható %d határ összege, mindegyik mind a 24 órában" % len(r["pairs"]))
    model = page.evaluate("async()=>{const g=f=>fetch(GF.at(f)).then(r=>r.json()),[C,E,X]=await Promise.all(['demo-countries.json','demo-europe.json','demo-engineer.json'].map(g));const m=GFEuropa.model(C,E,X);return {ts:m.ts,flows:m.flows.map(p=>({key:p.key,mw:p.mw}))}}")
    at = [model["ts"].index(f["ts"]) for f in r["frames"]]
    c.ok(at == list(range(at[0], at[0] + 24)) and all(f["mw"][p["key"]] == p["mw"][i] for p in model["flows"] if p["key"] in r["pairs"] for f, i in zip(r["frames"], at)) and all(any(p["mw"][i] is None for i in at) for p in model["flows"] if p["key"] not in r["pairs"]), "24 egymást követő óra, az oldal térképének értékeivel; csak hiányos határ marad ki")
    page.click('#euSeg [data-layer="co2"]')
    page.wait_for_timeout(300)
    c.ok(not page.locator(".eu-clip:visible").count(), "más rétegen nincs ilyen gomb")
    page.context.close()
    # egy nagy határ egyetlen hiányzó órája; és ha csak pár óra adat van
    page = c.page("index.html?demo&lang=hu&r=flow", "#euScene")
    page.wait_for_selector(".eu-clip")
    page.add_script_tag(url=BASE + "assets/gfflowfilm.js")
    g = page.evaluate("""async()=>{const g=f=>fetch(GF.at(f)).then(r=>r.json()),[C,E,X]=await Promise.all(['demo-countries.json','demo-europe.json','demo-engineer.json'].map(g));const m=GFEuropa.model(C,E,X),A=GFFlowFilm.source(GFEuropa,m),p=A.day.pairs[0],q=m.flows.find(x=>x.key===p.key);
      q.mw=q.mw.slice();q.mw[A.day.to-10]=null;const B=GFFlowFilm.source(GFEuropa,m);m.flows.forEach(f=>{f.mw=f.mw.map((v,i)=>i<A.day.to-5?null:v)});return {a:A.day.pairs.length,b:B.day.pairs.length,foot:B.story().foot,named:B.day.left.some(x=>x.join('-')===p.key),none:GFFlowFilm.source(GFEuropa,m)}}""")
    c.ok(g["b"] == g["a"] - 1 and g["named"] and "Hiányos adat miatt kimaradt" in g["foot"] and g["none"] is None, "egyetlen hiányzó óra: a határ kimarad és meg van nevezve, nem 0; 24 óránál kevesebből nincs videó")
    page.evaluate("()=>{Object.defineProperty(window,'GFFlowFilm',{get:()=>({source:()=>null}),set(){}})}")
    page.click(".eu-clip")
    page.wait_for_function("/nincs elég adat/.test(document.querySelector('.eu-clip').textContent)")
    c.ok(page.is_enabled(".eu-clip") and not page.locator(".gfv").count(), "adat nélkül a gomb ezt írja ki, üres ablak nem nyílik")
    page.context.close()


def fallback(c):
    page = c.page("index.html?demo&lang=en", "#euScene", init="delete window.VideoEncoder", reduced_motion="reduce")
    c.ok(page.is_visible("#euScene .sc-video") and not page.is_visible("#euScene .sc-play") and page.inner_text("#euScene .sc-video") == "Save video", "kikapcsolt mozgásnál is menthető (angolul)")
    page.add_script_tag(url=BASE + "assets/gfvideo.js")
    r = page.evaluate("""async()=>{let n=0;const V=await GFVideo.render(S,{shape:'portrait',lang:'en',progress:(p)=>{n=p}});const v=document.createElement('video');v.src=URL.createObjectURL(V.blob);await new Promise((r,j)=>{v.onloadeddata=r;v.onerror=j});return [V.ext,V.blob.size,v.videoWidth,v.videoHeight,n]}""")
    c.ok(r[0] in ("mp4", "webm") and r[1] > 2e5 and r[2:4] == [1080, 1350] and r[4] == 1, "képkockánkénti kódoló nélkül valós idejű felvétel készül: %s, %.1f MB" % (r[0], r[1] / 1e6))
    page.context.close()
    page = c.page("index.html?demo&lang=hu", "#euScene", init="delete window.VideoEncoder;delete window.MediaRecorder")
    c.ok(not page.is_visible("#euScene .sc-video"), "ha a böngésző egyáltalán nem tud videót készíteni, nincs gomb")
    page.context.close()
    page = c.page("index.html?demo&lang=hu", "#euScene", routes={"**/gfvideo.js": lambda route: route.abort()})
    page.click("#euScene .sc-video")
    page.wait_for_function("/próbáld újra/.test(document.querySelector('#euScene .sc-video').textContent)")
    c.ok(page.is_enabled("#euScene .sc-video"), "ha a videókészítő nem tölthető be, a gomb megmondja, és újra nyomható")
    page.context.close()


def run(case):
    with sync_playwright() as p:
        browser = p.chromium.launch()
        c = Case(browser, case.__name__)
        try:
            case(c)
            c.ok(not c.errors, "nincs hiba a konzolon" + ("" if not c.errors else ": " + "; ".join(c.errors[:3])))
        except Exception as e:                                                # a többi eset akkor is lefut
            c.ok(False, "váratlan hiba: " + str(e).split("\n")[0])
        finally:
            browser.close()
    return c


with ThreadPoolExecutor(4) as pool:
    done = list(pool.map(run, (europe, picture, hungary, flows, fallback)))
for c in done:
    print("\n".join(c.out))
bad = sum(c.fails for c in done)
print("Videó mentése: %d ellenőrzés, %d hiba" % (sum(len(c.out) for c in done), bad))
sys.exit(1 if bad else 0)
