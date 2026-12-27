"""Főoldal (E09) valódi böngészőben, demó adattal: élő Európa-térkép, rétegváltó, 24 órás visszajátszás, keresés, fő számok, megállapítások, kártyák.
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
  const i=m.now,T=G.totals(m,i),P=G.extremes(m,i);return {gen:T.gen,share:T.share,n:T.n,hi:P&&P.hi.v,lo:P&&P.lo.v,hu:G.share(m,'HU',i),price:Object.keys(GFEuMap.shapes).filter(z=>G.of(G.price,m,z,i)!=null).length,
  fl:G.flows(m,i).filter(f=>f.mw>=50&&GFEuMap.links[f.key]).map(f=>f.from+'>'+f.to).sort(),hours:m.to-m.from,first:G.clock(m.ts[m.from]),last:G.clock(m.ts[m.to]),
  net:Object.fromEntries(['HU','DE_LU','FR','AT','CH','PL'].map(z=>{const l=m.flows.filter(p=>p.a===z||p.b===z);return [z,l.some(p=>p.mw[i]==null)?null:l.reduce((s,p)=>s+(p.b===z?1:-1)*p.mw[i],0)]}))}}"""
# a nyilak képpontban: hossz és szárvastagság az alakzat csúcsaiból; a mért teljesítmény mellettük
ARROWS = """()=>{const o=document.querySelector('.eu-over'),k=o.getBoundingClientRect().width/o.viewBox.baseVal.width;return [...document.querySelectorAll('#euFl [data-f]')].map(g=>{
  const q=g.querySelector('.eu-ar').getAttribute('d').match(/-?[\\d.]+/g).map(Number),P=[];for(let i=0;i<q.length;i+=2)P.push([q[i]*k,q[i+1]*k]);const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),tail=[(P[0][0]+P[6][0])/2,(P[0][1]+P[6][1])/2];
  return {f:g.getAttribute('data-f'),len:d(tail,P[3]),w:d(P[0],P[6]),head:d(P[2],P[4])}})}"""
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


# a nap technológiája naponta más: a teszt mindig a leghosszabb kérdést kapja, hogy a lap hossza egyik napon se lépje át a határt
PICK, LONG = "Math.floor(Date.now() / 864e5) % TECH.length", "TECH.reduce((a, x, i) => two(x.t).length > two(TECH[a].t).length ? i : a, 0)"


def longest(route):
    text = (ROOT / "assets/gfeuropa.js").read_text(encoding="utf-8")
    assert text.count(PICK) == 1, "a nap technológiájának választása átíródott"
    route.fulfill(body=text.replace(PICK, LONG), content_type="text/javascript; charset=utf-8")


class Case:
    """Egy vizsgálat a saját böngészőjében; az eredmények sorban gyűlnek, hogy a szálak kiírása ne keveredjen."""

    def __init__(self, browser):
        self.browser, self.out, self.errors = browser, [], []

    def ok(self, cond, what):
        self.out.append((bool(cond), what))

    def page(self, query="", width=1440, height=900, theme="dark", ready=True, block=(), swap=None, **ctx):
        page = self.browser.new_context(viewport={"width": width, "height": height}, **ctx).new_page()
        page.route("**/gfeuropa.js*", longest)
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


