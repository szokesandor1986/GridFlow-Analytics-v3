"""Menü minden szélességen (E00) és a hét téma (E53, E55): 320 és 1920 px között mindig látszik a teljes főmenü VAGY a menügomb, és a gomb tényleg kinyitja a menüt.
Előzmény: 981 és 1100 px között egyik sem látszott (a gomb 980 px-ig, a rejtett menü 1100 px-ig tartott).
A szélességeket 20 px-enként járja végig, a töréspontok két oldalát külön is (980/981, 1100/1101), magyar és angol felirattal.
A téma neve rendes link, a mellette lévő nyíl gomb nyitja a rövid panelt; rámutatásra semmi nem nyílik (tulajdonosi döntés, E55). Egérrel, billentyűzettel és érintéssel is
használható. Az oldal tetején legfeljebb két állandó sor van: a témáké és az aktuális feladatoké. Ahol a témák sora nem fér el kényelmesen, a fejléc menügombos.
Hogy minden menüpont a jó helyre visz, és hány kattintás egy cél, azt a tests/test_menupontok_browser.py nézi.
Futtatás:  python -I tests/test_menu_browser.py   (Playwright nélkül kihagyja magát; három folyamatban, kb. 1 perc)"""
import concurrent.futures
import contextlib
import functools
import http.server
import io
import os
import socketserver
import sys
import threading

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    print("KIHAGYVA: a Playwright nincs telepítve")
    sys.exit(0)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WIDTHS = sorted(set(range(320, 1441, 20)) | {390, 768, 980, 981, 1100, 1101, 1366, 1920})
FAIL = []

# A menü pontjai közül hány látszik ténylegesen (van mérete, nem rejtett, és vízszintesen a képernyőn belül van).
STATE = """() => {
  const seen = el => { if (!el) return false; const s = getComputedStyle(el), r = el.getBoundingClientRect();
    return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 1 && r.height > 1 && r.left >= -1 && r.right <= innerWidth + 1; };
  const h = document.querySelector('header.site'), all = [...h.querySelectorAll('.mt, .mx, .ma')], btn = h.querySelector('.menu-toggle'), box = e => e.getBoundingClientRect();
  const tall = a => seen(a) && box(a).height >= 40 && box(a).width >= 40, row = all.filter(seen);
  const tools = [...h.querySelectorAll('.gftools > *')].filter(seen).map(box), last = row.reduce((m, a) => Math.max(m, box(a).right), 0);
  return { total: all.length, links: row.length, tall: all.filter(tall).length, button: seen(btn), quick: [...h.querySelectorAll('.mm-top a')].filter(tall).length,
           rows: row.length && Math.max(...row.map(a => box(a).top)) < Math.min(...row.map(a => box(a).bottom)) ? 1 : 2, clash: tools.some(r => r.left < last), tools: tools.length, font: row.length ? Math.min(...row.filter(a => a.textContent && !a.matches('.mx')).map(a => parseFloat(getComputedStyle(a).fontSize))) : 0,
           height: h.offsetHeight, compact: document.documentElement.classList.contains('gf-compact'), expanded: btn && btn.getAttribute('aria-expanded'), over: document.documentElement.scrollWidth - innerWidth };
}"""


def check(ok, msg):
    print(("  ok   " if ok else "  HIBA ") + msg)
    if not ok:
        FAIL.append(msg)


class Server(socketserver.ThreadingTCPServer):
    daemon_threads = True
    request_queue_size = 64

    def handle_error(self, request, client_address):                         # a továbblépő oldal félbehagyott letöltése nem hiba
        if not isinstance(sys.exc_info()[1], ConnectionError):
            super().handle_error(request, client_address)


