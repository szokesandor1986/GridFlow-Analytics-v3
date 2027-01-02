"""Európa egy napja (E14, L2) valódi böngészőben, demó adattal: két térkép közös órával, lejátszás, óránkénti oszlopok, nap és ország választása,
hiányzó órák, táblázat, nyelv, téma, telefon. Az elvárt számokat a felülettől függetlenül, a nyers fájlokból számolja.
Futtatás:  python -I tests/test_egynap_browser.py   (kb. fél perc, négy szálon)"""
import http.server
import json
import re
import statistics
import sys
import threading
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from functools import partial
from pathlib import Path

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    print("KIHAGYVA: a Playwright nincs telepítve")
    sys.exit(0)

ROOT = Path(__file__).resolve().parents[1]
SPLIT = ("NO", "SE", "DK", "IT")                                             # ezek ára csak árzónánként értelmes
OFF = ("MT", "GE", "IS")                                                    # nincsenek az oldal országlistáján
C = json.loads((ROOT / "demo-countries.json").read_text(encoding="utf-8"))
E = json.loads((ROOT / "demo-europe.json").read_text(encoding="utf-8"))
X = json.loads((ROOT / "demo-engineer.json").read_text(encoding="utf-8"))
DAY = datetime(2026, 11, 21, 23, tzinfo=timezone.utc)                         # november 22., budapesti éjfél: a demó utolsó teljes napja


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = "http://127.0.0.1:%d/egynap.html?demo" % server.server_address[1]


def stamp(hour):
    return (DAY + timedelta(hours=hour)).strftime("%Y-%m-%dT%H:%M:%SZ")


def solar(hour, only=None):
    """Naperőművi termelés a nyers fájlokból, MW: országsor, felosztott országnál a zónák összege; Törökország és Belarusz nem része az összegnek."""
    i, total = C["hourly_ts"].index(stamp(hour)), 0
    zones = {z: d["generation"]["solar"][i] for z, d in C["zones"].items() if d.get("generation", {}).get("solar")}
    zones["HU"] = X["generation"]["solar"][X["hourly_ts"].index(stamp(hour))]
    for z, v in zones.items():
        parent = re.match(r"(NO|SE|DK|IT)_", z)
        if z in ("TR", "BY") + OFF or (parent and parent.group(1) in zones):
            continue
        if only in (None, z, parent and parent.group(1)):
            total += max(0, v)
    return total


def prices(hour, only=None):
    i = E["ts"].index(stamp(hour))
    return [v[i] for z, v in E["zones"].items() if z not in SPLIT + OFF and (only is None or z == only or z.startswith(only + "_"))]


def number(text):
    m = re.search(r"[−-]?\d[\d\u00a0\u202f,]*(?:[.,]\d+)?", text)
    t = re.sub(r"[\u00a0\u202f]", "", m.group()).replace("−", "-") if m else ""
    return float(t.replace(",", ".") if m else "nan")


# egy vászon képpontjai: átlagos fényesség a bal és a jobb harmadban, valamint hányféle szín van rajta
PIX = """id=>{const c=document.querySelector(id+' canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,w=c.width,s=[0,0,0],n=[0,0,0],k=new Set();
  for(let y=4;y<c.height;y+=7)for(let x=4;x<w;x+=7){const o=(y*w+x)*4;if(!d[o+3])continue;const t=Math.min(2,Math.floor(3*x/w));s[t]+=d[o]+d[o+1]+d[o+2];n[t]++;k.add((d[o]>>4)+','+(d[o+1]>>4)+','+(d[o+2]>>4))}return {left:s[0]/n[0]/3,right:s[2]/n[2]/3,colors:k.size}}"""
SET = "h=>{const r=document.querySelector('#nnPlay input');r.value=h;r.dispatchEvent(new Event('input'))}"


