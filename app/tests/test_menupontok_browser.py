"""Minden menüpont a megfelelő szakaszhoz visz, magyarul és angolul (E53): a főmenü, a panelek, az alsó sor, a témasáv, a területváltó és a Magyarország-lista minden hivatkozására rákattint.
  - a cél látszik, a képernyő felső részén van, és nem üres; az oldal és a nyelv jó, a demó jelző megmarad,
  - a kiválasztott nézet is megnyílik (eromuvek.html?nezet=kep, technologia.html?t=ccgt),
  - magyarul asztali, angolul telefonos méretben, a menüt a látogató módján megnyitva.
Futtatás:  python -I tests/test_menupontok_browser.py   (Playwright nélkül kihagyja magát; négy folyamatban, kb. 1 perc)"""
import concurrent.futures
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(os.path.dirname(HERE), "scripts")]
from test_menu_browser import serve                                          # noqa: E402  (Playwright nélkül itt lép ki)
from playwright.sync_api import Error, TimeoutError as Late, sync_playwright  # noqa: E402
from test_funkciok_browser import IN_VIEW                                    # noqa: E402
import build_pages as bp                                                     # noqa: E402
import fomenu                                                                # noqa: E402

# lekérdezéssel nyíló nézet: mit kell látni
VIEW = {"nezet": "document.querySelector('#villamos [aria-pressed=\"true\"], #villamos [aria-selected=\"true\"]') !== null && location.search.includes('%s')",
        "t": "document.querySelector('#tcNav [aria-pressed=true]').dataset.tech === '%s'"}


def jobs():
    """[(honnan, hol, téma, hivatkozás)]: hol = a panel, az alsó sor, a témasáv vagy a magyar lista"""
    out = []
    for t in fomenu.TOPICS:
        codes = [c for _, cs in t["cols"] + ([t["wide"]] if t.get("wide") else []) + [(None, t["related"])] for c in cs.split()]
        out += [("adatok.html", "panel", t["id"], fomenu.ITEMS[c]["href"]) for c in codes]
        out += [(fomenu.ITEMS[t["first"]]["href"], "sáv", t["id"], fomenu.ITEMS[c]["href"]) for c in t["strip"].split() if c != t["first"]]
    out += [("piac.html", "alsó sor", "piac", fomenu.ITEMS[c]["href"]) for c in fomenu.FOOT]
    out += [("magyarorszag.html", "magyar lista", "rendszerkep", fomenu.ITEMS[c]["href"]) for c in fomenu.HUNGARY]
    for a, b in fomenu.PAIRS:
        a, b = fomenu.ITEMS[a]["href"], fomenu.ITEMS[b]["href"]
        out += [(a, "területváltó", "", b), (b, "területváltó", "", a)]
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
        for start, where, topic, href in todo:
            label = "%s: %s, %s → %s" % (lang, where, topic or start, href)
            path, _, anchor = href.partition("#")
            path, _, query = path.partition("?")
            try:
                page.goto("about:blank")
                page.goto(base + ("/en/" if phone else "/") + start + "?demo", wait_until="domcontentloaded")
                page.wait_for_function("document.querySelector('header.site a.mt') && window.GF && GF.wireMenu && document.querySelector('.mm-tools')", timeout=15000)
                if where in ("panel", "alsó sor"):
                    if phone:
                        page.locator("header.site .menu-toggle").click()
                    if where == "panel" or not phone:
                        page.locator('a.mt[aria-controls="gf-sub-%s"]' % topic).click()
                    box = "#gf-sub-" + topic if where == "panel" else ".mm-foot"
                else:
                    box = {"sáv": ".tp-nav", "területváltó": ".tp-area", "magyar lista": "#magyar-oldalak"}[where]
                key = re.sub(r"[?&]demo\b", "", href)
                index = page.locator(box + " a").evaluate_all("(l, k) => l.findIndex(a => { const u = new URL(a.href); u.searchParams.delete('demo'); return u.pathname.split('/').pop() + u.search + u.hash === k; })", key)
                if index < 0:
                    out.append((False, label, "nincs ilyen pont itt"))
                    continue
                page.locator(box + " a").nth(index).click(timeout=5000)
                page.wait_for_url(lambda u: u.split("#")[0].split("?")[0].endswith(("/en/" if phone else "/") + path) and u.partition("#")[2] == anchor, timeout=15000)
                if anchor:
                    page.wait_for_function(IN_VIEW, arg=[anchor, None], timeout=20000)
                    page.wait_for_timeout(300)
                    page.wait_for_function(IN_VIEW, arg=[anchor, None], timeout=8000)
                else:
                    page.wait_for_function("scrollY < 5 && document.querySelector('main h1') && document.querySelector('main h1').getClientRects().length", timeout=15000)
                for k, v in re.findall(r"([\w-]+)=([\w-]+)", query):
                    page.wait_for_function(VIEW[k] % v, timeout=15000)
                state = page.evaluate("[document.documentElement.lang, /[?&]demo\\b/.test(location.search), !document.querySelector('header.site li.open'), !!document.querySelector('header.site a.mt[aria-current]')]")
                out.append((state == [lang, True, True, path != "adatok.html"], label, state))
            except (Late, Error) as e:
                out.append((False, label, page.url + " – " + str(e).split("\n")[0][:120]))
        out.append((not errors, "%s: nincs oldalhiba" % lang, errors[:3]))
        browser.close()
    return out


def main():
    todo, only, fails, count = jobs(), sys.argv[1:], [], 0
    names = {x["href"] for x in fomenu.ITEMS.values()}
    print("%d hivatkozás, %d cél, két nyelven" % (len(todo), len(names)))
    parts = [(lang, [j for j in todo if not only or any(o in j[3] for o in only)][i::4]) for lang in ("hu", "en") for i in range(4)]
    with serve() as base, concurrent.futures.ProcessPoolExecutor(4) as pool:
        for r in [pool.submit(visit, (base, lang, part)) for lang, part in parts if part]:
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
