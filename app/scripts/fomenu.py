"""A főmenü egyetlen forrása (E53): a hét téma, a menüpontok, a témasáv, a morzsaút és a területjelzés.

A scripts/build_pages.py használja: ebből készül minden oldal fejléce, a témasávja, a JavaScript nélküli menü, és az assets/gf.js MENU szövege,
amelyet az önállóan nyitott modulok és elemzések fejléce kap. A terv: docs/EUROPHASE_NAVIGACIOS_AUDIT.md 5. és 8. fejezete.

Egy pontnak egy elsődleges helye van (a téma oszlopai); máshol csak a „Kapcsolódó” oszlopban szerepelhet. A pontok egy része ma még egy másik
oldal szakaszára mutat: amelyik saját oldalt kap, annak itt csak a címe változik (E54: hálózat, időjárás, aszály, évek, frekvencia, kiegyenlítés, rámpák).
"""
import html
import re

EU, HU = ("Európa", "Europe"), ("Magyarország", "Hungary")
ZONE, STATE, SYNC = ("ajánlattételi zóna", "bidding zone"), ("ország", "country"), ("szinkronterület", "synchronous area")


def item(href, hu, en, area=None, small=True, short=None, ask=None):
    """area: mire érvényes az adat (az oldal tetején is ott áll); small: a menüben is ki kell-e írni; short: rövid név a témasávba; ask: a kérdés, amire válaszol."""
    return dict(href=href, t=(hu, en), area=area, small=small and bool(area), short=short, ask=ask)


