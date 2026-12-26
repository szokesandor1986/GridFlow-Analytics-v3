"""Magyarország oldal (E11) valódi böngészőben, demó adattal: a docs/38 ellenőrző lista minden sora, a fülek működése, régi hivatkozások, elrendezés.
Futtatás:  python -I tests/test_magyarorszag_browser.py   (kb. egy perc, négy szálon)"""
import http.server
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
LIMIT = 8                                       # képernyő, 1440×900-on (34-europai-koncepcio.md)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = "http://127.0.0.1:%d/magyarorszag.html?demo" % server.server_address[1]


def checklist():
    """A dokumentum táblázatai: (fejezet, funkció, fül, lenyílók, elem)."""
    rows, chapter = [], ""
    for line in (ROOT / "docs" / "38-magyarorszag-ellenorzolista.md").read_text(encoding="utf-8").splitlines():
        if line.startswith("## "):
            chapter = line[3:]
        cells = [c.strip() for c in line.strip("|").split("|")]
        if line.startswith("|") and cells[0] not in ("Funkció", "---"):
            code = [re.findall(r"`([^`]+)`", c) for c in cells]
            rows.append((chapter, cells[0], code[2][0] if code[2] else None, code[3], code[4][0]))
    return rows


# Üres-e egy elem: látszik, van mérete, és van benne rajz, szöveg vagy kezelőelem; hibaüzenet nem fogadható el.
FILLED = """s=>{const e=document.querySelector(s);if(!e)return 'nincs ilyen elem';const r=e.getBoundingClientRect();if(!e.getClientRects().length||r.width<20||r.height<10)return 'nem látszik';
  if(e.querySelector(':scope>[role=alert]'))return 'hibaüzenet';if(e.matches('svg'))return e.querySelectorAll('path,rect,circle,line,polyline').length>2?'':'üres rajz';
  return e.innerText.trim().length>3||e.matches('input,select')||e.querySelector('svg path,svg rect')?'':'üres'}"""
PANELS = """()=>[...document.querySelectorAll('.pg-tabs')].map(l=>{const t=[...l.querySelectorAll('[role=tab]')],open=t.filter(b=>b.getAttribute('aria-selected')==='true');
  const vis=t.filter(b=>{const p=document.getElementById(b.getAttribute('aria-controls'));return p&&!p.hidden});
  return {one:open.length===1&&vis.length===1&&vis[0]===open[0],stop:t.filter(b=>b.tabIndex===0).length===1,named:t.every(b=>{const p=document.getElementById(b.getAttribute('aria-controls'));return p&&p.getAttribute('role')==='tabpanel'&&p.getAttribute('aria-labelledby')===b.id})}})"""


class Case:
    def __init__(self, browser):
        self.browser, self.out, self.errors = browser, [], []

    def ok(self, cond, what):
        self.out.append((bool(cond), what))

    def page(self, suffix="", width=1440, height=900, theme="dark", **ctx):
        page = self.browser.new_context(viewport={"width": width, "height": height}, **ctx).new_page()
        page.on("pageerror", lambda e: self.errors.append(str(e)[:200]))
        page.loaded = []
        page.on("request", lambda r: page.loaded.append(r.url))
        page.add_init_script("try{localStorage.setItem('gf-theme','%s')}catch(e){}" % theme)
        page.goto(BASE + suffix, wait_until="load")
        page.wait_for_selector("#rzHost svg", timeout=20000)
        page.wait_for_selector("#nowMapBox .network-inspector", state="attached", timeout=20000)
        return page


