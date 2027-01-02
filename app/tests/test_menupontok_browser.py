"""Minden menüpont a megfelelő helyre visz, és a gyakori célok röviden elérhetők, magyarul és angolul (E53, E55).
  1. Menüpontok: a témanevek, a panelek, a második sor, a közvetlen Adattár, a telefonos menü két felső pontja, a lábléc és a Magyarország-kártyák minden hivatkozására rákattint:
     a cél látszik a képernyő felső részén, nem üres; az oldal, a nyelv és a demó jelző jó; a téma, a menüpont és a feladat együtt van kijelölve.
  2. Útvonalak: a betöltött kezdőlapról, csukott menüvel hány művelet egy cél. A menü kinyitása, a nyíl és a nézetváltás is műveletnek számít, a görgetés külön (itt nulla):
     érkezéskor a keresett ábra vagy vezérlő a fejléc alatt, a képernyőn van. Asztali és telefonos méretben, két nyelven; a legtöbb, amit a tulajdonos megengedett: ROUTES.
  3. Régi címek: a korábban megosztott hivatkozások a mai helyükre visznek, a jó téma és feladat kijelölésével, asztali és telefonos méretben.
Futtatás:  python -I tests/test_menupontok_browser.py [cél részlete]   (Playwright nélkül kihagyja magát; négy folyamatban, kb. 1 perc)"""
import concurrent.futures
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(os.path.dirname(HERE), "scripts")]
from test_menu_browser import serve                                          # noqa: E402  (Playwright nélkül itt lép ki)
from playwright.sync_api import Error, TimeoutError as Late, sync_playwright  # noqa: E402
from test_funkciok_browser import IN_VIEW                                    # noqa: E402
import fomenu                                                                # noqa: E402

# (cél, legtöbb művelet asztalin, telefonon, a téma sorszáma a menüben vagy „sor” / „Adattár”, a menüpont címe, a látandó elem, legalább ennyi px látszik belőle)
ROUTES = [("Magyarország most", 1, 1, "sor", "magyarorszag.html", "#nowHost .dash-top", 120),
          ("Adattár böngésző", 1, 2, "Adattár", "adattar.html", "#archive-browser select", 20),
          ("Magyar részletes rendszerállapot", 2, 3, "rendszerkep", "magyar-rendszerallapot.html", "#nowDetail", 200),
          ("Magyar erőművi kiesések", 2, 3, "eromuvek", "magyar-kiesesek.html", "#outHost .ou-sum", 60),
          ("Frekvencia", 2, 3, "stabilitas", "frekvencia.html", "#fq_cNow", 60),
          ("Kiesési szimuláció", 2, 3, "stabilitas", "stabilitas.html#cTour", "#cTour svg.tr-svg", 100),
          ("Magyar hálózati térkép", 2, 3, "piac", "magyar-halozat.html", "#netMap svg", 150),
          ("Mikor olcsó?", 2, 3, "piac", "magyar-piac.html#nowPriceClock", "#nowPriceClock", 200),
          ("Energiatárolás", 2, 3, "stabilitas", "tarolas.html", "#akChart svg", 100),
          ("Működési rajzok, 3D", 3, 4, "eromuvek", "eromuvek.html?nezet=semarajz#villamos", "#emDraw svg", 120)]
