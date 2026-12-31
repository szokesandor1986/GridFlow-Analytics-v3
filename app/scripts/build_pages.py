#!/usr/bin/env python3
"""A többoldalas váz (E02): a kilenc főoldal és a technológiaoldal egy közös mintából épül, a menü, a lábléc és az átirányítások egy helyen vannak.

Használat (app/ könyvtárból):  python scripts/build_pages.py          megírja az oldalakat
                               python scripts/build_pages.py --check  csak ellenőriz (a teszt is ezt hívja)

Forrás:    PAGES és MODULES itt lent, a váz a scripts/pages/_vaz.html, az oldalak tartalma a scripts/pages/<oldal>.html.
Kimenet:   a gyökérben lévő kilenc oldal; ugyanezek angolul az en/ mappában (E29, scripts/angol_oldal.py); az assets/gf.js jelölt blokkja (menü, régi horgonyok); minden oldal
           JavaScript nélküli menüje. A kimenet a tárban van: a közzététel nem futtat építést.
Kézzel a gyökérben lévő kilenc oldalt és az en/ mappát NE szerkeszd: a következő építés felülírja.

A szkriptlista számolt: minden oldal csak azt tölti be, amire a rajta lévő dobozoknak és moduloknak szükségük van.
"""
import argparse
import html
import json
import pathlib
import re
import sys
from html.parser import HTMLParser

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import angol_oldal  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "scripts" / "pages"
BASE = "https://europhase.eu/"

