#!/usr/bin/env python3
"""A lélegző tározó (E15, L4) valódi böngészőben, demó adattal: az Energiatárolás oldal szakasza, a szivattyús tározó technológiai oldala és az országoldal hozzá tartozó sora.
Az elvárt számokat a felülettől függetlenül, a nyers fájlokból számolja.
Futtatás:  python -I tests/test_tarozo_browser.py   (kb. fél perc, négy szálon)"""
from datetime import datetime
import http.server
import json
import re
import sys
import threading
from concurrent.futures import ThreadPoolExecutor
from functools import partial
from pathlib import Path
from zoneinfo import ZoneInfo

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    print("KIHAGYVA: a Playwright nincs telepítve")
    sys.exit(0)

ROOT = Path(__file__).resolve().parents[1]
S = json.loads((ROOT / "demo-storage.json").read_text(encoding="utf-8"))
E = json.loads((ROOT / "demo-europe.json").read_text(encoding="utf-8"))
SET = "h=>{const r=document.querySelector('.tz-ctl input');r.value=h;r.dispatchEvent(new Event('input'))}"


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = "http://127.0.0.1:%d/" % server.server_address[1]


def window(zone):
    """Az ablak órái a nyers fájlokból: (óra, termelés, szivattyúzás, ár) az első ártól az utolsó tárolási adatig."""
    z, price = S["zones"][zone], dict(zip(E["ts"], E["zones"].get(zone) or []))
    rows = [(t, (z["gen"] or [None] * 999)[i], (z["pump"] or [None] * 999)[i], price.get(t)) for i, t in enumerate(S["hourly_ts"])]
    first = next(i for i, r in enumerate(rows) if r[3] is not None)
    last = max(i for i, r in enumerate(rows) if r[1] is not None or r[2] is not None)      # az utolsó órákat az országok még nem közölték
    return rows[first:last + 1]


def newest(zone, key):
    return [v for v in S["zones"][zone][key] if v is not None][-1]


def number(text):
    t = re.sub(r"[\u00a0\u202f\s]", "", text).replace("−", "-")
    m = re.search(r"-?\d+(?:[.,]\d+)?", t)
    return float(m.group().replace(",", ".")) if m else float("nan")


class Case:
    def __init__(self, browser):
        self.browser, self.out, self.errors = browser, [], []

    def ok(self, cond, what):
        self.out.append((bool(cond), what))

    def page(self, path="tarolas.html?demo", width=1440, height=900, theme="dark", files=None, wait="#tzHost[data-ready]", **ctx):
        page = self.browser.new_context(viewport={"width": width, "height": height}, **ctx).new_page()
        page.on("pageerror", lambda e: self.errors.append(str(e)[:200]))
        page.add_init_script("try{localStorage.setItem('gf-theme','%s')}catch(e){}" % theme)
        for name, data in (files or {}).items():
            page.route("**/%s*" % name, (lambda d: lambda r: r.fulfill(status=404, body="nincs") if d is None else r.fulfill(json=d))(data))
        page.goto(BASE + path, wait_until="load")
        page.wait_for_selector(wait, timeout=15000)
        page.wait_for_timeout(300)
        return page