# régi cím -> (mai oldal, a látandó elem, a kijelölt téma, a kijelölt pont címe)
OLD = {"index.html#outHost": ("magyar-kiesesek.html", "outHost", "eromuvek", "magyar-kiesesek.html"),
       "magyarorszag.html#outHost": ("magyar-kiesesek.html", "outHost", "eromuvek", "magyar-kiesesek.html"),
       "magyar-halozat.html#outHost": ("magyar-kiesesek.html", "outHost", "eromuvek", "magyar-kiesesek.html"),
       "magyar-halozat.html#kiesesek": ("magyar-kiesesek.html", "kiesesek", "eromuvek", "magyar-kiesesek.html"),
       "magyarorszag.html#pNetAll": ("magyar-rendszerallapot.html", "reszletes", "rendszerkep", "magyar-rendszerallapot.html"),
       "magyarorszag.html#nowDetail": ("magyar-rendszerallapot.html", "nowDetail", "rendszerkep", "magyar-rendszerallapot.html"),
       "magyarorszag.html#cGen": ("magyar-rendszerallapot.html", "cGen", "rendszerkep", "magyar-rendszerallapot.html"),
       "magyarorszag.html#fq_cMin": ("frekvencia.html", "fq_cMin", "stabilitas", "frekvencia.html"),
       "stabilitas.html#fq_cMin": ("frekvencia.html", "fq_cMin", "stabilitas", "frekvencia.html"),
       "eromuvek.html?nezet=3d#villamos": ("eromuvek.html", "villamos", "eromuvek", "eromuvek.html?nezet=semarajz#villamos"),
       "adatok.html#adattar": ("adattar.html", "adattar", "", "adattar.html"),
       "adatok.html?zone=AT&cat=load&per=24m#adattar": ("adattar.html", "adattar", "", "adattar.html"),
       "historikus.html": ("adattar.html", "adattar", "", "adattar.html"),
       "magyar-eromuvek.html#chpHost": ("magyar-eromuvek.html", "chpHost", "tudasbazis", "magyar-eromuvek.html#chpHost"),
       "piac.html#hatarok": ("magyar-halozat.html", "hatarok", "piac", "magyar-halozat.html#hatarok"),
       "index.html#aszaly": ("magyar-aszaly.html", "aszaly", "rendszerkep", "magyar-aszaly.html"),
       "technologia.html?t=phs": ("technologia.html", "tcNav", "tudasbazis", "tudasbazis.html#polc-tar"),
       "eromuvek.html#katalogus": ("tudasbazis.html", "katalogus", "tudasbazis", "tudasbazis.html"),
       "eromuvek.html#polc-ho": ("tudasbazis.html", "polc-ho", "tudasbazis", "tudasbazis.html"),
       "eromuvek.html#polc-tar": ("tudasbazis.html", "polc-tar", "tudasbazis", "tudasbazis.html#polc-tar"),
       "eromuvek.html#polc-hal": ("tudasbazis.html", "polc-hal", "tudasbazis", "tudasbazis.html#polc-hal"),
       "eromuvek.html#adatlap-oil": ("tudasbazis.html", "adatlap-oil", "tudasbazis", "tudasbazis.html"),
       "tudasbazis.html#technologiak": ("tudasbazis.html", "katalogus", "tudasbazis", "tudasbazis.html"),
       "tudasbazis.html#x_balance": ("egyensuly.html", "x_balance", "tudasbazis", "egyensuly.html"),
       "tudasbazis.html#magyarazo": ("egyensuly.html", "magyarazo", "tudasbazis", "egyensuly.html"),
       "elemzesek.html#akku": ("tarolas.html", "akku", "stabilitas", "tarolas.html"),
       "elemzesek.html#kerdes-tarozo": ("tarolas.html", "kerdes-tarozo", "stabilitas", "tarolas.html"),
       "technologia.html?t=phs#tarozo": ("tarolas.html", "tarozo", "stabilitas", "tarolas.html"),
       "magyarorszag.html#nowBattery": ("tarolas.html", "nowBattery", "stabilitas", "tarolas.html"),
       "magyar-rendszerallapot.html#nowBattery": ("tarolas.html", "nowBattery", "stabilitas", "tarolas.html")}
# mi van kijelölve: [téma, menüpont a panelben, feladat a második sorban, a második sor témája]; ugyanaz a cím két pontban is szerepelhet
MARKS = """() => { const clean = a => { const u = new URL(a.href); u.searchParams.delete('demo'); u.searchParams.delete('lang'); return u.pathname.split('/').pop() + u.search + u.hash; };
  const on = q => [...document.querySelectorAll(q)].map(clean);
  return {top: on('header.site .mt[aria-current]'), item: on('header.site .mi[aria-current]'), data: on('header.site .ma[aria-current]'), task: on('#tpNav .ta[aria-current], #tpNav .ar[aria-current=page]'),
          row: document.getElementById('tpNav').dataset.topic, lang: document.documentElement.lang, demo: /[?&]demo\\b/.test(location.search), shut: !document.querySelector('header.site li.open, .gf-menu-open')}; }"""