# fájl: menünév, kérdés (h1), böngészőcím, leírás – (magyar, angol); szülő: amelyik menüpont alá tartozik;
# css: csak ezen az oldalon kellő stíluslap; szakasz: a lapon belüli ugrósor; kép: a megosztókép (assets/og/), amelyet a scripts/build_og.py rajzol
PAGES = [
    dict(file="index.html", menu=("Európa", "Europe"), h1=("Mi történik most Európában?", "What is happening in Europe right now?"),
         title=("EuroPhase – az európai villamosenergia-rendszer most", "EuroPhase – the European electricity system now"),
         desc=("Független, nem hivatalos elemzések nyilvános adatokból: villamosenergia-árak, határáramlás, termelés és erőművek Európában, országonként is.",
               "Independent, unofficial analyses from public data: electricity prices, cross-border flows, generation and power plants in Europe and by country."),
         image="europa", own_h1=True, css=["gfeuropa.css", "gfscene.css"]),
    # 24 óra lejátszva; a menüben nincs külön pontja, a főoldalról nyílik
    dict(file="egynap.html", under="index.html", menu=("24 óra", "24 hours"), h1=("Európa egy napja", "A day in Europe"),
         title=("Európa egy napja – napkelte, naptermelés, ár | EuroPhase", "A day in Europe – sunrise, solar output, price | EuroPhase"),
         desc=("24 óra lejátszva két térképen: hogyan vonul végig a napkelte Európán, hogyan nő vele a naperőművek termelése, és hogyan változik a villamos energia ára.",
               "24 hours on two maps: how sunrise crosses Europe, how solar generation grows with it, and how the price of electricity changes."),
         image="egynap", own_h1=True, css=["gfeuropa.css", "gfegynap.css"]),
    dict(file="orszagok.html", menu=("Országok", "Countries"), h1=("Hogyan működik egy adott ország?", "How does each country work?"),
         title=("Országok – honnan jön a villamos energia | EuroPhase", "Countries – where electricity comes from | EuroPhase"),
         desc=("Európai országok villamosenergia-rendszere egyenként és egymás mellett: termelés, fogyasztás, import, ár, CO₂-intenzitás és a legnagyobb erőművek.",
               "European electricity systems one by one and side by side: generation, demand, imports, price, CO₂ intensity and the largest power plants."),
         image="orszagok", own_h1=True, css=["gfeuropa.css", "gforszag.css"],
         # a legördülő országlista első sora; a lista többi részét a gf.js (countryMenu) írja be az adatok állapotával
         list=dict(href="orszagok.html#orszagtabla", t="Országok egymás mellett", en="Countries side by side")),
    dict(file="magyarorszag.html", menu=("Magyarország", "Hungary"), h1=("Mi történik itthon, részletesen?", "What is happening in Hungary, in detail?"),
         title=("Magyarország – a villamosenergia-rendszer most | EuroPhase", "Hungary – the electricity system now | EuroPhase"),
         desc=("A magyar villamosenergia-rendszer most: termelés, fogyasztás, határáramlás, frekvencia, hálózat, kiesések és időjárás.",
               "The Hungarian electricity system now: generation, demand, cross-border flows, frequency, grid, outages and weather."),
         image="magyarorszag", own_h1=True, strip=True,
         nav=[("most", "Most", "Now"), ("halozat", "Hálózat", "Grid"), ("idojaras", "Időjárás", "Weather")]),
    dict(file="magyar-eromuvek.html", parent="magyarorszag.html", menu=("Magyar erőművek", "Hungarian power plants"), h1=("Mi termel itthon most?", "What is generating in Hungary now?"),
         title=("Magyar erőművek – mi termel most, egységenként | EuroPhase", "Hungarian power plants – what is generating now, unit by unit | EuroPhase"),
         desc=("Magyarország minden erőműve térképen és listában: a mostani termelés egységenként és típusonként, beépített teljesítmény, működési és villamos rajz.",
               "Every power plant in Hungary on a map and in a list: current generation by unit and type, installed capacity, operating and electrical diagrams."),
         image="eromuvek", nav=[("eromuvek", "Erőművek", "Power plants"), ("pvRun", "Működés", "Operation"), ("pvElec", "Villamos rajz", "Electrical diagram")]),
    dict(file="magyar-piac.html", parent="magyarorszag.html", menu=("Magyar piac és határok", "Hungarian market and borders"), h1=("Mennyibe kerül itthon, és honnan jön?", "What does it cost in Hungary, and where does it come from?"),
         title=("Magyar piac és határok – ár, import, tartalékok | EuroPhase", "Hungarian market and borders – price, imports, reserves | EuroPhase"),
         desc=("A magyar villamosenergia-ár és a szomszédos árak, a határáramlások országonként, a lekötött tartalékok, és a termelés, a fogyasztás és az import 2019 óta.",
               "The Hungarian electricity price and the prices next door, flows at every border, contracted reserves, and generation, demand and imports since 2019."),
         image="piac", nav=[("magyar-piac", "Piac és határok", "Market and borders"), ("magyar-nap", "Egy nap mozgásban", "One day in motion"), ("magyar-evek", "Évek óta", "Over the years")]),
    dict(file="stabilitas.html", parent="magyarorszag.html", menu=("Magyar stabilitás", "Hungarian grid stability"), h1=("Mennyire rugalmas a magyar rendszer?", "How flexible is the Hungarian system?"),
         title=("Stabilitás – forgó tömeg, frekvencia, kiegyenlítés | EuroPhase", "Stability – rotating mass, frequency, balancing | EuroPhase"),
         desc=("Mennyi energiát tárolnak a forgó gépek, hogyan változik a frekvencia egy kiesés után, és mennyibe kerül a kiegyenlítő energia. Becslések, közölt feltevésekkel.",
               "How much energy rotating machines store, how the frequency changes after an outage, and what balancing energy costs. Estimates with stated assumptions."),
         image="stabilitas", nav=[("forgotomeg", "Forgó tömeg", "Rotating mass"), ("kiegyenlites", "Kiegyenlítő energia", "Balancing energy")]),
    dict(file="magyar-foldgaz.html", parent="magyarorszag.html", menu=("Magyar földgáz", "Hungarian natural gas"), h1=("Honnan jön, és mennyi van tárolva?", "Where does it come from, and how much is stored?"),
         title=("Magyar földgáz – tárolók, határpontok, vezetékek | EuroPhase", "Hungarian natural gas – storage, border points, pipelines | EuroPhase"),
         desc=("A magyar földgázrendszer: a tárolók töltöttsége, a határpontok napi forgalma, a vezetékhálózat, a kiesések és a havi gázmérleg.",
               "The Hungarian gas system: storage fullness, daily flows at the border points, the pipeline network, outages and the monthly gas balance."),
         image="magyar-foldgaz"),
    dict(file="magyar-elemzesek.html", parent="magyarorszag.html", menu=("Magyar elemzések", "Hungarian analyses"), h1=("Mit mutatnak a hosszú idősorok?", "What do the long time series show?"),
         title=("Magyar elemzések – konkrét kérdések, valódi adatokból | EuroPhase", "Hungarian analyses – specific questions, real data | EuroPhase"),
         desc=("Adatvezérelt elemzések Magyarországról: napenergia és árak, importfüggőség, termelési mix, rugalmasság. Az ábrák az adatfrissítéssel együtt újraszámolódnak.",
               "Data-driven analyses of Hungary: solar power and prices, import dependence, generation mix, flexibility. The charts are recalculated with every data update."),
         image="magyar-elemzesek", css=["gfeuan.css"]),
    dict(file="eromuvek.html", menu=("Erőművek", "Power plants"), h1=("Mi termel, hol és hogyan?", "What generates, where and how?"),
         title=("Erőművek – mi termel, hol és hogyan | EuroPhase", "Power plants – what generates, where and how | EuroPhase"),
         desc=("Európa erőművei térképen, erőművenként sémarajzzal, végigvezetett animációval, 3D nézettel és villamos rajzzal, és hogyan működnek a technológiák.",
               "Power plants of Europe on a map, each with a schematic, a guided animation, a 3D view and an electrical diagram, and how the technologies work."),
         image="eromuvek", css=["gfeuropa.css", "gferomuvek.css"],
         nav=[("eromuterkep", "Térkép", "Map"), ("villamos", "Rajzok", "Drawings"), ("katalogus", "Technológiák", "Technologies")]),
    # egy technológia oldala közös sablonból (?t=nuclear); a menüben nincs külön pontja, az Erőművek alá tartozik
    dict(file="technologia.html", under="eromuvek.html", menu=("Technológiák", "Technologies"), h1=("Hogyan működnek az erőművek?", "How do power plants work?"),
         title=("Erőművi technológiák – hogyan működnek | EuroPhase", "Power plant technologies – how they work | EuroPhase"),
         desc=("Atomerőmű, gázerőmű, vízerőmű, szélerőmű, naperőmű, akkumulátoros tároló és alállomás: mozgó rajz, végigvezetett animáció, európai térkép és friss termelés.",
               "Nuclear, gas, hydro, wind and solar plants, battery storage and substations: moving drawings, guided animations, a map of Europe and current generation."),
         image="technologia", own_h1=True, css=["gfeuropa.css", "gferomuvek.css"]),
    dict(file="piac.html", menu=("Piac és hálózat", "Market and grid"), h1=("Mennyibe kerül, és merre áramlik?", "What does it cost, and where does it flow?"),
         title=("Piac és hálózat – árak és határáramlás | EuroPhase", "Market and grid – prices and cross-border flows | EuroPhase"),
         desc=("Másnapi villamosenergia-árak és fizikai határáramlás Európában: lejátszható ártérkép, áramlási térkép, a zónák összevetése és több éves trendek.",
               "Day-ahead electricity prices and physical cross-border flows in Europe: an animated price map, a flow map, zone comparisons and multi-year trends."),
         image="piac", nav=[("piac", "Árak", "Prices"), ("europa", "Áramlások és zónák", "Flows and zones")]),
    dict(file="gaz.html", menu=("Földgáz", "Natural gas"), h1=("Mennyi gáz van Európa tárolóiban?", "How much gas does Europe have in storage?"),
         title=("Földgáz Európában – tárolók, LNG, erőművek | EuroPhase", "Natural gas in Europe – storage, LNG, power plants | EuroPhase"),
         desc=("Európa gáztárolói napról napra, lejátszható térképen 2021 óta: töltöttség országonként, a telek összevetése, a hajón érkező LNG és a gázerőművek részaránya.",
               "Europe's gas storage day by day on an animated map since 2021: fullness by country, winters compared, LNG arriving by ship and the share of gas-fired power."),
         image="foldgaz", own_h1=True, css=["gfeuropa.css", "gfeugaz.css"],
         nav=[("gaz-terkep", "Tárolók", "Storage"), ("gaz-telek", "Telek", "Winters"), ("gaz-lng", "LNG", "LNG"), ("gaz-aram", "Erőművek", "Power plants")]),
    dict(file="elemzesek.html", menu=("Elemzések", "Analyses"), h1=("Hogyan változott a villamos energia ára Európában?", "How has the price of electricity changed in Europe?"),
         title=("Elemzések – villamosenergia-árak Európában 2019 óta | EuroPhase", "Analyses – electricity prices in Europe since 2019 | EuroPhase"),
         desc=("Európa villamosenergia-árai hónapról hónapra mozgó térképen 2019 óta, a negatív árú órák, egy akkumulátor napi bevétele, importfüggőség és CO₂-intenzitás.",
               "Europe's electricity prices month by month on an animated map since 2019, negative-price hours, a battery's daily earnings, import dependence and CO₂ intensity."),
         image="elemzesek", own_h1=True, css=["gfeuropa.css", "gfeugaz.css", "gfeuan.css", "gfarak.css"],
         nav=[("ar-film", "Árak 2019 óta", "Prices since 2019"), ("akku", "Akkumulátor", "Battery"), ("europai-kerdesek", "Kérdések Európáról", "Questions about Europe")]),
    dict(file="tudasbazis.html", menu=("Tudásbázis", "Knowledge base"), h1=("Hogyan működik?", "How does it work?"),
         title=("Tudásbázis – hogyan működik a villamosenergia-rendszer | EuroPhase", "Knowledge base – how the electricity system works | EuroPhase"),
         desc=("Lépésenkénti magyarázatok a villamosenergia-rendszerről: egyensúly és frekvencia, erőművi technológiák, forgó tömeg.",
               "Step-by-step explanations of the electricity system: balance and frequency, power plant technologies, rotating mass."),
         image="tudasbazis", nav=[("magyarazo", "Egyensúly és frekvencia", "Balance and frequency"), ("technologiak", "Technológiák", "Technologies")]),
    dict(file="adatok.html", menu=("Adatok", "Data"), h1=("Honnan van, és mennyire pontos?", "Where does it come from, and how accurate is it?"),
         title=("Adatok – adattár, források, módszertan | EuroPhase", "Data – archive, sources, methodology | EuroPhase"),
         desc=("Historikus adatok böngészése és letöltése, az adatforrások listája, a számítások leírása és az adatok korlátai.",
               "Browse and download historical data, the list of data sources, how the figures are calculated, and the limits of the data."),
         image="adatok", nav=[("lefedettseg", "Lefedettség", "Coverage"), ("adattar", "Adattár", "Data archive"), ("modszertan", "Módszertan", "Methodology")]),
]

