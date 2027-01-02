"""A főmenü egyetlen forrása (E53, E55): a hét téma, a panelek, a második sor (területváltó és feladatok), és az, hogy melyik cél melyik témában van.

A scripts/build_pages.py használja: ebből készül minden oldal fejléce, a második sora, a JavaScript nélküli menü, és az assets/gf.js MENU, ROWS és
SPOTS szövege, amelyből az önállóan nyitott modulok fejléce és az oldalon belüli célok (stabilitas.html#cTour) kijelölése készül.
A terv: docs/EUROPHASE_NAVIGACIOS_AUDIT.md 5. és 8. fejezete, a javítás leírása: 8.5.

Ha egy cél új címet kap, itt az ITEMS egy sorát kell átírni. Egy pontnak egy elsődleges témája van: ahol a panelben vagy a sorban először szerepel.
Más témában „~” áll előtte: ugyanarra a célra mutat, és odaérkezve az elsődleges témája a kijelölt.
"""
import html
import re

EU, HU = ("Európa", "Europe"), ("Magyarország", "Hungary")
ZONE, STATE, SYNC = ("ajánlattételi zóna", "bidding zone"), ("ország", "country"), ("szinkronterület", "synchronous area")


def item(href, hu, en, area=None, small=True, short=None, far=None, ask=None):
    """area: mire érvényes az adat (az oldal címe alatt is ott áll); small: a panelben is ki kell-e írni; short: rövid név a második sorba;
    far: a neve az európai sorban, ha magyar oldalra visz; ask: a kérdés, amire válaszol."""
    return dict(href=href, t=(hu, en), area=area, small=small and bool(area), short=short, far=far, ask=ask)