READY = "window.GF && GF.wireMenu && document.querySelector('.mm-tools') && document.documentElement.style.getPropertyValue('--bar-h')"


def marked(page, code, href=None):
    """None, ha a téma, a menüpont és a feladat kijelölése együtt jó, és a menü csukva van; különben a talált állapot."""
    href = href or fomenu.ITEMS[code]["href"]
    tid = fomenu.HOME[code][0]
    topic = fomenu.topic(tid)
    want = {"top": [fomenu.ITEMS[topic["first"]]["href"]] if tid != "adatok" else [], "item": [href] if code in topic["panel"].split() else [], "data": [href] if code == fomenu.ARCHIVE else [],
            "task": [href], "row": tid, "demo": True, "shut": True}
    got = {}
    for _ in range(25):                                                      # a kijelölés a görgetést követi: a sima görgetés végén áll be
        m = page.evaluate(MARKS)
        got = {k: m[k] for k in want}
        if got == want:
            return None
        page.wait_for_timeout(200)
    return got


def jobs():
    """[(kiinduló oldal, hol, a doboz választója, menüpont kódja)]"""
    out = []
    for t in [*fomenu.TOPICS, fomenu.OTHER]:
        out += [("adatok.html", "panel", t["id"], c) for c in t["panel"].split()]
        if t["panel"]:
            out.append(("adatok.html", "témanév", ".mm", t["first"]))
        for side, codes in enumerate([t["row"]] if "row" in t else [t["eu"], t["hu"]]):
            start = fomenu.ITEMS[t["pair"][side] if "pair" in t else t["first"]]["href"]
            pair = [c for c in t.get("pair", ()) if c != t["pair"][side]]
            out += [(start, "feladatsor", "#tpNav", c.lstrip("~")) for c in [*pair, *codes.split()] if fomenu.ITEMS[c.lstrip("~")]["href"] != start]
    out += [("piac.html", "Adattár", "#gf-menu", fomenu.ARCHIVE)] + [("piac.html", "menü teteje", ".mm-top", c) for c in ("R1", "R2")]
    out += [("piac.html", "lábléc", ".ft-nav", c) for c in fomenu.FOOT]
    out += [("magyarorszag.html", "magyar kártyák", "#magyar-oldalak", c) for c in fomenu.HUNGARY]
    return out