# A régi, egyoldalas felület horgonyai, amelyek ma már más néven élnek. A többi régi horgony azonosítója változatlan, azokat
# az építő az oldalak tartalmából veszi.
ALIAS = {
    "rendszerallapot": "most", "figyelo": "most", "reszletes": "halozat", "terkepek": "piac", "historikus": "adattar",
    "tabPiacEu": "europa", "tabPiacHu": "magyar-piac",
}
# Azonosítók, amelyeket csak a futó kód tesz ki, de hivatkozás mutathat rájuk: azonosító -> az a doboz vagy modul, amelyet meg kell nyitni, hogy elkészüljön
RUNTIME = {
    "magyarorszag.html": dict({i: "nowHost" for i in ("dtPano", "nowMapBox", "nowSystemTitle", "nowDailyTitle", "nowWatch", "nowPulse", "nowNums", "nowDetail", "nowMix", "nowDaySelect",
                                                      "nowSolarValue", "nowRampComponents", "nowRelations", "nowBattery", "nowCorrelation", "rzHost", "nowMotion", "nowPriceClock")}, wxPick="wxHost", hChart="aszaly"),
    "magyar-eromuvek.html": {"gh-eromuvek": "eromuvek"},
    "magyar-elemzesek.html": {"gh-elemzesek": "elemzesek"},
    "magyar-piac.html": {"nowMotion": "dayHost", "nowPriceClock": "dayHost", "olLoad": "gfOutlook", "olGen": "gfOutlook", "olBal": "gfOutlook"},
    "magyar-foldgaz.html": {"gzRelation": "gzHost"},
    "piac.html": {"pmSel": "prHost", "euTable": "europa.html"},
    "eromuvek.html": {"adatlap-gas": "katalogus", "adatlap-oil": "katalogus", "adatlap-oil_shale": "katalogus"},
    "elemzesek.html": {"kerdes-" + q: "eaHost" for q in ("tarozo", "naphullam", "import", "rampa", "arak", "co2", "forgotomeg")},
}
# A modulok (data-src) közös, csak a saját szkriptjüknek szóló dobozai: minden modulban ugyanaz a nevük, ezért cím nem lehet belőlük.
MODULE_OWN = {"banners", "meta", "foot", "ver", "body", "status"}

