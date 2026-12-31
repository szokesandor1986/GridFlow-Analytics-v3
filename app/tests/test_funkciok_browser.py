"""Egyetlen értékes funkció sem veszhet el (E52): a navigációs felmérés (docs/EUROPHASE_NAVIGACIOS_AUDIT.md) minden tétele saját címről megnyílik.
  - funkciok.json: azonosító, név, cím. Ha egy tartalom elköltözik, itt a címe változik; a tételt törölni nem lehet (a darabszám rögzített),
  - minden fül és a modulok minden ábrája közvetlen címről elérhető: a címet az építő gyűjti ki az oldalak forrásából,
  - megnyitás után az elem látszik, a képernyő tetejénél van, nem üres, és a fülsora a jó fülön áll,
  - a régi modulfájlok mély hivatkozása (muszaki.html#cBal) ugyanahhoz az ábrához visz, és nincs két egyforma azonosító egy oldalon.
A füleket és a felmérés tételeit friss megnyitással, a többi ábrát az oldalon belüli címváltással nézi. Demó adattal fut.
Futtatás:  python -I tests/test_funkciok_browser.py [oldal …]   (Playwright nélkül kihagyja magát; négy folyamatban, kb. 2 perc)"""
import concurrent.futures
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(os.path.dirname(HERE), "scripts")]
from test_menu_browser import serve                                          # noqa: E402  (Playwright nélkül itt lép ki)
from playwright.sync_api import TimeoutError as Late, sync_playwright        # noqa: E402
import build_pages as bp                                                     # noqa: E402

COUNT = 270                                                                  # a felmérés tételei: ennél kevesebb nem lehet
LIST = json.load(open(os.path.join(HERE, "funkciok.json"), encoding="utf-8"))
MODULE_LINKS = {"muszaki.html#cBal": "magyarorszag.html", "muszaki.html#cUnits": "magyar-eromuvek.html", "foldgaz.html#gz_cLng": "magyar-foldgaz.html", "forgotomeg.html#cHeat": "stabilitas.html",
                "stresszradar.html#cTbl": "stabilitas.html", "europa.html#cFmap": "piac.html", "europa.html#cYear": "magyar-piac.html", "idojaras.html#cPlaces": "magyarorszag.html",
                "nemzetkozi.html#cHeat": "orszagok.html", "modszertan.html#minoseg": "adatok.html", "modszertan.html#forrasok": "adatok.html", "rolunk.html#kapcsolat": "adatok.html",
                "historikus.html#cMore": "adatok.html", "hatarok.html#bordersWrap": "magyar-piac.html"}
# Az elem állapota: null, amíg nem jó; különben a teteje. Üres: se szöveg, se rajz, se vezérlő. A „betöltése…” felirat még nem tartalom.
STATE = """([id, tab]) => {
  const e = document.getElementById(id); if (!e || !e.getClientRects().length) return null;
  const r = e.getBoundingClientRect(), txt = (e.innerText || '').trim(), wait = [...e.querySelectorAll('p.hint')].some(p => /betöltése…$/.test(p.textContent.trim()) && p.getClientRects().length);
  const box = /^H[1-6]$/.test(e.tagName) ? (e.closest('section,.card') || e) : e;
  const drawn = [...box.querySelectorAll('svg,canvas,img,table,button,select,input')].some(x => x.getClientRects().length) || /^(SELECT|INPUT|BUTTON|svg)$/.test(e.tagName);
  if (wait || r.width < 2 || r.height < 2 || (!drawn && txt.length < 3)) return null;
  if (tab && document.querySelector('[role=tab][aria-controls="' + tab + '"]').getAttribute('aria-selected') !== 'true') return null;
  return {top: Math.round(r.top), left: Math.round(r.left), page: location.pathname.split('/').pop()};
}"""
IN_VIEW = """([id, tab]) => { const s = (%s)([id, tab]); return s && s.top >= -120 && s.top <= innerHeight * .75 ? s : null; }""" % STATE


def plan():
    """oldal -> [(cím, elem, fül, friss-e, név)]"""
    parts = bp.bodies()
    deep, jobs = bp.deep(parts), {}
    fresh = {}
    for x in LIST:
        m = re.fullmatch(r"([\w-]+\.html)(\?[^#]*)?#([\w-]+)", x["cim"] or "")
        if m:
            fresh.setdefault(x["cim"], (m[1], m[3], x["id"]))
    for name, body in parts.items():
        for panel in re.findall(r'role="tab"[^>]*\saria-controls="([\w-]+)"', body):
            fresh.setdefault(name + "#" + panel, (name, panel, "fül"))
    for address, (name, target, label) in fresh.items():
        jobs.setdefault(name, []).append((address, target, target if label == "fül" else None, True, label))
    for name, ids in deep.items():
        for src, _, own in bp.boxes(parts[name]):
            for i in own:
                if ids.get(i) == src and name + "#" + i not in fresh and i not in NOT_FIGURE and card(src, i):
                    jobs.setdefault(name, []).append((name + "#" + i, i, None, False, "ábra"))
    return jobs


# Rejtett cím vagy csak adott esetben megjelenő doboz: nem külön ábra
NOT_FIGURE = {"h-ctl", "gz_head", "more"}


def card(src, target):
    """A modul kártyái és címei (a belső segéddobozok nem külön ábrák)."""
    text = open(os.path.join(bp.ROOT, src), encoding="utf-8").read()
    return bool(re.search(r'<(?:section|h[23])\b[^>]*\sid="%s"' % re.escape(target), text))