class Case:
    def __init__(self, browser):
        self.browser, self.out, self.errors = browser, [], []

    def ok(self, cond, what):
        self.out.append((bool(cond), what))

    def page(self, query="", width=1440, height=900, theme="dark", files=None, **ctx):
        page = self.browser.new_context(viewport={"width": width, "height": height}, **ctx).new_page()
        page.on("pageerror", lambda e: self.errors.append(str(e)[:200]))
        page.add_init_script("try{localStorage.setItem('gf-theme','%s')}catch(e){}" % theme)
        for name, data in (files or {}).items():
            page.route("**/%s*" % name, (lambda d: lambda r: r.fulfill(status=404, body="nincs") if d is None else r.fulfill(json=d))(data))
        page.goto(BASE + query, wait_until="load")
        page.wait_for_selector("#egy-nap[data-ready]", timeout=15000)
        page.wait_for_timeout(300)
        return page


def values(c):
    page = c.page()
    c.ok(page.locator("#nnDays [aria-pressed=true]").inner_text() == "nov. 22." and page.locator("#nnDays button").count() == 3, "megnyitáskor az utolsó teljes nap, három nap közül")
    for h in (3, 9, 12, 18):
        page.evaluate(SET, h)
        want, p = solar(h) / 1000, prices(h)
        c.ok(abs(number(page.locator("#nnSunNum").inner_text()) - want) < 0.051, "%d óra: a naptermelés a nyers adat összege (%.1f GW)" % (h, want))
        c.ok(abs(number(page.locator("#nnPriceNum").inner_text()) - statistics.median(p)) < 0.51, "%d óra: a középső ár a zónák mediánja (%.1f)" % (h, statistics.median(p)))
        note = [int(x.replace("−", "-")) for x in re.findall(r"\((−?\d+)\)", page.locator("#nnPriceNote").inner_text())]
        c.ok(note == [round(min(p)), round(max(p))], "%d óra: a legolcsóbb és a legdrágább ár %s" % (h, note))
        c.ok(page.locator("#nnPlay output").inner_text().endswith("%02d:00–%02d:00" % (h, h + 1)), "%d óra: az óra kiírva" % h)
        on = page.evaluate("[...document.querySelectorAll('.nn-bars g.on')].map(g=>+g.dataset.k)")
        c.ok(on == [h, h], "%d óra: mindkét oszlopsorban ez az óra van kijelölve" % h)
    c.ok(page.locator("#nnSunBars g[data-k]").count() == 24 and page.locator("#nnPriceBars g[data-k]").count() == 24, "24 óra mindkét oszlopsorban")
    c.ok(page.locator(".nn-bars rect.m").count() == 0 and page.locator("#nnMiss").inner_text().strip() == "", "hiánytalan napon nincs hiányjelzés")
    # ország: a választóból és a térképről
    page.select_option("#nnZone", "ES")
    page.evaluate(SET, 12)
    c.ok(abs(number(page.locator("#nnSunNum").inner_text()) - solar(12, "ES") / 1000) < 0.051 and abs(number(page.locator("#nnPriceNum").inner_text()) - prices(12, "ES")[0]) < 0.51, "Spanyolország: saját termelés és ár")
    c.ok(page.locator("#nnPriceBars line.t").count() == 24, "Spanyolország: 24 ár")
    page.select_option("#nnZone", "IT")
    p = prices(12, "IT")
    c.ok(len(p) == 7 and abs(number(page.locator("#nnPriceNum").inner_text()) - statistics.median(p)) < 0.51 and abs(number(page.locator("#nnSunNum").inner_text()) - solar(12, "IT") / 1000) < 0.051, "Olaszország: a hét zóna középső ára és összege")
    at = page.evaluate("(()=>{const b=document.querySelector('#nnSunMap').getBoundingClientRect(),v=[85,136,730,532],k=Math.max(b.width/v[2],b.height/v[3]),l=GFEuMap.labels.FR;return [b.x+b.width/2+(l[0]-v[0]-v[2]/2)*k,b.y+b.height/2+(l[1]-v[1]-v[3]/2)*k]})()")
    page.mouse.move(*at)
    page.wait_for_timeout(100)
    tip = page.locator("#nnSunMap .eu-tip.on").inner_text()
    c.ok("Franciaország" in tip and "MW" in tip and "€/MWh" in tip, "rámutatásra: az ország neve, termelése és ára")
    page.mouse.click(*at)
    c.ok(page.locator("#nnZone").input_value() == "FR", "a térképen kattintott ország az oszlopoké is")
    # oszlopra kattintva a térképek arra az órára állnak
    page.locator("#nnPriceBars").scroll_into_view_if_needed()
    b = page.locator("#nnPriceBars").bounding_box()
    page.mouse.click(b["x"] + 40 + (b["width"] - 40) * 20.5 / 24, b["y"] + 70)
    c.ok(page.locator("#nnPlay output").inner_text().endswith("20:00–21:00"), "az oszlopra kattintva az az óra jön be")
    page.locator("#nnTab summary").click()
    c.ok(page.locator("#nnTabBody").evaluate("e => { e.focus(); return document.activeElement === e; }"), "telefonon az oldalra görgethető táblázat billentyűzettel is elérhető")
    rows = page.locator("#nnTabBody tbody tr")
    rows.nth(12).wait_for()
    got = number(rows.nth(12).locator("td").first.inner_text())
    c.ok(rows.count() == 24 and abs(got - solar(12, "FR")) < 0.51, "táblázat: 24 sor, a választott ország értékeivel (%s, %s)" % (got, solar(12, "FR")))
    odd = page.locator("#nnOdd li")
    c.ok(odd.count() == 3 and not re.search(r"NaN|undefined|null", page.locator("main").inner_text()), "három megállapítás, hibás szöveg nélkül")
    page.close()