# Betöltési sorrend (a függőségek sorrendje); amit egy oldal nem használ, az kimarad.
HEAD_SCRIPTS = ["gfi18n.js", "gfchp.js", "gfcreator.js", "gfshare.js", "gfhistory-compare.js", "gfoutlook.js"]      # defer
BODY_SCRIPTS = """gfmotion gfchart gfpub gfhist gfhomefb gfday gfstage gfan gfflex gfreg gfhome gfplants gfcap gfalert gfsystem gfsankey
gfwx gfwxchart gfovf gfscheme gfexplain gfexplain-scenes gfplant-en gfplant-i18n gfplant gftour gftour-solartrack gftour-csp gftour-coal gftour-wte gftour-bio gftour-chp gftour-hvdc gftour-offshore gftour-hydro gftour-hydrores gftour-tidal gftour-geo gftour-phs gftour-caes gftour-h2 gftour-syn gftour-pst gftour-agr gftour-laes gftour-fly gftour-heat gftour-flow gftour-smr gftour-ccs gftour-dual gftour-inv gftour-ccgt gftour-ocgt gftour-nuclear gftour-reactors
gftour-solar gftour-substation gftour-battery gftour-inertia gffreq gfplant-scenes gfplant-scenes2 gfplant-scenes3 gfplant-ke gfplant-el gfstress
gfinertia gfmap-hu gfmap gffield gfwxmap gfwx3 gfgrid-gas gfgaslink gfgas3 gfmarket3 gfplants3 gfpano gfoutage gfcnec gfnetwork-inspector
gfnetwork-modes gfiso-substation gfiso-core gfiso-motion gfiso-kit gfiso-ccgt gfiso-ccgt-detailed gfiso-ccgt-flow gfiso-pwr gfiso-wind gfiso-solar
gfiso-bess gfiso-reactors gfiso-hydro gfiso-hydrores gfiso-tidal gfiso-geo gfiso-phs gfiso-caes gfiso-h2 gfiso-syn gfiso-pst gfiso-agr gfiso-laes gfiso-fly gfiso-heat gfiso-flow gfiso-smr gfiso-ccs gfiso-dual gfiso-inv gfiso-offshore gfiso-csp gfiso-ocgt gfiso-coal gfiso-wte gfiso-bio gfiso-chp gfiso-hvdc gfhvdc gfsolarday gfrendszer gfhero gfengineering gfmap-replay gfscene gfnow gfpulse gfcoverage gfeumap gfeuropa gfeugaz gfegynap gforszag gftech gfplantmap gferomuvek gftechpage gftarozo gfeuan gfeuan2 gfarak gfspa gfreading gfpage""".split()
ALWAYS = ["gfi18n.js", "gfcreator.js", "gfshare.js", "gfmotion.js", "gfspa.js", "gfreading.js", "gfpage.js"]
# Doboz vagy jelölő az oldal tartalmában -> a szkript, amely megtölti (a többit a hivatkozások húzzák be).
HOSTS = {
    'id="nowHost"': "gfnow.js", 'id="flexHost"': "gfflex.js", 'id="regHost"': "gfreg.js", 'id="pvHost"': "gfplants3.js", 'id="wxHost"': "gfwx3.js",
    'id="chpHost"': "gfchp.js", 'id="gzHost"': "gfgas3.js", 'id="gzOutHost"': "gfoutage.js", 'id="outHost"': "gfoutage.js", 'id="netMap"': "gfmap.js",
    'id="cnHost"': "gfcnec.js", 'id="prHost"': "gfmarket3.js", 'id="prHuHost"': "gfmarket3.js", 'id="gfPriceCal"': "gfpulse.js", 'id="gfOutlook"': "gfoutlook.js",
    'id="covHost"': "gfcoverage.js", 'id="euMap"': "gfeuropa.js", 'id="nnPlay"': "gfegynap.js", 'id="egMap"': "gfeugaz.js", 'id="arMap"': "gfarak.js", 'id="cxPath"': "gforszag.js", 'id="emMap"': "gferomuvek.js", 'id="tcPic"': "gftechpage.js", 'id="tzHost"': "gftarozo.js", 'id="eaHost"': "gfeuan.js", 'id="gfHistoryCompare"': "gfhistory-compare.js", "data-gf-engineering": "gfengineering.js",
    # a szakaszok fejlécábrái (GFHero.SPECS)
    'id="eromuvek"': "gfhero.js", 'id="elemzesek"': "gfhero.js", 'id="idojaras"': "gfhero.js", 'id="gaz"': "gfhero.js", 'id="modszertan"': "gfhero.js",
}
# Oldalak, ahol az első képernyőn fejlécábra lesz: a helyét már a HTML lefoglalja (assets/gfpages.css, .gh-wait), hogy ne tolja le a tartalmat.
HERO_FIRST = ("eromuvek", "elemzesek")
# Nem exportáló kiegészítők: a megnevezett szkripttel együtt töltődnek.
EXTENDS = {
    "gftour.js": ["gftour-solartrack.js", "gftour-csp.js", "gftour-coal.js", "gftour-wte.js", "gftour-bio.js", "gftour-chp.js", "gftour-hvdc.js", "gftour-offshore.js", "gftour-hydro.js", "gftour-hydrores.js", "gftour-tidal.js", "gftour-geo.js", "gftour-phs.js", "gftour-caes.js", "gftour-h2.js", "gftour-syn.js", "gftour-pst.js", "gftour-agr.js", "gftour-laes.js", "gftour-fly.js", "gftour-heat.js", "gftour-flow.js", "gftour-smr.js", "gftour-ccs.js", "gftour-dual.js", "gftour-inv.js", "gftour-ccgt.js", "gftour-ocgt.js", "gftour-nuclear.js", "gftour-reactors.js", "gftour-solar.js", "gftour-substation.js", "gftour-battery.js"],
    "gfplant-scenes.js": ["gfplant-scenes2.js", "gfplant-scenes3.js", "gfplant-ke.js", "gfplant-el.js"],
    "gfinertia.js": ["gftour-inertia.js"],
    "gfeuan.js": ["gfeuan2.js"],
}
# Ahol a kiegészítőkből semmi sem kell: jelölő -> a szkriptek, amelyek itt a kiegészítőik nélkül töltődnek.
# A Magyar erőművek oldal a gftour.js-ből csak a szélerőmű rajzát mutatja, az magában a gftour.js-ben van; a többi vezetett rajz a Technológia oldalé.
WITHOUT_EXTENDS = {'id="pvHost"': {"gftour.js"}}
# Feltételes hivatkozások: a kód a másik modul nélkül is teljes (`root.X &&` őrrel), ezért önmagában nem húzza be.
# Kulcs: a hivatkozó fájl; érték: a globális nevek. A None a közös indító: mindenre hivatkozik, de csak a meglévő dobozokhoz nyúl (HOSTS).
OPTIONAL = {
    "gfpage.js": None,
    "gfplants3.js": {"GFTour", "GFPlant", "GFPlantScenes"},                 # csak az erőműnézet (pvHost) rajzolja, a közös adatbetöltés nem
    "gfgas3.js": {"GFNow"},                                                  # közös segédfüggvény, ha már betöltődött
    "gftech.js": None,                                                       # csak megnevezi a térbeli rajzokat; a gferomuvek.js kérésre tölti be őket
    "gferomuvek.js": {"GFPlants3", "GFEngineering", "GFTour"},               # a négy nézet rajzai csak a kiválasztott erőműhöz töltődnek
    "gfspa.js": {"GFPub"},                                                   # az elemzés-olvasó ábrái
    "gfi18n.js": {"GFOutage"},
    # az európai nap jelenete: a sáv közelébe görgetve tölti be a gfeuropa.js
    "gfeuropa.js": {"GFEuDay", "GFEuWx", "GFEuGaz"},
}
# Ami feltételes, de ezen az oldalon kell: doboz -> szkriptek
WITH_HOST = {
    'id="pvHost"': ["gftour.js", "gfplant.js", "gfplant-scenes.js", "gfplant-i18n.js", "gfplant-en.js"],
    'id="anReader"': ["gfpub.js"],
    'id="gfPriceCal"': ["gfnow.js"],                                         # az ártérkép tartaléka a Piac oldalon (GFNow.mountPrices)
}


