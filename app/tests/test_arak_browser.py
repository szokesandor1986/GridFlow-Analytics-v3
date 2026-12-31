"""Az árak filmje 2019 óta (Elemzések, E48) és az akkumulátor számított bevétele (Energiatárolás, E63). Valódi böngészőben, demó adattal: a kiírt számok a nyers fájlból újraszámolva,
idővonal, lejátszás, mód, sorrend, hónap–zóna kép, akkumulátor-menetrend, hiányzó adat, csökkentett mozgás, nyelv, telefon.
Futtatás:  python -I tests/test_arak_browser.py   (kb. fél perc, négy szálon)"""
import http.server
import json
import re
import statistics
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
H = json.loads((ROOT / "demo-history.json").read_text(encoding="utf-8"))["months"]
KEYS = sorted(H)
MONTH = "január február március április május június július augusztus szeptember október november december".split()


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = "http://127.0.0.1:%d/" % server.server_address[1]
flat = lambda s: re.sub(r"\s+", " ", s.replace("\u00a0", " ").replace("\u2011", "-").replace("−", "-")).strip()
isnum = lambda v: isinstance(v, (int, float)) and not isinstance(v, bool)
half = lambda v: int(v + 0.5) if v >= 0 else -int(-v + 0.5)
named = lambda k: "%s. %s" % (k[:4], MONTH[int(k[5:]) - 1])
digits = lambda s: int(re.sub(r"[^\d-]", "", flat(s)))
avg = lambda k, z: (H[k]["z"].get(z) or {}).get("avg")
FIRST = [z for z in H[KEYS[0]]["z"] if isnum(avg(KEYS[0], z))]
RACE = "() => [...document.querySelectorAll('#arRace li')].map(l => [l.dataset.z, +/translateY\\(([\\d.]+)/.exec(l.style.transform)[1] / 100, l.classList.contains('out'), l.querySelector('button > b').textContent]).filter(x => !x[2]).sort((a, b) => a[1] - b[1])"


STORE, HUN = "tarolas.html?demo", re.compile(r"[őűŐŰ]|\b(óra|havi|tölt|zóna|árak)\b")


class Page:
    def __init__(self, browser, width=1440, theme="dark", reduced=True, routes=(), path="elemzesek.html?demo", ready=True):
        phone = width < 700
        self.ctx = browser.new_context(viewport={"width": width, "height": 844 if phone else 900}, is_mobile=phone, has_touch=phone, reduced_motion="reduce" if reduced else "no-preference")
        self.p, self.errors = self.ctx.new_page(), []
        self.p.on("pageerror", lambda e: self.errors.append(str(e)[:200]))
        self.p.add_init_script("localStorage.setItem('gf-theme','%s')" % theme)
        for r in routes:
            self.p.route(*r)
        self.p.goto(BASE + path)
        if ready:
            for s in ("#ar-film", "#akku"):
                if self.p.locator(s).count():          # a film az Elemzések, az akkumulátor az Energiatárolás oldalon van
                    self.p.wait_for_selector(s + '[data-ready="1"]', timeout=20000)

    def text(self, s):
        return flat(self.p.inner_text(s))

    def slide(self, sel, v):
        self.p.evaluate("([s, v]) => { const r = document.querySelector(s); r.value = v; r.dispatchEvent(new Event('input', { bubbles: true })); }", [sel, v])


def close(t, ok, tag):
    ok(not t.errors, "%s: nincs JS-hiba %s" % (tag, t.errors[:2]))
    ok(not re.search(r"\b(NaN|undefined|null|Infinity)\b", t.p.inner_text("main")), tag + ": nincs hiányzó érték a szövegben")
    ok(t.p.evaluate("document.documentElement.scrollWidth-innerWidth") <= 0, tag + ": nincs vízszintes túlcsordulás"); t.ctx.close()