def playing(c):
    page = c.page()
    page.evaluate(SET, 2)
    night = page.evaluate(PIX, "#nnSunMap")
    page.evaluate(SET, 6)
    dawn = page.evaluate(PIX, "#nnSunMap")
    page.evaluate(SET, 12)
    noon = page.evaluate(PIX, "#nnSunMap")
    c.ok(dawn["right"] > dawn["left"] * 1.3, "hajnalban keleten világosabb, mint nyugaton (%.0f, %.0f)" % (dawn["right"], dawn["left"]))
    c.ok(noon["left"] > night["left"] * 1.8 and noon["right"] > night["right"] * 1.8, "délben az egész térkép világosabb, mint éjjel (%.0f, %.0f)" % (noon["left"], night["left"]))
    c.ok(page.evaluate(PIX, "#nnPriceMap")["colors"] > 8, "az ártérkép ki van színezve")
    before = page.evaluate("[...document.querySelectorAll('#nnFigs canvas')].map(c=>c.toDataURL().length)")
    c.ok(all(n > 5000 for n in before), "magától semmi sem indul, de mindkét térkép ki van rajzolva")
    page.locator("#nnPlay button").click()
    page.wait_for_timeout(300)
    c.ok(page.locator("#nnPlay button").get_attribute("aria-label") == "Lejátszás megállítása" and int(page.locator("#nnPlay input").input_value()) <= 1, "a lejátszás éjféltől indul")
    seen, shots = set(), set()
    for _ in range(14):
        page.wait_for_timeout(260)
        seen.add(int(page.locator("#nnPlay input").input_value()))
        shots.add(page.evaluate("document.querySelector('#nnSunMap canvas').toDataURL().slice(-3000)"))
    c.ok(len(seen) >= 4 and seen == set(range(min(seen), max(seen) + 1)), "az órák egymás után jönnek (%s)" % sorted(seen))
    page.locator("#nnPlay button").click()
    k = page.locator("#nnPlay input").input_value()
    page.wait_for_timeout(1100)
    c.ok(page.locator("#nnPlay input").input_value() == k and page.locator("#nnPlay button").get_attribute("aria-label") == "A nap 24 órájának lejátszása", "a gomb megállítja, és ott marad")
    page.evaluate(SET, 21)
    page.locator("#nnPlay button").click()
    page.wait_for_function("!document.querySelector('#nnPlay button').classList.contains('run')", timeout=8000)
    c.ok(page.locator("#nnPlay input").input_value() == "23", "a végén magától megáll az utolsó órán")
    page.locator("#nnPlay button").click()
    page.wait_for_timeout(300)
    c.ok(int(page.locator("#nnPlay input").input_value()) <= 1, "a végéről újra éjféltől indul")
    page.evaluate("scrollTo(0, document.body.scrollHeight)")
    page.wait_for_timeout(500)
    if page.evaluate("document.querySelector('#nnFigs').getBoundingClientRect().bottom < 0"):
        c.ok("run" not in (page.locator("#nnPlay button").get_attribute("class") or ""), "képernyőn kívül megáll")
    page.close()
    # csökkentett mozgás: a nap nem csúszik, óránként lép
    page = c.page(reduced_motion="reduce")
    page.locator("#nnPlay button").click()
    shots = set()
    for _ in range(12):
        shots.add(page.evaluate("document.querySelector('#nnPlay input').value+'|'+document.querySelector('#nnSunMap canvas').toDataURL()"))
        page.wait_for_timeout(120)
    c.ok(len(shots) <= len({s.split("|")[0] for s in shots}), "csökkentett mozgásnál óránként egy állókép van")
    page.close()