def esc(text):
    return html.escape(text, quote=True)


def both(tag, pair, extra=""):
    """Kétnyelvű elem: a magyar szöveg a tartalom, az angol a data-en; a nyelvváltást a GF.texts végzi."""
    return f'<{tag}{extra} data-en="{esc(pair[1])}">{html.escape(pair[0], quote=False)}</{tag}>'


def by_file(name):
    return next(p for p in PAGES if p["file"] == name)


# ------------------------------------------------------------------------------------------------ szkriptek
def strip_comments(code):
    return re.sub(r"/\*.*?\*/|^[ \t]*//[^\n]*", "", code, flags=re.S | re.M)


def script_graph():
    names = HEAD_SCRIPTS + [n + ".js" for n in BODY_SCRIPTS]
    code = {n: strip_comments((ROOT / "assets" / n).read_text(encoding="utf-8")) for n in names}
    owner = {}
    for n, text in code.items():
        for g in re.findall(r"(?:root|window|globalThis|global|self)\.(GF\w*)\s*=(?!=)", text):
            if g != "GF" and g != "GFNavFit":
                owner.setdefault(g, n)
    refs = {}
    for n, text in code.items():
        skip = OPTIONAL.get(n, ())
        refs[n] = set() if skip is None else {owner[g] for g in re.findall(r"\bGF\w*", text) if g in owner and g not in skip and owner[g] != n}
    return names, owner, refs


def module_needs(module, owner):
    """Egy betöltött modul-HTML szkriptigénye: a saját <script src> sorai és a beágyazott kódjának hivatkozásai."""
    text = (ROOT / module).read_text(encoding="utf-8")
    out = {s for s in re.findall(r'<script[^>]*\bsrc="assets/([\w.-]+)"', text)}
    inline = " ".join(re.findall(r"<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>", text, re.S))
    return out | {owner[g] for g in re.findall(r"\bGF\w*", strip_comments(inline)) if g in owner}


def scripts_for(body, graph):
    names, owner, refs = graph
    need = set(ALWAYS)
    for mark, script in HOSTS.items():
        if mark in body:
            need.add(script)
    for mark, scripts in WITH_HOST.items():
        if mark in body:
            need.update(scripts)
    modules = set(re.findall(r'data-src="([\w-]+\.html)"', body))
    if "modul-eromuvek.html" in modules:
        modules.add("muszaki.html")            # a blokkszintű részt a modul maga tölti be
    for m in modules:
        need |= module_needs(m, owner)
    if 'id="anReader"' in body:                # a helyben megnyíló elemzések szkriptjei
        for p in sorted((ROOT / "adatelemzesek").glob("*.html")):
            need |= {owner[g] for g in re.findall(r"\bGF\w*", p.read_text(encoding="utf-8")) if g in owner}
    need &= set(names)
    bare = set().union(*(scripts for mark, scripts in WITHOUT_EXTENDS.items() if mark in body))
    todo = list(need)
    while todo:
        n = todo.pop()
        for m in set(refs[n]) | set(() if n in bare else EXTENDS.get(n, ())):
            if m not in need:
                need.add(m)
                todo.append(m)
    return [n for n in HEAD_SCRIPTS if n in need], [n + ".js" for n in BODY_SCRIPTS if n + ".js" in need]


# ------------------------------------------------------------------------------------------------ menü és átirányítás
def countries():
    """Az Országok menü listája: [kód, magyar, angol, van-e oldala]. A nevek forrása a gfeuropa.js NAMES táblája; a négy utolsóról nincs közölt adat, oldaluk sincs."""
    text = (ROOT / "assets" / "gfeuropa.js").read_text(encoding="utf-8")
    block = re.search(r"const NAMES = \{(.*?)\n  \};", text, re.S).group(1)
    names = {k: (hu, en) for k, hu, en in re.findall(r'(\w+): \["([^"]+)", "([^"]+)"\]', block)}
    names.update(IS=("Izland", "Iceland"), MT=("Málta", "Malta"))
    return [[k, hu, en, 0 if k in ("TR", "BY", "IS", "MT") else 1] for k, (hu, en) in names.items() if "_" not in k or k == "DE_LU"]


