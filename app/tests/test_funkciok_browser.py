"""Egyetlen értékes funkció sem veszhet el (E52): a navigációs felmérés (docs/EUROPHASE_NAVIGACIOS_AUDIT.md) minden tétele saját címről megnyílik.
  - funkciok.json: azonosító, név, cím. Ha egy tartalom elköltözik, itt a címe változik, a régi cím a „regi” mezőbe kerül (több költözésnél lista), és az is tovább él;
    a tételt törölni nem lehet (a darabszám rögzített),
  - a modulok minden ábrája közvetlen címről elérhető: a címet az építő gyűjti ki az oldalak forrásából,
  - megnyitás után az elem kattintás nélkül látszik, a képernyő tetejénél van, és nem üres; egyik oldalon sincs fül (E54, tulajdonosi döntés),
  - a régi modulfájlok mély hivatkozása (muszaki.html#cBal) ugyanahhoz az ábrához visz, és nincs két egyforma azonosító egy oldalon.
A felmérés tételeit friss megnyitással, a többi ábrát az oldalon belüli címváltással nézi. Demó adattal fut.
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

COUNT = 280                                                                  # a felmérés tételei: ennél kevesebb nem lehet
LIST = json.load(open(os.path.join(HERE, "funkciok.json"), encoding="utf-8"))
MODULE_LINKS = {"muszaki.html#cBal": "kiegyenlites.html", "muszaki.html#cUnits": "magyar-eromuvek.html", "foldgaz.html#gz_cLng": "gaz.html", "foldgaz.html#gz_cSeason": "magyar-foldgaz.html", "forgotomeg.html#cHeat": "stabilitas.html",
                "stresszradar.html#cTbl": "kiegyenlites.html", "europa.html#cFmap": "piac.html", "europa.html#cYear": "magyar-evek.html", "idojaras.html#cPlaces": "magyar-idojaras.html",
                "nemzetkozi.html#cHeat": "orszagok.html", "modszertan.html#minoseg": "adatok.html", "modszertan.html#forrasok": "adatok.html", "rolunk.html#kapcsolat": "adatok.html",
                "historikus.html#cMore": "adattar.html", "hatarok.html#bordersWrap": "magyar-halozat.html"}
# A megszűnt fülek címe -> a tartalmuk mai helye (E11–E53 óta megosztott hivatkozások)
OLD_TABS = {"index.html": {"h-gaz": "magyar-foldgaz.html#gaz", "h-europa": "piac.html#europa", "h-halozat": "magyar-halozat.html#halozat", "h-modszertan": "adatok.html#modszertan",      # az egyoldalas változat szakaszcímei (E62)
                           "nowMap": "magyarorszag.html#nowMapBox", "integrated-map": "magyarorszag.html#nowMapBox", "nowDayPower": "magyar-rendszerallapot.html#nowDailyTitle"},
            "magyarorszag.html": {"nowPDay": "magyarorszag.html#nowMotion", "nowPPrice": "magyar-piac.html#nowPriceClock", "pNetSk": "magyar-rendszerallapot.html#skCard", "pNetOut": "magyar-halozat.html#net", "pNetAll": "magyar-rendszerallapot.html#reszletes", "pWxAll": "magyar-idojaras.html#idojaras-termeles"},
            "magyar-piac.html": {"pPrCal": "magyar-piac.html#gfPriceCal", "pPrOut": "magyar-piac.html#gfOutlook", "pHuLoad": "magyar-evek.html#cLoad", "pHuCmp": "magyar-evek.html#cSame", "pEuYear": "magyar-evek.html#cYear"},
            "piac.html": {"pEuFlow": "piac.html#cFmap", "pEuPrice": "piac.html#cEu", "pEuMap": "piac.html#cMap", "pEuCmp": "piac.html#cZone"},
            "stabilitas.html": {"pInRes": "stabilitas.html#cCompare", "pInLong": "stabilitas.html#cLong", "pInZone": "stabilitas.html#cZones", "pInHow": "stabilitas.html#cHow", "pStNow": "kiegyenlites.html#kiegyenlites", "pStTbl": "kiegyenlites.html#cTbl"}}
# Az elem állapota: null, amíg nem jó; különben a teteje. Üres: se szöveg, se rajz, se vezérlő. A „betöltése…” felirat még nem tartalom.
STATE = """id => {
  const e = document.getElementById(id); if (!e || !e.getClientRects().length) return null;
  const r = e.getBoundingClientRect(), txt = (e.innerText || '').trim(), wait = [...e.querySelectorAll('p.hint')].some(p => /betöltése…$/.test(p.textContent.trim()) && p.getClientRects().length);
  const box = /^H[1-6]$/.test(e.tagName) ? (e.closest('section,.card') || e) : e;
  const drawn = [...box.querySelectorAll('svg,canvas,img,table,button,select,input')].some(x => x.getClientRects().length) || /^(SELECT|INPUT|BUTTON|svg)$/.test(e.tagName);
  if (wait || r.width < 2 || r.height < 2 || (!drawn && txt.length < 3)) return null;
  return {top: Math.round(r.top), left: Math.round(r.left), page: location.pathname.split('/').pop()};
}"""
# A cél teteje szabadon van-e: nem takarja a fejléc, az ugrósor vagy a modul tapadó szűrősávja (E54).
CLEAR = """id => {
  const e = document.getElementById(id), r = e.getBoundingClientRect(), bars = [...document.querySelectorAll('header.site,#tpNav,main .mod :is(#cWin,#st_cWin,#gz_cWin,.ctl)')]
    .filter(b => /sticky|fixed/.test(getComputedStyle(b).position) && b.getClientRects().length && !b.contains(e) && !e.contains(b)).map(b => b.getBoundingClientRect());
  return Math.round(Math.max(0, ...bars.filter(b => b.top <= r.top + 1 && b.left < r.right && b.right > r.left).map(b => b.bottom - r.top)));
}"""
IN_VIEW = """id => { const s = (%s)(id); return s && s.top >= -120 && s.top <= innerHeight * .75 ? s : null; }""" % STATE


def plan():
    """oldal -> [(cím, elem, friss-e, név)]"""
    parts = bp.bodies()
    deep, jobs = bp.deep(parts), {}
    fresh = {}
    for x in LIST:
        m = re.fullmatch(r"([\w-]+\.html)(\?[^#]*)?#([\w-]+)", x["cim"] or "")
        if m:
            fresh.setdefault(x["cim"], (m[1], m[3], x["id"]))
    for address, (name, target, label) in fresh.items():
        jobs.setdefault(name, []).append((address, target, True, label))
    for name, ids in deep.items():
        for src, _, own in bp.boxes(parts[name]):
            for i in own:
                if ids.get(i) == src and name + "#" + i not in fresh and i not in NOT_FIGURE and card(src, i):
                    jobs.setdefault(name, []).append((name + "#" + i, i, False, "ábra"))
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
        for address, target, fresh, label in jobs:
            path, _, anchor = address.partition("#")
            url = base + "/" + path + ("&" if "?" in path else "?") + "demo#" + anchor
            if fresh or page.url == "about:blank":
                page.goto("about:blank")
                page.goto(url, wait_until="domcontentloaded")
            else:
                page.evaluate("h => { location.hash = ''; location.hash = h; }", anchor)
            seen = STATE if "modul=1" in path else IN_VIEW                   # a ma rejtett rajzok (RJ) csak a modul önálló lapján vannak: ott elég, hogy látszanak
            try:
                page.wait_for_function(seen, arg=target, timeout=15000 if fresh else 8000)
                page.wait_for_timeout(250 if fresh else 60)
                got = page.evaluate(seen, target)
                if not got:                                                  # közben még nőtt fölötte a lap: a jump() a helyén tartja, várjuk ki
                    got = page.wait_for_function(seen, arg=target, timeout=6000).json_value()
                out.append((True, address, label, got["top"]))
                if "modul=1" not in path:
                    under = page.evaluate(CLEAR, target)
                    if under > 4:                                            # a sima görgetés vagy a fölötte növő lap még mozgathatja
                        page.wait_for_timeout(1500)
                        under = page.evaluate(CLEAR, target)
                    out.append((under <= 4, address, "a cél tetejét nem takarja tapadó sáv", under))
            except Late:
                state = page.evaluate("id => { const e = document.getElementById(id); return e ? [Math.round(e.getBoundingClientRect().top), e.getClientRects().length, (e.innerText || '').slice(0, 60)] : 'nincs ilyen elem'; }", target)
                out.append((False, address, label, state))
        # egy azonosító egyszer: a teljesen felépült lapon (a modulok saját kereteinek neve közös, ezeket a szkriptjük a modulon belül keresi)
        twice = page.evaluate("own => { const n = {}; document.querySelectorAll('main [id]').forEach(e => { if (e.id && !e.closest('svg')) n[e.id] = (n[e.id] || 0) + 1; }); return Object.keys(n).filter(i => n[i] > 1 && own.indexOf(i) < 0); }", sorted(bp.MODULE_OWN))
        out.append((not twice, name, "egyedi azonosítók", twice))
        out.append((page.locator("main [role=tab]").count() == 0, name, "nincs fül", None))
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
                got = page.wait_for_function(IN_VIEW, arg=anchor, timeout=20000).json_value()
                out.append((got["page"] == page_name, address, "régi modulcím", got))
            except Late:
                out.append((False, address, "régi modulcím", page.url))
            page.close()
        browser.close()
    return out


def moved(args):
    """Az elköltözött tételek régi címe és a megszűnt fülek címe is odavisz, ahol a tartalom ma van (magyarul és angolul, telefonon is)."""
    base, jobs = args
    out = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for n, (address, want) in enumerate(jobs):
            folder, width = (("", 1440), ("en/", 390))[n % 2]
            page = browser.new_page(viewport={"width": width, "height": 844}, reduced_motion="reduce")
            path, anchor = address.split("#")
            where, target = want.split("#")
            page.goto("%s/%s%s?demo#%s" % (base, folder, path, anchor), wait_until="domcontentloaded")
            try:
                got = page.wait_for_function(IN_VIEW, arg=target, timeout=20000).json_value()
                out.append((got["page"] == where and "demo" in page.url and (not folder or "/en/" in page.url), folder + address, "elköltözött: " + want, page.url))
            except Late:
                out.append((False, folder + address, "elköltözött: " + want, page.url))
            page.close()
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
            old = sorted({(a, x["cim"]) for x in LIST for a in ([x["regi"]] if isinstance(x.get("regi"), str) else x.get("regi", []))} | {(page + "#" + a, to) for page, tabs in OLD_TABS.items() for a, to in tabs.items()})
            runs += [pool.submit(old_modules, base)] + [pool.submit(moved, (base, old[i::4])) for i in range(4)]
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
