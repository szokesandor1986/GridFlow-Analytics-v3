"""Árak, határok, évek és stabilitás oldalai (E12, E44, E54) valódi böngészőben, demó adattal: a docs/39 ellenőrző lista minden sora a maga oldalán, a közös vezérlők, árnaptár,
régi hivatkozások, elrendezés.  Futtatás:  python -I tests/test_piac_browser.py   (kb. egy perc, négy szálon)"""
import json
import re
import sys
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ellenorzo_lista import ROOT, layout, run, walk  # noqa: E402

DOC = "39-piac-stabilitas-ellenorzolista.md"
PIAC, HU, STAB = ("piac.html", ("#pmMap svg",)), ("magyar-piac.html", ("#prHuHost svg",)), ("stabilitas.html", ("#forgotomeg #tourHost .tr",))
EVEK, STRESS = ("magyar-evek.html", ("#magyar-evek svg",)), ("kiegyenlites.html", ("#kiegyenlites svg",))


def market(c):
    """Európai árak: csak Európa (E44), minden ábra nyitva, magyar viszonyítás nélkül."""
    page = c.page()
    page.locator("#europa").scroll_into_view_if_needed()
    page.wait_for_selector("#zAvg svg", state="attached", timeout=20000)
    c.ok(not any(part in u for u in page.loaded for part in ("/hatarok.html", "/demo-outlook.json")), "az európai oldal nem tölti le a magyar határ- és tartalékadatot")
    size = page.evaluate("()=>[document.querySelector('#zAvg svg').viewBox.baseVal.width,document.querySelector('#zAvg').clientWidth]")
    c.ok(abs(size[0] - size[1]) < 2 and size[1] > 900, f"az árösszevetés ábrája teljes szélességben készül ({size})")
    c.ok(not page.locator("#zSame").is_visible() and page.locator("#zNeg").is_visible(), "a magyar zónával való összevetés nem itt van, a negatív árak igen")
    order = "['cFmap','cEu','cMap','cZone'].map(i=>Math.round(document.getElementById(i).getBoundingClientRect().top+scrollY))"
    for _ in range(40):                                                     # a modul kártyái betöltés után állnak a helyükre (data-sorted): a kész sorrendet mérjük
        tops = page.evaluate(order)
        if tops == sorted(tops):
            break
        page.wait_for_timeout(250)
    c.ok(tops == sorted(tops), f"a kártyák az oldal rendjében állnak: áramlás, árak, térkép, összevetés ({tops})")


def falsezero(c):
    """Hamis nulla (E66, E67): ha a forrás 0 MW német szelet közöl, és az előrejelzés is hiányzik, a térképen Németországnak nincs termelése és CO₂-értéke, és a jegyzet kimondja."""
    data = json.loads((ROOT / "demo-countries.json").read_text(encoding="utf-8"))
    labels, note = "e=>e.map(x=>x.textContent)", lambda p: p.inner_text("#mapNote")
    for broken in (False, True):
        page = c.page()
        if broken:
            z = data["zones"]["DE_LU"]
            z["generation"]["wind"], z["solar_wind_forecast"] = [0] * len(data["hourly_ts"]), None
            page.route("**/demo-countries.json*", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps(data)))
            page.reload(wait_until="load")
        page.wait_for_selector("#cMap svg text", state="attached", timeout=20000)
        for name in ("CO₂-intenzitás", "Termelés"):
            page.locator("#cMap").get_by_role("button", name=name, exact=True).click()
            page.wait_for_timeout(300)
            text = page.eval_on_selector_all("#cMap svg text", labels)
            value, said = text[text.index("DE") - 1], "Nincs érték: Németország" in note(page)
            c.ok((value == "–") == broken and said == broken, f"{name}: Németország értéke {value}, {'hamis nullával a jegyzet kimondja a hiányt' if broken else 'ép adatnál van érték'}")
        page.locator("#cMap").get_by_role("button", name="Ár", exact=True).click()
        c.ok("Nincs érték" not in note(page), "az ár térképén nincs ilyen jegyzet")


def hungarian(c):
    """Magyar árak: az ártérkép a magyar árhoz mér, alatta a zónaárak idősora."""
    page = c.page()
    page.wait_for_selector("#prHuHost #pmSel h3")
    c.ok(page.locator("#prHuHost #pmSel h3").inner_text() == "Magyarország" and page.locator('#prHuHost [data-t="delta"]').is_visible(), "az ártérkép a magyar árral nyílik, a magyar ártól való eltérés választható")
    page.wait_for_selector("#prHuHost .mk-rank li")
    near = page.eval_on_selector_all("#prHuHost .mk-rank li", "e=>e.map(x=>x.textContent)")
    c.ok(3 <= len(near) <= 8 and any("Magyarország" in x for x in near) and not any("Németország" in x or "Franciaország" in x for x in near), f"a rangsor Magyarországé és a szomszédoké ({len(near)} sor)")
    c.ok(page.locator("#prHuHost .mk-all a").get_attribute("href").startswith("piac.html"), "az összes árzóna az európai oldalon, hivatkozással")
    page.locator("#cHuPrice").scroll_into_view_if_needed()
    page.wait_for_selector("#cHuPrice svg path", state="attached", timeout=20000)
    before = page.locator("#cHuPrice svg").first.inner_html()
    page.locator("#cHuPrice").get_by_role("button", name="7 nap").click()
    page.wait_for_timeout(400)
    c.ok(page.locator("#cHuPrice svg").first.inner_html() != before, "a zónaárak idősora hosszabb időszakra is átáll")
    compare(c, page)