def menu_data():
    out = []
    for p in PAGES:
        if p.get("parent") or p.get("under"):
            continue
        m = dict(href=p["file"], t=p["menu"][0], en=p["menu"][1], sub=[dict(p["list"])] if p.get("list") else [dict(href=c["file"], t=c["menu"][0], en=c["menu"][1]) for c in PAGES if c.get("parent") == p["file"]])
        own = [c["file"] for c in PAGES if c.get("under") == p["file"]]          # menüpont nélküli oldalak: ott is ez a pont van kijelölve
        out.append(dict(m, own=own) if own else m)
    return out


def menu_html(current):
    """Ugyanaz a szerkezet, mint a gf.js menuHTML függvényében (a kettő egyezését a tests/test_oldalak.js ellenőrzi)."""
    def link(m, state):
        return f'<a href="{m["href"]}"{state} data-en="{esc(m["en"])}">{esc(m["t"])}</a>'
    out = []
    for m in menu_data():
        inner = any(s["href"] == current for s in m["sub"]) or current in m.get("own", ())
        state = ' aria-current="page"' if m["href"] == current else ' aria-current="true"' if inner else ""
        item = link(m, state)
        if m["sub"]:
            sid = "gf-sub-" + m["href"].removesuffix(".html")
            subs = "".join("<li>" + link(s, ' aria-current="page"' if s["href"] == current else "") + "</li>" for s in m["sub"])
            item += (f'<button type="button" class="sub-toggle" aria-expanded="false" aria-controls="{sid}" aria-label="{esc(m["t"])}: almenü"></button>'
                     f'<ul class="sub" id="{sid}">{subs}</ul>')
        out.append(f'<li{" class=" + chr(34) + "has-sub" + chr(34) if m["sub"] else ""}>{item}</li>')
    return "".join(out)


def noscript_nav(root="", en=0):
    links = "".join(f'<a href="{root}{p["file"]}">{esc(p["menu"][en])}</a>' for p in PAGES if not p.get("under"))
    return f'<noscript><nav class="nsnav" aria-label="{("Főmenü", "Main menu")[en]}">{links}</nav></noscript>'


# JavaScript nélküli tájékoztató: (hivatkozás, magyar, angol)
NS_LINKS = [("napenergia-es-arak", "napenergia és árak", "solar energy and prices"), ("nap-es-szel", "nap és szél", "solar and wind"),
            ("importfuggoseg-2020-2026", "importfüggőség", "import dependence"), ("termelesi-mix-2020-2026", "termelési mix", "generation mix"),
            ("arak-europaban", "árak Európában", "prices in Europe")]


def noscript_message(p, en=0):
    root, tail = ("../", "lang=en") if en else ("", "")
    links = ", ".join(f'<a href="{root}adatelemzesek/{n}.html{"?" + tail if tail else ""}">{(hu, eng)[en]}</a>' for n, hu, eng in NS_LINKS)
    about = f'<a href="{root}modszertan.html?modul=1{"&amp;" + tail if tail else ""}">{("Módszertan", "Methodology")[en]}</a>'
    other = f'<a href="../{p["file"]}" lang="hu" hreflang="hu">Magyarul</a>' if en else f'<a href="en/{p["file"]}" lang="en" hreflang="en">In English</a>'
    text = (f"The analysis platform works with JavaScript. Individual analyses: {links}. Data sources and methodology: {about}." if en else
            f"Az elemzőplatform JavaScripttel működik. Az egyedi elemzések: {links}. Az adatforrások és a módszertan: {about}.")
    return f'<noscript><p class="nsmsg">{text} {other}</p></noscript>'


def bodies():
    return {p["file"]: (SRC / p["file"]).read_text(encoding="utf-8") for p in PAGES}


def routes(parts):
    """horgony -> oldal: minden szakasz és minden azonosítóval jelölt doboz, amely csak egy oldalon van."""
    seen = {}
    for name, body in parts.items():
        for i in re.findall(r'<[^>]*?\sid="([\w-]+)"', body):
            seen.setdefault(i, []).append(name)
    out = {i: pages[0] for i, pages in seen.items() if len(pages) == 1 and not i.startswith("h-")}
    late = [i for ids in RUNTIME.values() for i in ids]
    out.update({i: page for page, ids in RUNTIME.items() for i in ids if late.count(i) == 1})
    return dict(sorted(out.items()))


class Tree(HTMLParser):
    """Egy modul <main> eleme alatti fa: (címke, azonosító, gyerekek). A szkriptek és a megjegyzések kimaradnak."""
    VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}

    def __init__(self, text):
        super().__init__()
        self.top, self.stack = [], []
        self.feed(re.search(r"<main\b.*</main>", text, re.S).group(0))

    def handle_starttag(self, tag, attrs):
        node = (tag, dict(attrs).get("id"), [])
        if self.stack:
            self.stack[-1][2].append(node)
        elif tag == "main":
            self.top = node[2]
        if tag not in self.VOID:
            self.stack.append(node)

    def handle_startendtag(self, tag, attrs):
        if self.stack:
            self.stack[-1][2].append((tag, dict(attrs).get("id"), []))

    def handle_endtag(self, tag):
        while any(n[0] == tag for n in self.stack):
            if self.stack.pop()[0] == tag:
                break


def all_ids(nodes, hide=()):
    out = []
    for tag, i, kids in nodes:
        if i and i in hide:
            continue
        if i and tag in ("section", "article", "details", "div", "h2", "h3", "h4") and i not in MODULE_OWN:
            out.append(i)
        out += all_ids(kids, hide)
    return out


def boxes(body):
    """Az oldal beágyazott moduljai sorrendben: (fájl, saját azonosító, a látszó részek azonosítói). A data-only és a data-hide jelentése: gfspa.js, partition()."""
    out = []
    for tag in re.findall(r'<div class="mod"[^>]*\sdata-src="[^"]+"[^>]*>', body):
        at = dict(re.findall(r'\s([\w-]+)="([^"]*)"', tag))
        pick = lambda k: {s.strip().lstrip("#") for s in at.get(k, "").split(",") if s.strip()}
        top, only = Tree((ROOT / at["data-src"]).read_text(encoding="utf-8")).top, pick("data-only")
        if only:
            top = [n for n in top if only & set(all_ids([n]))]
        out.append((at["data-src"], at.get("id"), all_ids(top, pick("data-hide"))))
    return out


