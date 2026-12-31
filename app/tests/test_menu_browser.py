"""Menü minden szélességen (E00) és a hét téma panelje (E53): 320 és 1440 px között mindig látszik a főmenü VAGY a menügomb, és a gomb tényleg kinyitja a menüt.
Előzmény: 981 és 1100 px között egyik sem látszott (a gomb 980 px-ig, a rejtett menü 1100 px-ig tartott).
A szélességeket 20 px-enként járja végig, a töréspontok két oldalát külön is (980/981, 1100/1101), magyar és angol felirattal.
Asztalin minden panel a képernyőn belül nyílik; egérrel, billentyűzettel és érintéssel is használható; telefonon a téma helyben nyílik, a kapcsolók a menü alján vannak.
Hogy minden menüpont a jó helyre visz, azt a tests/test_menupontok_browser.py nézi.
Futtatás:  python -I tests/test_menu_browser.py   (Playwright nélkül kihagyja magát)"""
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
WIDTHS = sorted(set(range(320, 1441, 20)) | {980, 981, 1100, 1101})
FAIL = []

# A menü pontjai közül hány látszik ténylegesen (van mérete, nem rejtett, és vízszintesen a képernyőn belül van).
STATE = """() => {
  const seen = el => { if (!el) return false; const s = getComputedStyle(el), r = el.getBoundingClientRect();
    return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 1 && r.height > 1 && r.left >= -1 && r.right <= innerWidth + 1; };
  const h = document.querySelector('header.site'), links = [...h.querySelectorAll('nav.mainnav > ul > li > a')], btn = h.querySelector('.menu-toggle');
  // az alsó sor és a nyitott téma pontjai: a telefonos menüben ujjal elérhető magasak
  const foot = [...h.querySelectorAll('.mm-foot a')], own = [...h.querySelectorAll('li.open .sub a')].filter(a => !a.closest('.cm')), tall = a => seen(a) && a.getBoundingClientRect().height >= 40;
  const tools = [...h.querySelectorAll('.gftools > *')].filter(seen).map(e => e.getBoundingClientRect()).concat(seen(btn) ? [btn.getBoundingClientRect()] : []);
  const last = links.filter(seen).reduce((m, a) => Math.max(m, a.getBoundingClientRect().right), 0), fit = h.getAttribute('data-nav-fit');
  return { total: links.length, links: links.filter(seen).length, tall: links.filter(tall).length, button: seen(btn), foot: foot.length, footSeen: foot.filter(tall).length, own: own.length, ownSeen: own.filter(tall).length,
           rows: new Set(links.filter(seen).map(a => Math.round(a.getBoundingClientRect().top))).size, clash: !seen(btn) && fit !== '4' && tools.some(r => r.left < last), tools: tools.length,
           expanded: btn && btn.getAttribute('aria-expanded'), over: document.documentElement.scrollWidth - innerWidth };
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
    missing, broken, partial, over = [], [], [], []
    for width in WIDTHS:
        page.set_viewport_size({"width": width, "height": 900})
        frames(page)
        s = page.evaluate(STATE)
        if s["over"] > 0:
            over.append((width, s["over"]))
        if s["links"] == s["total"]:
            if s["rows"] != 1 or s["clash"] or not s["tools"]:
                partial.append((width, "%d sor, a gombok %s" % (s["rows"], "a menün" if s["clash"] else s["tools"])))
            continue
        if s["links"]:
            partial.append((width, "%d/%d" % (s["links"], s["total"])))
        if not s["button"]:
            missing.append(width)
            continue
        page.click("header.site .menu-toggle")
        opened = page.evaluate(STATE)
        if opened["tall"] != opened["total"] or opened["footSeen"] != opened["foot"] or not opened["own"] or opened["ownSeen"] != opened["own"] or opened["expanded"] != "true":
            broken.append((width, "%d/%d, a téma pontjai %d/%d, alsó sor %d/%d" % (opened["tall"], opened["total"], opened["ownSeen"], opened["own"], opened["footSeen"], opened["foot"])))
        page.click("header.site .menu-toggle")
        closed = page.evaluate(STATE)
        if closed["links"] or closed["expanded"] != "false":
            broken.append((width, "nem csukódik be"))
    check(not missing, "%s: %d–%d px között mindig van menü vagy menügomb (hiányzik: %s)" % (lang, WIDTHS[0], WIDTHS[-1], missing or "sehol"))
    check(not partial, "%s: a nyitott főmenü minden pontja a képernyőn van (részben látszik: %s)" % (lang, partial or "sehol"))
    check(not broken, "%s: a menügomb kinyitja és becsukja a teljes menüt (hibás: %s)" % (lang, broken or "sehol"))
    check(not over, "%s: nincs vízszintes túlcsordulás (szélesség, px: %s)" % (lang, over or "sehol"))


TOPICS = ["rendszerkep", "eromuvek", "piac", "stabilitas", "foldgaz", "elemzesek", "tudasbazis"]
NAMES = {"hu": ["Rendszerkép", "Erőművek", "Piac és hálózat", "Rendszerstabilitás", "Földgáz", "Elemzések", "Tudásbázis"],
         "en": ["System overview", "Power plants", "Market and grid", "System stability", "Natural gas", "Analyses", "Knowledge base"]}
# a nyitott panel: melyik téma, hol van, és minden pontja látszik-e
PANEL = """() => { const li = document.querySelectorAll('header.site li.open'); if (li.length !== 1) return {open: li.length};
  const sub = li[0].querySelector('.sub'), r = sub.getBoundingClientRect(), a = [...sub.querySelectorAll('a')].filter(x => !x.closest('.cm'));
  const out = a.filter(x => { const q = x.getBoundingClientRect(); return q.width < 2 || q.left < 0 || q.right > innerWidth || (q.bottom > innerHeight && sub.scrollHeight <= sub.clientHeight + 1); }).map(x => x.textContent.trim());
  return {open: 1, id: sub.id.replace('gf-sub-', ''), left: r.left, right: r.right, bottom: r.bottom, links: a.length, out, foot: !!sub.querySelector('.mm-foot'), expanded: li[0].querySelector('a.mt').getAttribute('aria-expanded'),
          header: document.querySelector('header.site').getBoundingClientRect().bottom - r.top}; }"""


def top(page, topic):
    return page.locator('header.site a.mt[aria-controls="gf-sub-%s"]' % topic)


def closed(page):
    return page.locator("header.site li.open").count() == 0 and page.locator("header.site .sub:visible").count() == 0


def panels(page, lang):
    """Asztali szélességeken mind a hét panel kattintásra nyílik, egyszerre egy, a képernyőn belül, a fejléc alatt; az alsó sor mindig a nyitott panelben van."""
    for width in (1101, 1280, 1440, 1920):
        page.set_viewport_size({"width": width, "height": 900})
        frames(page)
        bad = []
        for topic in TOPICS:
            top(page, topic).click()
            frames(page)
            s = page.evaluate(PANEL)
            if s["open"] != 1 or s["id"] != topic or s["left"] < 0 or s["right"] > width or s["bottom"] > 900 or s["out"] or not s["foot"] or s["expanded"] != "true" or abs(s["header"]) > 2:
                bad.append((topic, s))
        page.keyboard.press("Escape")
        check(not bad and closed(page), "%s, %d px: mind a hét panel a képernyőn belül nyílik, Escape zárja (%s)" % (lang, width, bad or "rendben"))


def desktop(browser, base):
    page = browser.new_page(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
    page.goto(base + "/piac.html?demo", wait_until="load")
    # egér: rövid várakozás után nyílik, a szomszédra váltva cserélődik, elhagyva becsukódik; a kattintásra nyitott panel ott marad
    top(page, "stabilitas").hover()
    page.wait_for_selector("#gf-sub-stabilitas", state="visible", timeout=2000)
    page.locator("#gf-sub-stabilitas a").nth(2).hover()
    page.wait_for_timeout(500)
    check(page.locator("#gf-sub-stabilitas").is_visible(), "ráállásra nyílik, és a panelra húzva az egeret nyitva marad")
    top(page, "foldgaz").hover()
    page.wait_for_selector("#gf-sub-foldgaz", state="visible", timeout=2000)
    check(not page.locator("#gf-sub-stabilitas").is_visible(), "a szomszéd témára állva a panel cserélődik")
    page.mouse.move(700, 880)
    page.wait_for_function("!document.querySelector('header.site li.open')", timeout=3000)
    check(closed(page), "az egeret elvíve becsukódik")
    top(page, "eromuvek").click()
    page.mouse.move(700, 880)
    page.wait_for_timeout(700)
    check(page.locator("#gf-sub-eromuvek").is_visible() and "/piac.html" in page.url, "a téma kattintásra nyílik, nem visz el az oldalról, és nyitva marad")
    page.mouse.click(700, 880)
    check(closed(page), "mellé kattintva becsukódik")
    # jelölés: hol vagyok
    on = page.locator("header.site a[aria-current]").evaluate_all("l => l.map(a => [a.className.split(' ')[0], a.getAttribute('aria-current'), a.getAttribute('href').split('?')[0]])")
    check(on == [["mt", "true", "piac.html"], ["mi", "page", "piac.html"]], "a téma és a menüpont kijelölve %s" % on)
    # billentyűzet
    top(page, "rendszerkep").focus()
    page.keyboard.press("ArrowRight")
    page.keyboard.press("ArrowRight")
    check(page.evaluate("document.activeElement.textContent") == "Piac és hálózat", "a nyilakkal végig lehet lépni a témákon")
    page.keyboard.press(" ")
    check(page.locator("#gf-sub-piac").is_visible() and top(page, "piac").get_attribute("aria-expanded") == "true", "a szóköz nyitja a panelt")
    page.keyboard.press("ArrowDown")
    check(page.evaluate("document.activeElement.closest('#gf-sub-piac') !== null && getComputedStyle(document.activeElement).outlineStyle") == "solid", "a lefelé nyíl a panel első pontjára lép, látható kerettel")
    page.keyboard.press("Escape")
    check(closed(page) and page.evaluate("document.activeElement.textContent") == "Piac és hálózat", "Escape zárja, a fókusz a témán marad")
    page.keyboard.press("Enter")
    n = page.locator("#gf-sub-piac a").count()
    names = []
    for _ in range(n):
        page.keyboard.press("Tab")
        names.append(page.evaluate("document.activeElement.closest('#gf-sub-piac') ? document.activeElement.textContent : ''"))
    check(all(names) and len(names) == n, "Tab: a panel minden pontja sorra jön (%d)" % n)
    page.keyboard.press("Tab")
    check(page.evaluate("document.activeElement.textContent") == "Rendszerstabilitás", "a panel után a következő téma jön")
    for _ in range(12):
        page.keyboard.press("Tab")
        if page.evaluate("!document.activeElement.closest('header.site')"):
            break
    check(closed(page) and page.evaluate("!document.activeElement.closest('header.site')"), "a tartalomra lépve a panel nem marad nyitva")
    # témasáv: az oldal tetején a téma oldalai, a mostani kijelölve, és a terület; ahol van párja, ott váltó
    strip = lambda: page.locator(".tp-nav a").evaluate_all("l => l.map(a => a.textContent + (a.getAttribute('aria-current') ? '*' : ''))")
    check(strip() == ["Európai árak*", "Európai áramlások és zónák", "Magyar árak", "Magyar hálózat és határok"], "a témasáv a téma oldalait mutatja, a mostani kijelölve %s" % strip())
    page.locator(".tp-area a", has_text="Magyarország").click()
    page.wait_for_url("**/magyar-piac.html?demo")
    check(strip()[2] == "Magyar árak*" and page.locator(".tp-area b").inner_text() == "Magyarország", "a területváltó a magyar párjára visz %s" % strip())
    page.locator(".tp-nav a", has_text="Magyar hálózat és határok").click()
    page.wait_for_function("document.querySelector('.tp-nav [aria-current]').textContent === 'Magyar hálózat és határok'")
    top(page, "piac").click()
    check(page.locator("#gf-sub-piac [aria-current=page]").inner_text().startswith("Magyar hálózat és határok"), "oldalon belüli menüpontnál a sáv és a menü is azt jelöli")
    page.goto(base + "/eromuvek.html?demo&nezet=3d#villamos", wait_until="load")
    page.wait_for_selector("#emDraw .gf-eng-view button", timeout=30000)
    page.locator("#emDraw .gf-eng-view button").nth(1).click()
    page.wait_for_function("location.search.includes('nezet=vezetett')")
    top(page, "eromuvek").click()
    check(page.locator("#gf-sub-eromuvek [aria-current=page]").inner_text() == "Végigvezetett sémarajz", "a rajzok nézetét váltva a menü is a látható nézetet jelöli")
    page.close()


def phone(browser, base, width):
    ctx = browser.new_context(viewport={"width": width, "height": 700}, has_touch=True, is_mobile=True, reduced_motion="reduce")
    page = ctx.new_page()
    page.goto(base + "/stabilitas.html?demo", wait_until="load")
    toggle = page.locator("header.site .menu-toggle")
    check(not page.locator("#themeBtn").is_visible() and page.locator("#gfLangBtn").is_visible(), "%d px: a fejlécben a nyelv és a menügomb van" % width)
    toggle.tap()
    check(toggle.inner_text().strip() == "Bezárás" and page.locator("li.open a.mt").inner_text() == "Rendszerstabilitás", "%d px: a menü a mostani témát nyitva mutatja" % width)
    y = page.evaluate("scrollY")
    page.mouse.move(width / 2, 400)
    page.mouse.wheel(0, 600)
    page.wait_for_timeout(200)
    check(page.evaluate("scrollY") == y, "%d px: nyitott menü mögött a lap nem gördül" % width)
    for topic in TOPICS:
        top(page, topic).tap()
        s = page.evaluate("""t => { const sub = document.getElementById('gf-sub-' + t), m = document.getElementById('gf-menu').getBoundingClientRect(), a = document.querySelector('[aria-controls=gf-sub-' + t + ']').getBoundingClientRect();
          return [document.querySelectorAll('li.open').length, sub.getClientRects().length > 0, [...sub.querySelectorAll('a')].filter(x => !x.closest('.cm') && x.getBoundingClientRect().height < 40).length, a.top >= m.top - 2 && a.top < innerHeight, document.documentElement.scrollWidth <= innerWidth]; }""", topic)
        check(s == [1, True, 0, True, True], "%d px: %s koppintásra helyben nyílik, a többi becsukódik, a címe látszik %s" % (width, topic, s))
    top(page, "tudasbazis").tap()
    check(page.locator("li.open").count() == 0, "%d px: újra koppintva becsukódik" % width)
    before = page.evaluate("document.documentElement.getAttribute('data-theme') || ''")
    page.locator("#themeBtn").scroll_into_view_if_needed()
    page.locator("#themeBtn").tap()
    check(page.evaluate("document.documentElement.getAttribute('data-theme') || ''") != before and page.locator("#themeBtn").bounding_box()["height"] >= 40, "%d px: a téma kapcsolója a menü alján működik" % width)
    toggle.tap()
    check(not page.locator("#gf-menu").is_visible() and toggle.inner_text().strip() == "Menü", "%d px: a gomb becsukja" % width)
    # az oldalon belüli pontra koppintva a menü bezárul, és a szakasz látszik
    toggle.tap()
    page.locator("#gf-sub-stabilitas a.mi", has_text="Kiegyenlítő").first.tap()
    page.wait_for_function("(() => { const r = document.getElementById('kiegyenlites').getBoundingClientRect(); return r.top > -20 && r.top < innerHeight * .75; })()", timeout=15000)
    check(not page.locator("#gf-menu").is_visible() and not page.evaluate("document.documentElement.classList.contains('gf-menu-open')"), "%d px: a menüpont után a menü bezárul, a szakasz látszik" % width)
    ctx.close()


def language(browser, base, lang):
    page = browser.new_page(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(base + "/index.html?demo&lang=" + lang, wait_until="load")
    page.wait_for_function("document.documentElement.lang === '%s' && !!document.querySelector('header.site nav.mainnav a')" % lang)
    names = page.locator("header.site a.mt").all_inner_texts()
    check(names == NAMES[lang], "%s: a főmenü hét témája %s" % (lang, names))
    check(page.locator("header.site .mm-foot a").count() == 6, "%s: az alsó sorban a hat másodlagos pont van" % lang)
    text = page.locator("header.site nav.mainnav [data-en], .tp [data-en]").evaluate_all("(l, en) => l.filter(e => (e.textContent === e.dataset.en) !== en).map(e => e.textContent)", lang == "en")
    same = {"LNG", "Kombinált ciklusú gázerőmű"} if lang == "hu" else set()      # ami két nyelven azonos
    check(not set(text) - same, "%s: a menü és a témasáv minden szava ezen a nyelven van %s" % (lang, text))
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
        {"language": language, "desktop": desktop, "phone": phone}[name](browser, base, *rest)
        browser.close()
    return text.getvalue(), list(FAIL)


def main():
    fails = []
    with serve() as base, concurrent.futures.ProcessPoolExecutor(3) as pool:
        for text, bad in pool.map(part, [("language", base, ("hu",)), ("language", base, ("en",)), ("desktop", base, ()), ("phone", base, (390,)), ("phone", base, (320,))]):
            print(text, end="")
            fails += bad
    print("\n%s" % ("%d HIBA" % len(fails) if fails else "MINDEN OK"))
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