def gaps(c):
    data, eng = json.loads(json.dumps(C)), json.loads(json.dumps(X))

    def cut(zone, *hours):
        for h in hours:
            for a in data["zones"][zone]["generation"].values():
                a[data["hourly_ts"].index(stamp(h))] = None
    cut("DE_LU", 10, 11)
    cut("AT", 12)
    for z in data["zones"]:
        if data["zones"][z].get("generation"):
            cut(z, 13)
    for a in eng["generation"].values():
        a[eng["hourly_ts"].index(stamp(13))] = None
    eur = json.loads(json.dumps(E))
    for a in eur["zones"].values():
        a[eur["ts"].index(stamp(15))] = None
    page = c.page(files={"demo-countries.json": data, "demo-engineer.json": eng, "demo-europe.json": eur})
    state = page.evaluate("[...document.querySelectorAll('#nnSunBars g[data-k]')].map(g=>g.dataset.s+(g.querySelector('.m')?'*':''))")
    c.ok(state[10:14] == ["part*", "part*", "full", "none*"] and state[9] == "full", "a hiányos és a hiányzó óra vonalkázott (%s)" % state[9:14])
    c.ok(page.evaluate("!document.querySelector('#nnSunBars g[data-k=\"13\"] .b')"), "a hiányzó órában nincs oszlop, tehát nulla sem")
    page.evaluate(SET, 10)
    c.ok("Németország" in page.locator("#nnMiss").inner_text() and page.locator("#nnSunNote").inner_text().startswith("Hiányos összeg."), "hiányos óra: a hiányzó ország neve és a figyelmeztetés")
    page.evaluate(SET, 12)
    c.ok("Ausztria" in page.locator("#nnMiss").inner_text() and "Hiányos" not in page.locator("#nnSunNote").inner_text(), "kis ország hiánya: megnevezve")
    page.evaluate(SET, 13)
    c.ok(page.locator("#nnSunNum").inner_text() == "nincs adat" and "még" in page.locator("#nnMiss").inner_text(), "ha senki sem közölt: „nincs adat”, nem nulla")
    page.evaluate(SET, 15)
    c.ok(page.locator("#nnPriceNum").inner_text() == "nincs adat" and "nincs közölt ár" in page.locator("#nnPriceNote").inner_text() and page.evaluate("!!document.querySelector('#nnPriceBars g[data-k=\"15\"] .m')"), "hiányzó ár: kiírva és vonalkázva")
    c.ok("napi összeget nem írunk" in page.locator("#nnOdd").inner_text(), "hiányos napon nincs napi összeg")
    page.locator("#nnDays button").nth(2).click()
    page.wait_for_timeout(200)
    last = page.evaluate("[...document.querySelectorAll('#nnSunBars g[data-k]')].map(g=>g.dataset.s)")
    c.ok(last[-1] == "wait" and last[0] == "full" and page.evaluate("!document.querySelector('#nnSunBars g[data-k=\"23\"] .m')"), "a mai nap hátralévő órái üresek, nem hiányosak")
    page.evaluate(SET, 22)
    c.ok(page.locator("#nnSunNum").inner_text() == "még nem jött adat" and re.search(r"\d", page.locator("#nnPriceNum").inner_text()), "a mai este: naptermelés még nincs, ár már van")
    page.close()
    # hamis nulla: a forrás Németországra egész nap 0 MW naptermelést közöl
    data = json.loads(json.dumps(C))
    zero = data["zones"]["DE_LU"]["generation"]["solar"]
    for h in range(24):
        zero[data["hourly_ts"].index(stamp(h))] = 0
    page = c.page(files={"demo-countries.json": data})
    page.evaluate(SET, 12)
    miss = page.locator("#nnMiss").inner_text()
    c.ok("Németország" in miss and "0 MW-nak közli" in miss and page.locator("#nnSunNote").inner_text().startswith("Hiányos összeg."), "nappali hamis nulla: hiánynak számít, a szöveg megmondja, miért")
    c.ok(page.evaluate("document.querySelector('#nnSunBars g[data-k=\"12\"]').dataset.s") == "part" and page.evaluate("document.querySelector('#nnSunBars g[data-k=\"2\"]').dataset.s") == "full", "a hamis nulla órája vonalkázott, az éjszakai nulla rendben van")
    page.select_option("#nnZone", "DE_LU")
    c.ok(page.locator("#nnSunNum").inner_text() == "nincs adat", "Németország: „nincs adat”, nem nulla")
    page.close()
    page = c.page(files={"demo-countries.json": None, "demo-engineer.json": None, "demo-europe.json": None})
    c.ok("Az adatok most nem érhetők el." in page.locator("main").inner_text() and page.locator("#nnPlay button").is_disabled(), "adat nélkül: szöveg, letiltott lejátszás")
    c.ok(page.evaluate(PIX, "#nnSunMap")["colors"] >= 3, "adat nélkül is látszik a térkép")
    page.close()