def deep(parts):
    """oldal -> {azonosító: hol van}: ami csak egy modul betöltése vagy egy doboz megnyitása után kerül az oldalra.
    A hely a modul fájlja (x.html) vagy a megnyitandó doboz azonosítója. Így minden ábrának és minden fülnek van saját címe."""
    out, known = {}, routes(parts)
    for name, body in parts.items():
        own, at = set(re.findall(r'\sid="([\w-]+)"', body)), {}
        for src, box, ids in boxes(body):
            tabs = re.search(r'data-for="%s">(.*?)</div>' % box, body, re.S) if box else None
            lost = {c for v in re.findall(r'data-cards="([^"]*)"', tabs.group(1)) for c in re.findall(r"#([\w-]+)", v)} - set(ids) if tabs else set()
            if lost:
                raise SystemExit(f"{name}: a fülek olyan részt soroltak be, amely nincs a modulban: {', '.join(sorted(lost))}")
            for i in ids + (re.findall(r'aria-controls="([\w-]+)"', tabs.group(1)) if tabs else []):      # a füleket a betöltés hozza létre
                if i not in own and at.setdefault(i, src) != src:
                    raise SystemExit(f"{name}: a(z) #{i} azonosító két modulban is szerepel, így nincs egyértelmű címe")
        at.update(RUNTIME.get(name, {}))
        taken = [i for i in at if known.get(i, name) != name and i != "forrasok"]      # a technológiai lap #forrasok része csak a saját lapjáról érhető el
        if taken:
            raise SystemExit(f"{name}: ezek az azonosítók egy másik oldal szakaszát jelentik: {', '.join(taken)}")
        if at:
            out[name] = dict(sorted(at.items()))
    return out


def module_redirect(module, page, anchor, parts):
    """A modulfájl önállóan megnyitva az oldalára visz; a mély hivatkozás (muszaki.html#cBal) ugyanahhoz az ábrához, a többi a szakasz elejére."""
    where = {}
    for name in [page] + [p["file"] for p in PAGES if p["file"] != page]:
        for src, _, ids in boxes(parts[name]):
            if src == module:
                for i in ids:
                    where.setdefault(i, name)
    by_page = {}
    for i, name in where.items():
        by_page.setdefault(name, []).append(i)
    table = json.dumps({n: " ".join(sorted(v)) for n, v in sorted(by_page.items())}, separators=(",", ":"))
    return ('<script data-spa-skip>if(!/[?&]modul=1/.test(location.search)&&!window.__GF_SPA){'
            f'var h=location.hash.slice(1),t={table},p=h&&Object.keys(t).filter(function(k){{return(" "+t[k]+" ").indexOf(" "+h+" ")>=0}})[0];'
            'if(p)location.replace(p+location.search+"#"+h);else '
            f'location.replace("{page}"+location.search+"#{anchor}");}}</script>')


REDIRECT = re.compile(r'<script data-spa-skip>.*?location\.replace\("([\w-]+\.html)"\+location\.search\+"#([\w-]+)"\);\}</script>')


def gf_block(parts):
    dump = lambda v: json.dumps(v, ensure_ascii=False, separators=(",", ":"))
    return ("  // [oldalak] – ezt a blokkot a scripts/build_pages.py írja, kézzel ne szerkeszd\n"
            f"  var MENU = {dump(menu_data())};\n"
            f"  var COUNTRIES = {dump(countries())};\n"
            f"  var ROUTES = {dump(routes(parts))};\n"
            f"  var DEEP = {dump(deep(parts))};\n"
            f"  var ALIAS = {dump(ALIAS)};\n"
            "  // [/oldalak]\n")


# ------------------------------------------------------------------------------------------------ oldal
def cards(match):
    out = []
    for name in match.group(1).split(","):
        p = by_file(name.strip())
        out.append(f'<a class="pg-card" href="{p["file"]}">' + both("b", p["menu"]) + both("span", p["h1"]) + "</a>")
    return '<div class="pg-cards">\n      ' + "\n      ".join(out) + "\n    </div>"


def page_head(p):
    nav = "".join(f'<a href="#{i}" data-en="{esc(en)}">{esc(hu)}</a>' for i, hu, en in p.get("nav", ()))
    nav = f'\n    <nav class="pg-nav" id="pgNav" aria-label="Ezen az oldalon">{nav}</nav>' if nav else ""
    if p.get("own_h1"):                        # a Magyarország oldal főcímét az áttekintés adja
        # a rendkívüli jelzés egysoros sávja a lap legtetején van, az ugrósor előtt (széles képernyőn mellette); a szövegét a gfnow.js írja bele
        strip = '  <a class="watch-strip" id="nowStrip" href="#most" data-state="pending">…</a>\n' if p.get("strip") else ""
        return strip + (f'  <header class="pg-head pg-head-nav">{nav}\n  </header>\n' if nav else "")
    return f'  <header class="pg-head">\n    {both("p", p["menu"], " class=" + chr(34) + "pg-eyebrow" + chr(34))}\n    {both("h1", p["h1"])}{nav}\n  </header>\n'


def address(p, en=0):
    """A lap végleges címe; a főoldalé fájlnév nélküli."""
    return BASE + ("en/" if en else "") + ("" if p["file"] == "index.html" else p["file"])


