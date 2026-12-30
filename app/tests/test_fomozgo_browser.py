"""A kezdőlap két mozgó térképe (E47): szél és nap, gáztárolók. Valódi böngészőben, demó adattal: számok, csúszka, lejátszás, késleltetett betöltés,
hiányzó adat, csökkentett mozgás, nyelv, telefon. A gáz elvárt számait a nyers fájlból, a szélét a nyers fájl ismert módosításából veszi.
Futtatás:  python -I tests/test_fomozgo_browser.py   (kb. fél perc, négy szálon)"""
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
G = json.loads((ROOT / "demo-gas.json").read_text(encoding="utf-8"))
RAW = (ROOT / "demo-countries.json").read_text(encoding="utf-8")
DATES, S, N = G["agsi"]["dates"], G["agsi"]["series"], len(G["agsi"]["dates"]) - 1


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = "http://127.0.0.1:%d/index.html?demo" % server.server_address[1]
hu = lambda v, d=0: ("%.*f" % (d, v)).replace(".", ",")
flat = lambda s: re.sub(r"\s+", " ", s.replace("\u00a0", " ").replace("\u2011", "-")).strip()
ago = lambda i: DATES.index(str(int(DATES[i][:4]) - 1) + DATES[i][4:])
PICK = "(s) => { const c = document.querySelector(s + ' canvas'); return c.toDataURL(); }"


class Page:
    def __init__(self, browser, width=1440, theme="dark", reduced=False, routes=(), go=True):
        phone = width < 700
        self.ctx = browser.new_context(viewport={"width": width, "height": 844 if phone else 900}, is_mobile=phone, has_touch=phone, reduced_motion="reduce" if reduced else "no-preference")
        self.p, self.errors, self.asked = self.ctx.new_page(), [], []
        self.p.on("pageerror", lambda e: self.errors.append(str(e)[:200])); self.p.on("request", lambda r: self.asked.append(r.url))
        self.p.add_init_script("localStorage.setItem('gf-theme','%s')" % theme)
        for r in routes:
            self.p.route(*r)
        self.p.goto(BASE); self.p.wait_for_selector("#euMap[data-ready]", timeout=20000)
        if go:
            self.near()

    def near(self):
        self.p.locator("#szel-nap").scroll_into_view_if_needed()
        for s in ("#szel-nap", "#gaz-tarolok"):
            self.p.wait_for_selector(s + "[data-ready]", timeout=20000)
        return self.p

    def num(self, sec, k):
        return flat(self.p.inner_text('%s .eu-num[data-k="%s"]' % (sec, k)))

    def slide(self, sec, v):
        self.p.evaluate("([s, v]) => { const r = document.querySelector(s + ' input'); r.value = v; r.dispatchEvent(new Event('input', { bubbles: true })); }", [sec, v])


def close(t, ok, tag):
    ok(not t.errors, "%s: nincs JS-hiba %s" % (tag, t.errors[:2]))
    ok(not re.search(r"\b(NaN|undefined|null|Infinity)\b", t.p.inner_text(".eh-duo")), tag + ": nincs hiányzó érték a szövegben")
    ok(t.p.evaluate("document.documentElement.scrollWidth-innerWidth") <= 0, tag + ": nincs vízszintes túlcsordulás"); t.ctx.close()


def lazy(browser, ok):
    """A gázadat és a két fájl csak akkor töltődik, ha a sáv közel van; a hely előre foglalt."""
    t = Page(browser, reduced=True, go=False); p = t.p; p.wait_for_timeout(1200)
    ok(not [u for u in t.asked if re.search(r"gas\.json|gfeuwx|gfeugaz\.js", u)], "a gördítés előtt nem kér gázadatot"); h = p.locator(".eh-duo").bounding_box()["height"]
    t.near(); p.wait_for_timeout(300); d = p.locator(".eh-duo").bounding_box()["height"] - h
    ok(len([u for u in t.asked if "gas.json" in u]) == 1 and [u for u in t.asked if "gfeuwx" in u], "közelítéskor egyszer betölti"); ok(abs(d) < 30, "a sáv magassága alig változik betöltéskor (%.0f képpont)" % d); close(t, ok, "betöltés")


