"""Főoldal (E09) valódi böngészőben, demó adattal: élő Európa-térkép, rétegváltó (erőművek, hálózat, áramlás, ár, termelés, CO₂), visszajátszás, keresés, fő számok, megállapítások, kártyák.
Az elvárt számokat ugyanabból az adatfájlból, a felülettől függetlenül számolja ki (GFEuropa.model), és azt is nézi, mi látszik hiányzó adatnál.
Futtatás:  python -I tests/test_fooldal_browser.py   (kb. fél perc, négy szálon)"""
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


def serve(body):
    return lambda route: route.fulfill(status=200, content_type="application/json", body=body)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = "http://127.0.0.1:%d/index.html?demo" % server.server_address[1]
# az elvárt értékek a nyers fájlokból
MODEL = """async()=>{const g=f=>fetch(GF.at(f)).then(r=>r.ok?r.json():null),G=GFEuropa,m=G.model(...await Promise.all(['demo-countries.json','demo-europe.json','demo-engineer.json'].map(g)));
  const Z=G.COUNTRIES.filter(z=>G.co2(m,z,m.now)!=null&&G.made(m,z,m.now)>0),W=Z.reduce((s,z)=>s+G.made(m,z,m.now),0),avg=Math.round(Z.reduce((s,z)=>s+G.co2(m,z,m.now)*G.made(m,z,m.now),0)/W),hg=G.gen(m,'HU',m.now)/1000;const i=m.now,T=G.totals(m,i),P=G.extremes(m,i);return {avg,hugen:+hg.toFixed(hg<9.95?1:0),gen:T.gen,share:T.share,n:T.n,hi:P&&P.hi.v,lo:P&&P.lo.v,hu:G.share(m,'HU',i),price:Object.keys(GFEuMap.shapes).filter(z=>G.of(G.price,m,z,i)!=null).length,
  fl:G.flows(m,i).filter(f=>f.mw>=50&&GFEuMap.links[f.key]).map(f=>f.from+'>'+f.to).sort(),hours:m.to-m.from,first:G.clock(m.ts[m.from]),fhours:m.to-m.flowFrom,ffirst:G.clock(m.ts[m.flowFrom]),mw:Object.fromEntries(G.flows(m,i).map(f=>[f.from+'>'+f.to,f.mw])),last:G.clock(m.ts[m.to]),
  net:Object.fromEntries(['HU','DE_LU','FR','AT','CH','PL'].map(z=>{const l=m.flows.filter(p=>p.a===z||p.b===z);return [z,l.some(p=>p.mw[i]==null)?null:l.reduce((s,p)=>s+(p.b===z?1:-1)*p.mw[i],0)]}))}}"""
# az áramlás vonalai képpontban: hossz, vastagság, a futó nyílhegyek egy lépésének ideje; kijelölésnél az osztály
ARROWS = """()=>{const o=document.querySelector('.eu-over'),k=o.getBoundingClientRect().width/o.viewBox.baseVal.width;return [...document.querySelectorAll('#euFl [data-f]')].map(g=>{
  const t=g.querySelector('.eu-tr:not(.b)');return {f:g.getAttribute('data-f'),len:parseFloat(t.getAttribute('d').split('H')[1])*k,w:parseFloat(t.style.strokeWidth)*k,dur:parseFloat(g.querySelector('.eu-ch').style.getPropertyValue('--dur')),c:g.getAttribute('class')}})}"""
# feliratok: tényleges képpontméret és egymásra csúszás; a lap hossza és szélessége
LAYOUT = """()=>{const b=document.querySelector('.eu-over'),k=b.getBoundingClientRect().width/b.viewBox.baseVal.width,l=[...document.querySelectorAll('.eu-lab')],r=l.map(e=>e.getBBox());let hit=[];
  for(let i=0;i<r.length;i++)for(let j=0;j<i;j++)if(r[i].x+1<r[j].x+r[j].width&&r[j].x+1<r[i].x+r[i].width&&r[i].y+r[i].height*.3<r[j].y+r[j].height*.75&&r[j].y+r[j].height*.3<r[i].y+r[i].height*.75)hit.push(l[i].textContent+'/'+l[j].textContent);
  const clip=[...document.querySelectorAll('#europa-most dd,#europa-most dt,.eu-seg button,.eu-go .t,.eu-odd b')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.textContent);
  return {n:l.length,px:Math.min(...l.map(e=>parseFloat(e.style.fontSize)*k)),hit,clip,over:document.documentElement.scrollWidth-innerWidth,screens:document.documentElement.scrollHeight/innerHeight,zones:document.querySelectorAll('.eu-z[data-z]').length}}"""

# az európai nap jelenete: a kiírt fogyasztás és az adatfájlból újraszámolt összeg; a feliratok (a jelenet saját téglalapjai) egymáson vagy a képen kívül
SCENE = """()=>{const h=document.querySelector('#euScene'),s=h.scene,i=+h.querySelector('input').value,at=Date.parse(s.F.list[i].ts),m=s.m,k=m.ts.findIndex(t=>Date.parse(t)===at),b=s.boxes,hit=[];
  const want=s.F.load.set.reduce((a,z)=>a+(m.l[z]?[z]:GFEuropa.SPLIT[z].filter(p=>m.l[p])).reduce((x,p)=>x+m.l[p][k],0),0);
  b.forEach((x,i)=>b.slice(0,i).forEach(y=>{if(x[1]<y[3]&&y[1]<x[3]&&x[2]<y[4]&&y[2]<x[4])hit.push(x[0]+'/'+y[0])}));
  return {hours:s.F.list.length,n:s.F.load.set.length,load:+h.querySelector('.sc-load').textContent.match(/(\\d+) GW/)[1],want:Math.round(want/1000),hit,out:b.filter(x=>x[1]<0||x[3]>s.w).map(x=>x[0])}}"""


def moves(page):
    """Két pillanatfelvétel fél másodperc különbséggel: mozog-e a jelenet."""
    shot = "()=>{const c=document.querySelector('#euScene canvas');return c.toDataURL()}"
    a = page.evaluate(shot); page.wait_for_timeout(500)
    return a != page.evaluate(shot)


class Case:
    """Egy vizsgálat a saját böngészőjében; az eredmények sorban gyűlnek, hogy a szálak kiírása ne keveredjen."""

    def __init__(self, browser):
        self.browser, self.out, self.errors = browser, [], []

    def ok(self, cond, what):
        self.out.append((bool(cond), what))

    def page(self, query="", width=1440, height=900, theme="dark", ready=True, block=(), swap=None, **ctx):
        page = self.browser.new_context(viewport={"width": width, "height": height}, **ctx).new_page()
        page.on("pageerror", lambda e: self.errors.append(str(e)[:200]))
        page.add_init_script("try{localStorage.setItem('gf-theme','%s')}catch(e){}" % theme)
        for name in block:
            page.route("**/%s*" % name, lambda r: r.fulfill(status=404, body="nincs"))
        for name, body in (swap or {}).items():
            page.route("**/%s*" % name, serve(body))
        self.asked = []
        page.on("request", lambda r: self.asked.append(r.url.split("/")[-1].split("?")[0]))
        page.goto(BASE + query, wait_until="load")
        page.wait_for_selector("#euMap[data-ready]", timeout=10000)
        page.wait_for_timeout(300)
        return page


def number(text):
    """Az első szám a szövegből, magyar vagy angol írással."""
    m = re.search(r"[−-]?\d[\d\u00a0\u202f]*(?:[.,]\d+)?", text)
    return float(re.sub(r"[\u00a0\u202f]", "", m.group()).replace("−", "-").replace(",", ".")) if m else None


def euro(v):
    """Az ár kiírása: 10 €/MWh alatt egy tizedes, hogy a 0 és a 0,4 ne legyen ugyanaz."""
    return round(v, 1) if abs(v) < 9.95 else round(v)