ITEMS = {
    # Rendszerkép
    "R1": item("index.html", "Európa most", "Europe now", EU, small=False),
    "R2": item("magyarorszag.html", "Magyarország most", "Hungary now", HU, small=False),
    "R7": item("magyar-rendszerallapot.html", "Részletes rendszerállapot", "Detailed system state", HU, ask=("Mennyi a termelés, a fogyasztás és az import, technológiánként és óránként?", "How much is generated, used and imported, by technology and by hour?")),
    "R3": item("orszagok.html", "Országok és összehasonlítás", "Countries and comparison", ("ország, ajánlattételi zóna", "country, bidding zone")),
    "R8": item("orszagok-tablazat.html", "Országok egy táblázatban", "Countries in one table", EU),
    "R4": item("egynap.html", "Egy nap lejátszása", "Play back a day", EU),
    "R5": item("magyar-idojaras.html", "Időjárás és aszály", "Weather and drought", HU, short=("Időjárás", "Weather"), far=("Magyar időjárás", "Weather in Hungary"), ask=("Mit okoz ma az időjárás a termelésben?", "What does today's weather do to generation?")),
    "R6": item("magyar-aszaly.html", "Aszály és talajnedvesség", "Drought and soil moisture", HU, short=("Aszály", "Drought"), ask=("Mennyire száraz a talaj, és mit jelent ez a rendszernek?", "How dry is the soil, and what does it mean for the system?")),
    "HU-00": item("magyarorszag.html#magyar-oldalak", "Magyarország minden oldala", "All pages about Hungary"),
    # Erőművek
    "E1": item("eromuvek.html", "Európai erőműtérkép", "Map of European plants", ("telephely, 100 MW-tól", "by site, from 100 MW")),
    "E2": item("magyar-eromuvek.html", "Magyar erőművek", "Hungarian power plants", HU, small=False, ask=("Mi termel itthon most, egységenként?", "What is generating in Hungary now, unit by unit?")),
    "E3": item("magyar-eromuvek.html#plant-production", "Termelés és kihasználtság", "Generation and utilisation", HU,
               ask=("Mennyit termelnek az erőművek a beépített teljesítményhez képest?", "How much do the plants generate compared with their capacity?")),
    "E4": item("magyar-kiesesek.html", "Erőművi kiesések", "Power plant outages", HU, far=("Magyar erőművi kiesések", "Plant outages in Hungary"),
               ask=("Melyik erőmű esett ki, és mikor tér vissza?", "Which plant is out, and when is it back?")),
    "E5": item("eromuvek.html?nezet=semarajz#villamos", "Működési rajzok és 3D", "Operating drawings and 3D", ("minden erőműtípus", "every plant type")),
    # Piac és hálózat
    "P1": item("piac.html", "Európai árak", "European prices", ZONE),
    "P2": item("piac.html#europa", "Határáramlások", "Cross-border flows", ("Európa, országhatár", "Europe, by country border")),
    "P3": item("magyar-piac.html", "Magyar árak", "Hungarian prices", ("magyar ajánlattételi zóna", "Hungarian bidding zone"), ask=("Mennyibe kerül itthon a villamos energia, és miért?", "What does electricity cost in Hungary, and why?")),
    "MP-11": item("magyar-piac.html#nowPriceClock", "Mikor olcsó?", "When is it cheap?", ("magyar ajánlattételi zóna", "Hungarian bidding zone")),
    "P4": item("magyar-halozat.html", "Magyar hálózati térkép", "Hungarian grid map", HU, small=False, short=("Hálózati térkép", "Grid map"), far=("Magyar hálózati térkép", "Hungarian grid map"),
               ask=("Merre folyik a villamos energia a határokon, és mi korlátozza a hálózatot?", "Which way does electricity flow across the borders, and what limits the grid?")),
    "P6": item("magyar-halozat.html#korlatozo", "Hálózati korlátozások", "Grid constraints", ("magyar határok, JAO Core", "Hungarian borders, JAO Core")),
    "P7": item("magyar-halozat.html#hatarok", "Határáramlások", "Cross-border flows", ("magyar határok", "Hungarian borders")),
    # Stabilitás
    "S1": item("stabilitas.html", "Forgó tömeg és RoCoF", "Rotating mass and RoCoF", ("kontinentális szinkronterület", "Continental synchronous area")),
    "S2": item("frekvencia.html", "Frekvencia", "Frequency", ("kontinentális szinkronterület", "Continental synchronous area")),
    "S3": item("kiegyenlites.html", "Kiegyenlítő energia", "Balancing energy", ("magyar szabályozási zóna", "Hungarian control area"),
               ask=("Mennyibe kerül az egyensúly?", "What does it cost to keep the balance?")),
    "S4": item("rampak.html", "Nettó terhelés és rámpák", "Net load and ramps", HU, ask=("Mekkora ugrást kell követni esténként?", "How steep is the evening ramp?")),
    "S5": item("tarolas.html", "Energiatárolás", "Energy storage", ("zóna, ország, Magyarország", "zone, country, Hungary")),
    "HU-16": item("tarolas.html#nowBattery", "Csúcscsökkentés akkumulátorral", "Peak shaving with a battery", HU, ask=("Mennyit vágna le egy akkumulátor a magyar csúcsterhelésből?", "How much would a battery cut from Hungary's peak?")),
    "ST-01": item("stabilitas.html#cTour", "Kiesés szimulációja", "Outage simulation", ("lépésről lépésre", "step by step")),
    # Földgáz
    "G1": item("gaz.html", "Európai tárolók", "European gas storage", ("ország, Európai Unió", "country, European Union")),
    "G2": item("gaz.html#gaz-telek", "Téli összehasonlítás", "Winters compared", ("ország, Európai Unió", "country, European Union")),
    "G3": item("gaz.html#gaz-lng", "LNG", "LNG", STATE),
    "G4": item("gaz-halozat.html", "Gázhálózat és határpontok", "Gas network and border points", ("Európa, vezetékek és országhatár", "Europe, pipelines and borders"), short=("Gázhálózat", "Gas network")),
    "G7": item("gaz.html#gaz-aram", "Gázerőművek", "Gas-fired power", STATE),
    "G5": item("magyar-foldgaz.html", "Magyar gázrendszer", "Hungarian gas system", HU, small=False, ask=("Honnan jön, hol tároljuk, ki használja?", "Where does it come from, where is it stored, who uses it?")),
    "G6": item("magyar-foldgaz.html#gzRelation", "Gáztárolók és időjárás", "Gas storage and weather", HU, ask=("Mit tesz egy hideg nap a gázzal és az erőművekkel?", "What does a cold day do to gas and power plants?")),
    "G8": item("magyar-foldgaz.html#pGzOut", "Gázrendszeri kiesések", "Gas system outages", HU),
    # Elemzések
    "L1": item("elemzesek.html", "Európai elemzések", "European analyses", ("ajánlattételi zóna, ország", "bidding zone, country")),
    "L2": item("magyar-elemzesek.html", "Magyar elemzések", "Hungarian analyses", HU, small=False, ask=("Mit mutatnak a magyar adatok?", "What do the Hungarian data show?")),
    "L6": item("elemzesek.html#ar-film", "Árak időben", "Prices over time", ("ajánlattételi zóna, 2019 óta", "bidding zone, since 2019")),
    "EL-07": item("elemzesek.html#kerdes-import", "Importfüggőség", "Import dependence", STATE),
    "EL-06": item("elemzesek.html#kerdes-naphullam", "Napenergia Európában", "Solar power across Europe", STATE),
    "L3": item("magyar-evek.html", "Magyar idősorok 2019 óta", "Hungarian time series since 2019", HU, small=False, short=("Idősorok 2019 óta", "Time series since 2019"),
               ask=("Hogyan alakult át a magyar rendszer?", "How has the Hungarian system changed?")),
    # Tudásbázis
    "T1": item("tudasbazis.html", "Erőművi technológiák", "Power plant technologies"),
    "T2": item("tudasbazis.html#polc-tar", "Tárolási technológiák", "Storage technologies"),
    "T3": item("tudasbazis.html#polc-hal", "Hálózati berendezések", "Grid equipment"),
    "T4": item("egyensuly.html", "Egyensúly és frekvencia", "Balance and frequency"),
    "T5": item("kerdesek.html", "Összes kérdés", "All questions"),
    "T6": item("magyar-eromuvek.html#chpHost", "Kapcsolt termelés kalkulátora", "Combined heat and power calculator"),
    # Adatok: a fejlécben külön link az Adattár, a többi az Adatok oldal sora és a lábléc
    "A0": item("adattar.html", "Adattár", "Data archive"),
    "A3": item("adatok.html", "Lefedettség", "Coverage"),
    "A1": item("adatok.html#forrasok", "Adatforrások", "Data sources"),
    "A2": item("adatok.html#modszertan", "Módszertan", "Methodology"),
    "A4": item("adatok.html#hivatkozas", "Felhasználási feltételek", "Terms of use"),
    "A5": item("adatok.html#rolunk", "Az EuroPhase-ról", "About EuroPhase"),
}