ITEMS = {
    # Rendszerkép
    "R1": item("index.html", "Európa most", "Europe now", EU, small=False),
    "R2": item("magyarorszag.html", "Magyarország most", "Hungary now", HU, small=False),
    "R3": item("orszagok.html", "Országok", "Countries", ("ország, ajánlattételi zóna", "country, bidding zone")),
    "R4": item("egynap.html", "Európa egy napja", "A day in Europe", EU, small=False),
    "R6": item("magyar-aszaly.html", "Aszály és talajnedvesség", "Drought and soil moisture", HU, short=("Aszály", "Drought"), ask=("Mennyire száraz a talaj, és mit jelent ez a rendszernek?", "How dry is the soil, and what does it mean for the system?")),
    "R5": item("magyar-idojaras.html", "Időjárás", "Weather", HU, ask=("Mit okoz ma az időjárás a termelésben?", "What does today's weather do to generation?")),
    "EU-15": item("index.html#kulonos", "Mi a különös ma?", "What stands out today?", EU),
    "HU-02": item("magyarorszag.html#nowWatch", "Figyelő: rendkívüli jelenségek", "Watch: unusual events", HU),
    "HU-00": item("magyarorszag.html#magyar-oldalak", "Magyarország minden oldala", "All pages about Hungary"),
    # Erőművek
    "E1": item("eromuvek.html", "Európai erőművek", "European power plants", ("telephely, 100 MW-tól", "by site, from 100 MW")),
    "E1a": item("eromuvek.html?nezet=semarajz#villamos", "Sémarajz", "Schematic"),
    "E1b": item("eromuvek.html?nezet=vezetett#villamos", "Végigvezetett sémarajz", "Guided schematic"),
    "E1c": item("eromuvek.html?nezet=3d#villamos", "3D nézet", "3D view"),
    "E1d": item("eromuvek.html?nezet=villamos#villamos", "Villamos rajz", "Electrical diagram"),
    "E2": item("magyar-eromuvek.html", "Magyar erőművek", "Hungarian power plants", HU, small=False, ask=("Mi termel itthon most, egységenként?", "What is generating in Hungary now, unit by unit?")),
    "E3": item("magyar-eromuvek.html#plant-production", "Termelés és kihasználtság", "Generation and utilisation", HU,
               ask=("Mennyit termelnek az erőművek a beépített teljesítményhez képest?", "How much do the plants generate compared with their capacity?")),
    "E4": item("magyar-halozat.html#kiesesek", "Erőművi kiesések", "Power plant outages", HU, ask=("Mekkora kapacitás hiányzik, és mikor tér vissza?", "How much capacity is out, and when is it back?")),
    # Piac és hálózat
    "P1": item("piac.html", "Európai árak", "European prices", ZONE),
    "P2": item("piac.html#europa", "Európai áramlások és zónák", "European flows and zones", ("országhatár, zóna", "country border, zone")),
    "P3": item("magyar-piac.html", "Magyar árak", "Hungarian prices", ("magyar ajánlattételi zóna", "Hungarian bidding zone"), ask=("Mennyibe kerül itthon a villamos energia, és miért?", "What does electricity cost in Hungary, and why?")),
    "P4": item("magyar-halozat.html", "Magyar hálózat és határok", "Hungarian grid and borders", ("magyar határok", "Hungarian borders"),
               ask=("Merre folyik a villamos energia a határokon, és mi korlátozza a hálózatot?", "Which way does electricity flow across the borders, and what limits the grid?")),
    "MP-11": item("magyar-piac.html#nowPriceClock", "Mikor olcsó?", "When is it cheap?", ("magyar ajánlattételi zóna", "Hungarian bidding zone")),
    # Rendszerstabilitás
    "S1": item("stabilitas.html", "Forgási energia és RoCoF", "Rotational energy and RoCoF", SYNC),
    "S2": item("frekvencia.html", "Frekvencia", "Frequency", ("kontinentális szinkronterület", "Continental synchronous area")),
    "S3": item("kiegyenlites.html", "Kiegyenlítő és szabályozási energia", "Balancing and regulating energy", ("magyar szabályozási zóna", "Hungarian control area"), short=("Kiegyenlítő energia", "Balancing energy"),
               ask=("Mennyibe kerül az egyensúly?", "What does it cost to keep the balance?")),
    "S4": item("rampak.html", "Nettó terhelés és rámpák", "Net load and ramps", HU, ask=("Mekkora ugrást kell követni esténként?", "How steep is the evening ramp?")),
    "S5": item("elemzesek.html#kerdes-tarozo", "Energiatárolás", "Energy storage", ("ország, szivattyús tározók", "country, pumped storage")),
    "ST-01": item("stabilitas.html#cTour", "Egy kiesés lépésről lépésre", "An outage step by step", SYNC),
    "ST-08": item("stabilitas.html#cSupport", "Frekvenciatámogatás", "Frequency support", SYNC),
    "EL-04": item("elemzesek.html#akku", "Mennyit keresne egy akkumulátor?", "How much would a battery earn?", ZONE),
    "HU-16": item("magyarorszag.html#nowBattery", "Csúcscsökkentés akkumulátorral", "Peak shaving with a battery", HU),
    # Földgáz
    "G1": item("gaz.html", "Európai gáztárolók", "European gas storage", ("ország, Európai Unió", "country, European Union")),
    "G2": item("gaz.html#gaz-telek", "Telek egymás mellett", "Winters side by side", ("ország, Európai Unió", "country, European Union")),
    "G3": item("gaz.html#gaz-lng", "LNG", "LNG", STATE),
    "G4": item("gaz.html#gaz-aram", "Gáz és villamos energia", "Gas and electricity", STATE),
    "G5": item("magyar-foldgaz.html", "Magyar földgázrendszer", "Hungarian gas system", HU, small=False, ask=("Honnan jön, hol tároljuk, ki használja?", "Where does it come from, where is it stored, who uses it?")),
    "G6": item("magyar-foldgaz.html#gzRelation", "Időjárás, gáz és villamos energia", "Weather, gas and electricity", HU, ask=("Mit tesz egy hideg nap a gázzal és az erőművekkel?", "What does a cold day do to gas and power plants?")),
    # Elemzések
    "L1": item("elemzesek.html", "Európai elemzések", "European analyses", ("ajánlattételi zóna, ország", "bidding zone, country")),
    "EL-05": item("elemzesek.html#kerdes-tarozo", "Mikor töltenek a szivattyús tározók?", "When do pumped-storage plants fill?"),
    "EL-06": item("elemzesek.html#kerdes-naphullam", "Hogyan vonul végig a napenergia Európán?", "How does solar power cross Europe?"),
    "EL-07": item("elemzesek.html#kerdes-import", "Kinek mekkora az importfüggősége?", "How dependent is each country on imports?"),
    "EL-08": item("elemzesek.html#kerdes-rampa", "Hol a legnagyobb az esti rámpa?", "Where is the evening ramp largest?"),
    "EL-09": item("elemzesek.html#kerdes-arak", "Mennyire mozognak együtt az árak?", "How closely do prices move together?"),
    "EL-10": item("elemzesek.html#kerdes-co2", "Mekkora a termelés CO₂-intenzitása?", "How carbon-intensive is generation?"),
    "EL-11": item("elemzesek.html#kerdes-forgotomeg", "Hol fogy el a legtöbbször a forgó tömeg?", "Where does rotating mass run low?"),
    "L2": item("magyar-elemzesek.html", "Magyar elemzések", "Hungarian analyses", HU, small=False, ask=("Mit mutatnak a magyar adatok?", "What do the Hungarian data show?")),
    "L3": item("magyar-evek.html", "Magyar idősorok 2019 óta", "Hungarian time series since 2019", HU, small=False, short=("Magyar idősorok", "Hungarian time series"),
               ask=("Hogyan alakult át a magyar rendszer?", "How has the Hungarian system changed?")),
    "L4": item("orszagok.html#orszagtabla", "Országok összehasonlítása", "Comparing countries", ZONE),
    "L5": item("adatok.html#adattar", "Historikus adattár", "Historical data archive", ("ország, zóna, szinkronterület", "country, zone, synchronous area")),
    # Tudásbázis
    "T1": item("eromuvek.html#katalogus", "Erőművi technológiák", "Power plant technologies"),
    "T2": item("eromuvek.html#polc-tar", "Tárolási technológiák", "Storage technologies"),
    "T3": item("eromuvek.html#polc-hal", "Hálózati berendezések", "Grid equipment"),
    "T4": item("tudasbazis.html", "Egyensúly és frekvencia", "Balance and frequency", SYNC),
    "T6": item("magyar-eromuvek.html#chpHost", "Kapcsolt termelés kalkulátora", "Combined heat and power calculator"),
    "TE-05": item("technologia.html?t=ccgt", "Kombinált ciklusú gázerőmű", "Combined-cycle gas plant"),
    "TE-31": item("technologia.html?t=syn", "Szinkronkompenzátor és STATCOM", "Synchronous condenser and STATCOM"),
    "TE-32": item("technologia.html?t=inv", "Hálózatképző inverter", "Grid-forming inverter"),
    # Másodlagos: a menü alja és a lábléc
    "A1": item("adatok.html#forrasok", "Adatforrások", "Data sources"),
    "A2": item("adatok.html#modszertan", "Módszertan", "Methodology"),
    "A3": item("adatok.html", "Lefedettség", "Coverage"),
    "A4": item("adatok.html#hivatkozas", "Felhasználási feltételek", "Terms of use"),
    "A5": item("adatok.html#rolunk", "Az EuroPhase-ról", "About EuroPhase"),
}