def values(c):
    page = c.page()
    zone = page.locator(".tz-ctl select").input_value()
    rows = window(zone)
    c.ok(zone == "DE_LU" and page.locator(".tz-ctl option").count() == len(S["zones"]), "megnyitáskor a legtöbbet szivattyúzó, teljes adatú ország; mind választható")
    c.ok(int(page.locator(".tz-ctl input").get_attribute("max")) == len(rows) - 1, "az időszak az első ártól az utolsó tárolási adatig tart (%d óra)" % len(rows))
    level = 0
    for k, (t, gen, pump, price) in enumerate(rows):
        level += pump * 0.88 - gen / 0.90
        if k not in (3, 13, 19, len(rows) - 1):
            continue
        page.evaluate(SET, k)
        got = [number(x) for x in page.locator(".tz-pic text.v").all_text_contents()]
        c.ok(abs(got[0] - gen) <= 0.5 and abs(got[1] - pump) <= 0.5, "%s: termelés és szivattyúzás a nyers fájlból %s" % (t, got))
        c.ok(abs(number(page.locator(".tz-tag").text_content()) - price) <= 0.5, "%s: ár %.1f" % (t, price))
        c.ok(abs(number(page.locator(".tz-lvl b").inner_text()) - level / 1000) < 0.051, "%s: számított készletváltozás %.2f GWh" % (t, level / 1000))
    c.ok(page.locator(".tz-lvl .gq-calculated").count() == 1 and page.locator(".tz-key .gq-measured").count() == 1, "a készlet számítottként, a teljesítmény mértként jelölve")
    buy = sum(p * r for _, _, p, r in rows) / sum(p for _, _, p, _ in rows)
    sell = sum(g * r for _, g, _, r in rows) / sum(g for _, g, _, _ in rows)
    title = page.locator(".tz-odd b").first.inner_text()
    c.ok("átlagosan %d, termeléskor %d" % (round(buy), round(sell)) in title, "energiával súlyozott átlagárak: " + title)
    page.locator(".tz-tab summary").click()
    c.ok(page.locator(".tz-tab tbody tr").count() == len(rows), "minden óra a táblázatban")
    # a két ábra közös tengelyen: az ábrára kattintva az óra átáll, a két függőleges jelölő egy vonal
    page.locator(".tz-plot").scroll_into_view_if_needed()
    page.wait_for_timeout(600)
    box = page.locator(".tz-plot svg").bounding_box()
    page.mouse.click(box["x"] + 46 + (box["width"] - 54) * 0.5, box["y"] + 60)
    k = int(page.locator(".tz-ctl input").input_value())
    c.ok(abs(k - len(rows) / 2) <= 1, "az ábrára kattintva az óra átáll (%d)" % k)
    page.select_option(".tz-ctl select", "AT")
    c.ok("tarozo=AT" in page.url and number(page.locator(".tz-pic text.v").first.text_content()) == round(newest("AT", "gen")), "országváltás: új adat, a cím követi")
    page = c.page("technologia.html?demo&t=phs&tarozo=AT")
    c.ok("/tarolas.html" in page.url and page.url.endswith("#tarozo") and "demo" in page.url and page.input_value(".tz-ctl select") == "AT", "az országgal elmentett régi cím az új helyen, ugyanazzal az országgal nyílik")


def playing(c):
    page = c.page()
    page.locator(".tz-body").scroll_into_view_if_needed()
    page.wait_for_function("document.querySelector('#tzHost').classList.contains('on')")
    names = "[...document.querySelectorAll('.tz-f:not(.off) path')].map(e=>getComputedStyle(e).animationPlayState)"
    c.ok(set(page.evaluate(names)) == {"running"}, "látható helyen a víz mozog")
    page.locator(".tz-ctl button").click()
    page.wait_for_function("+document.querySelector('.tz-ctl input').value >= 3", timeout=8000)
    c.ok(page.locator(".tz-ctl button.run").count() == 1, "a lejátszás az elejétől indul és halad")
    page.locator(".tz-ctl button").click()
    a = page.locator(".tz-ctl input").input_value()
    page.wait_for_timeout(1100)
    c.ok(page.locator(".tz-ctl input").input_value() == a, "a lejátszás megállítható")
    # szivattyúzáskor a víz fölfelé megy, a felső medence szintje nő
    rows = window("DE_LU")
    up = max(range(len(rows)), key=lambda i: rows[i][2])
    y = "document.querySelector('[data-w=up]').style.transform.match(/[\\d.]+/)[0]*1"
    page.evaluate(SET, up - 1)
    before = page.evaluate(y)
    page.evaluate(SET, up + 1)
    c.ok(page.evaluate(y) < before and page.locator(".tz-r.back").count() == 1, "szivattyúzás közben a felső víztükör emelkedik, a gép visszafelé forog")
    page.evaluate("scrollTo(0,0)")
    page.wait_for_function("!document.querySelector('#tzHost').classList.contains('on')")
    c.ok(True, "képernyőn kívül áll")
    still = c.page(reduced_motion="reduce")
    still.locator(".tz-body").scroll_into_view_if_needed()
    still.wait_for_timeout(400)
    c.ok(not still.evaluate("document.querySelector('#tzHost').classList.contains('on')"), "csökkentett mozgásnál nincs folyamatos mozgás")