def gas(browser, ok):
    """A gáz számai a nyers fájlból, most és egy tetszőleges napon; koppintásra ország."""
    t = Page(browser, reduced=True); p, sec, eu = t.p, "#gaz-tarolok", S["EU"]; first = ago(N)
    for back in (0, 100):
        i = N - back; t.slide(sec, i - first); c = t.num(sec, "full")
        ok(hu(eu["full"][i], 1) + " %" in c and "egy éve " + hu(eu["full"][ago(i)], 1) + " %" in c, "%s: %s" % (DATES[i], c)); y, m, d = DATES[i].split("-"); o = p.inner_text(sec + " output"); ok(y in o and str(int(d)) in o, "a nap a csúszka mellett: " + o)
        ok(hu(G["lng"]["series"]["EU"]["send"][i]) in re.sub(r"(?<=\d) (?=\d)", "", t.num(sec, "lng")), "LNG: " + t.num(sec, "lng"))
    ok(int(p.get_attribute(sec + " input", "max")) == N - first, "a csúszka egy évet fog át"); t.slide(sec, N - first)
    box = p.locator(sec + " .eh-map").bounding_box()
    p.mouse.click(box["x"] + box["width"] * 0.3, box["y"] + box["height"] * 0.52); p.wait_for_timeout(150)
    ok("Franciaország" in t.num(sec, "full") and hu(S["FR"]["full"][N], 1) in t.num(sec, "full"), "kattintásra az ország: " + t.num(sec, "full")); ok(p.inner_text(sec + " .eh-say").strip(), "van magyarázó mondat"); close(t, ok, "gáz")


def wind(browser, ok):
    """A szél összege pontosan annyival nő, amennyivel a nyers adat; a hiányzó óra kimarad."""
    def more(route):
        d = json.loads(RAW)
        for z in d["zones"].values():
            g = z.get("generation", {}).get("wind")
            if g is not None and z is d["zones"].get("PL"):
                z["generation"]["wind"] = [None if v is None else v + 20000 for v in g]
        route.fulfill(body=json.dumps(d), content_type="application/json")
    val = lambda s: float(re.search(r"([\d ]+(?:,\d+)?) GW", s).group(1).replace(" ", "").replace(",", ".")); a = Page(browser, reduced=True); b = Page(browser, reduced=True, routes=[("**/demo-countries.json*", more)]); sec = "#szel-nap"
    for back in (0, 9):
        v = []
        for t in (a, b):
            top = int(t.p.get_attribute(sec + " input", "max")); t.slide(sec, top - back); v.append(val(t.num(sec, "wind")))
        ok(abs(v[1] - v[0] - 20) <= 1.01, "%d órája: %s → %s GW" % (back, *v))
    ok("Lengyelország" in b.p.inner_text(sec + " .eh-say") and "Lengyelország" not in a.p.inner_text(sec + " .eh-say"), "a legtöbb szél országa követi az adatot"); ok(int(a.p.get_attribute(sec + " input", "max")) >= 23, "a csúszka egy napot fog át")
    ok(re.search(r"\d+ ország", a.p.inner_text(sec + " .eh-src")), "a közlő országok száma látszik"); close(b, ok, "szél, módosított")
    # éjjel és nappal: a naptermelés színe és száma együtt változik
    top = int(a.p.get_attribute(sec + " input", "max")); vals = []
    for k in range(top + 1):
        a.slide(sec, k); vals.append((val(a.num(sec, "solar")), k))
    sun = "(n) => { const c = document.querySelector('#szel-nap canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 120 && d[i] - d[i + 2] > 60) s++; return s / (d.length / 4); }"
    a.slide(sec, max(vals)[1]); hi = a.p.evaluate(sun, 0); a.slide(sec, min(vals)[1]); lo = a.p.evaluate(sun, 0); ok(hi > 0.15 and lo < 0.03, "a sárga terület nappal %.2f, éjjel %.2f" % (hi, lo)); close(a, ok, "szél")


def motion(browser, ok):
    """Magától egyszer lejátssza a napot, utána a rotorok forognak; a gombok működnek; csökkentett mozgásnál semmi nem mozog kérés nélkül."""
    t = Page(browser); p, sec = t.p, "#szel-nap"; p.locator(sec + " .eh-map").scroll_into_view_if_needed(); p.wait_for_function("document.querySelector('#szel-nap .eu-play button').classList.contains('run')", timeout=8000)
    p.wait_for_function("(() => { const r = document.querySelector('#szel-nap input'); return !document.querySelector('#szel-nap .eu-play button').classList.contains('run') && r.value === r.max; })()", timeout=25000); ok(True, "a nap végigfut és a mostani órán megáll")
    x = p.evaluate(PICK, sec); p.wait_for_timeout(400); ok(x != p.evaluate(PICK, sec), "a rotorok utána is forognak")
    g = "#gaz-tarolok"; p.click(g + " .eu-play button"); p.wait_for_timeout(700); v = int(p.input_value(g + " input")); p.click(g + " .eu-play button"); w = int(p.input_value(g + " input")); p.wait_for_timeout(400); ok(0 < v <= w == int(p.input_value(g + " input")) < int(p.get_attribute(g + " input", "max")), "a gáz lejátszása indul és megáll (%d, %d)" % (v, w)); close(t, ok, "mozgás")
    t = Page(browser, reduced=True); p = t.p; p.wait_for_timeout(500); a = [p.evaluate(PICK, s) for s in (sec, g)]; p.wait_for_timeout(600); ok(a == [p.evaluate(PICK, s) for s in (sec, g)], "csökkentett mozgásnál a két térkép áll"); close(t, ok, "csökkentett mozgás")