RELATED = ("Kapcsolódó", "Related")
# A hét téma: név, első oldal (a menüpont ide visz; a panel kiemelt sora), oszlopok, témasáv, kapcsolódó pontok. Az országválasztó a jelölt oszlop aljára kerül (gf.js, countryMenu).
TOPICS = [
    dict(id="rendszerkep", t=("Rendszerkép", "System overview"), first="R1", strip="R1 R2 R3 R4 R5 R6",
         cols=[(EU, "R1 R4 EU-15"), (HU, "R2 R5 R6 HU-02")], related="L4", wide=(("Országonként", "By country"), "R3")),
    dict(id="eromuvek", t=("Erőművek", "Power plants"), first="E1", strip="E1 E2 E3 E4",
         cols=[(EU, "E1"), (("Rajzok minden erőműhöz", "Drawings of every plant"), "E1a E1b E1c E1d"), (HU, "E2 E3 E4")], related="T1 T2"),
    dict(id="piac", t=("Piac és hálózat", "Market and grid"), first="P1", strip="P1 P2 P3 P4", cols=[(EU, "P1 P2"), (HU, "P3 P4 MP-11")], related="S5 L4"),
    dict(id="stabilitas", t=("Rendszerstabilitás", "System stability"), first="S1", strip="S1 S2 S3 S4 S5",
         cols=[(("Most", "Now"), "S1 S2 S3"), (("Rugalmasság", "Flexibility"), "S4 S5"), (("Szimulációk", "Simulations"), "ST-01 ST-08 EL-04 HU-16")], related="TE-31 TE-32 T4 A2"),
    dict(id="foldgaz", t=("Földgáz", "Natural gas"), first="G1", strip="G1 G5 G6", cols=[(EU, "G1 G2 G3 G4"), (HU, "G5 G6")], related="TE-05"),
    dict(id="elemzesek", t=("Elemzések", "Analyses"), first="L1", strip="L1 L2 L3 L4 L5",
         cols=[(EU, "L1 L4 L5"), (("Kérdések Európáról", "Questions about Europe"), "EL-05 EL-06 EL-07 EL-08 EL-09 EL-10 EL-11"), (HU, "L2 L3")], related="A3"),
    dict(id="tudasbazis", t=("Tudásbázis", "Knowledge base"), first="T4", strip="T4 T1 T2 T3 T6",
         cols=[(("Alapok", "Basics"), "T4 T6"), (("Berendezések belülről", "Inside the equipment"), "T1 T2 T3")], related="E1 A2"),
]
FOOT = "HU-00 A1 A2 A3 A4 A5".split()
OTHER = dict(id="adatok", t=("Adatok és módszertan", "Data and methodology"), first="A3", strip="", cols=[], related="")      # nem téma: a másodlagos oldal
# oldal -> (téma, a rá mutató menüpont); a technológiai lapoknak nincs saját pontjuk, a katalógusé van kijelölve
PAGES = {
    "index.html": ("rendszerkep", "R1"), "magyarorszag.html": ("rendszerkep", "R2"), "orszagok.html": ("rendszerkep", "R3"), "egynap.html": ("rendszerkep", "R4"),
    "eromuvek.html": ("eromuvek", "E1"), "magyar-eromuvek.html": ("eromuvek", "E2"), "piac.html": ("piac", "P1"), "magyar-piac.html": ("piac", "P3"),
    "magyar-halozat.html": ("piac", "P4"), "magyar-idojaras.html": ("rendszerkep", "R5"), "magyar-aszaly.html": ("rendszerkep", "R6"), "magyar-evek.html": ("elemzesek", "L3"),
    "stabilitas.html": ("stabilitas", "S1"), "frekvencia.html": ("stabilitas", "S2"), "kiegyenlites.html": ("stabilitas", "S3"), "rampak.html": ("stabilitas", "S4"), "gaz.html": ("foldgaz", "G1"), "magyar-foldgaz.html": ("foldgaz", "G5"),
    "elemzesek.html": ("elemzesek", "L1"), "magyar-elemzesek.html": ("elemzesek", "L2"), "tudasbazis.html": ("tudasbazis", "T4"), "technologia.html": ("tudasbazis", "T1"),
    "adatok.html": ("adatok", "A3"),
}
# Európa / Magyarország váltó: csak ott, ahol a két oldal ugyanarra a kérdésre válaszol
PAIRS = [("R1", "R2"), ("E1", "E2"), ("P1", "P3"), ("G1", "G5"), ("L1", "L2")]
# A „Magyarország minden oldala” kártyái, a témák sorrendjében
HUNGARY = "R5 R6 E2 E3 E4 P3 P4 S3 S4 G5 G6 L2 L3".split()


