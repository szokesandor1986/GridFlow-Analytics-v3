"""Országoldal (E10) valódi böngészőben, demó adattal: energiaút, fő számok, az elmúlt nap, lefedettség, erőművek, országváltás.
Egy közös sablon van, ezért a teljes, a hiányos és az adat nélküli országot is megnézi: üres ábra sehol nem maradhat.
Az elvárt számokat ugyanabból az adatfájlból, a felülettől függetlenül számolja ki (GFCountry.view).
Futtatás:  python -I tests/test_orszag_browser.py   (kb. fél perc, négy szálon)"""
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
MODEL = """async z=>{const g=f=>fetch(GF.at(f)).then(r=>r.ok?r.json():null),m=GFEuropa.model(...await Promise.all(['demo-countries.json','demo-europe.json','demo-engineer.json'].map(g))),v=GFCountry.view(m,z);
  return {gen:v.gen,load:v.load,net:v.net,share:v.share,co2:v.co2,price:v.price,sources:v.sources.length,flows:v.borders.in.length+v.borders.out.length,cover:v.cover,clock:v.at<0?'':GFEuropa.clock(m.ts[v.at])}}"""
# üres ábra: rajz tartalom és magyarázó szöveg nélkül; kicsi vagy levágott felirat
LAYOUT = """()=>{const q=s=>[...document.querySelectorAll('#orszaglapok '+s)],R=document.documentElement,seen=e=>e.getClientRects().length>0;
  const px=q('svg text').map(e=>parseFloat(getComputedStyle(e).fontSize)*(e.ownerSVGElement.getBoundingClientRect().width/e.ownerSVGElement.viewBox.baseVal.width));
  const box=q('.cx-draw svg:first-child text').map(e=>[e.textContent,e.getBoundingClientRect()]),frame=document.querySelector('#cxPath').getBoundingClientRect(),hit=[];
  box.forEach((a,i)=>{if(a[1].left<frame.left-1||a[1].right>frame.right+1)hit.push('kilóg: '+a[0]);box.slice(0,i).forEach(b=>{if(a[1].left+1<b[1].right&&b[1].left+1<a[1].right&&a[1].top+4<b[1].bottom&&b[1].top+4<a[1].bottom)hit.push(a[0]+' / '+b[0])})});
  const empty=['#cxPath','#cxDay','#cxMap'].filter(s=>{const e=document.querySelector(s);return !(e.querySelector('svg path,svg circle')&&e.offsetHeight>150)&&!(e.innerText.trim().length>20)});
  return {px:px.length?Math.min(...px):99,hit,empty,clip:q('dd,dt,.cx-zones a,.cx-top td,.cx-top th,.cx-cover b').filter(e=>seen(e)&&e.scrollWidth>e.clientWidth+1&&e.clientWidth).map(e=>e.textContent),over:R.scrollWidth-innerWidth,screens:R.scrollHeight/innerHeight}}"""
COUNTRIES = """()=>Object.keys(GFEuropa.NAMES).filter(GFCountry.known)"""


class Case:
    """Egy vizsgálat a saját böngészőjében; az eredmények sorban gyűlnek, hogy a szálak kiírása ne keveredjen."""

    def __init__(self, browser):
        self.browser, self.out, self.errors = browser, [], []

    def ok(self, cond, what):
        self.out.append((bool(cond), what))

    def page(self, query="", width=1440, height=900, theme="dark", edit=None, block=(), url="orszagok.html?demo", **ctx):
        page = self.browser.new_context(viewport={"width": width, "height": height}, **ctx).new_page()
        page.on("pageerror", lambda e: self.errors.append(str(e)[:200]))
        page.add_init_script("try{localStorage.setItem('gf-theme','%s')}catch(e){}" % theme)
        for name in block:
            page.route("**/%s*" % name, lambda r: r.fulfill(status=404, body="nincs"))
        for name, change in (edit or {}).items():
            data = json.loads((ROOT / name).read_text(encoding="utf-8"))
            change(data)
            body = json.dumps(data)
            page.route("**/%s*" % name, lambda r, _q, b=body: r.fulfill(status=200, content_type="application/json", body=b))
        page.goto(BASE + url + query, wait_until="load")
        page.wait_for_selector("#orszaglapok[data-ready]", timeout=15000)
        page.wait_for_timeout(300)
        return page