def render(p, parts, graph, template, en=0):
    body = re.sub(r"\{\{cards:([^}]+)\}\}", cards, parts[p["file"]]).rstrip("\n")
    for sec in HERO_FIRST:
        body = re.sub(r'(<section id="%s" [^>]*>.*?</header>)' % sec, r'\1\n    <div class="gh-wait" aria-hidden="true"></div>', body, count=1, flags=re.S)
    head_js, body_js = scripts_for(parts[p["file"]], graph)
    home = p["file"] == "index.html"
    values = {
        "file": p["file"], "title": esc(p["title"][en]), "desc": esc(p["desc"][en]), "lang": ("hu", "en")[en],
        "other_title": f'data-title-{("en", "hu")[en]}="{esc(p["title"][1 - en])}"' + (f' data-title-en="{esc(p["title"][1])}"' if en else ""),
        "locale": ("hu_HU", "en_GB")[en], "other_locale": ("en_GB", "hu_HU")[en],
        # a két nyelvi cím összetartozik; aki egyik nyelvet sem kéri, annak az angolt ajánljuk
        "alternates": "".join(f'<link rel="alternate" hreflang="{k}" href="{address(p, e)}">\n' for k, e in (("hu", 0), ("en", 1), ("x-default", 1))),
        "url": address(p, en), "image": f"{BASE}assets/og/{p['image']}.jpg",
        "verify": '<meta name="google-site-verification" content="_Yn3t9aDYVa3y_Ho_TrVFS2aei-Y2wkyaa6hlVLsRJE">\n' if home and not en else "",
        "head_js": "\n".join(f'<script src="assets/{n}" defer></script>' for n in head_js),
        "css": "".join(f'<link rel="stylesheet" href="assets/{n}">\n' for n in p.get("css", ())),
        "body_js": "\n".join(f'<script src="assets/{n}"></script>' for n in body_js),
        "menu": menu_html(p["file"]), "noscript": noscript_nav("", en), "nsmsg": noscript_message(p, en), "h1": esc(p["h1"][0]), "page_head": page_head(p), "body": body,
        "skip": p["nav"][0][0] if p.get("nav") else "main",
    }
    out = re.sub(r"\{\{(\w+)\}\}", lambda m: values[m.group(1)], template)
    assert "{{" not in out, p["file"]
    return out


LANG_BUTTON = (' lang="en" aria-label="EN – Switch to English">EN</button>', ' lang="hu" aria-label="HU – Váltás magyar nyelvre">HU</button>')


def render_en(p, parts, graph, template, words, missing):
    """Az angol cím lapja: a fej a saját címével, a törzs a kész magyar törzsből fordítva."""
    page, twins = render(p, parts, graph, template, 1), {x["file"] for x in PAGES}
    head, body = page.split("<body", 1)
    head = re.sub(r"<(?:link|script)\b[^>]*>", lambda m: angol_oldal.move(m.group(0), twins), head)
    # a fordító az angol lapon a modulok előtt indul (a magyar lapon halasztott, mert ott induláskor nincs dolga)
    late, first = '<script src="../assets/gfi18n.js" defer></script>\n', '<script src="../assets/gfi18n.js" data-first></script>\n'
    assert head.count(late) == 1, p["file"]
    head, at = head.replace(late, ""), body.index('<script src="assets/', body.index("</footer>"))
    body = body[:at] + first.replace("../", "") + body[at:]
    # a nyelvváltó gomb felirata a másik nyelvé: ezt nem a szótár, hanem a gfi18n.js kezeli
    before, button, after = body.partition(LANG_BUTTON[0])
    assert button, p["file"]
    mark = "<!--nyelvvalto-->"
    text = angol_oldal.english("<body" + before + ">" + mark + "</button>" + after, words, twins, missing)
    assert text.count(">" + mark + "</button>") == 1, p["file"]
    return head + text.replace(">" + mark + "</button>", LANG_BUTTON[1])


def outputs():
    """{fájl: tartalom} – mindaz, amit az építő ír."""
    parts, graph = bodies(), script_graph()
    template = (SRC / "_vaz.html").read_text(encoding="utf-8")
    out = {ROOT / p["file"]: render(p, parts, graph, template) for p in PAGES}
    words, missing = json.loads((SRC / "en.json").read_text(encoding="utf-8")), set()
    out.update({ROOT / "en" / p["file"]: render_en(p, parts, graph, template, words, missing) for p in PAGES})
    if missing:
        raise SystemExit("scripts/pages/en.json: hiányzó angol szöveg:\n  " + "\n  ".join(sorted(missing)))
    gf = ROOT / "assets" / "gf.js"
    code, count = re.subn(r"  // \[oldalak\].*?  // \[/oldalak\]\n", lambda m: gf_block(parts), gf.read_text(encoding="utf-8"), flags=re.S)
    if count != 1:
        raise SystemExit("assets/gf.js: az [oldalak] blokk nem található pontosan egyszer")
    out[gf] = code
    nav = re.compile(r'<noscript><nav class="nsnav".*?</nav></noscript>', re.S)
    for folder in ("", "adatelemzesek", "demo-elemzesek"):
        for path in sorted((ROOT / folder).glob("*.html")):
            if path in out:
                continue
            text = path.read_text(encoding="utf-8")
            new = nav.sub(noscript_nav("../" if folder else ""), text)
            if not folder:                                   # a cél (oldal, szakasz) a modulfájl saját sorából jön, a táblázat az oldalak tartalmából
                new = REDIRECT.sub(lambda m: module_redirect(path.name, m.group(1), m.group(2), parts), new)
            if new != text:
                out[path] = new
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--check", action="store_true", help="nem ír, csak jelzi, ha a tárban lévő oldalak nem a forrásból valók")
    a = ap.parse_args(argv)
    stale = [(p, t) for p, t in outputs().items() if not p.exists() or p.read_text(encoding="utf-8") != t]
    if a.check:
        for p, _ in stale:
            print("ELAVULT:", p.relative_to(ROOT).as_posix(), "– futtasd: python scripts/build_pages.py")
        return 1 if stale else 0
    for p, t in stale:
        p.parent.mkdir(exist_ok=True)
        p.write_text(t, encoding="utf-8", newline="\n")
    print(f"Oldalak: {len(PAGES)}, frissített fájlok: {len(stale)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