def film(browser, ok):
    t = Page(browser); p = t.p; n = len(KEYS) - 1
    ok(int(p.get_attribute("#arRange", "max")) == n and int(p.input_value("#arRange")) == n and t.text("#arWhen").startswith(named(KEYS[-1])), "film: a legutóbbi hónapon áll (%s)" % t.text("#arWhen"))
    core = [z for z in FIRST if sum(isnum(avg(k, z)) for k in KEYS) >= 0.8 * len(KEYS)]
    for i in (n - 4, 43, 12):
        k = KEYS[i]; t.slide("#arRange", i); all_ = {z: avg(k, z) for z in H[k]["z"] if isnum(avg(k, z))}; mid = statistics.median([all_[z] for z in core if z in all_]); hi, lo = max(all_.values()), min(all_.values())
        got = [t.text('#arNums [data-k="%s"] dd >> nth=0' % q) for q in ("mid", "hi", "lo")]
        ok(t.text("#arWhen").startswith(named(k)) and all(abs(digits(g.split("€")[0]) - v) <= 0.51 for g, v in zip(got, (mid, hi, lo))), "film %s: középső, legdrágább, legolcsóbb a nyers adatból %s ~ %.1f %.1f %.1f" % (k, got, mid, hi, lo))
        rows = p.evaluate(RACE); want = sorted(all_.values(), reverse=True)[:12]
        ok(len(rows) == 12 and [round(x[1]) for x in rows] == list(range(12)) and all(abs(digits(x[3]) - w) <= 0.51 and abs(all_[x[0]] - w) < 1e-9 for x, w in zip(rows, want)), "film %s: a tizenkét legdrágább zóna csökkenő sorrendben" % k)
    # mód: negatív árú órák
    p.click('#arMode [data-m="hours"]'); t.slide("#arRange", n - 4); k = KEYS[n - 4]; neg = {z: v["neg"] for z, v in H[k]["z"].items() if isnum(v.get("avg"))}
    ok(p.get_attribute('#arMode [data-m="hours"]', "aria-pressed") == "true" and digits(t.text('#arNums [data-k="hi"] dd >> nth=0').split("óra")[0]) == max(neg.values()), "negatív órák: a legnagyobb érték %s" % max(neg.values()))
    ok(digits(t.text('#arNums [data-k="lo"] dd >> nth=0').split("zóna")[0]) == sum(v > 0 for v in neg.values()), "negatív órák: hány zónában volt"); p.click('#arMode [data-m="price"]')
    # zóna kiválasztása a sorrendből, a térkép és az idővonal vele változik
    before = p.evaluate("document.querySelector('#arMap canvas').toDataURL()"); z = p.evaluate(RACE)[3][0]; p.click('#arRace li[data-z="%s"] button' % z)
    ok(p.get_attribute('#arRace li[data-z="%s"] button' % z, "aria-pressed") == "true" and abs(digits(t.text('#arNums [data-k="mid"] dd >> nth=0').split("€")[0]) - avg(k, z)) <= 0.51 and p.locator("#arLine path.z").count() == 1, "kiválasztott zóna: %s értéke és vonala" % z)
    ok(p.evaluate("document.querySelector('#arMap canvas').toDataURL()") != before, "a térkép kiemeli a kiválasztott zónát"); p.click('#arRace li[data-z="%s"] button' % z); ok(p.locator("#arLine path.z").count() == 0, "újabb kattintásra az egész Európa")
    # hónap–zóna kép: kattintásra a térkép odaugrik, rámutatva az érték
    b = p.locator("#arMatrix").bounding_box(); p.locator("#arMatrix").scroll_into_view_if_needed(); p.mouse.move(2, 2); p.locator("#arMatrix").hover(position={"x": b["width"] * 0.6, "y": 52}); tip = t.text("#arMatrix .eu-tip"); p.locator("#arMatrix").click(position={"x": b["width"] * 0.6, "y": 52})
    i = int(p.input_value("#arRange")); z = p.get_attribute('#arRace button[aria-pressed="true"] >> xpath=..', "data-z"); v = avg(KEYS[i], z)
    ok(0 < i < n and named(KEYS[i]) in tip and named(KEYS[i]) in t.text("#arWhen") and (("%.1f" % (int(v * 10 + 0.5) / 10)).replace(".", ",") in tip if isnum(v) else "nincs adat" in tip), "a képre kattintva %s, %s: %s" % (KEYS[i], z, tip))
    # táblázat: az utolsó előtti teljes év átlaga
    p.click("#ar-film details.eg-more > summary"); y = KEYS[-1][:4]; y = str(int(y) - 1); col = p.evaluate("y => [...document.querySelectorAll('#arTable table:first-of-type thead th')].findIndex(e => e.textContent === y)", y); r = p.evaluate("c => [...document.querySelectorAll('#arTable table:first-of-type tbody tr')].map(tr => tr.children[c].textContent)", col)
    want = [avg(k, "HU") for k in KEYS if k[:4] == y]; ok(any(abs(float(x.replace(",", ".")) - sum(want) / len(want)) < 0.06 for x in r if x != "–"), "táblázat: a magyar %s-ös átlag benne van (%.1f)" % (y, sum(want) / len(want)))
    ok(p.locator("#arFacts li").count() == 3 and all(len(x) > 40 for x in p.locator("#arFacts li").all_inner_texts()), "három megállapítás szöveggel"); close(t, ok, "film")