def views(c):
    screens = {}
    for width, height, theme, lang in ((1440, 900, "dark", "hu"), (1440, 900, "light", "en"), (390, 844, "light", "hu"), (320, 700, "dark", "en")):
        page = c.page("&lang=" + lang, width, height, theme)
        page.wait_for_function("/\\d/.test([...document.querySelectorAll('#euNums .eu-num dd:not(.n)')].pop().textContent)", timeout=8000)   # a frekvencia külön fájlból jön
        tag, s, m = "%d px, %s, %s" % (width, theme, lang), page.evaluate(LAYOUT), page.evaluate(MODEL)
        screens[width, lang] = s["screens"]
        nums = page.locator("#euNums .eu-num dd:not(.n)").all_inner_texts()
        c.ok(s["zones"] == 50 and s["over"] <= 0, "%s: 50 árzóna a térképen, nincs vízszintes túlcsordulás (%s, %s px)" % (tag, s["zones"], s["over"]))
        c.ok(s["n"] >= 5 and s["px"] >= 11 and not s["hit"], "%s: %d felirat, a legkisebb %.1f px, egyik sem takar másikat %s" % (tag, s["n"], s["px"], s["hit"]))
        c.ok(not s["clip"], "%s: egyetlen szám vagy cím sincs levágva %s" % (tag, s["clip"]))
        c.ok(len(nums) == 5 and number(nums[0]) == round(m["gen"] / 1000) and number(nums[1]) == round(m["share"]) and number(nums[2]) == round(m["hi"]) and number(nums[3]) == round(m["lo"]) and 49 < number(nums[4]) < 51,
             "%s: az öt fő szám az adatfájlból számolt érték (%s)" % (tag, [n.replace("\n", " ") for n in nums]))
        c.ok(page.locator("#euOdd li b").count() == 3 and all(len(t) > 20 for t in page.locator("#euOdd li p").all_inner_texts()), tag + ": három megállapítás, mindegyik indoklással")
        page.locator("#euScene").scroll_into_view_if_needed()     # Európa egy nap mozgásban (E39): betölt, mozog, a számai az adatfájlból jönnek
        page.wait_for_selector("#euScene[data-ready] canvas", timeout=10000); page.wait_for_timeout(500)
        d = page.evaluate(SCENE)
        c.ok(d["hours"] == 24 and d["load"] == d["want"] and d["load"] > 0, "%s: a jelenet 24 órát mutat, a kiírt fogyasztás az adatfájl összege (%s GW, %d ország)" % (tag, d["load"], d["n"]))
        c.ok(not d["hit"] and not d["out"], "%s: a jelenet feliratai nem takarják egymást, és nem lógnak ki %s" % (tag, d["hit"] or d["out"]))
        c.ok(moves(page), tag + ": a jelenet mozog")
        page.locator("#euPlant").scroll_into_view_if_needed()     # erőművek működés közben (E33): kattintás nélkül látszik és mozog, a gombok másik erőmű rajzát hozzák
        page.wait_for_selector("#euPlant .tr svg", timeout=8000); page.wait_for_timeout(500)
        moving = "document.querySelector('#euPlant').getAnimations({ subtree: true }).filter(a => a.playState === 'running').length"
        n0, first = page.evaluate(moving), page.locator("#euPlant").inner_text(); page.locator('#euKinds [data-kind="wind"]').click(); page.wait_for_function("t => document.querySelector('#euPlant .tr svg') && document.querySelector('#euPlant').innerText !== t", arg=first, timeout=8000); page.wait_for_timeout(500)
        c.ok(n0 >= 3 and page.evaluate(moving) >= 3 and page.locator("#euKinds button").count() == 10 and page.locator('#euKinds [aria-pressed="true"]').count() == 1, "%s: az atomerőmű és a szélerőmű rajza is látszik és mozog" % tag)
        page.locator("#euTech").scroll_into_view_if_needed()
        page.wait_for_selector("#euTech svg polygon, #euTech svg path", state="attached", timeout=8000)
        c.ok([a.split("?")[0] for a in page.eval_on_selector_all(".eu-go a", "a=>a.map(x=>x.getAttribute('href'))")] == ["orszagok.html", "eromuvek.html", "elemzesek.html"] or
             "technologia.html?t=" in page.get_attribute("#euTech", "href"), tag + ": három továbbvezető kártya, a nap technológiájának rajzával")
        text = page.locator("main").inner_text()
        c.ok(not re.search(r"\b(NaN|undefined|null)\b", text), tag + ": nincs NaN, undefined vagy null a szövegben")
        if lang == "en":
            hu = [w for w in re.findall(r"\S*[áéíóöőúüűÁÉÍÓÖŐÚÜŰ]\S*", text + " " + page.get_attribute("#euQ", "placeholder") + " " + page.get_attribute(".eu-base", "aria-label"))]
            c.ok(not hu and page.locator("h1").inner_text() == "Europe now", "%s: az angol nézetben nem marad magyar szöveg %s" % (tag, hu[:6]))
        page.context.close()
    c.ok(screens[1440, "hu"] <= 4 and screens[390, "hu"] <= 2 * screens[1440, "hu"], "a lap hossza %.1f képernyő asztalin (határ: 4) és %.1f telefonon (határ: az asztali kétszerese)" % (screens[1440, "hu"], screens[390, "hu"]))