def number(text):
    """Az első szám a szövegből, magyar vagy angol írással."""
    m = re.search(r"[−-]?\d[\d\u00a0\u202f]*(?:[.,]\d+)?", text)
    return float(re.sub(r"[\u00a0\u202f]", "", m.group()).replace("−", "-").replace(",", ".")) if m else None


def close(shown, exact):
    """A kiírt fő szám (GW-ban egy tizedessel, 1000 MW alatt egész MW-ban) a pontos MW-érték."""
    return ("nincs adat" in shown or "no data" in shown) if exact is None else abs(number(shown) * (1000 if "GW" in shown else 1) - exact) <= (51 if "GW" in shown else 0.51)


BAD = re.compile(r"\b(NaN|undefined|null|Infinity)\b")
# hiányos országok a demó adatból: csak fogyasztás, csak termelés, régen elakadt, minden nélkül
def broken(data):
    z = data["zones"]
    z["DK"] = {"generation": {}, "load": z["DK"]["load"]}
    for k in ("DK_1", "DK_2"):
        z[k] = {"generation": {}, "load": z[k].get("load", {})} if k in z else {"generation": {}}
    z["IE"]["load"] = {"actual": [None] * len(data["hourly_ts"])}
    n = len(data["hourly_ts"])
    for g in list(z["RS"]["generation"].values()) + [z["RS"]["load"]["actual"]]:
        g[n - 80:] = [None] * 80
    z.pop("UA", None)
    z.pop("GB", None)


def views(c):
    desk = phone = 0
    for width, height, theme, lang, z in ((1440, 900, "dark", "hu", "AT"), (1440, 900, "light", "en", "FR"), (390, 844, "light", "hu", "HU"), (320, 700, "dark", "en", "NO"), (820, 1100, "dark", "hu", "IT_NORD")):
        page = c.page("&orszag=%s&lang=%s" % (z, lang), width, height, theme)
        page.locator("#cxMap").scroll_into_view_if_needed()
        page.wait_for_selector("#cxMap circle", state="attached")
        tag, s, m = "%s, %d px, %s, %s" % (z, width, theme, lang), page.evaluate(LAYOUT), page.evaluate(MODEL, z)
        nums = page.locator("#cxNums dd:not(.n)").all_inner_texts()
        c.ok(close(nums[0], m["load"]) and close(nums[1], m["gen"]) and number(nums[2]) == round(m["share"]) and number(nums[3]) == round(m["co2"]) and number(nums[4]) == round(m["price"]["lo"]), "%s: az öt fő szám az adatfájlból számolt érték %s" % (tag, nums))
        c.ok(s["over"] <= 0 and s["px"] >= 11 and not s["hit"] and not s["clip"] and not s["empty"], "%s: nincs túlcsordulás, takarás, levágott szöveg vagy üres ábra (%s)" % (tag, s))
        c.ok(page.locator("#cxFlows span:not(.gq):not(.sw)").count() == m["flows"] and page.locator(".gq-measured").count() >= 1, "%s: minden mért határ szerepel (%d)" % (tag, m["flows"]))
        c.ok(page.locator("#cxTop tbody tr").count() == 10 and page.locator("#cxCover li").count() >= 5, tag + ": tíz legnagyobb erőmű, és a lefedettség sorai")
        text = page.locator("#orszaglapok").inner_text()
        c.ok(not BAD.search(text), tag + ": nincs NaN, undefined vagy null a szövegben")
        if width == 1440:
            page.evaluate("document.querySelector('#orszagtabla').scrollIntoView()"); page.wait_for_selector("#orszagtabla #tbl tbody tr", timeout=15000); page.wait_for_timeout(600)
            desk = max(desk, page.evaluate(LAYOUT)["screens"])
        if width == 390:
            page.evaluate("document.querySelector('#orszagtabla').scrollIntoView()"); page.wait_for_selector("#orszagtabla #tbl tbody tr", timeout=15000); page.wait_for_timeout(600)
            phone = page.evaluate(LAYOUT)["screens"]
        if lang == "en":
            page.click("#cxTab summary"); page.wait_for_selector("#cxTabBody tbody tr")
            names = {r for t in page.locator("#cxTop tbody th").all_inner_texts() for r in t.split()}
            hu = [w for w in re.findall(r"\S*[áéíóöőúüűÁÉÍÓÖŐÚÜŰ]\S*", page.locator("#orszaglapok").inner_text() + " " + page.get_attribute("#cxQ", "placeholder") + " " + page.get_attribute("#cxPath svg", "aria-label") + " " + page.title()) if w not in names and w != "Türkiye"]      # az ország hivatalos angol neve
            c.ok(not hu and "electricity" in page.inner_text("h1") and page.locator("#cxTabBody tbody tr").count() == 24, "%s: az angol nézetben nem marad magyar szöveg, a táblázat 24 óra %s" % (tag, hu[:6]))
        page.context.close()
    c.ok(desk <= 6 and phone <= 2 * desk, "a lap hossza %.1f képernyő asztalin (határ: 6) és %.1f telefonon (határ: az asztali kétszerese)" % (desk, phone))