def gaps(c):
    one = json.loads(json.dumps(S))
    n = len(one["hourly_ts"])
    one["zones"] = {"AT": one["zones"]["AT"], "PL": one["zones"]["PL"]}
    end = max(i for i in range(n) if one["zones"]["AT"]["gen"][i] is not None)
    one["zones"]["AT"]["gen"][end - 4] = None
    page = c.page(files={"demo-storage.json": one})
    k = int(page.locator(".tz-ctl input").get_attribute("max"))
    c.ok(page.locator(".tz-plot .no").count() == 1 and "nincs adat" in page.locator(".tz-key").inner_text(), "a hiányzó óra vonalkázott, és a jelmagyarázatban is benne van")
    page.evaluate(SET, k - 4)
    c.ok(page.locator(".tz-pic text.v").first.text_content() == "nincs adat" and "nem számítható" in page.locator(".tz-lvl").inner_text() and page.locator(".tz-w.no").count() == 2, "a hiányzó órában nincs kitalált érték és vízszint")
    c.ok("vett fel" not in page.locator(".tz-odd").inner_text(), "hiányos időszakra nincs energiamérleg")
    page.select_option(".tz-ctl select", "PL")
    c.ok(page.locator(".tz-pic text.v").nth(1).text_content() == "nincs közölve" and "csak termelés" in page.locator(".tz-ctl option:checked").inner_text(), "ha egy ország csak az egyik irányt közli, a másik „nincs közölve”")
    page = c.page("technologia.html?demo&t=phs", files={"demo-storage.json": one}, wait="#tcNow .tz-two li")
    c.ok("–" == page.locator("#tcNow .tz-two li", has_text="Lengyelország").locator("b.p").inner_text(), "a nem közölt irány az országlistában sem nulla")
    # óránként csak az egyik irány: nem vonalkázott, a másik irány „nincs közölve”, készlet nincs; az országoldal is ezt mondja
    alt = json.loads(json.dumps(S))
    a = alt["zones"]["AT"]
    for i in range(n):
        back = "gen" if (a["gen"][i] or 0) < (a["pump"][i] or 0) else "pump"
        a[back][i] = None
    page = c.page("tarolas.html?demo&tarozo=AT", files={"demo-storage.json": alt})
    two = page.locator(".tz-pic text.v").all_text_contents()
    c.ok(page.locator(".tz-plot .no").count() == 0 and two.count("nincs közölve") == 1 and "óránként csak az egyik irányt" in page.locator(".tz-lvl").inner_text(), "óránként egy irányt közlő ország: nem hiányként jelenik meg, a készlet nem számítható %s" % two)
    page = c.page("orszagok.html?demo&orszag=AT", files={"demo-storage.json": alt}, wait="#cxCover a[href*='tarozo=']")
    c.ok("óránként egy irányt közöl" in page.locator("#cxCover").inner_text() and page.locator("#cxCover li.part", has_text="Szivattyús").count() == 1, "országoldal: kiírja, hogy óránként egy irányt közöl")
    # a fájl hiánya: az oldal többi része működik
    none = c.page(files={"demo-storage.json": None}, wait="#tzHost .tc-none")
    c.ok("nem érhető el" in none.locator("#tzHost").inner_text() and none.locator("#akku[data-ready='1'] #akChart rect").count() > 20 and none.locator("#nowStoragePower svg").count() > 0, "hiányzó fájl: kiírja, nem találgat; az akkumulátor két ábrája ettől működik")
    none = c.page("technologia.html?demo&t=phs", files={"demo-storage.json": None}, wait="#tcNow .tc-none")
    c.ok("nem érhető el" in none.locator("#tcNow").inner_text(), "a technológiai oldal is kiírja a hiányt")
    c.ok(none.locator("#tcTop li").count() == 10 and none.locator("#engHost .tr-svg").count() == 1, "a térkép és az animáció attól még működik")