def layers(c):
    page = c.page()
    m, press = page.evaluate(MODEL), lambda l: page.click('#euSeg [data-layer="%s"]' % l)
    fill = lambda z: page.evaluate("z=>getComputedStyle(document.querySelector('[data-z='+z+']')).fill", z)
    c.ok(page.get_attribute('#euSeg [data-layer="flow"]', "aria-pressed") == "true", "a térkép az áramlás rétegével nyílik (E40)")
    big = page.evaluate("()=>{const r=document.querySelector('#euMap').getBoundingClientRect();return [r.width,document.documentElement.clientWidth,r.height/innerHeight,r.bottom]}")
    c.ok(big[0] == big[1] and big[2] >= 0.8 and big[3] <= 900, "asztali gépen a térkép az ablak teljes szélességét és magasságának %d %%-át tölti ki" % (100 * big[2]))
    over = page.evaluate("()=>{const q=['#euFind','#h-europa-most','#euNums','#euUnder','#euZoom','.eu-now .gf-cam'].map(s=>[s,document.querySelector(s).getBoundingClientRect()]),h=[];q.forEach((a,i)=>q.slice(0,i).forEach(b=>{if(a[1].left<b[1].right&&b[1].left<a[1].right&&a[1].top<b[1].bottom&&b[1].top<a[1].bottom)h.push(a[0]+'/'+b[0])}));return h}")
    c.ok(not over, "a térképre tett dobozok nem takarják egymást %s" % over)
    rgb = lambda z: [int(x) for x in re.findall(r"\d+", fill(z))[:3]]; page.wait_for_timeout(500)
    known = {z: v for z, v in m["net"].items() if v is not None and abs(v) >= 300}
    c.ok(len(known) >= 3 and all((rgb(z)[0] > rgb(z)[2]) == (v > 0) for z, v in known.items()), "az ország színe a mért egyenleg: kék a kivitel, vörös a behozatal %s" % {z: round(v) for z, v in known.items()})
    a = page.evaluate(ARROWS); flow = dict(zip(m["fl"], m["fl"])); a.sort(key=lambda x: x["w"])
    c.ok(len(a) == len(flow) and min(x["len"] for x in a) >= 30 and a[0]["w"] >= 3.2 and all(x["head"] >= x["w"] + 5 for x in a) and a[-1]["w"] > 1.4 * a[0]["w"],
         "a nyilak jól láthatók: legalább %.0f px hosszúak, a szár %.1f–%.1f px, a hegy szélesebb nála" % (min(x["len"] for x in a), a[0]["w"], a[-1]["w"]))
    press("gen"); page.wait_for_timeout(500)
    c.ok(number(page.locator('.eu-lab[data-c="HU"]').text_content()) == round(m["hu"]), "Magyarország felirata a nap- és szélarány")
    small = page.evaluate(ARROWS); c.ok(len(small) >= 5 and small[0]["w"] < a[-1]["w"] and "nyilak" in page.inner_text("#euUnder"), "a többi rétegen is látszanak a nyilak, vékonyabban (%d)" % len(small))
    green = fill("HU")
    press("price"); page.wait_for_timeout(500)
    c.ok(fill("HU") != green and "€/MWh" in page.inner_text(".eu-key") and page.locator(".eu-z.none").count() == 50 - m["price"], "árréteg: más színskála, a hiányzó ár sávozott (%d zóna)" % (50 - m["price"]))
    press("co2")
    c.ok("BECSÜLT" in page.inner_text("#euUnder") and "g/kWh" in page.inner_text(".eu-key"), "a CO₂-réteg becslésként van jelölve")
    press("flow")
    got = sorted(page.eval_on_selector_all("#euFl [data-f]", "a=>a.map(e=>e.getAttribute('data-f'))"))
    c.ok(got == m["fl"] and len(got) >= 5 and page.locator("#euFl .eu-ar").count() == len(got), "áramlásréteg: minden 50 MW feletti határ a mért irányba mutató nyíllal (%d)" % len(got))
    run = "()=>{const e=document.querySelector('.eu-dt');return getComputedStyle(e).animationPlayState}"
    c.ok(page.evaluate(run) == "running", "a pontok mozognak, amíg a térkép látszik")
    page.evaluate("scrollTo(0,document.body.scrollHeight)"); page.wait_for_timeout(400)
    c.ok(page.evaluate(run) == "paused", "a képernyőn kívüli térkép áll")
    page.evaluate("scrollTo(0,0)"); page.wait_for_timeout(200)
    c.ok("plants-eu.json" not in c.asked, "az erőműlista addig nem töltődik, amíg nem kérik")
    press("plants"); page.wait_for_selector("#euP circle", state="attached")
    n = page.evaluate("()=>Promise.all(['plants-eu.json','plants3.json'].map(f=>fetch(f).then(r=>r.json()))).then(a=>a[0].plants.filter(p=>p.lat!=null&&!p.s).length+a[1].plants.filter(p=>p.mw>=100&&p.lat).length)")
    c.ok(page.locator("#euP circle").count() == n and n > 1500 and page.locator("#euPlay button").is_disabled(), "erőműréteg: %d erőmű, a visszajátszás itt nem érhető el" % n)
    b = page.locator("#euP circle").nth(0).bounding_box()                    # a legnagyobb; a lista nagyság szerint rendezett
    page.mouse.click(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
    c.ok(page.locator(".eu-tip.pin").is_visible() and number(page.inner_text(".eu-tip .v")) > 2000, "kattintásra az erőmű neve és teljesítménye olvasható (%s)" % page.inner_text(".eu-tip").replace("\n", " "))
    dark = page.evaluate("getComputedStyle(document.querySelector('.eu-z')).fill")
    page.click(".themebtn:not(.motionbtn)"); page.wait_for_timeout(400)
    c.ok(page.evaluate("getComputedStyle(document.querySelector('.eu-z')).fill") != dark, "témaváltáskor a térkép is átszíneződik")
    page.context.close()


def controls(c):
    page = c.page()
    m, out = page.evaluate(MODEL), lambda: page.inner_text("#euPlay output").split()[-1]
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
    page.fill("#euQ", "magyar"); page.press("#euQ", "Enter")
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
    c.ok(page.inner_text("h1") == "Europe now" and "Generation" in page.inner_text("#euNums") and "Hungary" in page.inner_text("#euTabBody") and "Countries" in page.inner_text("#euBal"), "nyelvváltáskor a számok, a táblázat és a kártyák is angolul állnak")
    page.click("#gfLangBtn"); page.wait_for_timeout(300)
    c.ok("Termelés" in page.inner_text("#euNums"), "visszaváltva magyar")
    # megosztott kép: a feliratok és a sávozás is rajta van
    page.click("#europa-most .gf-cam"); page.wait_for_selector(".gfsh [data-act=svg]:not([disabled])", timeout=15000)
    with page.expect_download() as d:
        page.click(".gfsh [data-act=svg]")
    svg = Path(d.value.path()).read_text(encoding="utf-8")
    inner = page.evaluate("s=>decodeURIComponent(escape(atob(s)))", re.search(r"svg\+xml;base64,([^\"]+)", svg).group(1))
    c.ok('id="euHatch"' in inner and "paint-order: stroke" in inner.replace("paint-order:stroke", "paint-order: stroke"), "a megosztott képen a sávozás és a feliratok is megmaradnak")
    page.context.close()


def zoom(c):
    """Nagyítás gombbal, görgővel, dupla kattintással; húzás; vissza az egész térképre. A görgő önmagában az oldalt görgeti."""
    page = c.page(); vb = lambda: [float(x) for x in page.get_attribute(".eu-base", "viewBox").split()]; whole = vb()
    n = page.locator(".eu-lab.f").count(); page.click('#euZoom [data-zoom="in"]'); one = vb(); page.click('#euZoom [data-zoom="in"]'); two = vb()
    c.ok(whole[2] > one[2] > two[2] and one[0] >= whole[0] and page.get_attribute(".eu-over", "viewBox") == page.get_attribute(".eu-base", "viewBox"), "a gomb nagyít, a két réteg együtt mozog")
    c.ok(page.locator(".eu-lab.f").count() > 0 and abs(page.evaluate(ARROWS)[0]["w"] - thick(page)) < 0.2, "nagyítva a nyilak vastagsága képpontban nem változik (%d, majd %d felirat)" % (n, page.locator(".eu-lab.f").count()))
    page.mouse.move(700, 400); page.mouse.down(); page.mouse.move(560, 340, steps=5); page.mouse.up(); drag = vb()
    c.ok(drag[0] > two[0] and drag[1] > two[1] and drag[2] == two[2] and page.locator(".eu-tip.pin").count() == 0, "nagyítva húzható, és a húzás nem számít kattintásnak")
    page.wait_for_timeout(300); y = page.evaluate("scrollY"); page.mouse.wheel(0, 200); page.wait_for_timeout(300)
    c.ok(vb() == drag and page.evaluate("scrollY") > y, "a görgő az oldalt görgeti, nem a térképet"); page.evaluate("scrollTo(0,0)")
    page.keyboard.down("Control"); page.mouse.move(700, 400); page.mouse.wheel(0, -100); page.keyboard.up("Control"); page.wait_for_timeout(200)
    c.ok(vb()[2] < drag[2], "Ctrl + görgő nagyít")
    page.focus('#euZoom [data-zoom="in"]'); at = vb(); page.keyboard.press("ArrowLeft"); c.ok(vb()[0] < at[0], "a gombokról a nyílbillentyűk is léptetik")
    page.click('#euZoom [data-zoom="all"]'); c.ok(vb() == whole and page.locator('#euZoom [data-zoom="out"]').is_disabled(), "az Egész Európa gomb visszaáll")
    page.mouse.dblclick(620, 480); c.ok(vb()[2] < whole[2], "dupla kattintásra is nagyít"); page.fill("#euQ", "Ausztria"); page.press("#euQ", "Enter"); c.ok(vb() == whole and "Ausztria" in page.inner_text(".eu-tip.pin"), "keresésre az egész térkép és a kijelölt ország látszik")
    page.set_viewport_size({"width": 1100, "height": 800}); page.wait_for_timeout(300); c.ok(page.evaluate("document.documentElement.scrollWidth-innerWidth") <= 0 and vb() != whole, "átméretezéskor a kivágás követi az ablakot, túlcsordulás nélkül")
    page.set_viewport_size({"width": 390, "height": 844}); page.wait_for_timeout(300); c.ok(not page.locator("#euZoom").is_visible() and vb() == [206, 92, 556, 572], "telefonon a teljes térkép látszik, nagyítógombok nélkül")
    page.context.close()


def late(c):
    """A határadatok fele az utolsó három órából hiányzik, ahogy élőben szokott: az áramlás a legfrissebb teljes órán nyílik, a frissebbek elérhetők."""
    raw = json.loads((ROOT / "demo-europe.json").read_text(encoding="utf-8")); whole = c.page(); m = whole.evaluate(MODEL); last = whole.evaluate("()=>document.querySelector('#euPlay input').value"); whole.context.close()
    stamps = raw.get("flow_ts") or raw["ts"]; keep = [i for i, t in enumerate(stamps) if any(p["mw"][i] is not None for p in raw["flows"])]
    for k, p in enumerate(sorted(raw["flows"], key=lambda p: -sum(abs(x or 0) for x in p["mw"]))):
        if k % 2 == 0:
            p["mw"] = [None if i in keep[-3:] else x for i, x in enumerate(p["mw"])]
    page = c.page(swap={"demo-europe.json": json.dumps(raw)}); slide = lambda: int(page.input_value("#euPlay input")); arrows = lambda: page.locator("#euFl .eu-ar").count()
    now = page.evaluate("async()=>{const g=f=>fetch(GF.at(f)).then(r=>r.json()),m=GFEuropa.model(...await Promise.all(['demo-countries.json','demo-europe.json','demo-engineer.json'].map(g)));return [m.now-m.from,m.flowNow-m.from,GFEuropa.clock(m.ts[m.flowNow])]}")
    full = arrows()
    c.ok(str(now[0]) == last and slide() == now[1] < now[0] and now[2] in page.inner_text("#euWhen") and now[2] in page.inner_text("#euUnder") and "a legfrissebb óra, amelyre a zömük megvan" in page.inner_text("#euUnder"), "késő határadatnál az áramlás a legfrissebb teljes órán nyílik, és ezt ki is írja (%s óra, %d nyíl)" % (now[2], full))
    c.ok(now[2] in page.inner_text("#euBal"), "a kiadó és vevő országok kártyája ugyanazt az órát mutatja")
    page.click('#euSeg [data-layer="price"]'); c.ok(slide() == now[0] and m["last"] in page.inner_text("#euWhen") and "határadatok órákkal" not in page.inner_text("#euUnder"), "az ár rétege a legfrissebb órán áll")
    page.click('#euSeg [data-layer="flow"]'); c.ok(slide() == now[1] and arrows() == full, "vissza az áramlásra: megint a teljes óra")
    page.evaluate("n=>{const r=document.querySelector('#euPlay input');r.value=n;r.dispatchEvent(new Event('input',{bubbles:true}))}", now[0])
    c.ok(arrows() < full and "még nem érkezett meg minden határ adata" in page.inner_text("#euUnder"), "a csúszkával a frissebb óra is megnézhető, a hiány jelzésével (%d nyíl)" % arrows())
    page.click('#euSeg [data-layer="price"]'); page.click('#euSeg [data-layer="flow"]'); c.ok(slide() == now[0], "a látogató választotta óra rétegváltáskor megmarad")
    page.context.close()


def thick(page):
    """Az első nyíl várt szárvastagsága a hozzá tartozó mért teljesítményből."""
    return page.evaluate("async()=>{const f=document.querySelector('#euFl [data-f]').getAttribute('data-f').split('>'),g=x=>fetch(GF.at(x)).then(r=>r.json()),m=GFEuropa.model(...await Promise.all(['demo-countries.json','demo-europe.json','demo-engineer.json'].map(g)));return GFEuropa.thick(GFEuropa.flows(m,m.now).find(x=>x.from===f[0]&&x.to===f[1]).mw)}")


def gaps(c):
    page = c.page(reduced_motion="reduce")
    c.ok(page.evaluate("getComputedStyle(document.querySelector('.eu-dt')).display") == "none" and "mozgó" not in page.inner_text("#euUnder"), "csökkentett mozgásnál nincs mozgó pont, és a szöveg sem ígér")
    page.locator("#euScene").scroll_into_view_if_needed(); page.wait_for_selector("#euScene[data-ready] canvas", timeout=10000)
    c.ok(not moves(page) and not page.locator("#euScene .sc-play").is_visible(), "csökkentett mozgásnál a jelenet állókép, lejátszógomb nélkül")
    page.context.close()
    page = c.page()
    page.locator("#euScene").scroll_into_view_if_needed(); page.wait_for_selector("#euScene[data-ready] canvas", timeout=10000); page.wait_for_timeout(400)
    on = page.evaluate("document.querySelector('#euScene').scene.playing"); page.evaluate("scrollTo(0,0)"); page.wait_for_timeout(500)
    c.ok(on and not page.evaluate("document.querySelector('#euScene').scene.playing"), "a jelenet csak akkor játszik, ha látszik")
    page.locator("#euScene .ed-strip svg").scroll_into_view_if_needed(); b = page.locator("#euScene .ed-strip svg").bounding_box(); page.mouse.click(b["x"] + b["width"] * 6.5 / 24, b["y"] + 30); page.wait_for_timeout(200)
    c.ok(page.input_value("#euScene input") == "6" and page.evaluate(SCENE)["load"] == page.evaluate(SCENE)["want"], "az óránkénti sávra kattintva a jelenet arra az órára ugrik")
    text = page.locator("main").inner_text()
    c.ok(not re.search(r"\b(Paks|MAVIR|HUPX|Magyarország most|magyar rendszer)\b", text), "az Európa oldalon nincs külön magyar tartalom")
    page.context.close()
    page = c.page("&lang=hu", block=("demo-countries.json",))
    page.locator("#euScene").scroll_into_view_if_needed(); page.wait_for_function("/Most nincs elég/.test(document.querySelector('#euScene').textContent)", timeout=10000)
    c.ok(not page.locator("#euScene canvas").count(), "termelési adat nélkül a jelenet helyén szöveges jelzés áll")
    nums = page.locator("#euNums .eu-num").all_inner_texts()
    c.ok("nincs adat" in nums[0] and "nincs adat" in nums[1] and not re.search(r"\b0\b", nums[0] + nums[1]), "termelési adat nélkül „nincs adat” áll, nem 0 (%s)" % nums[0].replace("\n", " "))
    page.context.close()
    page = c.page("&lang=hu", block=("demo-countries.json", "demo-europe.json", "demo-engineer.json", "demo-frequency.json"))
    text = page.locator("main").inner_text()
    c.ok("Az adatok most nem érhetők el." in text and text.count("nincs adat") >= 5 and not re.search(r"\b(NaN|undefined|null|Infinity)\b", text), "minden adat nélkül is olvasható a lap, és kimondja, hogy nincs adat")
    page.click('#euSeg [data-layer="price"]'); page.click('#euSeg [data-layer="flow"]'); page.fill("#euQ", "Ausztria"); page.press("#euQ", "Enter")
    c.ok("Ausztria" in page.inner_text(".eu-tip.pin") and page.locator("#euPlay button").is_disabled(), "adat nélkül a kezelőszervek nem okoznak hibát")
    page.context.close()
    page = c.page("&lang=hu", block=("plants-eu.json",))
    page.click('#euSeg [data-layer="plants"]'); page.wait_for_timeout(600)
    c.ok("Az erőműlista most nem érhető el." in page.inner_text("#euUnder"), "hiányzó erőműlistánál szöveges jelzés")
    page.context.close()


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


with ThreadPoolExecutor(4) as pool:
    results = [r for out in pool.map(run, (views, layers, controls, zoom, late, gaps)) for r in out]
server.shutdown()
for good, what in results:
    print(("  ok   " if good else "  HIBA ") + what)
bad = sum(not good for good, _ in results)
print("MINDEN OK · %d ellenőrzés" % len(results) if not bad else "%d HIBA" % bad)
sys.exit(1 if bad else 0)