# A hét téma: név, első oldal (a témanév ide visz), a panel céljai fontossági sorrendben, és a második sor: eu/hu = az európai és a magyar oldal
# feladatai (a területváltó mellett), row = egyetlen sor ott, ahol nincs valódi európai–magyar pár. A területváltó két célja a pair.
TOPICS = [
    dict(id="rendszerkep", t=("Rendszerkép", "Overview"), first="R1", panel="R1 R2 R7 R3 R4 R5", pair=("R1", "R2"), eu="R3 R8 R4 R5", hu="R7 ~P4 R5 R6"),
    dict(id="eromuvek", t=("Erőművek", "Power plants"), first="E1", panel="E1 E2 E3 E4 E5", pair=("E1", "E2"), eu="E5 E4", hu="E3 E4 E5"),
    dict(id="piac", t=("Piac és hálózat", "Market and grid"), first="P1", panel="P1 P3 MP-11 P2 P4 P6", pair=("P1", "P3"), eu="P2 P4", hu="MP-11 P7 P4 P6"),
    dict(id="stabilitas", t=("Stabilitás", "Stability"), first="S1", panel="S1 S2 S3 S4 S5 ST-01", row="S1 S2 S3 S4 S5 ST-01"),
    dict(id="foldgaz", t=("Földgáz", "Natural gas"), first="G1", panel="G1 G5 G4 G2 G3 G6", pair=("G1", "G5"), eu="G4 G2 G3 G7", hu="G6 G8"),
    dict(id="elemzesek", t=("Elemzések", "Analyses"), first="L1", panel="L1 L2 L6 EL-07 EL-06", pair=("L1", "L2"), eu="L6 EL-07 EL-06 ~S5", hu="L3"),
    dict(id="tudasbazis", t=("Tudásbázis", "Knowledge"), first="T1", panel="T1 T2 T3 T4 T5 T6", row="T1 T2 T3 T4 T5 T6"),
]
OTHER = dict(id="adatok", t=("Adatok és módszertan", "Data and methodology"), first="A3", panel="", row="A0 A3 A1 A2 A4 A5")      # nem lenyíló téma: a fejlécben az Adattár külön link
ARCHIVE = "A0"
FOOT = "HU-00 A0 A1 A2 A3 A4 A5".split()
# oldal -> a rá mutató pont; a téma és a terület ebből következik. A technológiai lapoknak nincs saját pontjuk: a katalógusé van kijelölve.
PAGES = {
    "index.html": "R1", "magyarorszag.html": "R2", "magyar-rendszerallapot.html": "R7", "orszagok.html": "R3", "orszagok-tablazat.html": "R8", "egynap.html": "R4", "magyar-idojaras.html": "R5", "magyar-aszaly.html": "R6",
    "eromuvek.html": "E1", "magyar-eromuvek.html": "E2", "magyar-kiesesek.html": "E4", "piac.html": "P1", "magyar-piac.html": "P3", "magyar-halozat.html": "P4",
    "stabilitas.html": "S1", "frekvencia.html": "S2", "kiegyenlites.html": "S3", "rampak.html": "S4", "tarolas.html": "S5", "gaz.html": "G1", "gaz-halozat.html": "G4", "magyar-foldgaz.html": "G5",
    "elemzesek.html": "L1", "magyar-elemzesek.html": "L2", "magyar-evek.html": "L3", "tudasbazis.html": "T1", "technologia.html": "T1", "egyensuly.html": "T4", "kerdesek.html": "T5", "adattar.html": "A0", "adatok.html": "A3",
}
# A „Magyarország minden oldala” kártyái, a témák sorrendjében
HUNGARY = "R7 R5 R6 E2 E3 E4 P3 P4 S3 S4 HU-16 G5 G6 L2 L3".split()


