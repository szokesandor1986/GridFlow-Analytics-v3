#!/usr/bin/env python3
"""Az európai rendszerállapot-sáv a kezdőlapon (E80, assets/gfstate.js): a frekvencia száma és görbéje a mért érték, a hat mutató az adatfájlból számolt érték, telefonon a
frekvencia, a fogyasztás és a termelés görgetés nélkül látszik a térképpel együtt; hiányzó és régi adatnál ezt ki is mondja. Az óra a böngészőben rögzített, a percsor ehhez készül."""
import datetime as dt
import http.server
import json
import re
import sys
import threading
from functools import partial
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
DATA = {n: json.loads((ROOT / ("demo-%s.json" % n)).read_text(encoding="utf-8")) for n in ("countries", "europe", "engineer")}
ISO = lambda t: t.strftime("%Y-%m-%dT%H:%M:%SZ")
fail, done = [], 0


def ok(name, cond, got=""):
    global done
    done += 1
    if not cond:
        fail.append(name)
        print("  HIBA", name, str(got)[:500])


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = "http://127.0.0.1:%d/" % server.server_address[1]

# az utolsó óra, amelyre a mintaadatban a német termelés megvan; a böngésző órája három és fél órával későbbre áll
TS = DATA["countries"]["hourly_ts"]
NOWH = max(i for i, v in enumerate(next(iter(DATA["countries"]["zones"]["DE_LU"]["generation"].values()))) if v is not None)
NOW = dt.datetime.strptime(TS[NOWH], "%Y-%m-%dT%H:%M:%SZ") + dt.timedelta(hours=3, minutes=30)


def minutes(age=12, hole=True):
    """24 óra percsora, az utolsó mért perc age perccel a rögzített óra előtt; az utolsó órában öt perc hiányzik."""
    t0 = NOW - dt.timedelta(minutes=1439 + age)
    mean = [round(50 + 0.03 * ((i * 37) % 41 - 20) / 20, 4) for i in range(1440)]
    mean[1439] = 49.9837
    for i in range(1410, 1415) if hole else ():
        mean[i] = None
    return {"schema": 1, "generated_utc": ISO(NOW), "demo": False, "daily": {}, "minute": {"t0": ISO(t0), "step": 60, "mean": mean,
            "min": [None if v is None else round(v - .012, 3) for v in mean], "max": [None if v is None else round(v + .011, 3) for v in mean]}}


def page(br, w=1440, h=900, path="index.html", freq="ok", drop=(), lang="hu-HU", **ctx):
    c = br.new_context(viewport={"width": w, "height": h}, locale=lang, has_touch=w < 800, is_mobile=w < 800, **ctx)
    p = c.new_page()
    p.on("pageerror", lambda e: fail.append("oldalhiba: %s" % e))
    p.clock.set_fixed_time(NOW.replace(tzinfo=dt.timezone.utc))
    body = dict(DATA, frequency=minutes() if freq == "ok" else freq)
    for n, b in body.items():
        b = None if n in drop else b
        p.route("**/%s.json*" % n, (lambda r, _q, b=b: r.fulfill(status=200, content_type="application/json", body=json.dumps(b)) if b else r.fulfill(status=404, body="nincs")))
    p.route("**/potlas.json*", lambda r: r.fulfill(status=404, body="nincs"))
    p.goto(BASE + path, wait_until="load")
    p.wait_for_selector("#euMap[data-ready]", timeout=20000)
    p.wait_for_timeout(300)
    return p


num = lambda s: float(re.search(r"[−-]?\d[\d\u00a0\u202f]*(?:[.,]\d+)?", s).group().replace("\u00a0", "").replace("\u202f", "").replace("−", "-").replace(",", "."))
# az összegek a modellből, a felület kódja nélkül
WANT = """async()=>{const g=f=>fetch(f+'.json').then(r=>r.json()),[c,e,x]=await Promise.all(['countries','europe','engineer'].map(g)),E=GFEuropa,m=E.model(c,e,x),i=m.now,Z=E.COUNTRIES,
 all=(z,f)=>E.SPLIT[z]&&E.part(m,z,i,f)==null?null:E.part(m,z,i,f),s=f=>Z.reduce((a,z)=>a+(f(z)||0),0),T=E.totals(m,i);
 const load=z=>m.l[z]&&m.l[z][i]>0?m.l[z][i]:E.SPLIT[z]?E.SPLIT[z].reduce((a,q)=>a==null||!m.l[q]||!(m.l[q][i]>0)?null:a+m.l[q][i],0):null;
 return {gen:T.gen,n:T.n,load:s(load),ln:Z.filter(z=>load(z)).length,wind:s(z=>all(z,['wind'])),solar:s(z=>all(z,['solar'])),base:T.base,hour:E.clock(m.ts[i]).slice(0,2)}}"""