def every(c):
    """Mind a sablon: minden ország és árzóna végignézve, a hiányosak is; teljes adattal és hiányos adattal."""
    for width, height in ((1440, 900), (390, 844)):
        page = c.page("&orszag=DK", width, height, edit={"demo-countries.json": broken})
        page.locator("#cxMap").scroll_into_view_if_needed()
        page.wait_for_selector("#cxMap circle", state="attached")
        bad, n = [], 0
        for z in page.evaluate(COUNTRIES):
            page.evaluate("z=>{const a=document.createElement('a');a.href='orszagok.html?demo&orszag='+z;document.body.append(a);a.click();a.remove()}", z)
            page.wait_for_selector('#orszaglapok[data-ready="%s"]' % z, timeout=5000)
            s, text = page.evaluate(LAYOUT), page.locator("#orszaglapok").inner_text()
            n += 1
            if s["empty"] or s["hit"] or s["clip"] or s["over"] > 0 or s["px"] < 11 or BAD.search(text):
                bad.append((z, s))
        c.ok(n >= 45 and not bad, "%d px: mind a %d országnál és árzónánál rendben van a lap: nincs üres ábra, takarás vagy levágott szöveg %s" % (width, n, bad[:3]))
        page.context.close()


def gaps(c):
    page = c.page("&orszag=DK&lang=hu", edit={"demo-countries.json": broken})
    body = lambda: page.locator("#orszaglapok").inner_text()
    nums = page.locator("#cxNums .eu-num").all_inner_texts()
    c.ok("nincs friss adat" in page.inner_text("#cxLead") and "nincs adat" in nums[1] and "nincs adat" in nums[3] and "nincs adat" not in nums[0], "csak fogyasztás: a lap kimondja, hogy a termelés hiányzik (%s)" % page.inner_text("#cxLead"))
    c.ok(page.locator('#cxPath path[stroke="url(#cxHatch)"]').count() == 1 and "nincs adat" in page.locator("#cxPath svg").first.text_content(), "az energiaúton a hiányzó oldal sávozott és feliratos")
    c.ok("nem érkezett" in page.inner_text("#cxCover") and page.locator("#cxCover .yes").count() >= 1, "a lista megmondja, mi hiányzik és mi teljes")
    page.goto(page.url.replace("orszag=DK", "orszag=IE")); page.wait_for_selector('#orszaglapok[data-ready="IE"]')
    c.ok("A fogyasztásról nincs friss adat" in page.inner_text("#cxLead") and "nettó import" not in page.locator("#cxPath").inner_text().lower(), "csak termelés: nincs kitalált import vagy export")
    page.goto(page.url.replace("orszag=IE", "orszag=RS")); page.wait_for_selector('#orszaglapok[data-ready="RS"]')
    c.ok("Az utolsó közölt óra" in page.inner_text("#cxWhen"), "elakadt adatnál a lap kiírja, melyik az utolsó közölt óra (%s)" % page.inner_text("#cxWhen"))
    page.goto(page.url.replace("orszag=RS", "orszag=GB")); page.wait_for_selector('#orszaglapok[data-ready="GB"]')
    page.locator("#cxMap").scroll_into_view_if_needed(); page.wait_for_selector("#cxMap circle", state="attached")
    c.ok("nincs órás adat" in page.inner_text("#cxLead") and page.locator("#cxPath svg").count() == 0 and page.locator("#cxDay svg").count() == 0 and page.locator("#cxTop tbody tr").count() == 10 and not re.search(r"\b0\s(MW|GW)", body()),
         "órás adat nélkül szöveg áll az ábrák helyén, az erőművek látszanak, és sehol nincs 0 a hiány helyén")
    page.context.close()
    page = c.page("&lang=hu", block=("demo-countries.json", "demo-europe.json", "demo-engineer.json", "plants-eu.json", "plants3.json"))
    page.locator("#cxMap").scroll_into_view_if_needed(); page.wait_for_function("document.querySelector('#cxMap').innerText.includes('nem érhető el')")
    c.ok(not BAD.search(page.locator("#orszaglapok").inner_text()) and not page.evaluate(LAYOUT)["empty"], "minden adatfájl nélkül is olvasható a lap, üres ábra nélkül")
    page.context.close()