def missing(browser, ok):
    """Ha a gázadat nem érkezik meg, a sáv ezt kimondja, a szél térképe ettől még él."""
    t = Page(browser, reduced=True, routes=[("**/demo-gas.json*", lambda r: r.fulfill(status=404, body=""))]); p = t.p; ok("nem érhető el" in p.inner_text("#gaz-tarolok") and p.get_attribute("#gaz-tarolok", "data-ready") == "0", "a hiányzó gázadat kimondva"); ok("GW" in t.num("#szel-nap", "wind"), "a szél térképe él"); ok(not re.search(r"\b0 ?%", p.inner_text("#gaz-tarolok .eh-nums")), "nincs hamis nulla"); close(t, ok, "hiányzó gáz")


def words(browser, ok):
    """Angolul minden szöveg angol, átváltás után is."""
    t = Page(browser, reduced=True, theme="light"); p = t.p; p.evaluate("GFI18n.set('en')"); p.wait_for_timeout(500); s = p.inner_text(".eh-duo"); ok("Where is it windy" in s and "In EU storage" in s and "Wind farms" in s, "angol címek és számok"); left = re.findall(r"[^\n]*[őűŐŰ][^\n]*", s); ok(not left, "nincs magyar maradék: %s" % left[:3]); ok(re.search(r"\d\.\d %|\d\.\d\s?GW|\d\.\d%", s) and not re.search(r"\d,\d\b(?!\d\d)", s), "tizedespont angolul"); close(t, ok, "angol")


def phones(browser, ok):
    for width, theme in ((390, "dark"), (320, "light")):
        t = Page(browser, width, theme, reduced=True); p = t.p; b = [p.locator(s + " .eh-map").bounding_box() for s in ("#szel-nap", "#gaz-tarolok")]; ok(b[0]["y"] + b[0]["height"] < b[1]["y"] and all(x["width"] >= width - 32 for x in b), "%d px: a két térkép egymás alatt, teljes szélességben" % width)
        ok(all(p.locator(s + " .eu-play button").bounding_box()["height"] >= 40 for s in ("#szel-nap", "#gaz-tarolok")), "%d px: a lejátszógomb ujjal eltalálható" % width); big = p.evaluate("[...document.querySelectorAll('.eh-nums dd.n')].map(e => parseFloat(getComputedStyle(e).fontSize)).filter(v => v > 16 || v < 12)"); ok(not big, "%d px: a kiegészítő sorok kis betűsek" % width)
        q = p.locator("#szel-nap .eh-map"); q.scroll_into_view_if_needed(); r = q.bounding_box(); p.touchscreen.tap(r["x"] + r["width"] * 0.36, r["y"] + r["height"] * 0.6); p.wait_for_timeout(150); ok(p.locator("#szel-nap .eu-tip.on").count() == 1 and "MW" in p.inner_text("#szel-nap .eu-tip"), "%d px: koppintásra ország és MW" % width); close(t, ok, "%d px" % width)


CASES = [motion, wind, gas, lazy, missing, words, phones]


def job(case):
    out = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            case(browser, lambda c, m: out.append((bool(c), m)))
        except Exception as e:                                               # noqa: BLE001 – a hiba a többi rész eredményét nem viheti el
            out.append((False, "%s: %s" % (case.__name__, str(e)[:400])))
        browser.close()
    return case.__name__, out


if __name__ == "__main__":
    pick = [c for c in CASES if len(sys.argv) < 2 or c.__name__ in sys.argv[1:]]; total = bad = 0
    with ThreadPoolExecutor(4) as pool:
        for name, out in pool.map(job, pick):
            print("[%s]" % name)
            for good, msg in out:
                total += 1
                if not good:
                    bad += 1; print("  HIBA " + msg)
    print("%d ellenőrzés, %d hiba" % (total, bad)); server.shutdown(); sys.exit(1 if bad else 0)