def visit(args):
    base, name, jobs = args
    out = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)[:160]))
        for address, target, tab, fresh, label in jobs:
            path, _, anchor = address.partition("#")
            url = base + "/" + path + ("&" if "?" in path else "?") + "demo#" + anchor
            if fresh or page.url == "about:blank":
                page.goto("about:blank")
                page.goto(url, wait_until="domcontentloaded")
            else:
                page.evaluate("h => { location.hash = ''; location.hash = h; }", anchor)
            seen = STATE if "modul=1" in path else IN_VIEW                   # a ma rejtett rajzok (RJ) csak a modul önálló lapján vannak: ott elég, hogy látszanak
            try:
                page.wait_for_function(seen, arg=[target, tab], timeout=15000 if fresh else 8000)
                page.wait_for_timeout(250 if fresh else 60)
                got = page.evaluate(seen, [target, tab])
                if not got:                                                  # közben még nőtt fölötte a lap: a jump() a helyén tartja, várjuk ki
                    got = page.wait_for_function(seen, arg=[target, tab], timeout=6000).json_value()
                out.append((True, address, label, got["top"]))
            except Late:
                state = page.evaluate("id => { const e = document.getElementById(id); return e ? [Math.round(e.getBoundingClientRect().top), e.getClientRects().length, (e.innerText || '').slice(0, 60)] : 'nincs ilyen elem'; }", target)
                out.append((False, address, label, state))
        # egy azonosító egyszer: a teljesen felépült lapon (a modulok saját kereteinek neve közös, ezeket a szkriptjük a modulon belül keresi)
        twice = page.evaluate("own => { const n = {}; document.querySelectorAll('main [id]').forEach(e => { if (e.id && !e.closest('svg')) n[e.id] = (n[e.id] || 0) + 1; }); return Object.keys(n).filter(i => n[i] > 1 && own.indexOf(i) < 0); }", sorted(bp.MODULE_OWN))
        out.append((not twice, name, "egyedi azonosítók", twice))
        out.append((not errors, name, "nincs oldalhiba", errors[:3]))
        browser.close()
    return out


def old_modules(base):
    out = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for address, page_name in MODULE_LINKS.items():
            page = browser.new_page(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
            path, anchor = address.split("#")
            page.goto(base + "/" + path + "?demo#" + anchor, wait_until="domcontentloaded")
            try:
                got = page.wait_for_function(IN_VIEW, arg=[anchor, None], timeout=20000).json_value()
                out.append((got["page"] == page_name, address, "régi modulcím", got))
            except Late:
                out.append((False, address, "régi modulcím", page.url))
            page.close()
        browser.close()
    return out


def tab_address(base):
    """A fülre kattintva a cím a fülé lesz, új böngészési lépés nélkül; a megosztott cím ugyanazt a fület nyitja, a fülsorral együtt, telefonon és angolul is."""
    out = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for path, width in (("/stabilitas.html", 1440), ("/en/stabilitas.html", 390)):
            page = browser.new_page(viewport={"width": width, "height": 844}, reduced_motion="reduce")
            page.goto(base + path + "?demo#forgotomeg", wait_until="domcontentloaded")
            page.wait_for_selector("#pInZone", state="attached", timeout=20000)
            steps = page.evaluate("history.length")
            page.locator("#tInZone").click()
            out.append((page.url.endswith("?demo#pInZone") and page.evaluate("history.length") == steps, page.url, "a fül címe", steps))
            copy = browser.new_page(viewport={"width": width, "height": 844}, reduced_motion="reduce")
            copy.goto(page.url, wait_until="domcontentloaded")
            copy.wait_for_function(STATE, arg=["cZones", "pInZone"], timeout=20000)            # a fül ábrája megrajzolódott; telefonon a közös vezérlők és számok alatt van
            copy.wait_for_timeout(600)
            top = copy.evaluate("document.querySelector('#tInZone').closest('[role=tablist]').getBoundingClientRect().top - document.querySelector('header.site').getBoundingClientRect().bottom")
            out.append((-2 <= top <= 60, page.url, "megosztva: a fülsor a menü alatt látszik", round(top)))
            page.close()
            copy.close()
        browser.close()
    return out


def main():
    ids = [x["id"] for x in LIST]
    fails = []

    def check(ok, msg):
        print(("  ok   " if ok else "  HIBA ") + msg)
        if not ok:
            fails.append(msg)
    check(len(ids) == COUNT and len(set(ids)) == COUNT, f"a felmérés minden tétele a listában van, egyszer ({len(ids)})")
    check(all(x["cim"] or x.get("miert") for x in LIST), "minden tételnek van címe, vagy le van írva, miért nincs")
    names = {p["file"] for p in bp.PAGES}
    for x in LIST:
        if x["cim"] and "#" not in x["cim"] or (x["cim"] and x["cim"].split("?")[0].split("#")[0] not in names):
            check(os.path.exists(os.path.join(bp.ROOT, re.split(r"[?#]", x["cim"])[0])), f"{x['id']} {x['cim']}: a fájl létezik")
    jobs, only = plan(), sys.argv[1:]
    # a hosszú oldalak munkáját darabokra osztjuk, hogy a négy folyamat egyenletesen haladjon
    parts = [(name, todo[i:i + 14]) for name, todo in jobs.items() if not only or name in only for i in range(0, len(todo), 14)]
    with serve() as base, concurrent.futures.ProcessPoolExecutor(4) as pool:
        runs = [pool.submit(visit, (base, name, todo)) for name, todo in sorted(parts, key=lambda x: -len(x[1]))]
        if not only:
            runs += [pool.submit(old_modules, base), pool.submit(tab_address, base)]
        for r in runs:
            for ok, address, label, got in r.result():
                check(ok, f"{address} ({label}){'' if ok else ' – ' + str(got)}")
    total = sum(len(v) for v in jobs.values())
    print(f"\nFunkciók és közvetlen címek: {total} cím, {len(fails)} hiba")
    for f in fails:
        print("  - " + f)
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