def battery(browser, ok):
    t = Page(browser, path=STORE); p = t.p; p.locator("#akku").scroll_into_view_if_needed(); tag = "akkumulátor"
    raw = p.evaluate("""() => { const b = [...document.querySelectorAll('#akChart rect')].map(r => [r.getAttribute('class').split(' ')[0], r.querySelector('title').textContent]); return b; }"""); price = [float(flat(x[1]).split(": ")[1].split(" €")[0].replace(" ", "").replace(",", ".")) for x in raw]; act = [{"in": -1, "out": 1}.get(x[0], 0) for x in raw]
    ok(len(raw) in (23, 24, 25) and sum(act) == 0 and 1 <= act.count(1) <= 24, "%s: %d óra, annyit termel, amennyit tölt (%d)" % (tag, len(raw), act.count(1)))
    lvl = [0]
    for a in act:
        lvl.append(lvl[-1] - a)
    ok(min(lvl) == 0 and max(lvl) == 4, "%s: a töltöttség 0 és 4 MWh között marad" % tag)
    s = sum(v if a > 0 else -v / 0.88 if a < 0 else 0 for v, a in zip(price, act)); shown = digits(t.text("#akSum")); ok(abs(shown - s) <= 1.5 and digits(t.text('#akNums [data-k="day"] dd >> nth=0')) == shown, "%s: a bevétel az ábra óráiból újraszámolva %.1f ~ %d" % (tag, s, shown))
    # független optimum: a legjobb eredmény állapotonkénti táblával
    INF = -1e18; best = [0.0] + [INF] * 4
    for v in price:
        best = [max(best[k], best[k - 1] - v / 0.88 if k else INF, best[k + 1] + v if k < 4 else INF) for k in range(5)]
    ok(abs(max(best) - s) <= 1.5, "%s: ennél jobb menetrend nincs (%.1f)" % (tag, max(best)))
    t.slide("#akRange", 9); half_ = digits(t.text("#akSum")); part = sum(v if a > 0 else -v / 0.88 if a < 0 else 0 for v, a in list(zip(price, act))[:9]); ok(abs(half_ - part) <= 1.5 and "09:00" in t.text("#akWhen") and t.text("#akLevel").startswith(str(lvl[9]) + ",0"), "%s: kilenc óráig %.1f ~ %d, %s" % (tag, part, half_, t.text("#akLevel")))
    ok(p.locator("#akChart rect.wait").count() == len(raw) - 9, tag + ": a hátralévő órák halványak"); t.slide("#akRange", 99)
    days = p.locator("#akDays button"); each = [digits(x.split("\n")[-1].replace("€", "")) for x in days.all_inner_texts()]; week = digits(t.text('#akNums [data-k="week"] dd >> nth=0').split("€")[0]); ok(len(each) >= 3 and abs(sum(each) / len(each) - week) <= 1, "%s: a napok átlaga %s ~ %d" % (tag, each, week))
    was = t.text("#akOf"); days.first.click(); ok(t.text("#akOf") != was and p.evaluate("document.activeElement.dataset.d") == "0" and digits(t.text("#akSum")) == each[0], tag + ": másik nap")
    ranks = [digits(x) for x in p.locator("#akRank .v b").all_inner_texts()]; ok(ranks == sorted(ranks, reverse=True) and len(ranks) == 12, "%s: a sorrend csökkenő %s" % (tag, ranks[:4])); total = int(re.search(r"\d+", p.inner_text("#akMore")).group()); p.click("#akMore"); ok(p.locator("#akRank .v b").count() == total > 12 and p.get_attribute("#akMore", "aria-expanded") == "true", "%s: a gomb mind a %d zónát mutatja" % (tag, total))
    b = p.locator("#akRank button").nth(1); name = flat(b.locator(".c").inner_text()); b.click(); ok(t.text("#akOf").startswith(name) and flat(p.locator('#akRank button[aria-pressed="true"] .c').inner_text()) == name, "%s: zónaváltás (%s)" % (tag, name)); close(t, ok, tag)