def peak(c):
    """A csúcscsökkentés: a kiírt számok a nyers engineer.json-ból, külön úton; hiányos napra nincs eredmény."""
    N = json.loads((ROOT / "demo-engineer.json").read_text(encoding="utf-8"))
    day = lambda t: (datetime.fromisoformat(t.replace("Z", "+00:00")).astimezone(ZoneInfo("Europe/Budapest"))).date().isoformat()
    net = {}
    for i, t in enumerate(N["hourly_ts"]):
        load, sun, wind = N["load"]["actual"][i], N["generation"]["solar"][i], N["generation"]["wind"][i]
        net.setdefault(day(t), []).append(None if None in (load, sun, wind) else load - sun - wind)
    full = [d for d, v in net.items() if len(v) in (23, 24, 25) and None not in v]
    page = c.page(wait="#nowStorageSOC svg")
    pick = lambda k: page.locator('#nowBattery [data-storage="%s"]' % k)
    dd = lambda: [[number(x) for x in re.split("→|/", v)] for v in page.locator("#nowBattery .storage-metrics dd").all_inner_texts()]
    c.ok(pick("day").input_value() == full[-1] and pick("day").locator("option").count() == len(net), "a legutóbbi teljes nappal nyílik (%s), minden nap választható" % full[-1])
    cut = {}
    for power, hours in ((100, 1), (500, 2), (1000, 4)):
        pick("power").select_option(str(power))
        pick("hours").select_option(str(hours))
        (before, after), (less,), (charge, give), (loss,) = dd()
        cut[power] = less
        c.ok(abs(before - max(net[full[-1]])) <= 1 and abs(before - after - less) <= 1 and 0 < less <= power, "%d MW, %d óra: a csúcs a nyers adatból %d MW, a mérséklés %d MW" % (power, hours, before, less))
        c.ok(abs(charge - give - loss) <= 2 and abs(give - 0.9 * charge) <= 2, "%d MW, %d óra: a veszteség a 90%%-os hatásfokból adódik (%d / %d / %d MWh)" % (power, hours, charge, give, loss))
    c.ok(cut[100] < cut[500] < cut[1000], "nagyobb tároló többet vág le: %s" % cut)
    c.ok(page.evaluate("document.activeElement.dataset.storage") == "hours", "választás után a fókusz a helyén marad")
    part = next(d for d in net if d not in full)
    pick("day").select_option(part)
    c.ok(page.locator("#nowBattery .chart, #nowBattery dl").count() == 0 and "teljes nap" in page.locator("#nowBattery .storage-none").inner_text(), "hiányos napra (%s) nincs eredmény, csak magyarázat" % part)
    page.locator("#tlBattery > button").click()
    c.ok(pick("day").input_value() == full[-1] and page.locator("#nowStoragePower svg").count() == 1, "a gomb a legutóbbi teljes napra visz")
    page.evaluate("GFI18n.set('en')")
    page.wait_for_function("document.querySelector('#nowBattery .storage-metrics dt').textContent==='Net load peak'")
    c.ok(pick("power").input_value() == "1000" and not re.search("[őűŐŰ]", page.locator("#nowBattery").inner_text()), "nyelvváltás után angol, a választott méret megmarad")
    # egyetlen teljes nap sincs: nincs kitalált nap
    bad = json.loads(json.dumps(N))
    bad["load"]["actual"] = [None if i % 5 == 0 else v for i, v in enumerate(bad["load"]["actual"])]
    page = c.page(files={"demo-engineer.json": bad}, wait="#nowBattery .storage-none")
    c.ok(page.locator("#tlBattery > button").is_disabled() and page.locator("#nowBattery .chart, #nowBattery dl").count() == 0, "ha nincs teljes nap, a gomb is ezt mondja")