# a görbe pontjai visszaszámolva Hz-re
LINE = """()=>{const s=document.querySelector('.rs-f .g svg'),R=+s.dataset.r,w=+s.dataset.w,h=+s.dataset.h;return s.querySelector('.l').getAttribute('d').split('M').slice(1).map(q=>q.split('L').map(p=>{const [x,y]=p.trim().split(' ').map(Number);return [Math.round(x/w*59),50+(h/2-y)/(h/2)*R/1000]}))}"""
BOX = """q=>{const r=document.querySelector(q).getBoundingClientRect();return [r.top,r.bottom,r.left,r.right]}"""

with sync_playwright() as pw:
    br = pw.chromium.launch()
    for w, h, lang, path in ((1440, 900, "hu", "index.html"), (390, 844, "hu", "index.html"), (360, 800, "en", "en/index.html"), (768, 1024, "en", "en/index.html"), (320, 700, "hu", "index.html")):
        p, tag, en = page(br, w, h, path), "%d×%d, %s: " % (w, h, lang), lang == "en"
        F = minutes()["minute"]["mean"][-60:]
        ok(tag + "a frekvencia a legutóbbi percátlag, három tizedessel", p.inner_text('.rs-f [data-k="hz"] b') == ("49.984" if en else "49,984"), p.inner_text(".rs-f"))
        last = (NOW - dt.timedelta(minutes=12)).replace(tzinfo=dt.timezone.utc)
        local = p.evaluate("t=>GFEuropa.clock(t)", last.timestamp() * 1000)
        t = p.inner_text(".rs-f").replace("\u00a0", " ")
        ok(tag + "eltérés mHz-ben, a mérés ideje és frissessége", "−16 mHz" in t and local in t and ("Fresh" if en else "Friss") in t, t)
        ok(tag + "a szinkronterület neve kiírva", ("Continental European synchronous area" if en else "kontinentális európai szinkronterület") in t, t)
        L = p.evaluate(LINE)
        got = {k: v for part in L for k, v in part}
        ok(tag + "a görbe megszakad a kimaradásnál", len(L) == 2, [len(x) for x in L])
        ok(tag + "a görbe minden pontja a mért percátlag", len(got) == 55 and all(F[k] is not None and abs(F[k] - v) < 0.0004 for k, v in got.items()), list(got.items())[:4])
        ok(tag + "50 Hz-es referenciavonal", p.locator(".rs-f .o").count() == 1 and ("50.00" if en else "50,00") in p.text_content(".rs-f svg"))
        M = p.evaluate(WANT)
        cell = lambda k: p.inner_text('.rs-c[data-k="%s"] .v' % k)
        gw = lambda v: round(v / 1000, 1) if abs(v) < 9950 else round(v / 1000)
        for k in ("load", "gen", "wind", "solar"):
            ok(tag + k + ": az adatfájlból számolt összeg, GW", abs(num(cell(k)) - gw(M[k])) < 1e-6 and "GW" in cell(k), (cell(k), M[k]))
        ok(tag + "a szél aránya a közölt termelésből", round(100 * M["wind"] / M["base"]) == num(p.inner_text('.rs-c[data-k="wind"] em')), p.inner_text('.rs-c[data-k="wind"]'))
        ok(tag + "a fogyasztás és a termelés saját lefedettsége és órája ott áll", str(M["ln"]) + (" countries" if en else " ország") in p.inner_text('.rs-c[data-k="load"] .w') and str(M["n"]) + (" countries" if en else " ország") in p.inner_text('.rs-c[data-k="gen"] .w') and M["hour"] + "–" in p.inner_text('.rs-c[data-k="load"] .w'), p.inner_text('.rs-c[data-k="load"]'))
        ok(tag + "az ár és a CO₂ mértékegysége, a becslés jelölése", "€/MWh" in cell("price") and "g/kWh" in cell("co2") and ("estimated" if en else "becsült") in p.inner_text('.rs-c[data-k="co2"]'))
        cut = p.evaluate("()=>[...document.querySelectorAll('.rs *')].filter(e=>!e.closest('svg')&&e.clientWidth>0&&getComputedStyle(e).display!=='inline'&&e.scrollWidth>e.clientWidth+1).map(e=>e.className+': '+e.textContent)")
        ok(tag + "egyetlen felirat sincs levágva", not cut, cut)
        small = p.evaluate("()=>[...document.querySelectorAll('.rs *')].filter(e=>e.childNodes.length&&[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())).map(e=>parseFloat(getComputedStyle(e).fontSize)).sort((a,b)=>a-b)[0]")
        ok(tag + "a legkisebb betű is olvasható (%.1f px)" % small, small >= 11.5)
        ok(tag + "nincs vízszintes túlcsordulás", p.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth") <= 0)
        if en:
            ok(tag + "nincs magyar szöveg", not re.search(r"[áéíóöőúüűÁÉÍÓÖŐÚÜŰ]", p.inner_text("#rsHost") + " ".join(p.eval_on_selector_all(".rs a", "a=>a.map(x=>x.getAttribute('aria-label'))"))), p.inner_text("#rsHost"))
        if w in (390, 360, 1440):
            a, b, m, seg = (p.evaluate(BOX, q) for q in (".rs-f", '.rs-c[data-k="gen"]', "#euMap", "#euSeg"))
            ok(tag + "a frekvencia, a fogyasztás, a termelés, a teljes térkép és a rétegváltó görgetés nélkül látszik", a[1] < h and b[1] < h and m[1] <= h and seg[1] <= h and m[1] - m[0] > 330 and a[0] < (160 if w > 1000 else 220), (a, b, m, seg))
        p.context.close()

    for w, h in ((1440, 900), (1366, 768), (1024, 768)):                       # a sáv miatt alacsonyabb térképen egyik réteg kísérőszövege sem takarhatja a címet és a keresőt
        p = page(br, w, h)
        for layer in ("plants", "grid", "flow", "price", "gen", "co2"):
            p.click('#euSeg [data-layer="%s"]' % layer)
            p.wait_for_timeout(150)
            top = p.evaluate("()=>document.querySelector('#euUnder').getBoundingClientRect().top-document.querySelector('#euFind').getBoundingClientRect().bottom")
            ok("%d×%d, %s réteg: a kísérőszöveg a kereső alatt marad" % (w, h, layer), top >= 0, top)
        p.context.close()

    p = page(br)
    links = p.eval_on_selector_all(".rs a", "a=>a.map(x=>x.getAttribute('href'))")
    ok("minden mutató részletes nézetre visz", len(links) == 7 and links[0].startswith("frekvencia.html") and all((ROOT / x.split("#")[0].split("?")[0]).is_file() for x in links), links)
    for x in links:
        if x.startswith("index.html#"):
            ok("létező célpont: " + x, p.locator("#" + x.split("#")[1]).count() == 1)
    ok("a mutatók a billentyűzettel bejárhatók, teljes megnevezéssel", p.evaluate("()=>{const a=[...document.querySelectorAll('.rs a')];return a.every(x=>{x.focus();return document.activeElement===x&&x.getAttribute('aria-label').length>20})}"))
    price = p.evaluate("""async()=>{const E=GFEuropa,g=f=>fetch(f+'.json').then(r=>r.json()),m=E.model(...await Promise.all(['countries','europe','engineer'].map(g))),now=Date.now();let i=-1;m.ts.forEach((t,k)=>{if(Date.parse(t)<=now)i=k});
      while(!Object.keys(m.price).some(z=>m.price[z][i]!=null))i--;let a=0,b=0;Object.keys(m.price).forEach(z=>{if(E.SPLIT[z]||!E.NAMES[z]||m.price[z][i]==null)return;const l=(m.l[z]||[]).filter(v=>v>0);if(l.length<24)return;const w=l.reduce((s,v)=>s+v,0)/l.length;a+=w*m.price[z][i];b+=w});return a/b}""")
    ok("az ár a zónák fogyasztással súlyozott átlaga a most érvényes órára", num(p.inner_text('.rs-c[data-k="price"] .v')) == round(price), (p.inner_text('.rs-c[data-k="price"]'), price))
    b = p.locator(".rs-f .g").bounding_box()
    p.mouse.move(b["x"] + b["width"] * .5, b["y"] + 20)
    ok("a görbére mutatva a perc és az értéke olvasható", bool(re.search(r"\d\d:\d\d\s+(49|50),\d{3} Hz", p.text_content(".rs-f .c") or "")), p.text_content(".rs-f .c"))
    p.mouse.move(5, 5)
    p.wait_for_timeout(200)
    before = p.inner_text("#rsHost")
    p.wait_for_timeout(2500)
    ok("új adat nélkül egyetlen szám sem változik", p.inner_text("#rsHost") == before)
    ok("a sávban nincs mozgó elem", p.evaluate("()=>document.querySelector('#rsHost').getAnimations({subtree:true}).length") == 0)
    p.click("#rsMore summary")
    p.wait_for_selector("#rsMore .rs-tb tbody tr", timeout=5000)
    t = p.inner_text("#rsMore .rs-in")
    lo, hi = min(v for v in minutes()["minute"]["min"] if v), max(v for v in minutes()["minute"]["max"] if v)
    ok("a részletekben a 24 óra szélső értékei", ("%.3f" % lo).replace(".", ",") in t and ("%.3f" % hi).replace(".", ",") in t, t[:300])
    ok("a részletek elválasztják a normál sávot az üzemzavari határtól, és megnevezik a többi szinkronterületet", "±50 mHz" in t and "±200 mHz" in t and "nem üzemzavari határ" in t and "Nagy-Britannia" in t)
    ok("a részletekben mind a hét mutató időszaka, állapota, lefedettsége, számítása és forrása", p.locator(".rs-tb tbody tr").count() == 7 and all(all(x.strip() for x in r) for r in p.eval_on_selector_all(".rs-tb tbody tr", "r=>r.map(x=>[...x.children].map(c=>c.textContent))")))
    ok("kimondja, hogy a fogyasztás és a termelés különbsége nem import", "nem behozatal" in t)
    p.click("#gfLangBtn")
    p.wait_for_timeout(300)
    ok("nyelvváltás után angol, ugyanazokkal az értékekkel", "49.984" in p.inner_text(".rs-f") and "Demand" in p.inner_text("#rsHost") and "Lowest" in p.inner_text("#rsMore"))
    p.context.close()

    p = page(br, freq=None)
    t = p.inner_text(".rs-f")
    ok("frekvenciaadat nélkül „nincs adat”, nem nulla és nem régi szám; a többi mutató él", "nincs adat" in t and not re.search(r"\d", t) and p.locator(".rs-f svg").count() == 0 and "GW" in p.inner_text('.rs-c[data-k="gen"]'), t)
    p.context.close()
    p = page(br, freq=minutes(age=300))
    t = p.inner_text(".rs-f")
    ok("ötórás frekvencia: elavult, a mérés idejével", "Elavult" in t and p.evaluate("t=>GFEuropa.clock(t)", (NOW - dt.timedelta(minutes=300)).replace(tzinfo=dt.timezone.utc).timestamp() * 1000) in t, t)
    p.context.close()
    p = page(br, drop=("countries", "europe", "engineer"))
    t = p.inner_text("#rsHost")
    ok("órás adat nélkül a hat mutató „nincs adat”, a frekvencia él", t.count("nincs adat") == 6 and "49,984" in t and not re.search(r"NaN|undefined|null", t), t)
    p.context.close()
    br.close()
server.shutdown()
print("test_allapot_browser: %d ellenőrzés, %d hiba" % (done, len(fail)))
sys.exit(1 if fail else 0)
