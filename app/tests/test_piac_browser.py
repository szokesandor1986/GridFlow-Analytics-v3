"""Piac, Magyar piac és Magyar stabilitás oldal (E12, E44) valódi böngészőben, demó adattal: a docs/39 ellenőrző lista minden sora, a modulon belüli fülek, árnaptár,
régi hivatkozások, elrendezés.  Futtatás:  python -I tests/test_piac_browser.py   (kb. egy perc, négy szálon)"""
import json
import re
import sys
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fules_oldal import PANELS, ROOT, functions, layout, run  # noqa: E402

DOC = "39-piac-stabilitas-ellenorzolista.md"
PIAC, HU, STAB = ("piac.html", ("#pmMap svg",)), ("magyar-piac.html", ("#hatarok #mapWrap svg",)), ("stabilitas.html", ("#forgotomeg #tourHost .tr",))
LIMIT = 8                                       # képernyő, 1440×900-on (34-europai-koncepcio.md)


def load_modules(page):
    """A modulok a képernyő közelébe érve töltődnek; a paneljeik ekkor jönnek létre."""
    for mod in page.evaluate("[...document.querySelectorAll('.pg-tabs[data-for]')].map(e=>e.dataset.for)"):
        page.locator("#" + mod).scroll_into_view_if_needed()
        page.wait_for_selector(f"#{mod}>.mod-pane svg", state="attached", timeout=20000)


def market_tabs(c):
    """Piac és hálózat: csak Európa (E44). Egy fülsor, minden fül adattal, magyar viszonyítás nélkül."""
    page = c.page()
    load_modules(page)
    c.ok(not any(part in u for u in page.loaded for part in ("/hatarok.html", "/demo-outlook.json")), "az európai oldal nem tölti le a magyar határ- és tartalékadatot")
    state = page.evaluate(PANELS)
    c.ok(len(state) == 1 and all(s["one"] and s["stop"] and s["named"] for s in state), f"Piac: egy fülsor, egy nyitott fül, a panelek nevet kapnak ({state})")
    # az ábrák a rejtett panelen is teljes szélességben készülnek el, ezért a megnyitás azonnali
    page.wait_for_selector("#zAvg svg", state="attached")
    size = page.evaluate("()=>[document.querySelector('#zAvg svg').viewBox.baseVal.width,document.querySelector('#zAvg').clientWidth,document.querySelector('#piacEu').clientWidth]")
    c.ok(abs(size[0] - size[1]) < 2 and size[1] > 900, f"a rejtett fül ábrája teljes szélességben készül ({size})")
    hidden = page.evaluate("()=>{const p=document.querySelector('#pEuCmp'),r=p.getBoundingClientRect();return [r.right<=0,getComputedStyle(p).visibility,document.documentElement.scrollWidth<=innerWidth]}")
    c.ok(hidden == [True, "hidden", True], f"a rejtett panel nem látszik, a felolvasó sem látja, és nem tolja szét az oldalt ({hidden})")
    page.locator("#tEuFlow").focus()
    page.keyboard.press("Tab")
    c.ok(page.evaluate("!document.activeElement.closest('.mod-pane[hidden]')"), "a Tab billentyű nem lép rejtett panelbe")
    page.locator("#tEuCmp").click()
    c.ok(not page.locator("#zSame").is_visible() and page.locator("#zNeg").is_visible(), "a magyar zónával való összevetés nem itt van, a negatív árak igen")
    page.evaluate("GFI18n.set('en')")
    page.wait_for_timeout(400)
    left = page.evaluate("[...document.querySelectorAll('.pg-tabs [role=tab]')].map(b=>b.textContent).filter(t=>/[áéíóöőúüű]/i.test(t))")
    c.ok(not left and page.locator("#tEuCmp").inner_text() == "Price comparison", f"a fülek angolul is olvashatók ({left})")


