"""A pótló termelés (potlas.json, E79) valódi böngészőben: a demó adatból kivesszük a német szelet és napot meg egész Dánia termelését, és ugyanazt a pótló fájlban adjuk vissza.
A kezdőlap számának ekkor az eredetivel kell egyeznie, a forrásnak pedig mindenhol ott kell állnia, ahol a pótolt érték látszik; ép adatnál nincs felirat.
Futtatás:  python -I tests/test_potlas_browser.py   (kb. fél perc)"""
import copy
import http.server
import json
import sys
import threading
from functools import partial
from pathlib import Path

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    print("KIHAGYVA: a Playwright nincs telepítve")
    sys.exit(0)

ROOT = Path(__file__).resolve().parents[1]
DATA = {n: json.loads((ROOT / ("demo-%s.json" % n)).read_text(encoding="utf-8")) for n in ("countries", "europe", "engineer")}
GOOD = DATA["countries"]
DK = [z for z in GOOD["zones"] if z.split("_")[0] == "DK"]
BROKEN = copy.deepcopy(GOOD)
N = len(GOOD["hourly_ts"])
for f in ("wind", "solar"):
    BROKEN["zones"]["DE_LU"]["generation"][f][N - 60:] = [0] * 60
for z in DK:
    BROKEN["zones"][z].pop("generation", None)


def block(z, source, covers, covers_en):
    return {"source": source, "url": "https://pelda.hu/" + z.lower(), "covers": covers, "covers_en": covers_en, "generation": GOOD["zones"][z]["generation"]}


FILL = {"schema": 1, "demo": GOOD.get("demo"), "hourly_ts": GOOD["hourly_ts"],
        "zones": dict([("DE_LU", block("DE_LU", "Német Forrás", "Németország (Luxemburg nélkül)", "Germany (without Luxembourg)"))] + [(z, block(z, "Dán Forrás", "Dánia", "Denmark")) for z in DK])}


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = "http://127.0.0.1:%d/" % server.server_address[1]
fail, done = [], 0


def ok(name, cond, got=""):
    global done
    done += 1
    if not cond:
        fail.append(name)
        print("  HIBA", name, str(got)[:400])


def page(ctx, path, countries, fill):
    p = ctx.new_page()
    p.on("pageerror", lambda e: fail.append("oldalhiba: %s" % e))
    body = {"countries": countries, "europe": DATA["europe"], "engineer": DATA["engineer"], "potlas": fill}
    for n, b in body.items():
        p.route("**/%s.json*" % n, (lambda r, _q, b=b: r.fulfill(status=200, content_type="application/json", body=json.dumps(b)) if b else r.fulfill(status=404, body="nincs")))
    p.goto(BASE + path, wait_until="load")
    return p


def home(ctx, path, countries, fill):
    p = page(ctx, path, countries, fill)
    p.wait_for_function("()=>/\\d/.test(document.querySelector('.rs-c[data-k=gen] .v').textContent)", timeout=20000)
    p.click("[data-layer=gen]"); p.wait_for_timeout(250)                        # a panel a Termelés rétegen írja az összetételt és a hiányzókat (E83)
    return p, p.inner_text(".rs-c[data-k=gen]") + " " + p.inner_text("#euNums"), p.evaluate("()=>{const e=document.querySelector('#euFill');return e.hidden?'':e.textContent}")


with sync_playwright() as pw:
    br = pw.chromium.launch()
    ctx = br.new_context(viewport={"width": 1440, "height": 900}, locale="hu-HU")
    p, whole, note = home(ctx, "index.html", GOOD, FILL)
    ok("ép ENTSO-E mellett nincs pótlás és nincs felirat", note == "", note)
    p.close()
    p, lost, note = home(ctx, "index.html", BROKEN, None)
    ok("pótló fájl nélkül Németország és Dánia hiányzik", "Németország" in lost and "Dánia" in lost and lost != whole and note == "", (lost, note))
    p.close()
    p, filled, note = home(ctx, "index.html", BROKEN, FILL)
    ok("pótlással a fő szám ugyanaz, mint ép adatnál", filled == whole, (whole, filled))
    ok("a fő számok alatt ott a két forrás, kattintás nélkül", "Németország (Luxemburg nélkül) – Német Forrás" in note and note.count("Dánia – Dán Forrás") == 1, note)
    ok("a forrás hivatkozás", p.eval_on_selector_all("#euFill a", "a=>a.map(x=>x.href)") == ["https://pelda.hu/de_lu", "https://pelda.hu/" + DK[0].lower()])
    ok("a felirat látszik és befér", p.is_visible("#euFill") and p.evaluate("()=>document.documentElement.scrollWidth<=innerWidth"))
    p.click("[data-layer=gen]")
    ok("a Termelés réteg forrásánál is ott van", "Német Forrás" in p.inner_text("#euUnder"), p.inner_text("#euUnder"))
    p.click("[data-layer=price]")
    ok("az Ár rétegnél nincs ott", "Német Forrás" not in p.inner_text("#euUnder"))
    p.click("[data-layer=gen]"); p.click("#euTab summary")
    p.wait_for_selector("#euTabBody table", timeout=5000)
    ok("a táblázat alatt is ott van", "Dán Forrás" in p.inner_text("#euTabBody"))
    p.evaluate("()=>document.querySelector('#szel-nap').scrollIntoView()")
    p.wait_for_selector("#szel-nap .at-tab", timeout=20000, state="attached")
    p.wait_for_function("()=>/Német Forrás/.test(document.querySelector('#szel-nap .eh-src').textContent)", timeout=10000)
    ok("a szél- és naptérkép is megnevezi", True)
    p.click("#rsMore summary"); p.wait_for_timeout(200); text = p.inner_text("main")
    ok("a pótlás hosszú magyarázata a lenyitott részletekben áll, máshol a források rövid felsorolása", "más nyilvános forrás pótolja" in p.inner_text("#rsMore") and "más nyilvános forrás pótolja" not in text.replace(p.inner_text("#rsMore"), "").replace(p.inner_text("#euTabBody"), "") and text.count("Pótló forrásból: ") >= 2, text.count("más nyilvános forrás pótolja"))
    ok("az elmúlt 24 óra kártyái is megnevezik", "Német Forrás" in p.text_content("#enWhen"), p.text_content("#enWhen"))
    p.close()
    for path, want, other in (("orszagok.html?orszag=DK", "Dán Forrás", "Német Forrás"), ("orszagok.html?orszag=DE_LU", "Német Forrás", "Dán Forrás"), ("orszagok.html?orszag=FR", "", "Forrás")):
        p = page(ctx, path, BROKEN, FILL)
        p.wait_for_selector("#orszaglapok[data-ready]", timeout=20000, state="attached")
        p.wait_for_function("()=>document.querySelector('#cxCover li')", timeout=10000)
        t = p.text_content("#cxCover")
        ok(path + ": csak a saját forrása", want in t and (other not in t), t)
        p.close()
    ctx.close()
    ctx = br.new_context(viewport={"width": 390, "height": 844}, locale="en-GB", has_touch=True, is_mobile=True)
    p, _big, note = home(ctx, "en/index.html", BROKEN, FILL)
    ok("angolul, telefonon", "Germany (without Luxembourg) – Német Forrás" in note and "Denmark – Dán Forrás" in note and "Németország" not in note, note)
    ok("telefonon sem lóg ki", p.evaluate("()=>document.documentElement.scrollWidth<=innerWidth"))
    br.close()
print("test_potlas_browser: %d ellenőrzés, %d hiba" % (done, len(fail)))
sys.exit(1 if fail else 0)