def esc(text):
    return html.escape(text, quote=True)


def both(tag, pair, extra=""):
    """Kétnyelvű elem: a magyar szöveg a tartalom, az angol a data-en; a nyelvváltást a GF.texts végzi."""
    return f'<{tag}{extra} data-en="{esc(pair[1])}">{html.escape(pair[0], quote=False)}</{tag}>'


def topic(tid):
    return next((t for t in TOPICS if t["id"] == tid), OTHER)


def _homes():
    """pont -> (téma, oldal): az elsődleges helye. oldal: 0 = európai (vagy az egyetlen) sor, 1 = magyar sor."""
    out = {}
    for t in [*TOPICS, OTHER]:
        rows = [t["row"]] if "row" in t else [t["pair"][0] + " " + t["eu"], t["pair"][1] + " " + t["hu"]]
        for c in dict.fromkeys(" ".join([t["panel"], *rows]).split()):
            if c[0] == "~":
                continue
            assert c not in out, c + ": két elsődleges témája van"
            sides = [i for i, r in enumerate(rows) if c in r.split()] or [int("magyar" in ITEMS[c]["href"])]
            # ami mindkét sorban ott van, annak a saját területe dönt: a magyar oldalé magyar
            out[c] = (t["id"], sides[0] if len(sides) == 1 else int("magyar" in ITEMS[c]["href"]))
    return out


HOME = _homes()


def page_name(page):
    """Egy oldal neve két nyelven: a rá mutató menüpont neve."""
    return ITEMS[PAGES[page]]["t"]


def href(code):
    return ITEMS[code]["href"]


def _link(code, cls):
    m = ITEMS[code]
    if not m["small"]:
        return both("a", m["t"], f' class="{cls}" href="{m["href"]}"')
    return f'<a class="{cls}" href="{m["href"]}">{both("span", m["t"])} {both("small", m["area"])}</a>'


def template():
    """A menü jelölés nélkül: ezt írja az építő a gf.js-be, és ebből lesz az oldalak menüje. mq: a két nyitónézet (csak a kompakt menüben), mt: téma
    (rendes link), mx: a panelt nyitó gomb, mi: a panel egy célja, ma: az Adattár."""
    a, b = TOPICS[0]["pair"]
    out = []
    for t in TOPICS:
        name = "gf-sub-" + t["id"]
        rows = "".join("<li>" + _link(c, "mi") + "</li>" for c in t["panel"].split())
        out.append("<li>" + both("a", t["t"], f' class="mt" href="{href(t["first"])}"') + f'<button type="button" class="mx" aria-expanded="false" aria-controls="{name}">'
                   + both("span", (t["t"][0] + ": almenü", t["t"][1] + ": submenu"), ' class="sr"') + f'</button><div class="sub" id="{name}"><ul>{rows}</ul></div></li>')
    return f'<p class="mm-top">{_link(a, "mq")}{_link(b, "mq")}</p><ul class="mm">{"".join(out)}</ul>{_link(ARCHIVE, "ma")}<div class="mm-tools"></div>'