def hungarian_tabs(c):
    """Magyar piac és határok: minden, ami a Piac oldalon magyar volt; a rejtett fül adata nem töltődik előre."""
    page = c.page()
    c.ok(not any("/demo-outlook.json" in u for u in page.loaded), "a rejtett fül adata nem töltődik előre")
    load_modules(page)
    state = page.evaluate(PANELS)
    c.ok(len(state) == 2 and all(s["one"] and s["stop"] and s["named"] for s in state), f"Magyar piac: két fülsor, mindkettőben egy nyitott fül, a panelek nevet kapnak ({state})")
    # a közös időszakválasztó átköltözik a nyitott fülre, és megtartja a választást
    page.locator("#tHuCmp").click()
    page.locator("#pHuCmp #cWin").get_by_role("button", name="2 év").click()
    c.ok(page.locator('#pHuCmp #zoneChips [aria-pressed="true"], #pHuCmp .chip[aria-pressed="true"]').count() >= 2 and page.locator("#zSame").is_visible(), "az összevetés a magyar zónához képest készül")
    page.locator("#tEuGen").click()
    c.ok(page.locator("#magyar-evek #cWin").count() == 1 and page.locator('#pEuGen #cWin [aria-pressed="true"]').inner_text() == "2 év", "az időszakválasztó a nyitott fülön van, a választás megmarad")
    c.ok(page.evaluate("[...document.querySelector('#pEuGen').children].map(e=>e.id).indexOf('cWin')") in (0, 1), "az időszakválasztó a fül tetején áll")
    page.locator("#tEuYear").click()
    c.ok(page.locator("#pEuYear #cWin").is_visible() and page.locator("#cImp").is_visible() and not page.locator("#cMix").is_visible(), "a következő fülre is átjön")
    page.locator("#tPrMap").click()
    page.wait_for_selector("#prHuHost #pmSel h3")
    c.ok(page.locator("#prHuHost #pmSel h3").inner_text() == "Magyarország" and page.locator('#prHuHost [data-t="delta"]').is_visible(), "az ártérkép a magyar árral nyílik, a magyar ártól való eltérés választható")
    page.evaluate("GFI18n.set('en')")
    page.wait_for_timeout(400)
    left = page.evaluate("[...document.querySelectorAll('.pg-tabs [role=tab]')].map(b=>b.textContent).filter(t=>/[áéíóöőúüű]/i.test(t))")
    c.ok(not left, f"a fülek angolul is olvashatók ({left})")


def calendar(c):
    """Az árnaptár számai a demó adatból, a kóddal független számolással; hiányos nap nem kap átlagot."""
    prices = json.loads((ROOT / "demo-data.json").read_text(encoding="utf-8"))["prices"]
    zone, hours = ZoneInfo("Europe/Budapest"), {}
    for ts, v in zip(prices["ts"], prices["zones"]["HU"]):
        at = datetime.fromisoformat(ts.replace("Z", "+00:00")).astimezone(zone)
        if v is not None:
            hours.setdefault(at.date(), {}).setdefault((at.hour, at.utcoffset()), []).append(v)
    midnight = lambda d: datetime(d.year, d.month, d.day, tzinfo=zone).timestamp()
    full = {d: h for d, h in hours.items() if len(h) == round((midnight(d + timedelta(1)) - midnight(d)) / 3600)}   # óraátállításkor 23 vagy 25 óra
    c.ok(len(full) >= 7, f"a demó adatban van egy hétnyi teljes nap ({len(full)})")
    page = c.page()
    page.locator("#tPrCal").click()
    page.wait_for_selector("#gfPriceCal .gfcal-grid li:not(.gfcal-pad)")
    cells = page.evaluate("[...document.querySelectorAll('#gfPriceCal .gfcal-grid li:not(.gfcal-pad)')].map(e=>[e.title,e.className])")
    shown = [t for t, _ in cells if "€/MWh" in t]
    c.ok(len(shown) == len(full) and len(cells) >= len(full), f"minden teljes napnak van átlaga, másnak nincs ({len(shown)}/{len(full)} a {len(cells)} napból)")
    day = sorted(full)[3]
    mean = sum(sum(v) / len(v) for v in full[day].values()) / len(full[day])
    text = next((t for t in shown if re.search(rf"\b{day.day}\.", t.split("·")[0])), "")
    got = re.search(r"(-?[\d,]+) €/MWh", text.replace("−", "-"))
    c.ok(got and abs(float(got.group(1).replace(",", ".")) - mean) <= 0.51, f"a napi átlag egyezik az adattal ({day}: {mean:.2f}, a naptárban: {text})")
    c.ok(all("hiányos nap" in t for t, k in cells if "gfcal-nd" in k), "a hiányos nap jelölve van, szám nélkül")
    page.evaluate("GFI18n.set('en')")
    page.wait_for_timeout(300)
    c.ok(page.locator("#gfPriceCal h3").inner_text() == "Price calendar", "az árnaptár angolul is szól")


def missing(c):
    """Hiányzó adatnál a fül megmondja, hogy nincs adat; nem marad üres, és nem mutat nullát."""
    page = c.page()
    page.route("**/demo-outlook.json*", lambda r: r.abort())
    page.locator("#tPrOut").click()
    page.wait_for_selector("#gfOutlook .nodata", timeout=15000)
    c.ok("nem érhető el" in page.locator("#gfOutlook").inner_text(), "előretekintés adat nélkül: a fül kimondja, hogy nincs adat")