def esc(text):
    return html.escape(text, quote=True)


def both(tag, pair, extra=""):
    """Kétnyelvű elem: a magyar szöveg a tartalom, az angol a data-en; a nyelvváltást a GF.texts végzi."""
    return f'<{tag}{extra} data-en="{esc(pair[1])}">{html.escape(pair[0], quote=False)}</{tag}>'


def topic(tid):
    return next((t for t in TOPICS if t["id"] == tid), OTHER)


def page_name(page):
    """Egy oldal neve két nyelven: a rá mutató menüpont neve."""
    return ITEMS[PAGES[page][1]]["t"]


def _link(code, cls, head=None):
    m = ITEMS[code]
    if not m["small"] or m["area"] == head:                 # az oszlop címe már megmondta, melyik területről van szó
        return both("a", m["t"], f' class="{cls}" href="{m["href"]}"')
    return f'<a class="{cls}" href="{m["href"]}">{both("span", m["t"])}{both("small", m["area"])}</a>'


def _column(head, codes, cls="mi", extra="", first=None):
    rows = "".join("<li>" + _link(c, cls + (" first" if c == first else ""), head) + "</li>" for c in codes.split())
    return f'<div class="mc{extra}">{both("p", head, " class=" + chr(34) + "mh" + chr(34))}<ul>{rows}</ul>'