def motion(browser, ok):
    t = Page(browser, reduced=False); p = t.p; tag = "lejátszás"
    p.wait_for_function("document.querySelector('#arPlay').classList.contains('run')", timeout=8000); a = float(p.get_attribute("#arMap", "data-at")); p.wait_for_timeout(900); b = float(p.get_attribute("#arMap", "data-at")); ok(b > a and p.get_attribute("#arPlay", "aria-label") == "Megállítás", "%s: látótérben magától elindul (%.2f → %.2f)" % (tag, a, b))
    p.click("#arPlay"); c = p.get_attribute("#arMap", "data-at"); p.wait_for_timeout(400); ok(p.get_attribute("#arMap", "data-at") == c and c.endswith(".00") and not p.evaluate("document.querySelector('#arPlay').classList.contains('run')"), tag + ": megállítva egész hónapon marad"); close(t, ok, tag)
    t = Page(browser, reduced=False, path=STORE); p = t.p; p.locator("#akChart").scroll_into_view_if_needed(); p.wait_for_function("document.querySelector('#akPlay').classList.contains('run')", timeout=8000); x = p.locator("#akChart .pl").get_attribute("x1"); p.wait_for_timeout(700); ok(p.locator("#akChart .pl").get_attribute("x1") != x, tag + ": az akkumulátor napja is elindul")
    p.click("#akPlay"); x = p.locator("#akChart .pl").get_attribute("x1"); p.wait_for_timeout(400); ok(p.locator("#akChart .pl").get_attribute("x1") == x, tag + ": az akkumulátor megállítható"); close(t, ok, tag)
    t = Page(browser); p = t.p; p.wait_for_timeout(700); ok(not p.evaluate("document.querySelector('#arPlay').classList.contains('run')") and int(p.input_value("#arRange")) == len(KEYS) - 1, "csökkentett mozgásnál a film nem indul el magától")
    p.click("#arPlay"); p.wait_for_timeout(900); at = p.get_attribute("#arMap", "data-at"); ok(at.endswith(".00") and float(at) >= 1, "csökkentett mozgásnál gombra hónapról hónapra lép (%s)" % at); close(t, ok, "csökkentett mozgás")
    t = Page(browser, path=STORE); p = t.p; p.locator("#akChart").scroll_into_view_if_needed(); p.wait_for_timeout(700); ok(not p.evaluate("document.querySelector('#akPlay').classList.contains('run')") and t.text("#akWhen") == "24:00", "csökkentett mozgásnál az akkumulátor napja sem indul el"); close(t, ok, "csökkentett mozgás, akkumulátor")


def readable(t, ok, tag):
    small = min(t.p.evaluate("[...document.querySelectorAll('#ar-film *, #akku *')].filter(e => e.offsetParent && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())).map(e => parseFloat(getComputedStyle(e).fontSize))")); ok(small >= 12, "%s: a legkisebb betű %s px" % (tag, small))
    low = t.p.evaluate("[...document.querySelectorAll('#ar-film button, #akku button')].filter(e => e.offsetParent && !e.closest('#arRace') && !e.matches('.gf-cam')).map(e => [e.id || e.className || e.textContent.slice(0, 12), Math.round(e.getBoundingClientRect().height)]).filter(x => x[1] < 40)"); ok(not low, "%s: a gombok érintéshez elég nagyok %s" % (tag, low[:3]))


def phone(browser, ok, width, theme):
    t = Page(browser, width, theme); p = t.p; tag = "%d %s" % (width, theme)
    readable(t, ok, tag)
    box = p.locator("#arMap").bounding_box(); ok(box["width"] >= width - 40 and box["height"] >= 180, "%s: a térkép kitölti a szélességet" % tag)
    p.tap('#arMode [data-m="hours"]'); ok("óra" in t.text("#arNums"), tag + ": koppintásra mód vált"); ok(p.locator("#eaHost .ea").count() == 6 and p.locator('a.eg-hu[href^="magyar-elemzesek.html"]').count() == 1 and p.locator('a.eg-hu[href^="tarolas.html"]').count() == 1, tag + ": a kérdések, az Energiatárolás és a magyar oldalra vezető kártya is megvan"); close(t, ok, tag)
    t = Page(browser, width, theme, path=STORE); readable(t, ok, tag + " akkumulátor"); close(t, ok, tag + " akkumulátor")


