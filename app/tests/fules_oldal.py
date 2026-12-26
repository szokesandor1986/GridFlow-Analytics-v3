"""Közös segéd a füles oldalak böngészős tesztjeihez (E11, E12): az ellenőrző lista (docs/38, docs/39) bejárása, fülek, elrendezés.
Önmagában nem teszt; a test_magyarorszag_browser.py és a test_piac_browser.py használja."""
import http.server
import os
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


class Server(http.server.ThreadingHTTPServer):
    def handle_error(self, request, client_address):
        pass                                    # a bezárt lap félbehagyott letöltése nem hiba


server = Server(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
HOST = "http://127.0.0.1:%d/" % server.server_address[1]


def checklist(doc):
    """A dokumentum táblázatai: (fejezet, funkció, fül, lenyílók, elem)."""
    rows, chapter = [], ""
    for line in (ROOT / "docs" / doc).read_text(encoding="utf-8").splitlines():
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
    """Egy eset: saját böngésző, gyűjtött eredmények. A ready elemeire a megnyitás megvárja a betöltést."""

    def __init__(self, browser, name, ready):
        self.browser, self.name, self.ready, self.out, self.errors = browser, name, ready, [], []

    def ok(self, cond, what):
        self.out.append((bool(cond), what))

    def page(self, suffix="", name=None, width=1440, height=900, theme="dark", **ctx):
        page = self.browser.new_context(viewport={"width": width, "height": height}, **ctx).new_page()
        page.on("pageerror", lambda e: self.errors.append(str(e)[:200]))
        page.loaded = []
        page.on("request", lambda r: page.loaded.append(r.url))
        page.add_init_script("try{localStorage.setItem('gf-theme','%s')}catch(e){}" % theme)
        page.goto(HOST + (name or self.name) + "?demo" + suffix, wait_until="load")
        for selector in self.ready if name in (None, self.name) else ():
            page.wait_for_selector(selector, state="attached", timeout=20000)
        return page


def filled(page, selector, timeout=15000):
    """Megvárja, amíg az elem megtelik; az utolsó hiba okát adja vissza (üres szöveg: rendben)."""
    if page.locator(selector).count():
        page.locator(selector).first.scroll_into_view_if_needed(timeout=20000)
    why = "?"
    for _ in range(timeout // 250):
        why = page.evaluate(FILLED, selector)
        if not why:
            return ""
        page.wait_for_timeout(250)
        if page.locator(selector).count():
            page.locator(selector).first.scroll_into_view_if_needed(timeout=20000) if page.locator(selector).first.is_visible() else None
    return why


def functions(doc, chapters):
    """Az ellenőrző lista adott fejezeteinek minden sora: megnyitja a fület és a lenyílót, és megnézi, hogy az elem látszik és nem üres."""
    def run(c):
        page = c.page()
        for chapter, name, tab, folds, selector in checklist(doc):
            if chapter not in chapters:
                continue
            if tab and page.locator("#" + tab).get_attribute("aria-selected") != "true":
                page.locator("#" + tab).click()
            if tab:                                 # a lusta modul akkor tölt, ha a fül tartalma a képernyőre ér
                page.locator("#" + tab).scroll_into_view_if_needed()
                panel = "#" + page.locator("#" + tab).get_attribute("aria-controls")
                page.wait_for_selector(panel, timeout=20000)
                page.locator(panel).scroll_into_view_if_needed()
            for fold in folds:
                if page.locator(fold).first.get_attribute("open") is None:
                    page.locator(fold + ">summary").first.click()
            why = filled(page, selector)
            c.ok(not why, f"{chapter} – {name}: megvan és nem üres" + (f" ({selector}: {why})" if why else ""))
    run.__name__ = "functions " + "/".join(chapters)
    return run


def layout(width, height, theme, limit):
    def run(c):
        page = c.page(width=width, height=height, theme=theme)
        page.wait_for_timeout(600)
        for y in range(0, page.evaluate("document.documentElement.scrollHeight"), height):
            page.evaluate("y=>window.scrollTo(0,y)", y)
            page.wait_for_timeout(120)
        page.wait_for_timeout(800)
        tag = f"{width} px, {theme}"
        if (width, height) in ((1440, 900), (390, 844)):        # a két méret, amelyre a koncepció határt ad
            screens, most = page.evaluate("document.documentElement.scrollHeight/innerHeight"), limit if width > 700 else limit * 2
            c.ok(screens <= most, f"{tag}: az oldal legfeljebb {most} képernyő ({screens:.1f})")
        for tab in page.evaluate("[...document.querySelectorAll('.pg-tabs [role=tab]')].map(b=>b.id)"):
            page.locator("#" + tab).click()
            page.wait_for_timeout(700)
            bad = page.evaluate("""t=>{const b=document.getElementById(t),r=b.getBoundingClientRect(),R=document.documentElement;
              return [R.scrollWidth-innerWidth,r.left<0||r.right>innerWidth+1,r.height]}""", tab)
            c.ok(bad[0] <= 0 and not bad[1] and bad[2] >= 40, f"{tag}: a(z) {tab} fül kifér, és nem tolja szét az oldalt ({bad})")
    return run


def run(cases):
    """cases: (oldal, megvárt elemek, függvény) hármasok; legfeljebb négy szálon (de magonként egyen) futnak, a végén kiírja az eredményt, és kilép."""
    def work(item):
        name, ready, fn = item
        with sync_playwright() as p:
            browser = p.chromium.launch()
            case = Case(browser, name, ready)
            try:
                fn(case)
            except Exception as error:              # a szál hibája is bukás, de a többi eset lefut
                case.ok(False, f"{name} {getattr(fn, '__name__', fn)}: {str(error)[:400]}")
            browser.close()
            case.ok(not case.errors, f"{name}: nincs JavaScript-hiba ({case.errors[:3]})")
            return case.out

    with ThreadPoolExecutor(min(4, os.cpu_count() or 4)) as pool:
        results = [r for out in pool.map(work, cases) for r in out]
    for good, what in results:
        print(("ok   " if good else "HIBA ") + what)
    failed = sum(not good for good, _ in results)
    print(f"{len(results)} ellenőrzés, {failed} hiba")
    sys.exit(1 if failed else 0)