def template():
    """A menü jelölés nélkül: ezt írja az építő a gf.js-be, és ebből lesz az oldalak menüje. mt: téma, mi: elsődleges menüpont, mr: kapcsolódó, mf: a menü alja."""
    out = []
    for t in TOPICS:
        cols = [_column(h, c, first=t["first"]) + "</div>" for h, c in t["cols"]]
        if t.get("wide"):
            cols.append(_column(*t["wide"], extra=" wide") + '<div class="cm" id="gfCountries" data-i18n-ignore data-gf-nocap></div></div>')
        cols.append(_column(RELATED, t["related"], "mr", " rel") + "</div>")
        name = "gf-sub-" + t["id"]
        out.append("<li>" + both("a", t["t"], f' class="mt" href="{ITEMS[t["first"]]["href"]}" aria-expanded="false" aria-controls="{name}"')
                   + f'<div class="sub" id="{name}"><div class="mg">{"".join(cols)}</div></div></li>')
    return f'<ul>{"".join(out)}</ul><div class="mm-foot"><p>{"".join(_link(c, "mf") for c in FOOT)}</p></div>'


def where(page):
    """[a téma első oldala, az oldalra mutató menüpont]: ez a két hivatkozás van kijelölve a menüben."""
    tid, code = PAGES[page]
    return [ITEMS[topic(tid)["first"]]["href"] if tid != OTHER["id"] else "", ITEMS[code]["href"]]


def menu_html(page):
    """A menü az oldalon, a kijelöléssel. Ugyanezt teszi a GF.menuHTML (gf.js); az egyezést a tests/test_oldalak.js ellenőrzi."""
    top, own = where(page)

    def mark(m):
        if m.group(1) == "mt":
            return m.group(0) + (' aria-current="true"' if m.group(2) == top else "")
        return m.group(0) + (f' aria-current="{"page" if own == page else "true"}"' if m.group(2) == own else "")
    return re.sub(r'<a class="(mt|mi|mi first|mf)" href="([^"]*)"', mark, template())


def strip(page):
    """Témasáv a cím fölött: a téma neve és oldalai (a kijelölttel együtt ez a morzsaút is), jobbra a terület vagy az Európa / Magyarország váltó."""
    tid, code = PAGES[page]
    t = topic(tid)
    own = ITEMS[t["first"]]["href"] == page
    root = both("span", t["t"]) if own else both("a", t["t"], f' href="{ITEMS[t["first"]]["href"]}"')
    tabs = "".join(both("a", ITEMS[c]["short"] or ITEMS[c]["t"], f' href="{ITEMS[c]["href"]}"' + (f' aria-current="{"page" if ITEMS[c]["href"] == page else "true"}"' if c == code else "")) for c in t["strip"].split())
    nav = f'<nav class="tp-nav" aria-label="A téma oldalai">{tabs}</nav>' if tabs else ""
    pair = next((p for p in PAIRS if code in p), None)
    area = ITEMS[code]["area"]
    if pair:
        sides = [both("b", name) if c == code else both("a", name, f' href="{ITEMS[c]["href"]}"') for c, name in zip(pair, (EU, HU))]
        right = f'<div class="tp-area sw" role="group" aria-label="Terület">{"".join(sides)}</div>'
    else:
        right = f'<p class="tp-area">{both("span", ("Terület:", "Area:"))} {both("b", area)}</p>' if area else ""
    return f'  <div class="tp" data-topic="{tid}">\n    <p class="tp-root">{root}</p>{nav}{right}\n  </div>\n'


def hungary_cards():
    """A magyar oldalak és szakaszok egy helyen: a menü „Magyarország minden oldala” hivatkozása ide visz."""
    return '<div class="pg-cards hu-all">\n      ' + "\n      ".join(
        f'<a class="pg-card" href="{ITEMS[c]["href"]}">' + both("b", ITEMS[c]["t"]) + both("span", ITEMS[c]["ask"]) + "</a>" for c in HUNGARY) + "\n    </div>"


def noscript_pages():
    """A JavaScript nélküli menü: minden oldal, amelynek saját menüpontja van."""
    return [(page, page_name(page)) for page, (_, code) in PAGES.items() if ITEMS[code]["href"] == page]