def visit(args):
    base, lang, todo = args
    out = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        phone = lang == "en"
        ctx = browser.new_context(viewport={"width": 390, "height": 844} if phone else {"width": 1440, "height": 900}, reduced_motion="reduce")
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)[:160]))
        for start, where, box, code in todo:
            href = fomenu.ITEMS[code]["href"]
            label = "%s: %s, %s → %s" % (lang, start, where, href)
            path, _, anchor = href.partition("#")
            path, _, query = path.partition("?")
            if where == "menü teteje" and not phone:
                continue                                                     # asztalin ez a két pont a Rendszerkép neve és a területválasztó
            try:
                page.goto("about:blank")
                page.goto(base + ("/en/" if phone else "/") + start + "?demo", wait_until="domcontentloaded")
                page.wait_for_function(READY, timeout=15000)
                if where in ("panel", "témanév", "Adattár", "menü teteje") and phone:
                    page.locator("header.site .menu-toggle").click()
                if where == "panel":
                    page.locator('.mx[aria-controls="gf-sub-%s"]' % box).click()
                    box = "#gf-sub-" + box
                index = page.locator(box + " a").evaluate_all("(l, k) => l.findIndex(a => { const u = new URL(a.href); u.searchParams.delete('demo'); return u.pathname.split('/').pop() + u.search + u.hash === k; })", href)
                if index < 0:
                    out.append((False, label, "nincs ilyen pont itt"))
                    continue
                link, twin = page.locator(box + " a").nth(index), False
                if where == "feladatsor" and phone and not link.is_visible():
                    # E76: telefonon a sor és az ugrósor közül csak az egyik mutatja ugyanazt a pontot; itt az ugrósor látható párja visz oda
                    link, twin = page.locator("#pgNav a[href='#%s']" % anchor), True
                    if start != path or not anchor or link.count() != 1:
                        out.append((False, label, "telefonon rejtve van, és nincs látható párja"))
                        continue
                link.click(timeout=5000)
                page.wait_for_url(lambda u: u.split("#")[0].split("?")[0].endswith(("/en/" if phone else "/") + path) and u.partition("#")[2] == anchor, timeout=15000)
                if anchor:
                    page.wait_for_function(IN_VIEW, arg=anchor, timeout=20000)
                    page.wait_for_timeout(300)
                    page.wait_for_function(IN_VIEW, arg=anchor, timeout=8000)
                else:
                    page.wait_for_function("scrollY < 5 && document.querySelector('main h1') && document.querySelector('main h1').getClientRects().length", timeout=15000)
                if twin and query:
                    page.locator("#villamos [data-view='schematic']").click(timeout=5000)        # a Rajzok gomb a villamos rajzot nyitja; a működési rajz onnan egy gomb
                if query:
                    page.wait_for_function("document.querySelector('#villamos [aria-pressed=\"true\"]') !== null && location.search.includes('%s')" % query, timeout=15000)
                bad = marked(page, code if code in fomenu.HOME else fomenu.PAGES[path])       # ami csak kártyán vagy a láblécben áll, ott az oldal saját pontja van kijelölve
                same = page.evaluate("document.documentElement.lang") == lang
                out.append((not bad and same, label, bad or "más nyelvű oldal"))
            except (Late, Error) as e:
                out.append((False, label, page.url + " – " + str(e).split("\n")[0][:120]))
        out.append((not errors, "%s: nincs oldalhiba" % lang, errors[:3]))
        browser.close()
    return out


CODE = {}
for _c, _x in fomenu.ITEMS.items():
    if _c in fomenu.HOME:
        CODE.setdefault(_x["href"], _c)
SEEN = """s => { const e = [...document.querySelectorAll(s)].find(x => x.getClientRects().length); if (!e) return -1; const r = e.getBoundingClientRect(), top = document.getElementById('tpNav').getBoundingClientRect().bottom;
  return Math.round(Math.min(r.bottom, innerHeight) - Math.max(r.top, top)); }"""


def routes(args):
    """Az elfogadási útvonalak: hány művelet, és érkezéskor mennyi látszik a célból."""
    base, lang, width, height, way = args
    out, label = [], "%s, %d×%d, %s" % (lang, width, height, way)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(viewport={"width": width, "height": height}, has_touch=way == "érintés", is_mobile=way == "érintés", reduced_motion="reduce")
        # a demó szalag az élő oldalon nincs ott: a mérésből kimarad
        ctx.add_init_script("document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '#demoBanner{display:none}'; document.head.append(s); })")
        page = ctx.new_page()
        for name, most, most_small, kind, href, target, need in ROUTES:
            steps = []

            def act(what):
                steps.append(what)
                if way == "billentyűzet":
                    what.focus()
                    page.keyboard.press("Enter")
                elif way == "érintés":
                    what.tap(timeout=5000)
                else:
                    what.click(timeout=5000)
            try:
                page.goto("about:blank")
                page.goto(base + ("/en/" if lang == "en" else "/") + "index.html?demo", wait_until="load")
                page.wait_for_function(READY, timeout=15000)
                small = page.evaluate("document.documentElement.classList.contains('gf-compact')")
                index = "(l, k) => l.findIndex(a => { const u = new URL(a.href); u.searchParams.delete('demo'); return u.pathname.split('/').pop() + u.search + u.hash === k; })"
                if kind != "sor" and small:
                    act(page.locator(".menu-toggle"))
                if kind not in ("sor", "Adattár"):
                    act(page.locator('.mx[aria-controls="gf-sub-%s"]' % kind))
                box = "#tpNav a" if kind == "sor" else ".mainnav .ma" if kind == "Adattár" else "#gf-sub-%s a" % kind
                act(page.locator(box).nth(page.locator(box).evaluate_all(index, href)))
                if name.endswith("3D"):
                    page.wait_for_selector("#emDraw .gf-eng-view button", timeout=20000)
                    act(page.locator("#emDraw .gf-eng-view button", has_text="3D"))
                    page.wait_for_function("location.search.includes('nezet=3d')", timeout=8000)
                page.wait_for_function("([f, n]) => (%s)(f[0]) >= n" % SEEN, arg=[[target], need], timeout=20000)
                page.wait_for_timeout(700)                                   # ott is marad: a közben betöltődő részek nem tolják el
                seen, bad = page.evaluate(SEEN, target), marked(page, CODE[href])
                limit = most_small if small else most
                out.append((len(steps) <= limit and seen >= need and not bad, "%s: %s – %d művelet (legfeljebb %d), %d px látszik" % (label, name, len(steps), limit, seen), bad))
            except (Late, Error) as e:
                out.append((False, "%s: %s – %d művelet" % (label, name, len(steps)), "%s, látszik %s – %s" % (page.url, page.evaluate(SEEN, target), str(e).split("\n")[0][:120])))
        out.append((page.evaluate("document.documentElement.scrollWidth <= innerWidth"), label + ": nincs vízszintes görgetés", None))
        browser.close()
    return out