@contextlib.contextmanager
def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    server = Server(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        yield "http://127.0.0.1:%d" % server.server_address[1]
    finally:
        server.shutdown()


def frames(page):
    """Két képkocka: az átméretezés utáni elrendezés és a menü illesztése (gf.js, data-nav-fit) is lefut."""
    page.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")


def sweep(page, lang):
    missing, broken, partial, over, small, wide = [], [], [], [], [], []
    for width in WIDTHS:
        page.set_viewport_size({"width": width, "height": 900})
        frames(page)
        s = page.evaluate(STATE)
        if s["over"] > 0:
            over.append((width, s["over"]))
        if s["height"] > 80:
            broken.append((width, "a fejléc %d px magas" % s["height"]))
        if s["links"] == s["total"]:
            wide.append(width)
            if s["rows"] != 1 or s["clash"] or not s["tools"] or s["button"] or s["compact"]:
                partial.append((width, s))
            if s["font"] < 13:
                small.append((width, s["font"]))
            continue
        if s["links"]:
            partial.append((width, "%d/%d" % (s["links"], s["total"])))
        if not s["button"] or not s["compact"]:
            missing.append(width)
            continue
        page.click("header.site .menu-toggle")
        opened = page.evaluate(STATE)
        if opened["tall"] != opened["total"] or opened["quick"] != 2 or opened["expanded"] != "true" or opened["over"] > 0:
            broken.append((width, opened))
        page.click("header.site .menu-toggle")
        closed = page.evaluate(STATE)
        if closed["links"] or closed["expanded"] != "false":
            broken.append((width, "nem csukódik be"))
    check(not missing, "%s: %d–%d px között mindig van menü vagy menügomb (hiányzik: %s)" % (lang, WIDTHS[0], WIDTHS[-1], missing or "sehol"))
    check(not partial, "%s: a nyitott főmenü minden pontja egy sorban, a gombok mellett a képernyőn van (hibás: %s)" % (lang, partial or "sehol"))
    check(not broken, "%s: a menügomb kinyitja és becsukja a teljes menüt, ujjal elérhető pontokkal (hibás: %s)" % (lang, broken or "sehol"))
    check(not over, "%s: nincs vízszintes túlcsordulás (szélesség, px: %s)" % (lang, over or "sehol"))
    check(not small and {1366, 1440, 1920} <= set(wide) and 1100 not in wide, "%s: 1366 px-től a teljes menüsor látszik, olvasható betűvel; ahol nem fér el, menügomb van (sorban: %s, apró betű: %s)" % (lang, wide, small or "sehol"))


TOPICS = ["rendszerkep", "eromuvek", "piac", "stabilitas", "foldgaz", "elemzesek", "tudasbazis"]
FIRST = ["index.html", "eromuvek.html", "piac.html", "stabilitas.html", "gaz.html", "elemzesek.html", "tudasbazis.html"]
NAMES = {"hu": ["Rendszerkép", "Erőművek", "Piac és hálózat", "Stabilitás", "Földgáz", "Elemzések", "Tudásbázis"],
         "en": ["Overview", "Power plants", "Market and grid", "Stability", "Natural gas", "Analyses", "Knowledge"]}
# a nyitott panel: melyik téma, hol van, és minden pontja látszik-e
PANEL = """() => { const li = document.querySelectorAll('header.site li.open'); if (li.length !== 1) return {open: li.length};
  const sub = li[0].querySelector('.sub'), r = sub.getBoundingClientRect(), a = [...sub.querySelectorAll('a')];
  const out = a.filter(x => { const q = x.getBoundingClientRect(); return q.width < 2 || q.left < 0 || q.right > innerWidth || q.bottom > innerHeight; }).map(x => x.textContent.trim());
  return {open: 1, id: sub.id.replace('gf-sub-', ''), left: r.left, right: r.right, bottom: r.bottom, links: a.length, out, common: a.filter(x => /^(?:\\.\\.\\/)*(adatok|adattar)\\.html/.test(x.getAttribute('href'))).length,
          expanded: li[0].querySelector('.mx').getAttribute('aria-expanded'), header: document.querySelector('header.site').getBoundingClientRect().bottom - r.top}; }"""


def top(page, topic):
    return page.locator('header.site .mt').nth(TOPICS.index(topic))


def arrow(page, topic):
    return page.locator('header.site .mx[aria-controls="gf-sub-%s"]' % topic)


def closed(page):
    return page.locator("header.site li.open").count() == 0 and page.locator("header.site .sub:visible").count() == 0 and page.locator('header.site .mx[aria-expanded="true"]').count() == 0


def panels(page, lang):
    """Asztali szélességeken mind a hét panel a nyílra nyílik, egyszerre egy, a képernyőn belül, a fejléc alatt, négy–hat céllal; a közös adatlinkek nem ismétlődnek benne."""
    for width in (1366, 1440, 1920):
        page.set_viewport_size({"width": width, "height": 768})
        frames(page)
        bad = []
        if not arrow(page, TOPICS[0]).is_visible():                          # kompakt fejléc ott, ahol a teljes sornak kellene állnia: az állapotát írja ki, ne az időkorlát járjon le
            check(False, "%s, %d px: a teljes menüsor nem látszik %s" % (lang, width, page.evaluate(STATE)))
            continue
        for topic in TOPICS:
            arrow(page, topic).click()
            frames(page)
            s = page.evaluate(PANEL)
            if s["open"] != 1 or s["id"] != topic or s["left"] < 0 or s["right"] > width or s["bottom"] > 768 or s["out"] or s["common"] or not 4 <= s["links"] <= 6 or s["expanded"] != "true" or abs(s["header"]) > 2:
                bad.append((topic, s))
        page.keyboard.press("Escape")
        check(not bad and closed(page), "%s, %d px: mind a hét panel a képernyőn belül nyílik, 4–6 céllal, Escape zárja (%s)" % (lang, width, bad or "rendben"))


def on_page(page):
    """A kijelölt pontok címe: [téma, menüpont a panelben, feladat a második sorban]; a feladat mellett a választott terület is jelölt, az itt nem számít."""
    return page.evaluate("""() => ['header.site .mt[aria-current]', 'header.site .mi[aria-current]', '#tpNav .ta[aria-current], #tpNav .ar[aria-current=page]'].map(q => [...document.querySelectorAll(q)].map(a => {
      const u = new URL(a.href); u.searchParams.delete('demo'); return u.pathname.split('/').pop() + u.search + u.hash; }).join(' '))""")


def new_tab(ctx, page, link, path):
    """Ctrl+kattintás egy menülinkre. A lap dolga annyi, hogy a rendes linket ne tartsa vissza; az új lapot a böngésző nyitja. A böngésző ezt
    terhelt gépen néha elejti, szkript nélküli oldalon is (E62 napló), ezért nem az új lap megjelenésére várunk: a kattintás eseményét nézzük
    meg, és azt, hogy a link célja külön lapon megnyílik."""
    page.evaluate("""() => { window.__ctrl = null; addEventListener('click', e => { const a = e.target.closest('a');
        setTimeout(() => { window.__ctrl = { href: a && a.href, target: a && a.target, modifier: e.ctrlKey || e.metaKey, prevented: e.defaultPrevented }; }, 0); }, { capture: true, once: true }); }""")
    link.click(modifiers=["ControlOrMeta"])
    got = page.wait_for_function("window.__ctrl").json_value()
    other = ctx.new_page()
    other.goto(got["href"], wait_until="load")
    ok = got["modifier"] and not got["prevented"] and not got["target"] and path in got["href"] and path in other.url and other.locator("main h1").count() > 0
    other.close()
    return ok, got


def desktop(browser, base):
    ctx = browser.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
    page = ctx.new_page()
    page.goto(base + "/index.html?demo", wait_until="load")
    # a rámutatás nem teríti be a térképet
    for topic in TOPICS:
        top(page, topic).hover()
        page.wait_for_timeout(120)
        arrow(page, topic).hover()
        page.wait_for_timeout(120)
    page.wait_for_timeout(500)
    check(closed(page), "az egeret a témákon végighúzva semmi nem nyílik ki")
    # a téma neve rendes link: elvisz az oldalára, Ctrl+kattintásra új lapon nyílik
    check([h.split("?")[0] for h in page.locator("header.site .mt").evaluate_all("l => l.map(a => a.getAttribute('href'))")] == FIRST and page.locator("header.site .mt[role], header.site .mt[aria-expanded]").count() == 0, "a hét témanév rendes link a téma oldalára")
    ok, got = new_tab(ctx, page, top(page, "stabilitas"), "/stabilitas.html?demo")
    check(ok and "/index.html" in page.url, "Ctrl+kattintásra a téma új lapon nyílhat, a mostani lap marad %s" % got)
    arrow(page, "eromuvek").click()
    ok, got = new_tab(ctx, page, page.locator("#gf-sub-eromuvek a", has_text="Erőművi kiesések"), "/magyar-kiesesek.html?demo")
    check(ok and "/index.html" in page.url and page.locator("#gf-sub-eromuvek").is_visible(), "a panel pontja is megnyitható új lapon, a panel közben nyitva marad %s" % got)
    page.mouse.move(700, 700)
    page.wait_for_timeout(400)
    check(page.locator("#gf-sub-eromuvek").is_visible(), "a panel az egeret elvíve is nyitva marad")
    page.mouse.click(1350, 700)
    check(closed(page) and "/index.html" in page.url, "mellé kattintva becsukódik")
    arrow(page, "piac").click()
    arrow(page, "piac").click()
    check(closed(page), "a nyílra újra kattintva becsukódik")
    top(page, "piac").click()
    page.wait_for_url("**/piac.html?demo")
    check(closed(page) and on_page(page) == ["piac.html", "piac.html", "piac.html"], "a téma neve egy kattintással a téma oldalára visz, csukott menüvel; a téma és a pont kijelölve %s" % on_page(page))
    # billentyűzet: Tab a téma linkjéről a nyilára lép, Enter és szóköz nyit, Escape zár és a nyílra adja vissza a fókuszt
    active = "document.activeElement.className + ' ' + (document.activeElement.getAttribute('aria-controls') || '').replace('gf-sub-', '')"
    top(page, "rendszerkep").focus()
    order = []
    for _ in range(4):
        page.keyboard.press("Tab")
        order.append(page.evaluate(active).strip())
    check(order == ["mx rendszerkep", "mt", "mx eromuvek", "mt"], "Tab: a téma linkje után a nyila jön, aztán a következő téma; csukott panel pontjaira nem lép %s" % order)
    for key in ("Enter", " "):
        arrow(page, "piac").focus()
        page.keyboard.press(key)
        check(page.locator("#gf-sub-piac").is_visible() and arrow(page, "piac").get_attribute("aria-expanded") == "true", "a nyílon az %s nyitja a panelt" % ("Enter" if key == "Enter" else "szóköz"))
        page.keyboard.press("Tab")
        inside = page.evaluate("document.activeElement.closest('#gf-sub-piac') !== null && getComputedStyle(document.activeElement).outlineStyle")
        page.keyboard.press("Escape")
        check(inside == "solid" and closed(page) and page.evaluate(active) == "mx piac", "Tab a panel első pontjára lép, látható kerettel; Escape zárja, a fókusz a nyílon marad")
    page.keyboard.press("Enter")
    n = page.locator("#gf-sub-piac a").count()
    names = []
    for _ in range(n):
        page.keyboard.press("Tab")
        names.append(page.evaluate("document.activeElement.closest('#gf-sub-piac') ? document.activeElement.textContent : ''"))
    page.keyboard.press("Tab")
    check(all(names) and page.evaluate("document.activeElement.textContent") == "Stabilitás" and closed(page), "Tab: a panel minden pontja sorra jön (%d), utána a következő téma, és a panel becsukódik" % n)
    top(page, "rendszerkep").focus()
    page.keyboard.press("ArrowRight")
    page.keyboard.press("ArrowRight")
    check(page.evaluate("document.activeElement.textContent") == "Piac és hálózat", "a nyilakkal végig lehet lépni a témákon")
    page.keyboard.press("ArrowDown")
    check(page.evaluate("document.activeElement.closest('#gf-sub-piac') !== null"), "a lefelé nyíl a panel első pontjára lép")
    page.keyboard.press("Escape")
    top(page, "piac").focus()
    page.keyboard.press("Shift+Tab")
    page.keyboard.press("Shift+Tab")
    page.keyboard.press("Enter")
    page.wait_for_url("**/eromuvek.html?demo")
    check(True, "Enter a témanéven a téma oldalára visz")
    arrow(page, "tudasbazis").focus()
    page.keyboard.press("Enter")
    for _ in range(12):
        page.keyboard.press("Tab")
        if page.evaluate("!document.activeElement.closest('header.site')"):
            break
    check(closed(page) and page.evaluate("!document.activeElement.closest('header.site')"), "a tartalomra lépve a panel nem marad nyitva")
    ctx.close()


def tasks(browser, base):
    """A második sor: a téma feladatai egy közös területválasztóval; a kijelölés a tényleges helyet követi; a nyelvváltás nem vált országot."""
    page = browser.new_page(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
    strip = lambda: page.locator("#tpNav a").evaluate_all("l => l.map(a => a.textContent + (a.getAttribute('aria-current') ? '*' : ''))")
    page.goto(base + "/piac.html?demo", wait_until="load")
    check(strip() == ["Európa*", "Magyarország", "Határáramlások", "Magyar hálózati térkép"], "a második sor a területválasztóval és a téma feladataival %s" % strip())
    page.locator("#tpNav .ar", has_text="Magyarország").click()
    page.wait_for_url("**/magyar-piac.html?demo")
    check(strip()[:2] == ["Európa", "Magyarország*"], "a területválasztó a magyar párjára visz %s" % strip())
    page.locator("#gfLangBtn").click()
    page.wait_for_url("**/en/magyar-piac.html?demo")
    page.wait_for_function("document.querySelector('#tpNav .ar.on').textContent === 'Hungary'")
    page.locator("#gfLangBtn").click()
    page.wait_for_url(lambda u: u.endswith("/magyar-piac.html?demo") and "/en/" not in u)
    page.goto(base + "/piac.html?demo", wait_until="load")
    page.locator("#gfLangBtn").click()
    page.wait_for_url("**/en/piac.html?demo")
    check(page.locator("#tpNav .ar.on").inner_text() == "Europe", "a nyelvváltás nem vált országot: a magyar oldal angolul is magyar, az európai európai marad")
    page.locator("#gfLangBtn").click()
    page.wait_for_url(lambda u: u.endswith("/piac.html?demo") and "/en/" not in u)
    page.goto(base + "/magyar-piac.html?demo", wait_until="load")
    page.locator("#tpNav .ta", has_text="Hálózati térkép").click()
    page.wait_for_url("**/magyar-halozat.html?demo")
    check(on_page(page) == ["piac.html", "magyar-halozat.html", "magyar-halozat.html"], "a hálózati térképen a téma, a menüpont és a feladat is kijelölve %s" % on_page(page))
    page.locator("#tpNav .ta", has_text="Hálózati korlátozások").click()
    page.wait_for_function("location.hash === '#korlatozo' && document.querySelector('#tpNav .ta[aria-current]').textContent === 'Hálózati korlátozások'")
    check(on_page(page)[1:] == ["magyar-halozat.html#korlatozo"] * 2, "oldalon belüli feladatnál a sor és a menü is azt jelöli %s" % on_page(page))
    page.goto(base + "/eromuvek.html?demo&nezet=3d#villamos", wait_until="load")
    page.wait_for_selector("#emDraw .gf-eng-view button", timeout=30000)
    want = ["eromuvek.html", "eromuvek.html?nezet=semarajz#villamos", "eromuvek.html?nezet=semarajz#villamos"]
    page.wait_for_function("(document.querySelector('#tpNav .ta[aria-current]') || {}).textContent === 'Működési rajzok és 3D'", timeout=15000)
    first = on_page(page)
    page.locator("#emDraw .gf-eng-view button").nth(1).click()
    page.wait_for_function("location.search.includes('nezet=vezetett')")
    check(first == want and on_page(page) == want, "a rajzok bármelyik nézeténél a „Működési rajzok és 3D” a kijelölt %s %s" % (first, on_page(page)))
    # legfeljebb két állandó sor: görgetés után csak a fejléc és a feladatsor marad a képernyő tetején
    for name in ("magyarorszag.html", "piac.html", "adattar.html", "elemzesek.html", "magyar-eromuvek.html"):
        page.goto(base + "/" + name + "?demo", wait_until="load")
        page.wait_for_timeout(600)
        page.evaluate("scrollTo({top: 900, behavior: 'instant'})")
        frames(page)
        got = page.evaluate("""() => [...document.querySelectorAll('body *')].filter(e => /sticky|fixed/.test(getComputedStyle(e).position) && e.getClientRects().length && e.getBoundingClientRect().top < 130 && e.getBoundingClientRect().width > innerWidth * .6
          && !e.closest('.mod') && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).pointerEvents !== 'none').map(e => (e.id || e.className) + ' ' + Math.round(e.getBoundingClientRect().height))""")
        check(len(got) == 2 and got[1].startswith("tpNav") and sum(int(x.split()[-1]) for x in got) <= 115, "%s: görgetve két állandó sor van fent %s" % (name, got))
    page.close()
    # JavaScript nélkül a fő oldalak egyszerű listából elérhetők
    ctx = browser.new_context(java_script_enabled=False)
    page = ctx.new_page()
    page.goto(base + "/index.html")
    links = page.locator("nav.nsnav a").evaluate_all("l => l.map(a => a.getAttribute('href'))")
    page.locator('nav.nsnav a[href="magyar-kiesesek.html"]').click()
    check(len(links) >= 25 and page.url.endswith("/magyar-kiesesek.html") and page.locator('#tpNav a[href="magyar-eromuvek.html"]').is_visible(), "JavaScript nélkül is van menü (%d oldal), és a második sor linkjei látszanak" % len(links))
    ctx.close()


def phone(browser, base, width):
    ctx = browser.new_context(viewport={"width": width, "height": 700}, has_touch=True, is_mobile=True, reduced_motion="reduce")
    page = ctx.new_page()
    page.goto(base + "/stabilitas.html?demo", wait_until="load")
    toggle = page.locator("header.site .menu-toggle")
    check(not page.locator("#themeBtn").is_visible() and page.locator("#gfLangBtn").is_visible(), "%d px: a fejlécben a nyelv és a menügomb van" % width)
    toggle.tap()
    order = page.locator("#gf-menu a:visible").all_inner_texts()
    check(toggle.inner_text().strip() == "Bezárás" and order == ["Európa most", "Magyarország most"] + NAMES["hu"] + ["Adattár"], "%d px: a menü tetején a két „most”, alatta a hét téma csukva és az Adattár %s" % (width, order))
    check(page.locator(".mt[aria-current]").inner_text() == "Stabilitás", "%d px: a mostani téma jelölve" % width)
    fits = page.evaluate("[...document.querySelectorAll('#gf-menu .mt, #gf-menu .ma')].every(a => a.getBoundingClientRect().bottom <= innerHeight)")
    check(fits, "%d px: a csukott menü minden témája görgetés nélkül látszik" % width)
    y = page.evaluate("scrollY")
    page.mouse.move(width / 2, 400)
    page.mouse.wheel(0, 600)
    page.wait_for_timeout(200)
    check(page.evaluate("scrollY") == y, "%d px: nyitott menü mögött a lap nem gördül" % width)
    for topic in TOPICS:
        arrow(page, topic).tap()
        s = page.evaluate("""t => { const sub = document.getElementById('gf-sub-' + t), m = document.getElementById('gf-menu').getBoundingClientRect(), a = document.querySelector('[aria-controls=gf-sub-' + t + ']').getBoundingClientRect();
          return [document.querySelectorAll('li.open').length, sub.getClientRects().length > 0, [...sub.querySelectorAll('a')].filter(x => x.getBoundingClientRect().height < 40).length, a.top >= m.top - 2 && a.top < innerHeight, document.documentElement.scrollWidth <= innerWidth]; }""", topic)
        check(s == [1, True, 0, True, True], "%d px: %s a nyílra koppintva helyben nyílik, a többi becsukódik, a címe látszik %s" % (width, topic, s))
    arrow(page, "tudasbazis").tap()
    check(page.locator("li.open").count() == 0, "%d px: újra koppintva becsukódik" % width)
    before = page.evaluate("document.documentElement.getAttribute('data-theme') || ''")
    page.locator("#themeBtn").scroll_into_view_if_needed()
    page.locator("#themeBtn").tap()
    check(page.evaluate("document.documentElement.getAttribute('data-theme') || ''") != before and page.locator("#themeBtn").bounding_box()["height"] >= 40, "%d px: a téma kapcsolója a menü alján működik" % width)
    toggle.tap()
    check(not page.locator("#gf-menu").is_visible() and toggle.inner_text().strip() == "Menü", "%d px: a gomb becsukja" % width)
    # az oldalon belüli pontra koppintva a menü bezárul, és a szakasz látszik
    toggle.tap()
    arrow(page, "stabilitas").tap()
    page.locator("#gf-sub-stabilitas a.mi", has_text="Kiesés szimulációja").tap()
    page.wait_for_function("(() => { const e = document.getElementById('cTour'), r = e && e.getBoundingClientRect(); return r && r.height > 50 && r.top > -20 && r.top < innerHeight * .75; })()", timeout=15000)
    check(not page.locator("#gf-menu").is_visible() and not page.evaluate("document.documentElement.classList.contains('gf-menu-open')"), "%d px: a menüpont után a menü bezárul, a szakasz látszik" % width)
    on = page.evaluate("""() => { const a = document.querySelector('#tpNav .ta[aria-current]'), r = a && a.getBoundingClientRect(); return r && [a.textContent, r.left >= -1 && r.right <= innerWidth + 1]; }""")
    check(on == ["Kiesés szimulációja", True], "%d px: a feladatsor a kijelölt feladatig gördül %s" % (width, on))
    toggle.tap()
    top(page, "foldgaz").tap()
    page.wait_for_url("**/gaz.html?demo")
    check(not page.locator("#gf-menu").is_visible(), "%d px: a téma nevére koppintva a téma oldala nyílik" % width)
    ctx.close()


def language(browser, base, lang):
    page = browser.new_page(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(base + "/index.html?demo&lang=" + lang, wait_until="load")
    page.wait_for_function("document.documentElement.lang === '%s' && !!document.querySelector('header.site nav.mainnav a')" % lang)
    names = page.locator("header.site .mt").all_inner_texts()
    check(names == NAMES[lang] and page.locator("header.site .ma").inner_text() == ("Data archive" if lang == "en" else "Adattár"), "%s: a főmenü hét témája és a közvetlen Adattár %s" % (lang, names))
    foot = page.locator("footer.site .ft-nav a").all_inner_texts()
    check(len(foot) == 7 and page.locator("header.site .mm-foot").count() == 0, "%s: a közös hivatkozások a láblécben vannak, a menüben nem ismétlődnek %s" % (lang, foot))
    text = page.locator("header.site nav.mainnav [data-en], #tpNav [data-en], #tpRoot [data-en]").evaluate_all("(l, en) => l.filter(e => (e.textContent === e.dataset.en) !== en).map(e => e.textContent)", lang == "en")
    same = {"LNG"} if lang == "hu" else set()                                # ami két nyelven azonos
    check(not set(text) - same, "%s: a menü és a feladatsor minden szava ezen a nyelven van %s" % (lang, text))
    sweep(page, lang)
    panels(page, lang)
    check(not errors, "%s: nincs oldalhiba (%s)" % (lang, errors[:3]))
    page.close()


def part(args):
    """Egy folyamat egy rész: a kiírt sorokat és a hibákat adja vissza."""
    name, base, rest = args
    FAIL.clear()
    text = io.StringIO()
    with contextlib.redirect_stdout(text), sync_playwright() as p:
        browser = p.chromium.launch()
        {"language": language, "desktop": desktop, "tasks": tasks, "phone": phone}[name](browser, base, *rest)
        browser.close()
    return text.getvalue(), list(FAIL)


def main():
    fails = []
    with serve() as base, concurrent.futures.ProcessPoolExecutor(3) as pool:
        for text, bad in pool.map(part, [("language", base, ("hu",)), ("language", base, ("en",)), ("desktop", base, ()), ("tasks", base, ()), ("phone", base, (390,)), ("phone", base, (320,))]):
            print(text, end="")
            fails += bad
    print("\n%s" % ("%d HIBA" % len(fails) if fails else "MINDEN OK"))
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