def views(c):
    screens = {}
    for width, height, theme, lang in ((1440, 900, "dark", "hu"), (1440, 900, "light", "en"), (390, 844, "light", "hu"), (320, 700, "dark", "en")):
        page = c.page("&lang=" + lang, width, height, theme)
        page.wait_for_function("/\\d/.test(document.querySelector('.rs-f .v').textContent)", timeout=8000)   # a frekvencia külön fájlból jön
        tag, s, m = "%d px, %s, %s" % (width, theme, lang), page.evaluate(LAYOUT), page.evaluate(MODEL)
        for layer in ("grid", "flow", "price"):                                  # a feliratos rétegek; a végén újra az alapértelmezett
            page.click('#euSeg [data-layer="%s"]' % layer); page.wait_for_timeout(250); q = page.evaluate(LAYOUT)
            c.ok(q["over"] <= 0 and not q["clip"], "%s, %s réteg: nincs túlcsordulás, levágott felirat (%s px) %s" % (tag, layer, q["over"], q["clip"]))
            if layer != "grid":
                c.ok(q["n"] >= 5 and q["px"] >= 11 and not q["hit"], "%s, %s réteg: %d felirat, a legkisebb %.1f px, egyik sem takar másikat %s" % (tag, layer, q["n"], q["px"], q["hit"]))
        page.click('#euSeg [data-layer="plants"]'); page.wait_for_timeout(250)
        screens[width, lang] = s["screens"]
        big = lambda: page.locator("#euNums .eu-num dd").all_inner_texts(); panel = {}
        for layer in ("gen", "price"):                                          # a panel a réteghez igazodik (E83): a nap- és szélarány a Termelés, a legdrágább és a legolcsóbb zóna az Ár rétegen áll
            page.click('#euSeg [data-layer="%s"]' % layer); page.wait_for_timeout(250); panel[layer] = big() + page.locator("#euNums .pn-b li > b").all_inner_texts()
        page.click('#euSeg [data-layer="plants"]'); page.wait_for_timeout(250)
        nums = [page.inner_text('.rs-c[data-k="gen"] .v'), panel["gen"][0], panel["price"][0], panel["price"][3], page.inner_text(".rs-f .v")]      # a termelés és a frekvencia a rendszerállapot-sávban áll (E80)
        c.ok(s["zones"] == 50 and s["over"] <= 0, "%s: 50 árzóna a térképen, nincs vízszintes túlcsordulás (%s, %s px)" % (tag, s["zones"], s["over"]))
        c.ok(not s["clip"], "%s: egyetlen szám vagy cím sincs levágva %s" % (tag, s["clip"]))
        c.ok(len(nums) == 5 and number(nums[0]) == round(m["gen"] / 1000) and number(nums[1]) == round(m["share"]) and number(nums[2]) == euro(m["hi"]) and number(nums[3]) == euro(m["lo"]) and 49 < number(nums[4]) < 51,
             "%s: az öt fő szám az adatfájlból számolt érték (%s)" % (tag, [n.replace("\n", " ") for n in nums]))
        page.locator("#kulonos").scroll_into_view_if_needed(); page.wait_for_selector("#euOdd[data-ready]", timeout=10000)
        c.ok(page.locator("#euOdd li b").count() == 3 and all(len(t) > 20 for t in page.locator("#euOdd li > p:not(.od-k,.od-f)").all_inner_texts()) and page.locator("#euOdd li > p:not(.od-k,.od-f)").count() == 3, tag + ": három megállapítás, mindegyik indoklással")
        page.locator("#euScene").scroll_into_view_if_needed()     # Európa egy nap mozgásban (E39): betölt, mozog, a számai az adatfájlból jönnek
        page.wait_for_selector("#euScene[data-ready] canvas", timeout=10000); page.wait_for_timeout(500)
        d = page.evaluate(SCENE)
        c.ok(d["hours"] == 24 and d["load"] == d["want"] and d["load"] > 0, "%s: a jelenet 24 órát mutat, a kiírt fogyasztás az adatfájl összege (%s GW, %d ország)" % (tag, d["load"], d["n"]))
        c.ok(not d["hit"] and not d["out"], "%s: a jelenet feliratai nem takarják egymást, és nem lógnak ki %s" % (tag, d["hit"] or d["out"]))
        c.ok(moves(page), tag + ": a jelenet mozog")
        c.ok(page.eval_on_selector_all(".eu-go>a", "a=>a.map(x=>x.getAttribute('href').split('?')[0])") == ["orszagok.html", "elemzesek.html"] and all(len(x) > 60 for x in page.locator(".eu-go>a").all_inner_texts()), tag + ": két továbbvezető kártya, mindkettő tartalommal")
        # a főoldalon az erőművek csak a térkép rétegén látszanak (E43); működő erőmű és a nap technológiája nincs (E42)
        c.ok(page.locator("main :is(.tr, .pl, #euPlant, #euKinds, #euTech)").count() == 0 and page.eval_on_selector_all("#euSeg [data-layer]", "a=>a.map(x=>x.dataset.layer)") == ["plants", "grid", "flow", "price", "gen", "co2"] and page.locator('main > :not(#kerdesek):not(.tp) a:is([href*="eromuvek"], [href*="technologia"])').count() == 0 and page.locator("#kerdesek :is(svg.tr-svg, canvas.tr)").count() == 0, tag + ": a főoldalon az erőművek csak térképrétegként szerepelnek, működő erőmű nincs")
        text = page.locator("main").inner_text()
        c.ok(not re.search(r"\b(NaN|undefined|null)\b", text), tag + ": nincs NaN, undefined vagy null a szövegben")
        if lang == "en":
            hu = [w for w in re.findall(r"\S*[áéíóöőúüűÁÉÍÓÖŐÚÜŰ]\S*", text + " " + page.get_attribute("#euQ", "placeholder") + " " + page.get_attribute(".eu-base", "aria-label"))]
            c.ok(not hu and page.locator("h1").inner_text() == "Europe now", "%s: az angol nézetben nem marad magyar szöveg %s" % (tag, hu[:6]))
        page.context.close()
    c.ok(screens[1440, "hu"] <= 7.5 and screens[390, "hu"] <= 2 * screens[1440, "hu"], "a lap hossza %.1f képernyő asztalin (határ: 7,5; a három előnézet, E55, a megtermelt energia, E65, és a két egymás alatti, teljes szélességű térkép, E72, a tulajdonos kérése) és %.1f telefonon (határ: az asztali kétszerese)" % (screens[1440, "hu"], screens[390, "hu"]))