def missing(browser, ok):
    gone = lambda names: ("**/demo-*.json", lambda r: r.fulfill(status=404, body="") if re.search(r"demo-(%s)\.json" % names, r.request.url) else r.fallback())
    t = Page(browser, routes=[gone("history")], ready=False); p = t.p; p.wait_for_selector('#ar-film[data-ready="0"]', timeout=20000)
    ok("nem érhető el" in t.text("#ar-film .ar-off") and not p.locator("#arMap").is_visible(), "archívum nélkül érthető üzenet"); close(t, ok, "hiányzó archívum")
    t = Page(browser, routes=[gone("history")], path=STORE); ok(t.p.locator("#akChart rect").count() > 20, "az akkumulátor az archívum nélkül is működik"); close(t, ok, "akkumulátor archívum nélkül")
    t = Page(browser, routes=[gone("countries|europe|engineer")]); ok(t.p.locator("#arRace li").count() > 12, "a film a másnapi árak nélkül is működik"); close(t, ok, "film másnapi árak nélkül")
    t = Page(browser, routes=[gone("countries|europe|engineer")], ready=False, path=STORE); p = t.p; p.wait_for_selector('#akku[data-ready="0"]', timeout=20000); p.wait_for_selector('#tlBattery[data-ready="0"]', timeout=20000); p.wait_for_selector('#tzHost[data-ready="0"]', timeout=20000); ok("nem érhető el" in t.text("#akku .ar-off") and not p.locator("#akChart").is_visible(), "másnapi árak nélkül érthető üzenet"); close(t, ok, "hiányzó árak")
    # egy zóna egy hónapja hiányzik: nincs nulla és nincs kitalált érték
    cut = json.loads((ROOT / "demo-history.json").read_text(encoding="utf-8")); k = KEYS[-6]; z = max(FIRST, key=lambda q: avg(k, q) or 0); cut["months"][k]["z"][z] = {"neg": 0}; body = json.dumps(cut)
    t = Page(browser, routes=[("**/demo-history.json", lambda r: r.fulfill(status=200, content_type="application/json", body=body))]); p = t.p; t.slide("#arRange", len(KEYS) - 1); p.evaluate("z => document.querySelector('#arRace li[data-z=\"' + z + '\"] button').click()", z); t.slide("#arRange", KEYS.index(k)); ok("nincs adat" in t.text('#arNums [data-k="mid"] dd >> nth=0') and p.locator('#arRace li[data-z="%s"] button > b' % z).text_content() == "–", "hiányzó hónap: „nincs adat”, nem nulla"); close(t, ok, "hiányzó hónap")


def english(browser, ok):
    t = Page(browser, path="en/elemzesek.html?demo"); p = t.p; txt = p.evaluate("document.querySelector('#ar-film').textContent"); ok(not HUN.search(txt) and "Europe, median price" in t.text("#arNums"), "film: angolul nincs magyar szöveg")
    p.click('#arRace li:not(.out) button'); i = p.input_value("#arRange"); p.click("#gfLangBtn"); p.wait_for_function("document.documentElement.lang === 'hu'"); ok(p.input_value("#arRange") == i and p.locator("#arLine path.z").count() == 1, "nyelvváltás után a kiválasztás megmarad"); close(t, ok, "angol")
    t = Page(browser, path="en/" + STORE); p = t.p; ok(not HUN.search(p.evaluate("document.querySelector('#akku').textContent")) and "Average of" in t.text("#akNums"), "akkumulátor: angolul nincs magyar szöveg"); p.click("#akRank button >> nth=2"); z = p.get_attribute('#akRank button[aria-pressed="true"]', "data-z")
    p.click("#gfLangBtn"); p.wait_for_function("document.documentElement.lang === 'hu'"); ok("nap átlaga" in t.text("#akNums") and p.get_attribute('#akRank button[aria-pressed="true"]', "data-z") == z, "nyelvváltás után a választott zóna megmarad"); close(t, ok, "angol akkumulátor")


def main():
    jobs = [film, battery, motion, missing, english, partial(phone, width=390, theme="light"), partial(phone, width=320, theme="dark")]

    def run(job):
        out = []
        with sync_playwright() as pw:
            b = pw.chromium.launch()
            try:
                job(b, lambda c, m: out.append((bool(c), m)))
            except Exception as e:                                                # a megszakadt rész is hiba, a többi lefut
                out.append((False, "%s megszakadt: %s" % (getattr(job, "__name__", "telefon"), str(e)[:400])))
            finally:
                b.close()
        return out
    with ThreadPoolExecutor(4) as pool:
        res = [x for part in pool.map(run, jobs) for x in part]
    bad = [m for c, m in res if not c]
    print("\n".join("  ok   " + m for c, m in res if c)); print("\n".join("  HIBA " + m for m in bad)); print("%d ellenőrzés, %d hiba" % (len(res), len(bad))); sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