def zeros(c):
    """Hamis nulla: a forrás fényes nappalra is 0 MW naptermelést közöl Németországra. Ez hiány, és a lap megmondja, miért."""
    def edit(data):
        a = data["zones"]["DE_LU"]["generation"]["solar"]
        last = max(i for i, v in enumerate(a) if v is not None)
        a[last - 40:last + 1] = [0] * 41
    page = c.page("&orszag=DE_LU&lang=hu", edit={"demo-countries.json": edit})
    text = page.inner_text("#cxCover")
    c.ok("0 MW-nak közli" in text and re.search(r"24 órából \d+", text) and page.locator("#cxCover .why").count() == 1, "nappali hamis nulla: a termelés hiányos, a lista megmondja, miért")
    c.ok("a termelés hiányzik" in page.locator("#orszaglapok").inner_text(), "a nap menetén a kétes órák sávozottak")
    page.goto(page.url.replace("orszag=DE_LU", "orszag=FR")); page.wait_for_selector('#orszaglapok[data-ready="FR"]')
    c.ok(page.locator("#cxCover .why").count() == 0, "hibátlan országnál nincs ilyen megjegyzés")
    page.context.close()


def controls(c):
    page = c.page("&lang=hu")
    c.ok("Ausztria" in page.inner_text("h1") and page.title().startswith("Ausztria"), "ország nélkül Ausztria nyílik meg")
    c.ok(page.evaluate("getComputedStyle(document.querySelector('.eu-dt')).animationPlayState") == "running", "a pontok mozognak, amíg az ábra látszik")
    # a pont színe mindkét témában elválik az alaptól (a főoldal nyilaiban futó pontoké más)
    contrast = "()=>{const L=c=>{const v=c.match(/[\\d.]+/g).slice(0,3).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]},a=L(getComputedStyle(document.querySelector('.eu-dt')).stroke),b=L(getComputedStyle(document.body).backgroundColor);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)}"
    seen = [page.evaluate(contrast)]; page.click(".themebtn:not(.motionbtn)"); page.wait_for_timeout(400); seen.append(page.evaluate(contrast)); page.click(".themebtn:not(.motionbtn)"); page.wait_for_timeout(400)
    c.ok(min(seen) >= 4.5, "a mozgó pontok mindkét témában jól látszanak (kontraszt %.1f és %.1f)" % tuple(seen))
    page.evaluate("scrollTo(0,document.body.scrollHeight)"); page.wait_for_timeout(400)
    c.ok(page.evaluate("getComputedStyle(document.querySelector('.eu-dt')).animationPlayState") == "paused", "a képernyőn kívüli ábra áll")
    page.evaluate("scrollTo(0,0)")
    page.fill("#cxQ", "svedorszag"); page.press("#cxQ", "Enter"); page.wait_for_selector('#orszaglapok[data-ready="SE"]')
    c.ok("orszag=SE" in page.url and "demo" in page.url and "Svédország" in page.title() and page.locator("#cxZones a").count() == 5, "keresés ékezet nélkül: a cím, a lapcím és a négy árzóna is vált")
    page.click('#cxZones [data-go="SE_3"]'); page.wait_for_selector('#orszaglapok[data-ready="SE_3"]')
    c.ok(page.get_attribute('#cxZones [data-go="SE_3"]', "aria-current") == "true" and "Svédország" in page.inner_text("#h-eromuvei"), "árzónánál az erőművek az egész országra szólnak, és ez ki is van írva")
    page.go_back(); page.wait_for_selector('#orszaglapok[data-ready="SE"]'); page.go_back(); page.wait_for_selector('#orszaglapok[data-ready="AT"]')
    c.ok("Ausztria" in page.inner_text("h1"), "a böngésző Vissza gombja az előző országra visz")
    page.fill("#cxQ", "Atlantisz"); page.press("#cxQ", "Enter")
    c.ok("Nincs ilyen ország" in page.inner_text("#cxFind") and "Ausztria" in page.inner_text("h1"), "ismeretlen névre szöveges válasz jön")
    page.evaluate("document.querySelector('#orszagtabla').scrollIntoView()"); page.wait_for_selector("#orszagtabla #tbl tbody a", timeout=15000)
    page.fill("#cxQ", "Csehország"); page.press("#cxQ", "Enter"); page.wait_for_selector('#orszaglapok[data-ready="CZ"]'); page.select_option("#orszagtabla #met", "neg"); page.wait_for_timeout(200)
    c.ok("orszag=CZ" in page.url and "met=neg" in page.url and "demo" in page.url and page.evaluate("document.documentElement.lang") == "hu", "a táblázat nézetének címbe írása nem törli a kiválasztott országot (%s)" % page.url.split("?")[1])
    page.click('#orszagtabla #tbl a[href*="orszag=SK"]'); page.wait_for_selector('#orszaglapok[data-ready="SK"]')
    c.ok("Szlovákia" in page.inner_text("h1") and page.evaluate("document.querySelector('h1').getBoundingClientRect().top") < 400, "az összehasonlító táblázat országneve ugyanitt megnyitja az országot")
    page.fill("#cxQ", "Magyarország"); page.press("#cxQ", "Enter"); page.wait_for_selector('#orszaglapok[data-ready="HU"]')
    m = page.evaluate(MODEL, "HU")
    c.ok(page.get_attribute("#cxHu a", "href").startswith("magyarorszag.html?demo") and close(page.locator("#cxNums dd:not(.n)").nth(0).inner_text(), m["load"]), "Magyarországnál a részletes oldalra is mutat hivatkozás, a számok a magyar adatfájlból jönnek")
    page.locator("#cxDay").scroll_into_view_if_needed(); b = page.locator(".cx-plot").bounding_box()
    page.mouse.move(b["x"] + b["width"] / 2, b["y"] + 100)
    c.ok(page.locator("#cxDay .eu-tip.on").is_visible() and "Fogyasztás" in page.inner_text("#cxDay .eu-tip") and "MW" in page.inner_text("#cxDay .eu-tip"), "a napi ábrára mutatva az óra értékei olvashatók")
    page.locator("#cxMap").scroll_into_view_if_needed(); page.wait_for_selector("#cxMap circle", state="attached"); page.wait_for_timeout(200)
    b = page.locator("#cxMap circle").nth(0).bounding_box(); page.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
    c.ok("Paks" in page.inner_text("#cxMap .eu-tip.on"), "a térképen az erőmű neve és teljesítménye olvasható")
    page.click("#gfLangBtn"); page.wait_for_timeout(300)
    c.ok("Hungary" in page.inner_text("h1") and "Demand" in page.inner_text("#cxNums") and "Hungary" in page.title(), "nyelvváltáskor a cím, a számok és a lapcím is angol")
    page.context.close()
    for bad in ("XX", "toString", "%3Cimg%20src%3Dx%3E"):
        page = c.page("&orszag=" + bad)
        c.ok(page.get_attribute("#orszaglapok", "data-ready") == "AT" and page.locator("#orszaglapok img").count() == 0, "ismeretlen országkód (%s): az alapértelmezett ország nyílik meg" % bad)
        page.context.close()
    page = c.page(reduced_motion="reduce")
    c.ok(page.locator("#cxPath svg").count() == 2 and (page.locator(".eu-dt").count() == 0 or page.evaluate("getComputedStyle(document.querySelector('.eu-dt')).display") == "none"), "csökkentett mozgásnál nincs mozgó pont")
    page.click("#orszaglapok .gf-cam"); page.wait_for_selector(".gfsh [data-act=svg]:not([disabled])", timeout=15000)
    c.ok("ENTSO-E" in page.inner_text(".gfsh") or page.locator(".gfsh img, .gfsh svg, .gfsh canvas").count() > 0, "a megosztható kép elkészül")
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
    results = [r for out in pool.map(run, (views, every, gaps, zeros, controls)) for r in out]
server.shutdown()
for good, what in results:
    print(("  ok   " if good else "  HIBA ") + what)
bad = sum(not good for good, _ in results)
print("MINDEN OK · %d ellenőrzés" % len(results) if not bad else "%d HIBA" % bad)
sys.exit(1 if bad else 0)