def compare(c, page):
    """A magyar ár a többi zónához mérve (E62): a csempék és a táblázat számai a demó adatból, a kóddal független számolással; hiányzó ár helyén gondolatjel."""
    data = json.loads((ROOT / "demo-europe.json").read_text(encoding="utf-8"))
    at = lambda s: datetime.fromisoformat(s.replace("Z", "+00:00"))
    now = at(json.loads((ROOT / "demo-data.json").read_text(encoding="utf-8"))["generated_utc"])
    k = next(i for i, t in enumerate(data["ts"]) if at(t) <= now < at(t) + timedelta(hours=1))
    zones, number = data["zones"], lambda s: float(s.replace("\u2212", "-").replace("\u00a0", "").replace(",", "."))
    hu, others = zones["HU"][k], {z: v[k] for z, v in zones.items() if z != "HU" and v[k] is not None}
    page.wait_for_selector("#cHuDiff .hd-tile b", timeout=20000)
    shown = page.eval_on_selector_all("#cHuDiff .hd-tile b", "l => l.map(e => e.firstChild.textContent.trim())")
    want = [hu, sum(zones["HU"][k - 23:k + 1]) / 24, hu - zones["DE_LU"][k], sum(abs(v - hu) < .01 for v in others.values())]
    c.ok(len(shown) == 4 and all(abs(number(s) - w) <= .051 for s, w in zip(shown, want)), f"a négy csempe a demó adatból számolt érték ({shown})")
    c.ok(page.locator("#hdTiles").is_visible() and f"/ {len(others)}" in page.locator("#hdTiles").inner_text(), "a csempék kattintás nélkül látszanak, a zónák száma csak az árat közlőké")
    page.locator("#hdSum").click()
    rows = page.eval_on_selector_all("#hdTable tbody tr", "l => l.map(r => [...r.cells].slice(0, 3).map(d => d.textContent.trim()))")
    bad = [r for r in rows if (r[1] == "–") != (r[2] == "–") and r[0] != "Magyarország" or r[1] != "–" and r[2] != "–" and abs(number(r[1]) - number(r[2]) - hu) > .11]
    c.ok(len(rows) == len(zones) and not bad and sum(r[1] == "–" for r in rows) == len(zones) - len(others) - 1, f"a táblázat minden zónát mutat, a különbség a magyar ártól; hiányzó ár gondolatjel, nem nulla ({len(rows)} sor, hibás: {bad})")


def years(c):
    """Magyar évek: egy közös időszakválasztó van, és minden ábrára hat."""
    page = c.page()
    page.locator("#magyar-evek #cWin").get_by_role("button", name="2 év").click()
    page.wait_for_timeout(500)
    c.ok(page.locator("#magyar-evek #cWin").count() == 1 and page.locator('#magyar-evek #cWin [aria-pressed="true"]').inner_text() == "2 év", "egy időszakválasztó van, a választás látszik rajta")
    c.ok(all(page.locator(i).is_visible() for i in ("#zSame", "#cImp", "#cMix", "#cYear")) and not page.locator("#zAvg").is_visible(), "az azonos árú órák, a határok, a termelés és az éves összefoglaló egyszerre látszik")
    page.locator("#magyar-evek #cWin").get_by_role("button", name="Mind").click()
    hist = json.loads((ROOT / "demo-history.json").read_text(encoding="utf-8"))["months"]
    first = next(m for m in sorted(hist) if (hist[m].get("zones") or hist[m].get("z") or {}).get("HU"))
    zone = (hist[first].get("zones") or hist[first].get("z"))["HU"]
    page.locator("#cHuYears").scroll_into_view_if_needed()
    page.wait_for_selector("#hyNeg svg path, #hyNeg svg rect", state="attached", timeout=20000)
    table = page.locator("#hyAvg + details")
    table.locator("summary").click()
    table.locator("tbody tr").first.locator("th,td").nth(1).wait_for(timeout=20000)      # a táblázat a lenyitás után töltődik ki
    cells = [x.strip() for x in table.locator("tbody tr").first.locator("th,td").all_inner_texts()]
    c.ok(page.locator("#hyLegend").inner_text().startswith("Magyarország") and abs(float(cells[1].replace(",", ".")) - zone["avg"]) < .06, f"a magyar havi átlagár kattintás nélkül látszik, az értéke a havi fájlé ({cells[:2]}, {first}: {zone['avg']})")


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
    page.locator("#gfPriceCal").scroll_into_view_if_needed()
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
    """Hiányzó adatnál a doboz megmondja, hogy nincs adat; nem marad üres, és nem mutat nullát."""
    page = c.page()
    page.route("**/demo-outlook.json*", lambda r: r.abort())
    page.reload(wait_until="load")
    host = "#gfReserves" if c.name.startswith("kiegyenlites") else "#gfOutlook"
    page.locator(host).scroll_into_view_if_needed()
    page.wait_for_selector(host + " .nodata", timeout=15000)
    c.ok("nem érhető el" in page.locator(host).inner_text(), f"adat nélkül a doboz kimondja, hogy nincs adat ({host})")