def layers(c):
    page = c.page()
    m, press = page.evaluate(MODEL), lambda l: page.click('#euSeg [data-layer="%s"]' % l)
    fill = lambda z: page.evaluate("z=>getComputedStyle(document.querySelector('[data-z='+z+']')).fill", z)
    page.wait_for_selector("#euP circle", state="attached")
    c.ok(page.locator('#euSeg [aria-pressed="true"]').get_attribute("data-layer") == "plants" and "Erőművek 100 MW-tól" in page.inner_text("#euUnder"), "a térkép az erőművekkel nyílik (E64)")
    n = page.evaluate("()=>Promise.all(['plants-eu.json','plants3.json'].map(f=>fetch(f).then(r=>r.json()))).then(a=>a[0].plants.filter(p=>p.lat!=null&&!p.s).length+a[1].plants.filter(p=>p.mw>=100&&p.lat).length)")
    c.ok(page.locator("#euP circle").count() == n and n > 1500 and not page.locator("#euPlay").is_visible(), "erőműréteg: %d erőmű; a visszajátszás itt nem látszik" % n)
    c.ok(not page.evaluate("[...document.scripts].some(s=>/gftour|gfiso|gfplant|gfeugrid|gfhvdc/.test(s.src))"), "a hálózat rajza addig nem töltődik, amíg nem kérik; erőműrajz sosem")
    b = page.locator("#euP circle").nth(0).bounding_box()                    # a legnagyobb; a lista nagyság szerint rendezett
    page.mouse.click(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
    c.ok(page.locator(".eu-tip.pin").is_visible() and number(page.inner_text(".eu-tip .v")) > 2000, "kattintásra az erőmű neve és teljesítménye olvasható (%s)" % page.inner_text(".eu-tip").replace("\n", " "))
    page.fill("#euQ", "Ausztria"); page.press("#euQ", "Enter"); tip = page.inner_text(".eu-tip.pin")
    c.ok("Ausztria" in tip and re.search(r"beépítve, \d+ erőműben", tip) and "GW" in page.inner_text(".eu-tip .v") and page.locator('#euSeg [aria-pressed="true"]').get_attribute("data-layer") == "plants", "a kereső az erőművek rétegén marad, a kártya a beépített teljesítménnyel kezdődik"); page.keyboard.press("Escape")
    big = page.evaluate("()=>{const r=document.querySelector('#euMap').getBoundingClientRect();const s=document.querySelector('#rsHost').getBoundingClientRect();return [r.width,document.documentElement.clientWidth,(r.bottom-s.top)/innerHeight,r.bottom,r.height/innerHeight]}")
    c.ok(big[0] == big[1] and big[2] >= 0.8 and big[3] <= 900 and big[4] >= 0.66, "asztali gépen a térkép az ablak teljes szélességét, a rendszerállapot-sávval együtt (E80) magasságának %d %%-át tölti ki görgetés nélkül, maga a térkép %d %%-át" % (100 * big[2], 100 * big[4]))
    over = page.evaluate("()=>{const q=['#euFind','#h-europa-most','#euNums','#euUnder','#euZoom','.eu-now .gf-cam'].map(s=>[s,document.querySelector(s).getBoundingClientRect()]),h=[];q.forEach((a,i)=>q.slice(0,i).forEach(b=>{if(a[1].left<b[1].right&&b[1].left<a[1].right&&a[1].top<b[1].bottom&&b[1].top<a[1].bottom)h.push(a[0]+'/'+b[0])}));return h}")
    c.ok(not over, "a térképre tett dobozok nem takarják egymást %s" % over)
    # hálózat: feszültségszintek és egyenáramú összeköttetések, kapcsolható jelmagyarázattal
    none = lambda: page.locator("#euFl [data-f], #euFl path").count() == 0
    c.ok(none(), "az erőművek rétegén nincs áramlásnyíl")
    press("grid"); page.wait_for_selector("#euG .eu-gl", state="attached", timeout=10000); page.wait_for_timeout(200)
    c.ok(page.locator("#euG .eu-gl").count() == 7 and page.evaluate("new Set([...document.querySelectorAll('#euG .eu-gl')].map(e=>e.getAttribute('class'))).size") == 6 and page.locator("#euP circle").count() == 0 and none() and not page.locator("#euPlay").is_visible(), "hálózat: öt feszültségszint és az egyenáramú vonalak; erőmű, nyíl és lejátszó nélkül")
    text = page.inner_text("#euUnder"); c.ok("ENTSO-E" in text and "2024" in text and "Nem hivatalos" in text and page.locator(".eu-key [data-kv]").count() == 6, "a hálózat forrása és korlátja ki van írva, a jelmagyarázat hat sora kapcsolható")
    page.click('.eu-key [data-kv="220"]'); c.ok(page.evaluate("getComputedStyle(document.querySelector('.eu-gl.g220')).display") == "none" and page.evaluate("getComputedStyle(document.querySelector('.eu-gl.g400')).display") != "none" and page.evaluate("document.activeElement.getAttribute('data-kv')") == "220", "egy szint külön kikapcsolható, a fókusz a gombon marad")
    page.click('.eu-key [data-kv="220"]'); c.ok(page.evaluate("getComputedStyle(document.querySelector('.eu-gl.g220')).display") != "none", "és visszakapcsolható")
    at = page.evaluate("()=>{const o=document.querySelector('.eu-over'),b=o.getBoundingClientRect(),v=o.viewBox.baseVal,d=GFHvdc.items(GFEuropa.project).find(d=>d.n==='NordLink'),p=[0,1].map(i=>(d.ends[0][i]+d.ends[1][i])/2);return [b.left+(p[0]-v.x)*b.width/v.width,b.top+(p[1]-v.y)*b.height/v.height]}")
    page.mouse.move(*at); tip = page.inner_text(".eu-tip.on"); c.ok("NordLink" in tip and "1400 MW" in tip.replace("\u00a0", " ") and "egyenáramú" in tip, "rámutatva az összeköttetés neve és teljesítménye olvasható (%s)" % tip.replace("\n", " "))
    at = page.evaluate("()=>{const o=document.querySelector('.eu-over'),b=o.getBoundingClientRect(),v=o.viewBox.baseVal,e=document.querySelector('.eu-gl.g400'),n=e.getTotalLength();for(let i=1;i<200;i++){const p=e.getPointAtLength(n*i/200),x=b.left+(p.x/10-v.x)*b.width/v.width,y=b.top+(p.y/10-v.y)*b.height/v.height;if(x>500&&x<900&&y>350&&y<650)return [x,y]}}")
    page.mouse.move(*at); tip = page.inner_text(".eu-tip.on"); c.ok(re.search(r"\d kV", tip) and "vezeték" in tip, "a vezetéken a feszültségszint olvasható (%s)" % tip.replace("\n", " ")); page.mouse.move(700, 60)
    press("flow"); page.wait_for_timeout(500)
    c.ok(page.locator("#euG .eu-gl").count() == 0 and page.locator("#euPlay").is_visible(), "áramlás: a hálózat rajza eltűnik, a lejátszó megjelenik")
    rgb = lambda z: [int(x) for x in re.findall(r"\d+", fill(z))[:3]]; page.wait_for_timeout(500)
    known = {z: v for z, v in m["net"].items() if v is not None and abs(v) >= 300}
    c.ok(len(known) >= 3 and all((rgb(z)[0] > rgb(z)[2]) == (v > 0) for z, v in known.items()), "az ország színe a mért egyenleg: kék a kivitel, narancs a behozatal %s" % {z: round(v) for z, v in known.items()})
    a = page.evaluate(ARROWS); a.sort(key=lambda x: m["mw"][x["f"]])
    c.ok(sorted(x["f"] for x in a) == m["fl"] and len(a) >= 5, "minden 50 MW feletti határon vonal köti össze a két ország közepét, a mért irányban (%d)" % len(a))
    c.ok(all(p["w"] <= q["w"] + .01 and p["dur"] >= q["dur"] - .01 for p, q in zip(a, a[1:])) and a[-1]["w"] > 1.5 * a[0]["w"] and a[-1]["dur"] < .6 * a[0]["dur"] and sorted(x["len"] for x in a)[len(a) // 10] > 15, "a nagyobb áramlás vonala vastagabb (%.1f–%.1f px), a nyilai gyorsabbak; a rövidek is láthatók (%.1f px)" % (a[0]["w"], a[-1]["w"], sorted(x["len"] for x in a)[len(a) // 10]))
    vals = [number(x) for x in page.locator(".eu-mw text").all_text_contents()]
    c.ok(len(vals) >= 0.5 * len(a) and set(vals) <= {round(v) for v in m["mw"].values()}, "a vonalakon a mért MW-értékek olvashatók (%d a %d vonalból; a többinek nem jutna hely)" % (len(vals), len(a)))
    run = "()=>{const e=document.querySelector('.eu-ch');return getComputedStyle(e).animationName+' '+getComputedStyle(e).animationPlayState}"
    c.ok(page.evaluate(run) == "eu-go running", "a nyílhegyek futnak a vonalon, amíg a térkép látszik")
    page.evaluate("scrollTo(0,document.body.scrollHeight)"); page.wait_for_timeout(400)
    c.ok(page.evaluate(run).endswith("paused"), "a képernyőn kívüli térkép áll")
    page.evaluate("scrollTo(0,0)"); page.wait_for_timeout(200)
    page.click('[data-opt="move"]'); c.ok(page.evaluate(run).startswith("none") and page.get_attribute('[data-opt="move"]', "aria-pressed") == "false", "a Mozgó nyilak kikapcsolható"); page.click('[data-opt="move"]')
    page.click('[data-opt="vals"]'); c.ok(page.locator(".eu-mw").count() == 0 and page.evaluate("localStorage.getItem('gf-fm-vals')") == "0", "az Értékek kikapcsolhatók, a böngésző megjegyzi"); page.click('[data-opt="vals"]')
    big = [x.replace("\u00a0", " ") for x in page.locator("#euNums .lk li > b").all_inner_texts()]; top = sorted(m["mw"].values(), reverse=True)[:4]
    c.ok([number(x) for x in big] == [round(x) for x in top], "a négy legnagyobb áramlás listája az adatfájlból (%s)" % ", ".join(big))
    page.fill("#euQ", "Ausztria"); page.press("#euQ", "Enter"); page.wait_for_timeout(200)
    b = page.evaluate(ARROWS); mine = {"in": {f for f in m["fl"] if f.endswith(">AT")}, "out": {f for f in m["fl"] if f.startswith("AT>")}}
    c.ok(all({x["f"] for x in b if x["c"].split()[-1] == k} == v for k, v in mine.items()) and sum(map(len, mine.values())) >= 3 and all(x["c"].endswith("dim") for x in b if "AT" not in x["f"].split(">")), "az ország kijelölve: a behozatala narancs, a kivitele kék, a többi halvány (%s)" % mine)
    said = page.locator(".eu-mw.in text, .eu-mw.out text").all_text_contents(); c.ok(said and all(x.startswith(("import ", "export ")) for x in said), "a kijelölt ország vonalain import és export felirat áll (%s)" % said)
    page.keyboard.press("Escape"); c.ok(all(x["c"] == "eu-fw" for x in page.evaluate(ARROWS)), "bezárva minden vonal újra egyforma")
    press("gen"); page.wait_for_timeout(500)
    c.ok(number(page.locator('.eu-lab[data-c="HU"]').text_content()) == round(m["hu"]), "Magyarország felirata a nap- és szélarány")
    c.ok(none() and "nyilak" not in page.inner_text("#euUnder"), "a termelés rétegén nincs áramlásnyíl (E64)")
    green = fill("HU")
    press("price"); page.wait_for_timeout(500)
    c.ok(none() and fill("HU") != green and "€/MWh" in page.inner_text(".eu-key") and page.locator(".eu-z.none").count() == 50 - m["price"], "árréteg: nyíl nélkül, más színskála, a hiányzó ár sávozott (%d zóna)" % (50 - m["price"]))
    press("co2")
    c.ok("BECSÜLT" in page.inner_text("#euUnder") and "g/kWh" in page.inner_text(".eu-key"), "a CO₂-réteg becslésként van jelölve")
    c.ok(none(), "a CO₂ rétegén sincs nyíl")
    dark = page.evaluate("getComputedStyle(document.querySelector('.eu-z')).fill")
    page.click(".themebtn:not(.motionbtn)"); page.wait_for_timeout(400)
    c.ok(page.evaluate("getComputedStyle(document.querySelector('.eu-z')).fill") != dark, "témaváltáskor a térkép is átszíneződik")
    page.context.close()


def controls(c):
    page = c.page("&r=flow"); m, out, drag = page.evaluate(MODEL), lambda: page.inner_text("#euPlay output").split()[-1], lambda v: page.evaluate("n=>{const r=document.querySelector('#euPlay input');r.value=n;r.dispatchEvent(new Event('input',{bubbles:true}))}", v)
    c.ok(page.get_attribute("#euPlay input", "max") == str(m["fhours"]) and m["fhours"] >= m["hours"], "az áramlás csúszkája a meglévő határadatokat fogja át, legfeljebb 48 órát (%d óra vissza)" % m["fhours"])
    drag(0); c.ok(out() == m["ffirst"], "az első közölt óráig vissza lehet menni (%s)" % out())
    page.click("#euPlay button"); page.wait_for_timeout(300); drag(3); moved = page.input_value("#euPlay input")
    c.ok(moved == "3" and page.locator("#euPlay button.run").count() == 0, "lejátszás közben a csúszka húzása megállítja a lejátszást, és a húzott órára áll")
    drag(m["fhours"]); page.click('#euSeg [data-layer="price"]')
    c.ok(out() == m["last"] and page.get_attribute("#euPlay input", "max") == str(m["hours"]), "a csúszka az utolsó teljes órán áll (%s, %s óra vissza)" % (out(), m["hours"]))
    before = page.locator(".eu-lab").all_text_contents()
    page.evaluate("()=>{const r=document.querySelector('#euPlay input');r.value=0;r.dispatchEvent(new Event('input',{bubbles:true}))}")
    c.ok(out() == m["first"] and m["first"] in page.inner_text("#euWhen") and page.locator(".eu-lab").all_text_contents() != before, "az első órára húzva az idő és a térkép számai is változnak (%s)" % out())
    page.evaluate("n=>{const r=document.querySelector('#euPlay input');r.value=n;r.dispatchEvent(new Event('input',{bubbles:true}))}", m["hours"] - 2)
    page.click("#euPlay button")
    c.ok(page.locator("#euPlay button.run").count() == 1, "a lejátszás elindul")
    page.wait_for_function("!document.querySelector('#euPlay button.run')", timeout=8000)
    c.ok(out() == m["last"], "a lejátszás az utolsó órán magától megáll (%s)" % out())
    # keresés: ékezet nélkül, a név elejére is
    page.click('#euSeg [data-layer="flow"]'); page.fill("#euQ", "magyar"); page.press("#euQ", "Enter")
    if m["net"]["HU"] is not None:
        c.ok(number(page.inner_text(".eu-tip .v")) == round(abs(m["net"]["HU"])) and ("import" if m["net"]["HU"] >= 0 else "export") in page.inner_text(".eu-tip .v"), "az áramlásrétegen az ország kártyája a mért nettó importot vagy exportot írja ki")
    page.click('#euSeg [data-layer="gen"]'); page.fill("#euQ", "magyar"); page.press("#euQ", "Enter")
    tip = page.inner_text(".eu-tip.pin")
    c.ok("Magyarország" in tip and number(page.inner_text(".eu-tip .v")) == round(m["hu"]) and page.locator("#euHi path").count() == 1, "a keresett ország kijelölve, az adatai olvashatók")
    link = page.get_attribute(".eu-tip a", "href")
    c.ok(link.startswith("orszagok.html?") and "orszag=HU" in link and "demo" in link, "a kártya az ország oldalára visz, a demó jelző megmarad (%s)" % link)
    page.fill("#euQ", "Atlantisz"); page.press("#euQ", "Enter")
    c.ok("Nincs ilyen ország" in page.inner_text("#euFind"), "ismeretlen névre szöveges válasz jön")
    page.fill("#euQ", "svedorszag"); page.press("#euQ", "Enter")
    c.ok("Svédország" in page.inner_text(".eu-tip.pin") and page.locator("#euHi path").count() == 4 and page.locator("#euFind .no").count() == 0, "több árzónás ország: mind a négy zóna kijelölve")
    page.keyboard.press("Escape")
    c.ok(page.locator(".eu-tip.on").count() == 0 and page.locator("#euHi path").count() == 0, "Escape bezárja")
    b = page.locator('[data-z="PL"]').bounding_box(); page.mouse.move(b["x"] + b["width"] * .5, b["y"] + b["height"] * .3)
    c.ok("Lengyelország" in page.inner_text(".eu-tip.on"), "rámutatásra megjelennek az ország adatai")
    page.click("#euTab summary"); page.wait_for_selector("#euTabBody tbody tr")
    c.ok(page.locator("#euTabBody tbody tr").count() == 50, "a táblázatban mind az 50 árzóna szerepel")
    page.click("#gfLangBtn"); page.wait_for_timeout(300)
    c.ok(page.inner_text("h1") == "Europe now" and "Generation" in page.inner_text("#rsHost") and "Mix" in page.inner_text("#euNums") and "Hungary" in page.inner_text("#euTabBody") and "Countries" in page.inner_text("#euBal"), "nyelvváltáskor a számok, a táblázat és a kártyák is angolul állnak")
    page.click("#gfLangBtn"); page.wait_for_timeout(300)
    c.ok("Termelés" in page.inner_text("#rsHost") and "Összetétel" in page.inner_text("#euNums"), "visszaváltva magyar")
    # megosztott kép: a feliratok és a sávozás is rajta van
    page.click("#europa-most .gf-cam"); page.wait_for_selector(".gfsh [data-act=svg]:not([disabled])", timeout=15000)
    with page.expect_download() as d:
        page.click(".gfsh [data-act=svg]")
    svg = Path(d.value.path()).read_text(encoding="utf-8")
    inner = page.evaluate("s=>decodeURIComponent(escape(atob(s)))", re.search(r"svg\+xml;base64,([^\"]+)", svg).group(1))
    c.ok('id="euHatch"' in inner and "paint-order: stroke" in inner.replace("paint-order:stroke", "paint-order: stroke"), "a megosztott képen a sávozás és a feliratok is megmaradnak")
    page.context.close()


def panel(c):
    """A jobb oldali panel (E83): minden rétegen más, országra kattintva az ország adatai, egy gombbal vissza; a számok az adatfájlból."""
    page = c.page(); box = lambda: page.inner_text("#euNums"); P = page.evaluate("""async()=>{const g=f=>fetch(f).then(r=>r.json()),A=(await g('plants-eu.json')).plants.filter(p=>p.lat!=null&&!p.s),B=(await g('plants3.json')).plants.filter(p=>p.lat&&p.mw>=100),L=A.concat(B);return {n:L.length,mw:L.reduce((s,p)=>s+p.mw,0)}}""")
    n = [number(x) for x in page.locator("#euNums .eu-num dd").all_inner_texts()]
    c.ok(n == [P["n"], round(P["mw"] / 1000)], "Erőművek: a panel a rajzolt erőművek számát és összes teljesítményét írja (%s, %s)" % (n, P))
    seen = {}
    for layer, want in (("plants", ("Megoszlás", "Legnagyobbak", "100 MW-tól")), ("grid", ("Nyomvonal", "Egyenáramú", "alállomások")), ("flow", ("nettó kivitel", "nettó behozatal", "határáramlások")), ("price", ("Legdrágább", "Legolcsóbb", "Negatív árú")), ("gen", ("Összetétel", "Legnagyobb termelők", "Megújuló")), ("co2", ("Legalacsonyabb", "Legmagasabb", "Módszertan"))):
        page.click('#euSeg [data-layer="%s"]' % layer); page.wait_for_timeout(350); seen[layer] = box()
        c.ok(all(w in seen[layer] for w in want) and not re.search(r"NaN|undefined|null", seen[layer]), "%s: a panel a réteg kérdéseire válaszol (%s)" % (layer, ", ".join(w for w in want if w not in seen[layer])))
    c.ok(len(set(seen.values())) == 6, "a hat réteg hat különböző panelt ad")
    m = page.evaluate(MODEL); g = re.findall(r"[\d,]+", seen["co2"].split("súlyozva")[1]); c.ok(number(g[0]) == m["avg"], "a CO₂ súlyozott átlaga az adatfájlból (%s, %s)" % (g[0], m["avg"]))
    page.fill("#euQ", "magyar"); page.press("#euQ", "Enter"); c.ok("Magyarország" in box() and page.locator("#euNums [data-back]").count() == 1, "kijelölt országnál az ország adatai állnak a panelen")
    page.click('#euSeg [data-layer="gen"]'); page.wait_for_timeout(300); c.ok("Magyarország" in box() and "Összetétel" in box() and number(page.locator("#euNums .eu-num dd").first.inner_text()) == m["hugen"], "rétegváltáskor az ország marad, a panel az új rétegé (%s)" % m["hugen"])
    page.click("#gfLangBtn"); page.wait_for_timeout(300); c.ok("Hungary" in box() and "Mix" in box(), "nyelvváltáskor az ország kijelölve marad"); page.click("#gfLangBtn"); page.wait_for_timeout(300)
    page.focus("#euNums [data-back]"); page.keyboard.press("Enter"); page.wait_for_timeout(200)
    c.ok(page.locator("#euNums [data-back]").count() == 0 and "Legnagyobb termelők" in box() and page.locator("#euHi path").count() == 0 and page.evaluate("document.activeElement.id") == "euNums", "a vissza gomb billentyűzetről is az európai összegzésre visz")
    page.click('#euSeg [data-layer="flow"]'); page.wait_for_timeout(300); b = page.locator("#euNums [data-link]").nth(1); key, name = b.get_attribute("data-link"), b.inner_text(); b.click(); page.wait_for_timeout(200)
    c.ok(page.locator("#euNums .ts h3").inner_text().replace("\n", " ").startswith(name) and page.locator('#euNums [aria-pressed="true"]').get_attribute("data-link") == key and page.locator("#euFl .pick").count() == 1, "a választott határ időbeli menete és a nyíl kiemelése (%s)" % name)
    page.context.close()
    for width, height in ((1366, 768), (768, 1024), (390, 844), (360, 800)):    # a hosszú panel is elér: asztalin belül görgethető, kisebb kijelzőn a térkép alatt áll
        page = c.page("&r=flow", width, height)
        q = page.evaluate("""()=>{const r=e=>document.querySelector(e).getBoundingClientRect(),p=document.querySelector('#euNums'),a=r('#euNums'),b=r('#euMap');return {cut:p.scrollHeight>p.clientHeight+1&&getComputedStyle(p).overflowY!=='auto',below:a.top>=b.top+b.height*.9,right:a.right,wide:[...p.querySelectorAll('span,b,h3,p')].filter(e=>e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline').map(e=>e.textContent)}}""")
        c.ok(not q["cut"] and q["right"] <= width and not q["wide"] and q["below"] == (width <= 1000), "%d px: a panel teljes, nem lóg ki, kis kijelzőn a térkép alatt áll %s" % (width, q)); page.context.close()


READ_Q = """()=>({ids:document.getElementById('euAsk').dataset.ids,a:[...document.querySelectorAll('#euAsk>a')].map(a=>({q:a.dataset.q,t:a.querySelector('b').textContent,h:a.getAttribute('href'),cut:[...a.querySelectorAll('b,em')].some(e=>e.scrollWidth>e.clientWidth+1),
  pic:!!a.querySelector('.pic>.kx svg,.pic img')})),img:performance.getEntriesByType('resource').filter(r=>/elonezet/.test(r.name)).length})"""


def questions(c):
    """Kezdd egy kérdéssel (E81): három kérdés három témából; nyelv-, témaváltás és visszalépés megtartja, a gomb újratöltés nélkül mást ad; csak a látható kártyák képe töltődik le."""
    page = c.page(); c.ok(page.evaluate("performance.getEntriesByType('resource').filter(r=>/gfkerdes|elonezet/.test(r.name)).length") == 0, "a kérdések fájljai csak görgetéskor töltődnek le")
    near = lambda: (page.locator("#kerdesek").scroll_into_view_if_needed(), page.wait_for_selector("#euAsk[data-ready]", timeout=15000))
    near(); A = page.evaluate(READ_Q); META = page.evaluate("Object.fromEntries(GFQuestions.LIST.map(q=>[q.id,[q.s,q.k,q.o||'',q.t[0],q.t[1]]]))"); ids = A["ids"].split(",")
    c.ok(len(ids) == 3 and [META[i][1] for i in ids] == ["tech", "data", "play"] and len({META[i][0] for i in ids}) == 3, "egy műszaki, egy adatos, egy kipróbálható kérdés, három témából (%s)" % ids)
    c.ok(not {META[i][2] for i in ids if META[i][2]} & set(page.evaluate("document.getElementById('euOdd').odd.topics.map(x=>x.split(':')[0])")), "nem kérdezi azt, amiről a „Mi a különös ma?” már szól")
    c.ok(all(x["pic"] and not x["cut"] and "demo" in x["h"] for x in A["a"]) and A["img"] <= 6, "minden kártyának van képe, a cím nincs levágva, legfeljebb a látható kártyák képe töltődött le (%s)" % A["img"])
    page.click("#gfLangBtn"); page.wait_for_timeout(400); E = page.evaluate(READ_Q); c.ok(E["ids"] == A["ids"] and [x["t"] for x in E["a"]] == [META[i][4] for i in ids], "nyelvváltáskor ugyanaz a három marad, angolul"); page.click("#gfLangBtn"); page.wait_for_timeout(200)
    page.click("#themeBtn"); page.wait_for_timeout(300); c.ok(page.evaluate("document.documentElement.dataset.theme") == "light" and page.evaluate(READ_Q)["ids"] == A["ids"], "témaváltáskor ugyanaz a három marad")
    start = page.evaluate("performance.timeOrigin"); seen = set(ids); new = None
    for k in range(5):
        page.click("#kaNext"); page.wait_for_selector("#euAsk[data-ready]", timeout=15000); new = page.evaluate(READ_Q)["ids"].split(","); c.ok(not seen & set(new) and len({META[i][0] for i in new}) == 3, "a %d. új hármasban nincs ismétlés (%s)" % (k + 1, new)); seen |= set(new)
    c.ok(page.evaluate("performance.timeOrigin") == start and page.evaluate("document.activeElement.id") == "kaNext" and all(META[i][3] in page.inner_text("#kaSay") for i in new), "a csere újratöltés nélkül történik, a fókusz a gombon marad, a képernyőolvasó felolvassa az új kérdéseket")
    page.goto(page.evaluate("document.querySelector('#euAsk>a').href"), wait_until="load"); page.go_back(wait_until="load"); near(); c.ok(page.evaluate(READ_Q)["ids"].split(",") == new, "visszalépéskor ugyanaz a három kérdés fogad")
    page.context.close()
    page = c.page(block=("demo-gas.json", "eu-energy.json", "demo-outlook.json", "demo-frequency.json")); page.locator("#kerdesek").scroll_into_view_if_needed(); page.wait_for_selector("#euAsk[data-ready]", timeout=15000)
    R = page.evaluate("""async()=>{const G=GFQuestions,d=document.createElement('div');d.innerHTML=Object.keys(G.DRAW).map(n=>'<span class="kx" data-elo="'+n+'"></span>').join('');await G.fill(d,G.loader(f=>GF.getJson('demo-'+f),true));
      return [...d.children].map(e=>[e.dataset.elo,e.dataset.ready,e.textContent])}"""); miss = {k: t for k, r, t in R if r == "0"}
    c.ok({"freq", "swing", "years", "reserve", "gasMap", "gasYears", "gasHu", "gasHuFull", "lng"} <= set(miss) and set(miss.values()) == {"nincs adat"} and not any("NaN" in t or "undefined" in t for _, _, t in R), "hiányzó adatfájlnál „nincs adat” áll a kép helyén, nem nulla (%s)" % sorted(miss)); page.context.close()


def order(c):
    """A kezdőlap tartalmi sorrendje (E85), a további elemzések sávja, és hogy a fejlécek gombjai nem takarják egymást."""
    page = c.page("&lang=hu"); want = ["europa-most", "kulonos", "kerdesek", "szamokban", "nap", "szel-nap", "gaz-tarolok", "energia", "valtozas", "tovabb"]
    page.evaluate("async()=>{for(let y=0;y<document.documentElement.scrollHeight;y+=innerHeight){scrollTo(0,y);await new Promise(r=>setTimeout(r,120))}}"); page.wait_for_timeout(500)
    got = page.evaluate("[...document.querySelectorAll('main section.spa-sec')].map(e=>[e.id,e.getBoundingClientRect().top]).sort((a,b)=>a[1]-b[1]).map(x=>x[0])"); c.ok(got == want, "a szakaszok a megrendelt sorrendben állnak: " + " → ".join(got))
    hit = page.evaluate("""()=>[...document.querySelectorAll('main .spa-sec .sec-head')].flatMap(h=>{const s=h.parentElement,cam=s.querySelector('.gf-cam');if(!cam)return [];const a=cam.getBoundingClientRect();
      return [...h.querySelectorAll('a,button,h2')].filter(e=>e!==cam&&!cam.contains(e)).filter(e=>{const r=document.createRange();r.selectNodeContents(e);const b=r.getBoundingClientRect();return b.width&&b.right>a.left&&b.left<a.right&&b.bottom>a.top&&b.top<a.bottom}).map(e=>s.id+': '+e.textContent)})""")
    c.ok(not hit, "a képmentés gombja egyik fejléc feliratát vagy gombját sem takarja %s" % hit)
    links = page.eval_on_selector_all("#tovabb a", "a=>a.map(e=>e.getAttribute('href'))"); c.ok(len(links) == 8 and len(set(links[2:])) == 6 and "?" in links[0] and page.locator("#tovabb .eu-bars").count() == 2, "a további elemzések: két élő kártya és hat hivatkozás")
    page.context.close()


def polish(c):
    """Apróbb olvashatósági szabályok (E87): egységes fejlécgombok, a panel egy sorban és vágás nélkül, a telefon első képernyője."""
    for lang in ("hu", "en"):
        page = c.page("&lang=" + lang, 1366, 768); page.wait_for_selector("#euNums .pn-b abbr")
        tools = page.evaluate("[...document.querySelectorAll('header .gftools > *')].filter(e=>e.offsetWidth).map(e=>[e.id,e.offsetWidth,e.offsetHeight])")
        c.ok(len(tools) == 4 and len({h for _, _, h in tools}) == 1 and all(h >= 34 and w >= 32 for _, w, h in tools), "%s, 1366 px: a fejléc négy gombja egyforma magas %s" % (lang, tools))
        x = page.evaluate("(()=>{const p=document.querySelector('#euNums');return [p.scrollHeight-p.clientHeight,[...p.querySelectorAll('.pn-b')].pop().querySelectorAll('li').length,Math.max(...[...[...p.querySelectorAll('.pn-b')].pop().querySelectorAll('li')].map(l=>l.offsetHeight))]})()")
        c.ok(x[0] <= 1 and x[1] == 3 and x[2] <= 24, "%s, 1366 px: a panel teljes szövege látszik, a legnagyobb erőművek egy-egy sorban %s" % (lang, x)); page.context.close()
        for width in (1310, 1366, 1440, 1920):                                  # a szakaszok címe, kapcsolói és táblafejei egymást sem takarják
            page = c.page("&lang=" + lang, width, 900)
            page.evaluate("async()=>{for(let y=0;y<document.documentElement.scrollHeight;y+=innerHeight/2){scrollTo(0,y);await new Promise(r=>setTimeout(r,80))}}"); page.wait_for_selector("#gaz-tarolok .at-tab.g thead th")
            hit = page.evaluate("""()=>{const box=e=>{const r=document.createRange();r.selectNodeContents(e);return r.getBoundingClientRect()},out=[];
              for(const s of document.querySelectorAll('main .spa-sec')){const L=[...s.querySelectorAll('.sec-head h2,.sec-head a,.sec-head p,.sec-head button,.en-bar button,thead th')].filter(e=>e.checkVisibility()).map(e=>[e.textContent.trim().slice(0,24)||e.className,e.matches('button')?e.getBoundingClientRect():box(e),e]);
                L.forEach(([a,r,x],i)=>L.slice(i+1).forEach(([b,q,y])=>{if(!x.contains(y)&&r.width&&q.width&&r.left<q.right-1&&q.left<r.right-1&&r.top<q.bottom-1&&q.top<r.bottom-1)out.push(s.id+': '+a+' × '+b)}))}return out}""")
            c.ok(not hit, "%s, %d px: a címek, a kapcsolók és a táblafejek nem takarják egymást %s" % (lang, width, hit[:4])); page.context.close()
    for width, height in ((360, 800), (390, 844)):
        for lang in ("hu", "en"):
            page = c.page("&lang=" + lang, width, height, has_touch=True); page.wait_for_function("document.querySelector('#euWhen').textContent.trim().length>4")
            x = page.evaluate("""(()=>{const r=q=>document.querySelector(q).getBoundingClientRect(),w=document.querySelector('#euWhen');return {when:Math.round(r('#euWhen').height/parseFloat(getComputedStyle(w).lineHeight)),freq:r('.rs-f .v').bottom,map:r('#euMap').top,seg:r('#euSeg').top,
              tools:[...document.querySelectorAll('header .gftools > *,.menu-toggle')].filter(e=>e.offsetWidth).map(e=>e.offsetHeight)}})()""")
            c.ok(x["when"] <= 2 and x["freq"] < height / 2 and x["map"] < height and x["seg"] < height and len(x["tools"]) == 3 and min(x["tools"]) >= 40, "%s, %d px: az első képernyőn a dátum legfeljebb két sor, a frekvencia, a térkép és a rétegváltó látszik %s" % (lang, width, x)); page.context.close()


def styles(c):
    """A kezdőlap nem tölti le azokat a stíluslapokat, amelyekből semmit sem használ (E88). Ha egy szabályuk mégis illene valamire, a lapnak vissza kell kerülnie."""
    app = Path(__file__).resolve().parent.parent; files = lambda n: re.findall(r'<link rel="stylesheet" href="assets/([\w-]+\.css)', (app / n).read_text(encoding="utf-8"))
    home = files("index.html"); gone = [f for f in files("egynap.html") if f not in home and f != "gfegynap.css"]; c.ok(len(gone) == 8 and "gf.css" in home, "a kezdőlap %d stíluslapot tölt, %d közöset kihagy" % (len(home), len(gone)))
    scan = """async F=>{const out=[];for(const f of F){const t=await(await fetch('assets/'+f)).text(),s=new CSSStyleSheet();s.replaceSync(t);const walk=L=>{for(const r of L){if(r.selectorText){const q=r.selectorText;{try{
      const m=document.querySelector(q.replace(/::?(before|after|hover|focus-visible|focus|active|placeholder|marker|-webkit-[\\w-]+|-moz-[\\w-]+)/g,'').trim());if(m)out.push(f+' '+q.slice(0,90))}catch(e){out.push('hibás szabály: '+q)}}}else if(r.cssRules)walk(r.cssRules)}};walk(s.cssRules)}return [...new Set(out)]}"""
    for width, height in ((1440, 900), (390, 844)):
        page = c.page("&lang=hu", width, height); hit = set(); opened = []
        page.evaluate("async()=>{for(let y=0;y<document.documentElement.scrollHeight;y+=innerHeight/2){scrollTo(0,y);await new Promise(r=>setTimeout(r,80))}document.querySelectorAll('main details').forEach(d=>{d.open=true})}"); page.wait_for_timeout(300)
        for _ in range(8):                                                      # a kérdéskártyák képei
            hit.update(page.evaluate(scan, gone)); page.evaluate("[...document.querySelectorAll('#kerdesek button')].find(b=>/másik/.test(b.textContent)).click()"); page.wait_for_timeout(250)
        for layer in ("grid", "flow", "price", "gen", "co2", "plants"):
            page.evaluate("l=>document.querySelector(`#euSeg [data-layer='${l}']`).click()", layer); page.wait_for_timeout(250); hit.update(page.evaluate(scan, gone))
        for name, sel in (("kép", "#nap .gf-cam"), ("videó", "#nap button:text-is('Videó mentése')"), ("kereső", "#gfFindBtn")):
            page.locator(sel).first.click(); page.wait_for_selector("dialog[open],[role=dialog]", timeout=8000); page.wait_for_timeout(250); hit.update(page.evaluate(scan, gone)); opened.append(name); page.keyboard.press("Escape"); page.wait_for_timeout(150)
        c.ok(not hit and len(opened) == 3, "%d px: a kihagyott stíluslapok egyik szabálya sem illik semmire (rétegek, kártyák, %s) %s" % (width, ", ".join(opened), sorted(hit)[:5])); page.context.close()


def collection(c):
    """Összes kérdés (kerdesek.html): minden kérdés egy helyen, témaszűrővel és kereséssel; a szűrés a címben is benne van."""
    page = c.page(ready=False); page.goto(page.url.replace("index.html", "kerdesek.html"), wait_until="load"); page.wait_for_selector("#kqList[data-ready]")
    N = page.evaluate("GFQuestions.LIST.length"); count = lambda: page.locator("#kqList a[data-q]:visible").count(); c.ok(count() == N and str(N) in page.inner_text("#kqOut"), "mind a(z) %d kérdés látszik" % N)
    page.wait_for_timeout(600); c.ok(0 < page.locator("#kqList .pic:not(:empty)").count() < N / 2, "csak a képernyő közelében lévő kérdések képe készül el")
    page.click("#kqTopic [data-s=gaz]"); g = count(); c.ok(0 < g < N and g == page.evaluate("GFQuestions.LIST.filter(q=>q.s==='gaz').length") and "tema=gaz" in page.url and page.locator("#kqList h2:visible").count() == 1, "témaszűrő: csak a Földgáz kérdései (%d)" % g)
    page.fill("#kqText", "tarolo"); k = count(); c.ok(0 < k < g and "q=tarolo" in page.url, "ékezet nélküli keresés a témán belül (%d)" % k); page.reload(); page.wait_for_selector("#kqList[data-ready]"); c.ok(count() == k and page.input_value("#kqText") == "tarolo", "a szűrés újratöltés után is megmarad")
    page.click("#gfLangBtn"); page.click("#kqTopic [data-s='']"); page.fill("#kqText", "nuclear"); c.ok(count() > 0 and not re.search("[őű]", page.inner_text("#kqList")), "angolul is keres, angol szöveggel (%d)" % count())
    page.fill("#kqText", "zzqx"); c.ok(count() == 0 and "No question" in page.inner_text("#kqOut"), "találat nélkül megmondja, mit lehet tenni"); page.fill("#kqText", ""); page.keyboard.press("Tab"); page.keyboard.press("Tab"); page.keyboard.press("Enter"); c.ok("tema=stab" in page.url, "a szűrő billentyűzettel is kezelhető")
    page.context.close()


def odd(c):
    """Mi a különös ma? (E82): közvetlenül a térkép alatt, három különböző téma, mindegyik értékkel, idővel, forrással és élő hivatkozással; nyelvváltáskor ugyanazok maradnak."""
    page = c.page(); page.locator("#kulonos").scroll_into_view_if_needed(); page.wait_for_selector("#euOdd[data-ready]", timeout=10000)
    c.ok(page.evaluate("document.querySelector('#europa-most').nextElementSibling.id") == "kulonos", "közvetlenül a nyitótérkép alatt áll")
    READ = """()=>[...document.querySelectorAll('#euOdd>li')].map(l=>({id:l.dataset.r,k:l.querySelector('.od-k').innerText,t:l.querySelector('b').textContent,href:l.querySelector('a').getAttribute('href'),src:l.querySelector('small').textContent,dot:l.querySelector('.od-r .n')?parseFloat(l.querySelector('.od-r .n').style.left):null,cut:[...l.querySelectorAll('b,p,span,a,small')].filter(e=>e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline').length}))"""
    L = page.evaluate(READ); c.ok(len({x["id"].split(":")[0] for x in L}) == 3, "három különböző téma (%s)" % ", ".join(x["id"] for x in L))
    c.ok(all(len(x["k"].split("\n")) == 2 and x["src"] for x in L) and all(x["dot"] is None or 0 <= x["dot"] <= 100 for x in L) and not any(x["cut"] for x in L), "mindegyiken ott a téma, az időszak és a forrás, a jelölő a vonalon áll, nincs levágott szöveg")
    want = page.evaluate("""async()=>{const g=f=>fetch(GF.at(f)).then(r=>r.json()),a=await Promise.all(['demo-countries.json','demo-europe.json','demo-engineer.json','demo-frequency.json'].map(g)),m=GFEuropa.model(a[0],a[1],a[2]),now=Date.parse(m.ts[m.now])+36e5;m.priceNow=m.now;return GFOdd.pick(GFOdd.candidates(GFEuropa,m,{X:a[2],F:a[3],E:await g('eu-energy.json')},false,now),3).map(x=>x.title)}""")
    c.ok([x["t"] for x in L] == want, "a három legnagyobb pontszámú megállapítás látszik, az adatfájlból újraszámolva (%s / %s)" % ([x["t"] for x in L], want))
    for x in L:
        file, _, mark = x["href"].partition("#"); file = file.split("?")[0]
        c.ok((ROOT / file).exists() and "demo" in x["href"] and (not mark or file == "index.html" and page.locator("#" + mark).count() == 1 or 'id="%s"' % mark in (ROOT / file).read_text(encoding="utf-8") or any('"%s"' % mark in p.read_text(encoding="utf-8") for p in (ROOT / "assets").glob("gf*.js"))), "a hivatkozás élő helyre visz (%s)" % x["href"])
    page.click("#gfLangBtn"); page.wait_for_timeout(300); E = page.evaluate(READ)
    c.ok([x["id"] for x in E] == [x["id"] for x in L] and not re.search("[őűáéíóú]", "".join(x["t"] + x["k"] for x in E)) and "Phenomena" in page.inner_text("#euOddNote"), "nyelvváltáskor ugyanaz a három marad, angolul")
    page.context.close()
    page = c.page(block=("demo-countries.json", "demo-europe.json", "demo-engineer.json")); page.locator("#kulonos").scroll_into_view_if_needed(); page.wait_for_selector("#euOdd[data-ready]", timeout=10000)
    c.ok(all(x in ("year:month",) for x in page.evaluate("[...document.querySelectorAll('#euOdd>li[data-r]')].map(l=>l.dataset.r)")) and "nincs elég friss adat" in page.inner_text("#euOdd"), "adat nélkül ezt írja, nem talál ki megállapítást")
    page.context.close()


def zoom(c):
    """Nagyítás gombbal, görgővel, dupla kattintással; húzás; vissza az egész térképre. A görgő önmagában az oldalt görgeti."""
    page = c.page("&r=flow"); vb = lambda: [float(x) for x in page.get_attribute(".eu-base", "viewBox").split()]; whole = vb()
    n = page.locator(".eu-lab.f").count(); page.click('#euZoom [data-zoom="in"]'); one = vb(); page.click('#euZoom [data-zoom="in"]'); two = vb()
    c.ok(whole[2] > one[2] > two[2] and one[0] >= whole[0] and page.get_attribute(".eu-over", "viewBox") == page.get_attribute(".eu-base", "viewBox"), "a gomb nagyít, a két réteg együtt mozog")
    c.ok(page.locator(".eu-lab.f").count() > 0 and abs(page.evaluate(ARROWS)[0]["w"] - thick(page)) < 0.2, "nagyítva a vonalak vastagsága képpontban nem változik (%d, majd %d felirat)" % (n, page.locator(".eu-lab.f").count()))
    page.mouse.move(700, 400); page.mouse.down(); page.mouse.move(560, 340, steps=5); page.mouse.up(); drag = vb()
    c.ok(drag[0] > two[0] and drag[1] > two[1] and drag[2] == two[2] and page.locator(".eu-tip.pin").count() == 0, "nagyítva húzható, és a húzás nem számít kattintásnak")
    page.wait_for_timeout(300); page.evaluate("document.querySelector('.eu-base [data-z=\"AT\"]').dispatchEvent(new MouseEvent('click',{bubbles:true}))")
    c.ok(page.locator(".eu-tip.pin").count() == 0, "lassú gépen a húzás után késve érkező kattintás sem nyit kártyát (E65)")
    y = page.evaluate("scrollY"); page.mouse.wheel(0, 200); page.wait_for_timeout(300)
    c.ok(vb() == drag and page.evaluate("scrollY") > y, "a görgő az oldalt görgeti, nem a térképet"); page.evaluate("scrollTo(0,0)")
    page.keyboard.down("Control"); page.mouse.move(700, 400); page.mouse.wheel(0, -100); page.keyboard.up("Control"); page.wait_for_timeout(200)
    c.ok(vb()[2] < drag[2], "Ctrl + görgő nagyít")
    page.focus('#euZoom [data-zoom="in"]'); at = vb(); page.keyboard.press("ArrowLeft"); c.ok(vb()[0] < at[0], "a gombokról a nyílbillentyűk is léptetik")
    page.click('#euZoom [data-zoom="all"]'); c.ok(vb() == whole and page.locator('#euZoom [data-zoom="out"]').is_disabled(), "az Egész Európa gomb visszaáll")
    page.mouse.dblclick(620, 480); c.ok(vb()[2] < whole[2], "dupla kattintásra is nagyít"); page.fill("#euQ", "Ausztria"); page.press("#euQ", "Enter"); c.ok(vb() == whole and "Ausztria" in page.inner_text(".eu-tip.pin"), "keresésre az egész térkép és a kijelölt ország látszik")
    page.set_viewport_size({"width": 1100, "height": 800}); page.wait_for_timeout(300); c.ok(page.evaluate("document.documentElement.scrollWidth-innerWidth") <= 0 and vb() != whole, "átméretezéskor a kivágás követi az ablakot, túlcsordulás nélkül")
    page.set_viewport_size({"width": 390, "height": 844}); page.wait_for_timeout(300); seen = lambda: page.evaluate("[...document.querySelectorAll('#euZoom button')].filter(b => b.offsetParent).map(b => b.dataset.zoom)")
    c.ok(seen() == ["in"] and vb() == [206, 92, 556, 572], "telefonon a teljes térkép látszik, csak a nagyítás gombjával"); page.click('.eu-tip.pin button'); page.click('#euZoom [data-zoom="in"]'); c.ok(vb()[2] < 556 and seen() == ["in", "out", "all"], "nagyítva megjelenik a kicsinyítés és az Egész Európa gomb")
    page.context.close()


def late(c):
    """A határadatok fele az utolsó három órából hiányzik, ahogy élőben szokott: az áramlás a legfrissebb teljes órán nyílik, a frissebbek elérhetők."""
    raw = json.loads((ROOT / "demo-europe.json").read_text(encoding="utf-8")); whole = c.page("&r=flow"); m = whole.evaluate(MODEL); last = whole.evaluate("()=>document.querySelector('#euPlay input').value"); whole.context.close()
    stamps = raw.get("flow_ts") or raw["ts"]; keep = [i for i, t in enumerate(stamps) if any(p["mw"][i] is not None for p in raw["flows"])]
    for k, p in enumerate(sorted(raw["flows"], key=lambda p: -sum(abs(x or 0) for x in p["mw"]))):
        if k % 2 == 0:
            p["mw"] = [None if i in keep[-3:] else x for i, x in enumerate(p["mw"])]
    page = c.page("&r=flow", swap={"demo-europe.json": json.dumps(raw)}); slide = lambda: int(page.input_value("#euPlay input")); arrows = lambda: page.locator("#euFl .eu-ar").count()
    now = page.evaluate("async()=>{const g=f=>fetch(GF.at(f)).then(r=>r.json()),m=GFEuropa.model(...await Promise.all(['demo-countries.json','demo-europe.json','demo-engineer.json'].map(g)));return [m.now-m.flowFrom,m.flowNow-m.flowFrom,GFEuropa.clock(m.ts[m.flowNow])]}")
    full = arrows()
    c.ok(str(now[0]) == last and slide() == now[1] < now[0] and now[2] in page.inner_text("#euWhen") and now[2] in page.inner_text("#euUnder") and "a legfrissebb óra, amelyre a zömük megvan" in page.inner_text("#euUnder"), "késő határadatnál az áramlás a legfrissebb teljes órán nyílik, és ezt ki is írja (%s óra, %d nyíl)" % (now[2], full))
    c.ok(now[2] in page.inner_text("#euBal"), "a kiadó és vevő országok kártyája ugyanazt az órát mutatja")
    page.click('#euSeg [data-layer="price"]'); c.ok(slide() == m["hours"] and m["last"] in page.inner_text("#euWhen") and "határadatok órákkal" not in page.inner_text("#euUnder"), "az ár rétege a legfrissebb órán áll")
    page.click('#euSeg [data-layer="flow"]'); c.ok(slide() == now[1] and arrows() == full, "vissza az áramlásra: megint a teljes óra")
    page.evaluate("n=>{const r=document.querySelector('#euPlay input');r.value=n;r.dispatchEvent(new Event('input',{bubbles:true}))}", now[0])
    c.ok(arrows() < full and "még nem érkezett meg minden határ adata" in page.inner_text("#euUnder"), "a csúszkával a frissebb óra is megnézhető, a hiány jelzésével (%d nyíl)" % arrows())
    page.click('#euSeg [data-layer="price"]'); page.click('#euSeg [data-layer="flow"]'); c.ok(slide() == now[0], "a látogató választotta óra rétegváltáskor megmarad")
    page.context.close()


def thick(page):
    """Az első vonal várt vastagsága a hozzá tartozó mért teljesítményből."""
    return page.evaluate("async()=>{const f=document.querySelector('#euFl [data-f]').getAttribute('data-f').split('>'),g=x=>fetch(GF.at(x)).then(r=>r.json()),m=GFEuropa.model(...await Promise.all(['demo-countries.json','demo-europe.json','demo-engineer.json'].map(g)));return GFEuropa.thick(GFEuropa.flows(m,m.now).find(x=>x.from===f[0]&&x.to===f[1]).mw)}")


def gaps(c):
    page = c.page("&r=flow", reduced_motion="reduce")
    c.ok(page.evaluate("getComputedStyle(document.querySelector('.eu-ch')).animationName") == "none" and page.locator("#euFl .eu-ar").count() >= 5 and page.locator('[data-opt="move"]').is_disabled(), "csökkentett mozgásnál a nyilak állnak, az irány így is látszik, a mozgás kapcsolója nem ígér semmit")
    page.locator("#euScene").scroll_into_view_if_needed(); page.wait_for_selector("#euScene[data-ready] canvas", timeout=10000)
    c.ok(not moves(page) and not page.locator("#euScene .sc-play").is_visible(), "csökkentett mozgásnál a jelenet állókép, lejátszógomb nélkül")
    page.context.close()
    page = c.page()
    page.locator("#euScene").scroll_into_view_if_needed(); page.wait_for_selector("#euScene[data-ready] canvas", timeout=10000); page.wait_for_timeout(400)
    on = page.evaluate("document.querySelector('#euScene').scene.playing"); page.evaluate("scrollTo(0,0)"); page.wait_for_timeout(500)
    c.ok(on and not page.evaluate("document.querySelector('#euScene').scene.playing"), "a jelenet csak akkor játszik, ha látszik")
    page.locator("#euScene .ed-strip svg").scroll_into_view_if_needed(); b = page.locator("#euScene .ed-strip svg").bounding_box(); page.mouse.click(b["x"] + b["width"] * 6.5 / 24, b["y"] + 30); page.wait_for_timeout(200)
    c.ok(page.input_value("#euScene input") == "6" and page.evaluate(SCENE)["load"] == page.evaluate(SCENE)["want"], "az óránkénti sávra kattintva a jelenet arra az órára ugrik")
    strip = page.locator("main .tp").inner_text(); text = page.locator("main").inner_text().replace(strip, "", 1)      # a témasáv menü: a magyar oldalra csak hivatkozik
    c.ok("Magyarország" in strip and not re.search(r"\b(Paks|MAVIR|HUPX|Magyarország most|magyar rendszer)\b", text), "az Európa oldalon nincs külön magyar tartalom")
    page.context.close()
    page = c.page("&lang=hu", block=("demo-countries.json",))
    page.locator("#euScene").scroll_into_view_if_needed(); page.wait_for_function("/Most nincs elég/.test(document.querySelector('#euScene').textContent)", timeout=10000)
    c.ok(not page.locator("#euScene canvas").count(), "termelési adat nélkül a jelenet helyén szöveges jelzés áll")
    page.evaluate("scrollTo(0,0)"); page.click('#euSeg [data-layer="gen"]'); page.wait_for_timeout(200); nums = [page.inner_text('.rs-c[data-k="gen"]'), page.inner_text("#euNums")]
    c.ok("nincs adat" in nums[0] and "nincs adat" in nums[1] and not re.search(r"\b0\b", nums[0] + nums[1]), "termelési adat nélkül „nincs adat” áll, nem 0 (%s)" % " | ".join(nums).replace("\n", " "))
    page.context.close()
    page = c.page("&lang=hu", block=("demo-countries.json", "demo-europe.json", "demo-engineer.json", "demo-frequency.json"))
    text = page.locator("main").inner_text()
    c.ok("Az adatok most nem érhetők el." in text and text.count("nincs adat") >= 5 and not re.search(r"\b(NaN|undefined|null|Infinity)\b", text), "minden adat nélkül is olvasható a lap, és kimondja, hogy nincs adat")
    page.click('#euSeg [data-layer="price"]'); page.click('#euSeg [data-layer="flow"]'); page.fill("#euQ", "Ausztria"); page.press("#euQ", "Enter")
    c.ok("Ausztria" in page.inner_text(".eu-tip.pin") and page.locator("#euPlay button").is_disabled(), "adat nélkül a kezelőszervek nem okoznak hibát")
    page.context.close()
    page = c.page("&lang=hu&r=grid"); page.wait_for_selector("#euG .eu-gl", state="attached")
    c.ok(page.locator('#euSeg [aria-pressed="true"]').get_attribute("data-layer") == "grid" and "Az európai villamosenergia-hálózat" in page.inner_text("#euUnder"), "közvetlen hivatkozással a térkép a hálózattal nyílik")
    page.context.close()
    page = c.page("&lang=hu", block=("gfeugrid.js",)); page.click('#euSeg [data-layer="grid"]'); page.wait_for_timeout(600)
    c.ok("A hálózat térképe most nem érhető el." in page.inner_text("#euUnder"), "hiányzó hálózati rajznál szöveges jelzés")
    page.context.close()
    page = c.page("&lang=hu", block=("plants-eu.json",))
    page.wait_for_timeout(600)
    c.ok("Az erőműlista most nem érhető el." in page.inner_text("#euUnder"), "hiányzó erőműlistánál szöveges jelzés")
    page.context.close()


ENERGY = """async()=>{const g=f=>fetch(GF.at(f)).then(r=>r.json()),[C,E,X,D]=await Promise.all(['demo-countries.json','demo-europe.json','demo-engineer.json','eu-energy.json'].map(g)),m=GFEuropa.model(C,E,X),F=GFEuDay.frames(GFEuropa,m),
  n=(s,q)=>s.reduce((a,b)=>a+(b||0),0),T=D.data.EU27,L=D.periods.length,y=D.periods.indexOf('2021-01'),Z=GFEuropa.EU27,H=GFEuEnergy.hours(GFEuropa,GFEuDay,m,F.to,24,Z),H2=GFEuEnergy.hours(GFEuropa,GFEuDay,m,F.to,24),W=GFEuEnergy.region(D,'EUR',GFEuropa.COUNTRIES),V=W.data.EU27,eu=F.load.set.filter(z=>Z.includes(z));
  return {load:Math.round(n(F.load.v.map((_,i)=>n(eu.map(z=>GFEuDay.demand(GFEuropa,m,z,F.from+i)))))/1000),load2:Math.round(n(F.load.v)/1000),gen2:Math.round(H2.total/1000),roll2:n(V.total.slice(L-12))*1000,hydro:n(T.hydro.slice(L-12)),hydro2:n(V.hydro.slice(L-12)),norway:n(D.data.NO.hydro.slice(L-12)),more:W.more.length,gen:Math.round(H.total/1000),day:Math.round(H.total),roll:n(T.total.slice(L-12))*1000,wind:n(T.wind.slice(L-12)),y2021:n(T.total.slice(y,y+12))*1000,last:T.total[L-1]*1000,prev:T.total[L-2]*1000,months:L}}"""


def energy(c):
    """Megtermelt energia (E65): a számok a két adatfájlból újraszámolva, az időszakok, a források és a hiányjelzések."""
    near = lambda page: (page.locator("#szamokban").scroll_into_view_if_needed(), page.wait_for_selector("#szamokban[data-ready]", state="attached", timeout=10000), page.wait_for_timeout(200))
    mwh = lambda page: number(page.inner_text("#enSum .m"))
    page = c.page("&lang=hu"); near(page); want = page.evaluate(ENERGY); tile = lambda k: page.inner_text('#enTiles [data-k="%s"] dd:not(.n)' % k)
    c.ok(page.locator("#enTiles .en-tile").count() == 8 and number(tile("load")) == want["load"] and number(tile("gen")) == want["gen"] and "nincs adat" not in page.inner_text("#enTiles"), "a 24 óra nyolc csempéje az adatfájlból számolt érték (%s GWh)" % want["gen"])
    c.ok(mwh(page) == want["roll"] and "TWh" in page.inner_text("#enSum .v") and number(page.inner_text('#enSum [data-k="wind"] b')) == round(want["wind"] / 1000), "alapból az elmúlt 12 hónap, EU-27: %d MWh" % want["roll"])
    c.ok(page.locator("#enSum [data-k]").count() == 8 and page.locator("#enWhere .en-rows b").count() == 8 and "Nap" in page.inner_text("#enWhere h3"), "nyolc forrás és a naptermelés nyolc legnagyobb országa")
    page.click('#enSum [data-k="coal"]')
    c.ok("Szén" in page.inner_text("#enWhere h3") and "Lengyelország" in page.inner_text("#enWhere") and page.locator("#enChart .dim").count() > 20 and page.evaluate("document.activeElement.dataset.k") == "coal", "a kiválasztott forrás országai és kiemelése, a billentyűzet helye megmarad")
    # E75: közös területválasztó. Bármelyik szakaszban átállítva mindegyik vált: csempék, összesítő, országlista, grafikon, hosszú táv
    seg = lambda: page.evaluate("[...document.querySelectorAll('[data-area-seg] [aria-pressed=true]')].map(b=>b.dataset.a).join()")
    page.click('#enSum [data-k="hydro"]'); tw = lambda v: "%d TWh" % round(v / 1000); nor = page.inner_text("#enWhere .en-nor"); rows = page.inner_text("#enWhere")
    c.ok(seg() == "EU,EU,EU" and page.inner_text("#enSum .k").startswith("EU\u201127") and "Norvégia\n" not in rows and tw(want["hydro"]) in nor and tw(want["hydro"] + want["norway"]) in nor, "EU-27: a listában csak tagállam van, a víz Norvégiával és nélküle is olvasható: " + nor)
    page.click('#szamokban [data-a="EUR"]'); page.wait_for_timeout(200); nor = page.inner_text("#enWhere .en-nor")
    c.ok(seg() == "EUR,EUR,EUR" and number(tile("load")) == want["load2"] and number(tile("gen")) == want["gen2"] and mwh(page) == want["roll2"] and "Európa, %d ország" % (27 + want["more"]) in page.inner_text("#enSum .k"), "Európa: a csempék és az összesítő is átáll (%d MWh)" % want["roll2"])
    c.ok(page.inner_text("#enWhere .en-rows span").startswith("Norvégia") and tw(want["hydro2"]) in nor and tw(want["hydro2"] - want["norway"]) in nor and "Európa" in page.inner_text("#enChart h3") and "Egyesült Királyság" in page.inner_text("#enNote") and page.inner_text("#enTrendNote").startswith("Európa"), "Európa: Norvégia a lista élén, a kimaradó országok megnevezve, a grafikonok is átállnak")
    page.click("#enTab summary"); page.wait_for_timeout(150); many = page.locator("#enTabBody tbody tr").count(); page.click('#valtozas [data-a="EU"]'); page.wait_for_timeout(200)
    c.ok(many >= 35 and page.locator("#enTabBody tbody tr").count() == 28 and mwh(page) == want["roll"] and page.evaluate("localStorage.getItem('gf-area')") == "EU", "visszaváltva a táblázatban a 27 tagállam és az összeg marad"); page.click("#enTab summary"); page.click('#enSum [data-k="coal"]')
    page.click('#enSeg [data-p="month"]'); a = mwh(page); page.click('#enStep [data-d="prev"]'); b = mwh(page)
    c.ok(a == want["last"] and b == want["prev"] and page.locator("#enChart .c").count() == want["months"], "hónap: a legfrissebb, majd az előző; a grafikon minden hónapot mutat")
    page.click('#enSeg [data-p="year"]'); box = page.locator("#enChart .c").nth(4).bounding_box(); page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2); page.wait_for_timeout(100); tip = page.inner_text("#enChart .eu-tip")
    page.mouse.click(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    c.ok(tip.startswith("2021") and "Összesen" in tip and mwh(page) == want["y2021"] and page.inner_text("#enStep output").startswith("2021") and "Olaszország" in page.inner_text("#enNote"), "a 2021-es oszlopra kattintva a 2021-es év; a le nem bontott olasz adat megnevezve")
    page.click("#enTab summary"); page.wait_for_timeout(150)
    c.ok(page.locator("#enTabBody tbody tr").count() == 28 and "–" in page.inner_text("#enTabBody"), "minden tagállam táblázatban, a hiány kötőjel")
    page.click('#enSeg [data-p="day"]')
    c.ok(mwh(page) == want["day"] and page.locator("#enChart .c").count() == 24 and not page.locator("#enStep").is_visible(), "24 óra: ugyanaz az összeg, mint a csempén, 24 oszlop")
    page.click('#enSeg [data-p="week"]'); c.ok(mwh(page) > want["day"] * 5 and page.locator("#enChart .c").count() == 168, "hét nap, óránként")
    page.locator("#enTrend").scroll_into_view_if_needed(); t = page.locator("#enTrend svg").bounding_box(); page.mouse.move(t["x"] + 90, t["y"] + 120); page.wait_for_timeout(100)
    c.ok(page.locator("#enTrend .l:not(.part)").count() == 7 and page.locator("#enTrend .part").count() == 3 and "Olaszország" in page.inner_text("#enTrend .eu-tip") and page.locator("#enFacts li").count() == 3, "hosszú táv: hét vonal, a hiányos szakasz szaggatott és megnevezett, három megállapítás")
    page.context.close()
    for width, lang in ((390, "en"), (320, "hu")):
        page = c.page("&lang=" + lang, width, 800); near(page); bad = []
        for k in ("day", "week", "month", "roll", "year"):
            page.click('#enSeg [data-p="%s"]' % k); page.wait_for_timeout(120)
            bad += page.evaluate("""()=>{const W=innerWidth,o=[];if(document.documentElement.scrollWidth>W)o.push('túlcsordul');for(const s of ['enTiles','enSum','enWhere','enChart','enTrend','enFacts','enNote'])for(const e of document.getElementById(s).querySelectorAll('*')){const r=e.getBoundingClientRect();if(r.width&&(r.right>W+1||r.left<-1)&&getComputedStyle(e).visibility!=='hidden')o.push(s+' '+e.tagName+' '+e.textContent.slice(0,20));if(!e.children.length&&e.textContent.trim()&&r.width&&parseFloat(getComputedStyle(e).fontSize)<11)o.push('apró: '+e.textContent)}
              const t=[...document.querySelectorAll('#enChart text,#enTrend text')].map(e=>[e.textContent,e.getBoundingClientRect(),e.closest('svg')]);t.forEach(([a,r,s],i)=>t.forEach(([b,q,u],j)=>{if(j<i&&s===u&&r.left<q.right-1&&q.left<r.right-1&&r.top<q.bottom-3&&q.top<r.bottom-3)o.push(a+' × '+b)}));return o}""")
            text = " ".join(page.inner_text("#" + i) for i in ("szamokban", "energia", "valtozas"))
            if re.search(r"\b(NaN|undefined|null|Invalid)\b", text) or lang == "en" and re.search(r"[áéíóöőúüűÁÉÍÓÖŐÚÜŰ]", text.replace("Türkiye", "")):
                bad.append("%s: hibás szöveg %s" % (k, re.findall(r"\S*[áéíóöőúűÁÉÍÓÖŐÚŰ]\S*|NaN|undefined|Invalid", text)[:5]))
        c.ok(not bad, "%d px, %s: az energiarész minden időszakban belefér, olvasható, a feliratok nem takarják egymást %s" % (width, lang, bad[:5]))
        page.context.close()
    page = c.page("&lang=hu", block=("eu-energy.json",)); near(page)
    c.ok(page.locator("#enChart .c").count() == 168 and "nem érhetők el" in page.inner_text("#enTrend"), "havi adat nélkül az óránkénti hét látszik, a hosszú távú rész szöveges jelzés"); page.click('#enSeg [data-p="year"]')
    c.ok("nincs adat" in page.inner_text("#enSum"), "havi adat nélkül az év helyén jelzés"); page.context.close()
    page = c.page("&lang=hu", block=("demo-countries.json",)); near(page); text = page.inner_text("#enTiles")
    c.ok(text.count("nincs adat") == 8 and not re.search(r"\d+ (GWh|GW)", text) and page.locator("#enChart .c").count() == 10, "óránkénti adat nélkül a csempéken „nincs adat”, a hosszú távú rész működik"); page.click('#enSeg [data-p="day"]')
    c.ok("nincs adat" in page.inner_text("#enSum"), "óránkénti adat nélkül a 24 óra helyén jelzés"); page.context.close()
    page = c.page("&lang=hu", block=("gfeuenergy.js",)); near(page)
    c.ok("nem tölthető be" in page.inner_text("#enSum"), "hiányzó modulnál szöveges jelzés"); page.context.close()


def run(fn):
    with sync_playwright() as p:
        case = Case(p.chromium.launch())
        try:
            fn(case)
        except Exception as e:                                                  # noqa: BLE001 – a vizsgálat neve is kell a hibához
            case.ok(False, "%s megszakadt: %s" % (fn.__name__, str(e)[:400]))
        case.ok(not case.errors, "%s: nincs JavaScript-hiba %s" % (fn.__name__, case.errors[:3]))
        case.browser.close()
    return case.out


FN = [f for f in (views, layers, controls, panel, odd, questions, order, polish, styles, collection, zoom, late, gaps, energy) if not sys.argv[1:] or f.__name__ in sys.argv[1:]]       # egy-egy vizsgálat külön is futtatható
with ThreadPoolExecutor(4) as pool:
    results = [r for out in pool.map(run, FN) for r in out]
server.shutdown()
for good, what in results:
    print(("  ok   " if good else "  HIBA ") + what)
bad = sum(not good for good, _ in results)
print("MINDEN OK · %d ellenőrzés" % len(results) if not bad else "%d HIBA" % bad)
sys.exit(1 if bad else 0)
