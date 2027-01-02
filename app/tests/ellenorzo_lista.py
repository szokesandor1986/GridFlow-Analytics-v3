"""Közös segéd az ellenőrző listákhoz (docs/38, docs/39): minden sor bejárása a megadott oldalon, elrendezés.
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
    """A dokumentum táblázatai: (fejezet, funkció, oldal, lenyílók, elem)."""
    rows, chapter = [], ""
    for line in (ROOT / "docs" / doc).read_text(encoding="utf-8").splitlines():
        if line.startswith("## "):
            chapter = line[3:]
        cells = [c.strip() for c in line.strip("|").split("|")]
        if line.startswith("|") and cells[0] not in ("Funkció", "---"):
            code = [re.findall(r"`([^`]+)`", c) for c in cells]
            rows.append((chapter, cells[0], code[2][0], code[3], code[4][0]))
    return rows


# Üres-e egy elem: látszik, van mérete, és van benne rajz, szöveg vagy kezelőelem; hibaüzenet nem fogadható el.
FILLED = """s=>{const e=document.querySelector(s);if(!e)return 'nincs ilyen elem';const r=e.getBoundingClientRect();if(!e.getClientRects().length||r.width<20||r.height<10)return 'nem látszik';
  if(e.querySelector(':scope>[role=alert]'))return 'hibaüzenet';if(e.matches('svg'))return e.querySelectorAll('path,rect,circle,line,polyline').length>2?'':'üres rajz';
  return e.innerText.trim().length>3||e.matches('input,select')||e.querySelector('svg path,svg rect')?'':'üres'}"""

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
        moved = False
        for selector in self.ready if name in (None, self.name) else ():
            section = page.locator("main > section[id]:has(.mod[data-src])").last
            if not suffix and not page.locator(selector).count() and section.count():       # a lejjebb lévő modul akkor tölt, amikor az olvasó közel ér hozzá
                section.scroll_into_view_if_needed(timeout=20000)
                moved = True
            page.wait_for_selector(selector, state="attached", timeout=20000)
        if moved:
            page.evaluate("window.scrollTo({top: 0, behavior: 'instant'})")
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
        else:                                                                # még nem töltött modulban van: lefelé görgetünk, mint az olvasó; a lap aljáról elölről
            page.evaluate("()=>{const R=document.documentElement;window.scrollTo({top:scrollY+innerHeight>=R.scrollHeight-4?0:scrollY+innerHeight*.8,behavior:'instant'})}")
    return why


def functions(doc, chapters, name):
    """Az ellenőrző lista adott fejezeteinek egy oldalra eső sorai: kattintás nélkül (vagy a régen is zárt lenyílót megnyitva) látszik és nem üres."""
    def run(c):
        page = c.page()
        for chapter, what, where, folds, selector in checklist(doc):
            if chapter not in chapters or where != name:
                continue
            for fold in folds:
                page.wait_for_selector(fold, state="attached", timeout=20000)
                if page.locator(fold).first.get_attribute("open") is None:
                    page.locator(fold + ">summary").first.click()
            why = filled(page, selector)
            c.ok(not why, f"{chapter} – {what}: megvan és nem üres" + (f" ({name} {selector}: {why})" if why else ""))
    run.__name__ = "functions " + "/".join(chapters)
    return run


def walk(doc):
    """A lista minden oldala, a rá eső fejezetekkel: [(oldal, függvény)]."""
    pages = {}
    for chapter, _, where, _, _ in checklist(doc):
        pages.setdefault(where, {})[chapter] = 1
    return [(name, (), functions(doc, tuple(ch), name)) for name, ch in pages.items()]


def layout(width, height, theme):
    """Görgetés közben nincs vízszintes túlcsordulás, az ugrósor a fejléc alatt marad, és minden pontja egy látszó szakaszra visz. (A hosszt a test_oldalak_browser.py méri.)"""
    def run(c):
        page = c.page(width=width, height=height, theme=theme)
        page.wait_for_timeout(600)
        for y in range(0, page.evaluate("document.documentElement.scrollHeight"), height):
            page.evaluate("y=>window.scrollTo(0,y)", y)
            page.wait_for_timeout(120)
        page.wait_for_timeout(800)
        tag = f"{c.name} {width} px, {theme}"
        wide = page.evaluate("document.documentElement.scrollWidth-innerWidth")
        c.ok(wide <= 0, f"{tag}: nincs vízszintes túlcsordulás ({wide})")
        c.ok(page.locator("main [role=tab]").count() == 0, f"{tag}: nincs fül, minden szakasz egymás alatt van")
        page.evaluate("scrollTo(0,document.documentElement.scrollHeight/2)")
        page.wait_for_timeout(200)
        # E76: telefonon az ugrósor nem ismétli a fölötte lévő sor pontját (dup); az ilyen pontnak ott kell látszania
        # E55: két állandó sor van, a témáké és a feladatoké; az oldalon belüli ugrósor a tartalommal együtt görög
        nav = page.evaluate("""()=>{const n=document.getElementById('pgNav'),t=document.getElementById('tpNav').getBoundingClientRect(),h=document.querySelector('header.site').getBoundingClientRect(),a=n?[...n.querySelectorAll('a')]:[];
          return {top:Math.round(h.top),gap:Math.round(t.top-h.bottom),rows:Math.round(t.bottom),stuck:!!n&&n.getBoundingClientRect().bottom>0,low:a.filter(a=>innerWidth<821&&a.matches('.dup')?![...document.querySelectorAll('#tpNav a')].some(b=>b.pathname===a.pathname&&b.hash===a.hash&&b.getClientRects().length):a.getBoundingClientRect().height<(innerWidth<601?40:32)).length,
            lost:a.map(a=>a.hash.slice(1)).filter(i=>{const e=document.getElementById(i);return !e||!e.getClientRects().length})}}""")
        c.ok(nav["top"] == 0 and -2 <= nav["gap"] <= 2 and nav["rows"] <= 120 and not nav["stuck"], f"{tag}: görgetéskor pontosan két sor marad fent, a témáké és a feladatoké ({nav})")
        c.ok(not nav["low"] and not nav["lost"], f"{tag}: az ugrósor minden pontja megvan és elég magas ({nav})")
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