def settle(page, sel, low, high):
    """Megvárja, amíg a sima görgetés odaér és megáll (legfeljebb 10 s); lassú gépen a rögzített várakozás kevés volt. A helyet utána a hívó ellenőrzi."""
    last, same = None, 0
    for _ in range(100):
        top = page.evaluate("s=>Math.round(document.querySelector(s).getBoundingClientRect().top)", sel)
        last, same = top, (same + 1 if top == last and low <= top <= high else 0)
        if same >= 4:
            return
        page.wait_for_timeout(100)


def stability(c):
    page = c.page()
    page.locator("#cSupport").scroll_into_view_if_needed()
    page.locator("#cSupport [data-tour-step]").nth(1).click()
    settle(page, "#cTour", -60, 400)
    top = page.evaluate("document.querySelector('#cTour').getBoundingClientRect().top")
    c.ok(page.locator("#tourHost .tr-kick").inner_text().startswith("5 / 8") and -60 <= top <= 400, f"a technológia-kártya gombja a vezetett bemutató megfelelő lépéséhez visz ({top:.0f})")
    before = page.locator("#forgotomeg #cNow").inner_text()
    page.locator("#dpChips button").first.click()
    page.wait_for_timeout(300)
    c.ok(page.locator("#forgotomeg #cNow").is_visible() and page.locator("#forgotomeg #cNow").inner_text() != before, "a közös beállítás az ábrák fölött van, és hat a számokra")


def stress(c):
    page = c.page()
    page.locator("#kiegyenlites #st_cNow button, #kiegyenlites #st_cNow [role=button]").nth(2).click()
    c.ok(page.locator("#kiegyenlites #cDet").is_visible() and page.locator("#kiegyenlites details.mod-fold").count() == 0, "a Stresszradar nyitva van, a választott mutató idősora alatta látszik")


def links(cases):
    """A régi hivatkozások, a volt fülek címei is, a tartalom mai helyére visznek."""
    def fn(c):
        for start, where, target in cases:
            page = c.page(name=start.split("#")[0], suffix="#" + start.split("#")[1] if "#" in start else "")
            try:
                page.wait_for_function("([p,t])=>{const e=document.querySelector(t),y=e&&e.getClientRects().length?e.getBoundingClientRect().top:-999;return location.pathname.endsWith('/'+p)&&y>=-60&&y<=500}", arg=[where, target], timeout=12000)
                c.ok("demo" in page.url, f"{start}: a hivatkozás a helyére visz ({where}{target})")
            except Exception:                   # noqa: BLE001 – a hiányzó cél bukás, a többi hivatkozást attól még megnézzük
                c.ok(False, f"{start}: a hivatkozás a helyére visz ({where}{target}; itt áll: {page.url})")
            page.context.close()
    return fn


OLD = (("piac.html#gfPriceCal", "magyar-piac.html", "#gfPriceCal"), ("piac.html#gfOutlook", "magyar-piac.html", "#gfOutlook"), ("hatarok.html", "magyar-halozat.html", "#hatarok"), ("piac.html#magyar-nap", "magyarorszag.html", "#nowMotion"),
       ("magyar-piac.html#pEuGen", "magyar-evek.html", "#cMix"), ("magyar-piac.html#pHuDuck", "magyar-evek.html", "#cDuck"), ("magyar-piac.html#hatarok", "magyar-halozat.html", "#hatarok"), ("index.html#terkepek", "piac.html", "#piac"),
       ("piac.html#pEuCmp", "piac.html", "#cZone"), ("europa.html", "piac.html", "#europa"), ("forgotomeg.html", "stabilitas.html", "#forgotomeg"), ("stabilitas.html#pInZone", "stabilitas.html", "#cZones"),
       ("stresszradar.html", "kiegyenlites.html", "#kiegyenlites"), ("stabilitas.html#pStHr", "kiegyenlites.html", "#cHr"))
run(walk(DOC) + [PIAC + (market,), PIAC + (falsezero,), HU + (hungarian,), HU + (calendar,), HU + (missing,), STRESS + (missing,), EVEK + (years,), STAB + (stability,), STRESS + (stress,), ("piac.html", (), links(OLD[::2])), ("piac.html", (), links(OLD[1::2]))]
    + [(name, ready, layout(w, h, theme)) for name, ready in (PIAC, HU, STAB, EVEK, STRESS) for w, h, theme in ((1440, 900, "dark"), (820, 1180, "light"), (390, 844, "dark"), (320, 700, "light"))])