def screens(c):
    size = {}
    for width, height, theme, lang in ((1440, 900, "light", "hu"), (1024, 768, "dark", "en"), (390, 844, "dark", "hu"), (320, 700, "light", "en")):
        page = c.page("&lang=" + lang, width, height, theme)
        tag = "%d px, %s, %s" % (width, theme, lang)
        s = page.evaluate("""()=>({over:document.documentElement.scrollWidth-innerWidth,len:document.documentElement.scrollHeight/innerHeight,small:[...document.querySelectorAll('.nn-bars text')].filter(e=>e.getBoundingClientRect().height<11).length,
          clip:[...document.querySelectorAll('.nn h1,.nn h2,.nn button,.nn output,.nn select,.nn-num,.nn-note')].filter(e=>e.scrollWidth>e.clientWidth+1||e.getBoundingClientRect().right>innerWidth+1).map(e=>e.id||e.textContent.slice(0,30)),
          maps:[...document.querySelectorAll('.nn-map')].filter(e=>e.offsetWidth).map(e=>e.id),tap:[...document.querySelectorAll('.nn button:not([hidden]),.nn select')].filter(e=>e.offsetWidth&&e.offsetHeight<40&&!e.closest('.eu-tip')&&!e.closest('.nn .sec-head')).map(e=>e.id||e.textContent)})""")
        size[width] = s["len"]
        c.ok(s["over"] <= 0 and not s["clip"], tag + ": nincs túlcsordulás, levágott szöveg %s" % s["clip"])
        c.ok(not s["small"] and not s["tap"], tag + ": olvasható feliratok, elég nagy gombok %s" % s["tap"])
        if width <= 760:
            c.ok(s["maps"] == ["nnSunMap"], tag + ": egyszerre egy térkép")
            page.locator("#nnSeg [data-map=price]").click()
            page.wait_for_timeout(200)
            c.ok(page.evaluate("[...document.querySelectorAll('.nn-map')].filter(e=>e.offsetWidth).map(e=>e.id).join()") == "nnPriceMap" and page.evaluate(PIX, "#nnPriceMap")["colors"] > 5, tag + ": a váltó az ártérképet mutatja")
        else:
            c.ok(len(s["maps"]) == 2 and page.evaluate("(()=>{const y=i=>document.querySelector(i).getBoundingClientRect().top;return Math.abs(y('#nnSunMap')-y('#nnPriceMap'))+Math.abs(y('#nnSunBars')-y('#nnPriceBars'))})()") < 1.5, tag + ": a két térkép és a két oszlopsor egy magasságban van")
        page.evaluate(SET, 12)
        dec = "." if lang == "en" else ","
        c.ok(dec in page.locator("#nnSunNum").inner_text() and ("Daylight" if lang == "en" else "Nappal van") in page.locator("#nnSunNote").inner_text(), tag + ": a szöveg és a számírás nyelve")
        if lang == "en":
            left = page.evaluate("[...document.querySelectorAll('#egy-nap,#nap-tanulsag')].map(e=>e.innerText).join(' ').match(/[őűŐŰ]|óra|közép/g)")
            c.ok(not left, tag + ": nem maradt magyar szöveg %s" % left)
        page.close()
    c.ok(size[1440] <= 4 and size[390] <= 2 * size[1440], "a lap hossza %.1f képernyő, telefonon %.1f" % (size[1440], size[390]))
    # váltás menet közben: nyelv és téma; út a főoldalról és vissza
    page = c.page()
    was = page.evaluate(PIX, "#nnPriceMap")
    page.locator("#themeBtn").click()
    page.wait_for_timeout(600)
    now = page.evaluate(PIX, "#nnPriceMap")
    c.ok(now["left"] + now["right"] > was["left"] + was["right"] + 60, "témaváltáskor a térkép is átvált (%.0f, %.0f)" % (was["left"] + was["right"], now["left"] + now["right"]))
    k = page.locator("#nnPlay input").input_value()
    page.locator("#gfLangBtn").click()
    page.wait_for_timeout(400)
    c.ok(page.locator("#nnSunNum small").inner_text() == "GW" and "Daylight" in page.locator("#nnSunNote").inner_text() and page.locator("#nnPlay input").input_value() == k, "nyelvváltáskor az óra marad, a szöveg vált")
    page.goto(BASE.replace("egynap", "index"))
    page.locator(".eu-day").click()
    page.wait_for_selector("#egy-nap[data-ready]", timeout=15000)
    c.ok("egynap.html?demo" in page.url, "a főoldalról nyílik, a demó megmarad")
    page.close()


def main():
    jobs, bad = [("számok, ország, táblázat", values), ("lejátszás", playing), ("hiányzó adat", gaps), ("méretek, nyelv, téma", screens)], 0

    def run(job):
        with sync_playwright() as p:
            c = Case(p.chromium.launch())
            try:
                job[1](c)
            except Exception as e:                                             # noqa: BLE001 – a többi rész eredménye is kell
                c.ok(False, "megszakadt: %s" % str(e)[:400])
            c.ok(not c.errors, "nincs oldalhiba %s" % c.errors[:2])
            c.browser.close()
            return job[0], c.out
    with ThreadPoolExecutor(4) as pool:
        for name, out in pool.map(run, jobs):
            print("[%s]" % name)
            for good, what in out:
                print(("  ok   " if good else "  HIBA ") + what)
                bad += not good
    print("\nHIBÁS: %d" % bad if bad else "\nMINDEN OK")
    sys.exit(1 if bad else 0)


main()