def filled(page, selector, timeout=15000):
    """Megvárja, amíg az elem megtelik; az utolsó hiba okát adja vissza (üres szöveg: rendben)."""
    if page.locator(selector).count():
        page.locator(selector).first.scroll_into_view_if_needed(timeout=5000)
    why = "?"
    for _ in range(timeout // 250):
        why = page.evaluate(FILLED, selector)
        if not why:
            return ""
        page.wait_for_timeout(250)
        if page.locator(selector).count():
            page.locator(selector).first.scroll_into_view_if_needed(timeout=5000) if page.locator(selector).first.is_visible() else None
    return why


def functions(chapters):
    def run(c):
        page = c.page()
        for chapter, name, tab, folds, selector in checklist():
            if chapter not in chapters:
                continue
            if tab and page.locator("#" + tab).get_attribute("aria-selected") != "true":
                page.locator("#" + tab).click()
            for fold in folds:
                if page.locator(fold).first.get_attribute("open") is None:
                    page.locator(fold + ">summary").first.click()
            panel = page.locator("#" + tab).get_attribute("aria-controls") if tab else None
            if panel:                               # a lusta modul akkor tölt, ha a fül tartalma a képernyőre ér
                page.locator("#" + panel).scroll_into_view_if_needed()
            why = filled(page, selector)
            c.ok(not why, f"{chapter} – {name}: megvan és nem üres" + (f" ({selector}: {why})" if why else ""))
    return run


def tabs(c):
    page = c.page()
    state = page.evaluate(PANELS)
    c.ok(len(state) == 4, f"négy fejezetben vannak fülek ({len(state)})")
    c.ok(all(s["one"] and s["stop"] and s["named"] for s in state), f"mindenhol egy nyitott fül van, a panelek nevet kapnak ({state})")
    for part in ("rendszerkep.html", "muszaki.html", "idojaras.html", "aszaly.html", "foldgaz.html"):
        c.ok(not any("/" + part in u for u in page.loaded), f"a rejtett fül tartalma nem töltődik előre: {part}")
    day = page.locator("#tNetDay")
    day.scroll_into_view_if_needed()
    day.focus()
    page.keyboard.press("ArrowRight")
    c.ok(page.evaluate("document.activeElement.id") == "tNetSk" and page.locator("#pNetSk").is_visible() and not page.locator("#pNetDay").is_visible(), "a jobbra nyíl a következő fülre lép és megnyitja")
    page.wait_for_selector("#skCard svg", timeout=15000)
    c.ok(any("/rendszerkep.html" in u for u in page.loaded), "a fül tartalma az első megnyitáskor töltődik be")
    page.keyboard.press("End")
    c.ok(page.evaluate("document.activeElement.id") == "tNetAll", "az End az utolsó fülre ugrik")
    page.keyboard.press("ArrowRight")
    c.ok(page.evaluate("document.activeElement.id") == "tNetDay", "az utolsó fül után az első jön")
    c.ok(all(s["one"] and s["stop"] for s in page.evaluate(PANELS)), "váltás után is egy fül van nyitva")
    page.evaluate("GFI18n.set ? GFI18n.set('en') : document.querySelector('#gfLang,[data-lang-toggle]').click()")
    page.wait_for_timeout(400)
    left = page.evaluate("[...document.querySelectorAll('.pg-tabs [role=tab]')].map(b=>b.textContent).filter(t=>/[áéíóöőúüű]/i.test(t))")
    c.ok(not left and page.locator("#tNetOut").inner_text() == "Outages and constraints", f"a fülek angolul is olvashatók ({left})")


def links(c):
    """A régi hivatkozások a rejtett fülbe is odatalálnak."""
    for hash_, panel in (("#net", "pNetOut"), ("#outHost", "pNetOut"), ("#aszaly", "aszaly"), ("#integrated-map", "nowPMap"), ("#napigorbek", "pNetDay")):
        page = c.page(hash_)
        page.wait_for_timeout(1500)
        got = page.evaluate("([h,p])=>{const e=document.querySelector(h),b=document.getElementById(p);return [!b.hidden,e?Math.round(e.getBoundingClientRect().top):null]}", [hash_, panel])
        c.ok(got[0] and got[1] is not None and -40 <= got[1] <= 500, f"{hash_}: a hivatkozás megnyitja a fület és odagörget ({got})")
        page.context.close()


def constraint(c):
    """A kiesések fülén a térkép és a két lista együtt működik."""
    page = c.page("#net")
    page.wait_for_selector("#cnHost svg, #cnHost table, #cnHost button", timeout=20000)
    row = page.locator("#cnHost [role=button], #cnHost button.cn-row, #cnHost tr[tabindex]").first
    row.scroll_into_view_if_needed()
    row.click()
    page.wait_for_timeout(300)
    c.ok(page.locator("#netDetail .cn-hint").count() == 0, "a listában választott korlátozó elem részletei megjelennek")
    c.ok(page.locator("#netMap svg").first.is_visible(), "a kiesések térképe a fül megnyitása után rendes méretű")


def layout(width, height, theme):
    def run(c):
        page = c.page(width=width, height=height, theme=theme)
        page.wait_for_timeout(600)
        for y in range(0, page.evaluate("document.documentElement.scrollHeight"), height):
            page.evaluate("y=>window.scrollTo(0,y)", y)
            page.wait_for_timeout(120)
        page.wait_for_timeout(800)
        tag = f"{width} px, {theme}"
        if (width, height) in ((1440, 900), (390, 844)):        # a két méret, amelyre a koncepció határt ad
            screens, limit = page.evaluate("document.documentElement.scrollHeight/innerHeight"), LIMIT if width > 700 else LIMIT * 2
            c.ok(screens <= limit, f"{tag}: az oldal legfeljebb {limit} képernyő ({screens:.1f})")
        for tab in page.evaluate("[...document.querySelectorAll('.pg-tabs [role=tab]')].map(b=>b.id)"):
            page.locator("#" + tab).click()
            page.wait_for_timeout(700)
            bad = page.evaluate("""t=>{const b=document.getElementById(t),r=b.getBoundingClientRect(),R=document.documentElement;
              return [R.scrollWidth-innerWidth,r.left<0||r.right>innerWidth+1,r.height]}""", tab)
            c.ok(bad[0] <= 0 and not bad[1] and bad[2] >= 40, f"{tag}: a(z) {tab} fül kifér, és nem tolja szét az oldalt ({bad})")
    return run


with sync_playwright() as p0:
    exe = p0.chromium.executable_path
CASES = [functions(("Most",)), functions(("Hálózat",)), functions(("Időjárás", "Földgáz")), tabs, links, constraint,
         layout(1440, 900, "dark"), layout(820, 1180, "light"), layout(390, 844, "dark"), layout(320, 700, "light")]


def work(fn):
    with sync_playwright() as p:
        browser = p.chromium.launch()
        case = Case(browser)
        try:
            fn(case)
        except Exception as error:                  # a szál hibája is bukás, de a többi eset lefut
            case.ok(False, f"{getattr(fn, '__name__', fn)}: {str(error)[:400]}")
        browser.close()
        case.ok(not case.errors, f"nincs JavaScript-hiba ({case.errors[:3]})")
        return case.out


with ThreadPoolExecutor(4) as pool:
    results = [r for out in pool.map(work, CASES) for r in out]
for good, what in results:
    print(("ok   " if good else "HIBA ") + what)
failed = sum(not good for good, _ in results)
print(f"{len(results)} ellenőrzés, {failed} hiba")
sys.exit(1 if failed else 0)