def old(args):
    base, todo = args
    out = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for n, (address, (where, target, tid, href)) in todo:
            folder, size = (("", (1366, 768)), ("en/", (390, 844)))[n % 2] if address.split("?")[0].split("#")[0] in fomenu.PAGES else ("", (1366, 768))
            page = browser.new_page(viewport={"width": size[0], "height": size[1]}, reduced_motion="reduce")
            path, _, anchor = address.partition("#")
            page.goto(base + "/" + folder + path + ("&" if "?" in path else "?") + "demo" + ("#" + anchor if anchor else ""), wait_until="domcontentloaded")
            try:
                page.wait_for_function("([p, h]) => location.pathname.endsWith('/' + p) && window.GF && (%s)(h)" % IN_VIEW, arg=[where, target], timeout=20000)
                code = next(c for c, x in fomenu.ITEMS.items() if x["href"] == href and fomenu.HOME.get(c, ("",))[0] == (tid or "adatok"))
                bad = marked(page, code)
                keep = all(x in page.url for x in (re.search(r"\?([^#]*)", address) or ["", ""])[1].split("&"))      # a választott ország, adat és nézet megmarad
                out.append((not bad and keep, "%s%s → %s#%s" % (folder, address, where, target), bad or page.url))
            except (Late, Error) as e:
                out.append((False, "%s%s → %s#%s" % (folder, address, where, target), page.url + " – " + str(e).split("\n")[0][:80]))
            page.close()
        browser.close()
    return out


def main():
    todo, only, fails, count = jobs(), sys.argv[1:], [], 0
    print("%d hivatkozás, két nyelven; %d útvonal; %d régi cím" % (len(todo), len(ROUTES), len(OLD)))
    parts = [(lang, [j for j in todo if not only or any(o in fomenu.ITEMS[j[3]]["href"] for o in only)][i::4]) for lang in ("hu", "en") for i in range(4)]
    with serve() as base, concurrent.futures.ProcessPoolExecutor(4) as pool:
        runs = [pool.submit(visit, (base, lang, part)) for lang, part in parts if part]
        if not only or "útvonal" in only:
            runs += [pool.submit(routes, (base, *x)) for x in (("hu", 1366, 768, "egér"), ("en", 1366, 768, "billentyűzet"), ("hu", 1101, 768, "egér"), ("hu", 390, 844, "érintés"), ("en", 360, 740, "érintés"), ("en", 768, 1024, "érintés"))]
        if not only or "régi" in only:
            runs += [pool.submit(old, (base, list(enumerate(OLD.items()))[i::3])) for i in range(3)]
        for r in runs:
            for ok, label, got in r.result():
                count += 1
                print(("  ok   " if ok else "  HIBA ") + label + ("" if ok else " – %s" % (got,)))
                if not ok:
                    fails.append(label)
    print("\nMenüpontok: %d ellenőrzés, %d hiba" % (count, len(fails)))
    for f in fails:
        print("  - " + f)
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