def settle(page, sel, low, high):
    """Megvárja, amíg a sima görgetés odaér és megáll (legfeljebb 10 s); lassú gépen a rögzített várakozás kevés volt. A helyet utána a hívó ellenőrzi."""
    last, same = None, 0
    for _ in range(100):
        top = page.evaluate("s=>Math.round(document.querySelector(s).getBoundingClientRect().top)", sel)
        last, same = top, (same + 1 if top == last and low <= top <= high else 0)
        if same >= 4:
            return
        page.wait_for_timeout(100)


def stability_tabs(c):
    page = c.page()
    load_modules(page)
    state = page.evaluate(PANELS)
    c.ok(len(state) == 2 and all(s["one"] and s["stop"] and s["named"] for s in state), f"Stabilitás: két fülsor, mindkettőben egy nyitott fül ({state})")
    page.locator("#tInRes").click()
    page.locator("#cSupport [data-tour-step]").nth(1).click()
    settle(page, "#cTour", -60, 400)
    top = page.evaluate("document.querySelector('#cTour').getBoundingClientRect().top")
    c.ok(page.locator("#pInTour").is_visible() and page.locator("#tourHost .tr-kick").inner_text().startswith("5 / 8") and -60 <= top <= 400, f"a technológia-kártya gombja megnyitja a vezetett bemutató fülét ({top:.0f})")
    before = page.locator("#forgotomeg #cNow").inner_text()
    page.locator("#dpChips button").first.click()
    page.wait_for_timeout(300)
    page.locator("#tInNow").click()
    c.ok(page.locator("#forgotomeg #cNow").is_visible() and page.locator("#forgotomeg #cNow").inner_text() != before, "a közös beállítás a fülek fölött marad, és hat a számokra")
    c.ok(page.locator("#kiegyenlites details.mod-fold").count() == 0 and page.locator("#kiegyenlites #st_cNow").is_visible(), "a Stresszradar nyitva van, nem egy zárt lenyílóban")
    page.locator("#kiegyenlites #st_cNow button, #kiegyenlites #st_cNow [role=button]").nth(2).click()
    c.ok(page.locator("#kiegyenlites #cDet").is_visible(), "a választott mutató idősora ugyanazon a fülön látszik")


def links(cases):
    """A régi hivatkozások a rejtett fülbe is odatalálnak."""
    def fn(c):
        for start, target, tab in cases:
            page = c.page(name=start.split("#")[0], suffix="#" + start.split("#")[1] if "#" in start else "")
            page.wait_for_selector(target, state="attached", timeout=20000)
            page.wait_for_timeout(1800)
            got = page.evaluate("([t,b])=>[location.pathname.split('/').pop(),Math.round(document.querySelector(t).getBoundingClientRect().top),!b||document.getElementById(b).getAttribute('aria-selected')==='true']", [target, tab])
            c.ok(-60 <= got[1] <= 500 and got[2], f"{start}: a hivatkozás a helyére visz ({got})")
            page.context.close()
    return fn


OLD_HU = (("piac.html#gfPriceCal", "#gfPriceCal", "tPrCal"), ("piac.html#gfOutlook", "#gfOutlook", "tPrOut"), ("hatarok.html", "#hatarok", "tPrFlow"), ("piac.html#magyar-nap", "#magyar-nap", None))
OLD_REST = (("index.html#terkepek", "#piac", None), ("piac.html#prHost", "#prHost", None), ("europa.html", "#europa", "tEuFlow"), ("forgotomeg.html", "#forgotomeg", "tInTour"), ("stresszradar.html", "#kiegyenlites", "tStNow"))
run([PIAC + (functions(DOC, ("Európai árak", "Európa")),), HU + (functions(DOC, ("Magyar piac és határok",)),), HU + (functions(DOC, ("Magyarország az évek alatt",)),), STAB + (functions(DOC, ("Forgó tömeg",)),), STAB + (functions(DOC, ("Kiegyenlítő energia",)),),
     PIAC + (market_tabs,), HU + (hungarian_tabs,), HU + (calendar,), HU + (missing,), STAB + (stability_tabs,), ("piac.html", (), links(OLD_HU)), ("piac.html", (), links(OLD_REST))]
    + [(name, ready, layout(w, h, theme, LIMIT)) for name, ready in (PIAC, HU, STAB) for w, h, theme in ((1440, 900, "dark"), (820, 1180, "light"), (390, 844, "dark"), (320, 700, "light"))])