def screens(c):
    for width, theme, lang in ((1440, "light", "en"), (390, "dark", "hu"), (320, "light", "en")):
        page = c.page("tarolas.html?demo&tarozo=FR&lang=%s#tarozo" % lang, width=width, theme=theme)
        tag = "%d %s %s: " % (width, theme, lang)
        c.ok(page.evaluate("document.documentElement.scrollWidth<=innerWidth"), tag + "nincs vízszintes túlcsúszás")
        page.wait_for_function("(()=>{const y=document.querySelector('#tarozo').getBoundingClientRect().top;return y>=0&&y<200})()", timeout=6000)      # simán gördül oda
        c.ok(page.locator(".tz-ctl select").input_value() == "FR", tag + "a hivatkozott ország nyílik meg, az oldal odagördül")
        small = page.evaluate("[...document.querySelectorAll('.tz-plot text')].filter(e=>e.textContent&&e.getBoundingClientRect().height<11).length")
        c.ok(small == 0, tag + "az ábra feliratai olvasható méretűek")
        over = page.evaluate("(()=>{const s=document.querySelector('.tz-plot svg').getBoundingClientRect();return [...document.querySelectorAll('.tz-plot text')].filter(e=>e.textContent&&(e.getBoundingClientRect().right>s.right+1||e.getBoundingClientRect().left<s.left-1)).map(e=>e.textContent)})()")
        c.ok(not over, tag + "egy felirat sem lóg ki %s" % over)
        if lang == "en":
            left = re.findall(r"\S*[őűáéíóöúü]\S*", page.locator("#main").inner_text(), re.I)
            c.ok(not left, tag + "nincs magyar maradék %s" % left[:4])
            page.evaluate("GFI18n.set('hu')")
            page.wait_for_function("document.querySelector('#tarozo h2').textContent==='A lélegző tározó'")
            c.ok("Franciaország" in page.locator(".tz-ctl option:checked").inner_text() and "termel" in page.locator(".tz-pic svg").text_content(), tag + "nyelvváltás után minden magyar, az ország megmarad")
    # országoldal: a szivattyús tározó sora a nyers adatból, és ide vezet
    page = c.page("orszagok.html?demo&orszag=AT", wait="#cxCover a[href*='tarozo=']")
    row = page.locator("#cxCover li", has=page.locator("a[href*='tarozo=']")).inner_text()
    c.ok([number(x) for x in re.findall(r"[\d\u00a0\u202f]+(?=\u00a0MW)", row)] == [round(newest("AT", "gen")), round(newest("AT", "pump"))], "országoldal: mindkét irány az utolsó óráról (%s)" % row.replace("\n", " "))
    page.locator("#cxCover a[href*='tarozo=']").click()
    page.wait_for_selector("#tzHost[data-ready]")
    c.ok("demo" in page.url and page.locator(".tz-ctl select").input_value() == "AT", "a hivatkozás az ország tározójához visz")
    for width, lang in ((390, "hu"), (320, "hu"), (320, "en")):
        page = c.page("orszagok.html?demo&orszag=AT&lang=" + lang, width, wait="#cxCover a[href*='tarozo=']")
        out = page.evaluate("""[...document.querySelectorAll('#cxCover li')].filter((li) => { const R = li.getBoundingClientRect(), A = li.children[0].getBoundingClientRect(), B = li.children[1] && li.children[1].getBoundingClientRect();
          return R.right > innerWidth + 1 || B && (B.right > R.right + 1 || B.left < A.right - 1); }).map((li) => li.innerText)""")
        c.ok(not out, "országoldal %d %s: a lefedettségi sorok elférnek %s" % (width, lang, out))
    page = c.page("orszagok.html?demo&orszag=GB", wait="#orszaglapok[data-ready='GB']")
    page.locator("#cxMap").scroll_into_view_if_needed()
    page.wait_for_function("document.querySelector('#cxCover').innerText.includes('Szivattyús')")
    c.ok("az ország nem közli" in page.locator("#cxCover").inner_text(), "Nagy-Britannia: van ilyen erőműve, de nem közli")


def main():
    jobs, bad = [("számok", values), ("mozgás", playing), ("hiányzó adat", gaps), ("csúcscsökkentés", peak), ("méretek, nyelv, országoldal", screens)], 0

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