def where(page):
    """[a téma első oldala, az oldalra mutató pont címe, téma, oldal]: ez van kijelölve a menüben és a második sorban."""
    code = PAGES[page]
    tid, side = HOME[code]
    return [href(topic(tid)["first"]) if tid != OTHER["id"] else "", href(code), tid, side]


def spots():
    """Az oldalon belüli célok: [cím, téma, oldal]. A böngésző ebből tudja, hogy egy horgony melyik témához tartozik (gf.js, GF.spot)."""
    return [[href(c), *HOME[c]] for c in ITEMS if c in HOME and re.search("[?#]", href(c))]


def mark(markup, top, own, page):
    """A kijelölés: a téma, a pont, és a területváltó aktuális oldala. Ugyanezt teszi a GF.marked (gf.js); az egyezést a tests/test_oldalak.js ellenőrzi."""
    def one(m):
        kind, link = m.group(1), m.group(2)
        if kind == "mt":
            return m.group(0) + (' aria-current="true"' if link == top else "")
        if kind == "ar on":
            return m.group(0) + (' aria-current="page"' if link == own else ' aria-current="true"')
        return m.group(0) + (f' aria-current="{"page" if own == page else "true"}"' if link == own else "")
    return re.sub(r'<a class="(m[qtia]|ar on|ta)" href="([^"]*)"', one, markup)


def menu_html(page):
    """A menü az oldalon, a kijelöléssel."""
    top, own = where(page)[:2]
    return mark(template(), top, own, page)


def row(tid, side=0):
    """A második sor belseje jelölés nélkül: területváltó (csak valódi párnál) és a mostani terület feladatai."""
    t = topic(tid)
    codes = t["row"] if "row" in t else t[("eu", "hu")[side]]
    out = ""
    if "pair" in t:
        out = '<span class="tp-area" role="group" aria-label="Terület">' + "".join(
            both("a", name, f' class="ar{" on" if i == side else ""}" href="{href(c)}"') for i, (c, name) in enumerate(zip(t["pair"], (EU, HU)))) + "</span>"
    for c in codes.split():
        m = ITEMS[c.lstrip("~")]
        name = side == 0 and "pair" in t and "magyar" in m["href"] and m["far"] or m["short"] or m["t"]
        out += both("a", name, f' class="ta" href="{m["href"]}"')
    return out


def rows():
    """{téma: [európai (vagy egyetlen) sor, magyar sor]}"""
    return {t["id"]: [row(t["id"], i) for i in range(2 if "pair" in t else 1)] for t in [*TOPICS, OTHER]}


def strip(page):
    """A második sor az oldalon, a kijelöléssel. Fölötte a téma neve csak a kompakt fejlécnél látszik (ott a menü csukva van)."""
    top, own, tid, side = where(page)
    t = topic(tid)
    return (f'  <p class="tp-root" id="tpRoot">{both("span", t["t"])}</p>\n'
            f'  <nav class="tp" id="tpNav" data-topic="{tid}" data-side="{side}" aria-label="A téma feladatai">{mark(row(tid, side), top, own, page)}</nav>\n')


def area(page):
    """Mire érvényes az oldal: a címe alatt áll, ha nem a területváltó mondja meg."""
    a = ITEMS[PAGES[page]]["area"]
    return "" if not a or a in (EU, HU) else f'<p class="pg-area">{both("span", ("Terület:", "Area:"))} {both("b", a)}</p>'


def hungary_cards():
    """A magyar oldalak és szakaszok egy helyen: a lábléc „Magyarország minden oldala” hivatkozása ide visz."""
    return '<div class="pg-cards hu-all">\n      ' + "\n      ".join(
        f'<a class="pg-card" href="{href(c)}">' + both("b", ITEMS[c]["t"]) + both("span", ITEMS[c]["ask"]) + "</a>" for c in HUNGARY) + "\n    </div>"


def noscript_pages():
    """A JavaScript nélküli menü: minden oldal, amelynek saját menüpontja van."""
    return [(page, page_name(page)) for page, code in PAGES.items() if href(code) == page]
