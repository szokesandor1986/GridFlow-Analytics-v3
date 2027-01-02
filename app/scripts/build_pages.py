#!/usr/bin/env python3
"""A többoldalas váz (E02): minden főoldal egy közös mintából épül, a menü (scripts/fomenu.py), a lábléc és az átirányítások egy helyen vannak.

Használat (app/ könyvtárból):  python scripts/build_pages.py          megírja az oldalakat
                               python scripts/build_pages.py --check  csak ellenőriz (a teszt is ezt hívja)

Forrás:    PAGES és MODULES itt lent, a váz a scripts/pages/_vaz.html, az oldalak tartalma a scripts/pages/<oldal>.html.
Kimenet:   a gyökérben lévő 26 oldal; ugyanezek angolul az en/ mappában (E29, scripts/angol_oldal.py); az assets/gf.js jelölt blokkja (menü, régi horgonyok); minden oldal
           JavaScript nélküli menüje. A kimenet a tárban van: a közzététel nem futtat építést.
Kézzel a gyökérben lévő 26 oldalt és az en/ mappát NE szerkeszd: a következő építés felülírja.

A szkriptlista számolt: minden oldal csak azt tölti be, amire a rajta lévő dobozoknak és moduloknak szükségük van.
"""
import argparse
import html
import json
import pathlib
import re
import shutil
import subprocess
import sys
from html.parser import HTMLParser

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import angol_oldal  # noqa: E402
import fomenu  # noqa: E402
from fomenu import both, esc  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "scripts" / "pages"
BASE = "https://europhase.eu/"

# fájl: kérdés (h1), böngészőcím, leírás – (magyar, angol); a menüpontok, a téma és a témasáv a scripts/fomenu.py-ben vannak;
# css: csak ezen az oldalon kellő stíluslap; szakasz: a lapon belüli ugrósor; kép: a megosztókép (assets/og/), amelyet a scripts/build_og.py rajzol
PAGES = [
    dict(file="index.html", h1=("Mi történik most Európában?", "What is happening in Europe right now?"),
         title=("EuroPhase – az európai villamosenergia-rendszer most", "EuroPhase – the European electricity system now"),
         desc=("Független, nem hivatalos elemzések nyilvános adatokból: villamosenergia-árak, határáramlás, termelés és erőművek Európában, országonként is.",
               "Independent, unofficial analyses from public data: electricity prices, cross-border flows, generation and power plants in Europe and by country."),
         image="europa", own_h1=True, css=["gfeuropa.css", "gfstate.css", "gfatlas.css", "gfscene.css"],
         nocss=["gftour.css", "gfflex.css", "gfreg.css", "gfnetwork-inspector.css", "gfsolarday.css", "gfrendszer.css", "gfhero.css", "gfoutlook.css"]),   # E88: a kezdőlapon egyetlen szabályuk sem illik semmire (test_fooldal_browser.py styles)
    # 24 óra lejátszva
    dict(file="egynap.html", h1=("Európa egy napja", "A day in Europe"),
         title=("Európa egy napja – napkelte, naptermelés, ár | EuroPhase", "A day in Europe – sunrise, solar output, price | EuroPhase"),
         desc=("24 óra lejátszva két térképen: hogyan vonul végig a napkelte Európán, hogyan nő vele a naperőművek termelése, és hogyan változik a villamos energia ára.",
               "24 hours on two maps: how sunrise crosses Europe, how solar generation grows with it, and how the price of electricity changes."),
         image="egynap", own_h1=True, css=["gfeuropa.css", "gfegynap.css"]),
    dict(file="orszagok.html", h1=("Hogyan működik egy adott ország?", "How does each country work?"),
         title=("Országok – honnan jön a villamos energia | EuroPhase", "Countries – where electricity comes from | EuroPhase"),
         desc=("Európai országok villamosenergia-rendszere egyenként és egymás mellett: termelés, fogyasztás, import, ár, CO₂-intenzitás és a legnagyobb erőművek.",
               "European electricity systems one by one and side by side: generation, demand, imports, price, CO₂ intensity and the largest power plants."),
         image="orszagok", own_h1=True, css=["gfeuropa.css", "gforszag.css"]),
    dict(file="orszagok-tablazat.html", h1=("Mennyit termelnek és fogyasztanak most az országok?", "How much does each country generate and use now?"),
         title=("Európa országai egy táblázatban | EuroPhase", "European countries in one table | EuroPhase"),
         desc=("Fogyasztás, termelés, szél- és napenergia, határáramlás, ár és CO₂-intenzitás minden európai országra: a legfrissebb értékek, vagy ugyanarra az órára szólók.",
               "Demand, generation, wind, solar, cross-border flow, price and CO₂ intensity for every European country: the latest values, or the values for one hour."),
         image="orszagok-tablazat", css=["gfeuropa.css", "gfstate.css"]),
    dict(file="magyarorszag.html", h1=("Mi történik itthon, részletesen?", "What is happening in Hungary, in detail?"),
         title=("Magyarország – a villamosenergia-rendszer most | EuroPhase", "Hungary – the electricity system now | EuroPhase"),
         desc=("A magyar villamosenergia-rendszer most: termelés, fogyasztás, határáramlás és ár térképen, görbéken és óráról órára.",
               "The Hungarian electricity system now: generation, demand, cross-border flows and price on a map, in curves and hour by hour."),
         image="magyarorszag", own_h1=True,
         go=[("magyar-rendszerallapot.html", "Részletes rendszerállapot →", "Detailed system state →"), ("#nowMapBox", "Térkép ↓", "Map ↓"),
             ("#nowMotion", "Egy nap mozgásban ↓", "One day in motion ↓"), ("#napi", "A nap görbéken ↓", "The day in curves ↓")]),
    dict(file="magyar-rendszerallapot.html", h1=("Részletes rendszerállapot", "Detailed system state"),
         title=("Részletes magyar rendszerállapot | EuroPhase", "Detailed state of the Hungarian system | EuroPhase"),
         desc=("A magyar villamosenergia-rendszer részletesen: mérleg, termelés és kihasználtság technológiánként, a nap menete, a napenergia értéke, összefüggések és CO₂-intenzitás.",
               "The Hungarian electricity system in detail: balance, generation and utilisation by technology, the course of the day, the value of solar, relationships and CO₂ intensity."),
         image="magyar-rendszerallapot",
         nav=[("reszletes", "Számokban", "In numbers"), ("nowDailyTitle", "A nap menete", "The course of the day"), ("energiamerleg", "Energiamérleg", "Energy balance"), ("tipusonkent", "Termelés típusonként", "Generation by type")]),
    dict(file="magyar-eromuvek.html", h1=("Mi termel itthon most?", "What is generating in Hungary now?"),
         title=("Magyar erőművek – mi termel most, egységenként | EuroPhase", "Hungarian power plants – what is generating now, unit by unit | EuroPhase"),
         desc=("Magyarország minden erőműve térképen és listában: a mostani termelés egységenként és típusonként, beépített teljesítmény, működési és villamos rajz.",
               "Every power plant in Hungary on a map and in a list: current generation by unit and type, installed capacity, operating and electrical diagrams."),
         image="eromuvek", nav=[("eromuvek", "Erőművek", "Power plants"), ("pvRun", "Működés", "Operation"), ("pvElec", "Villamos rajz", "Electrical diagram"), ("pHuMap", "Térkép és lista", "Map and list"),
                                ("plant-production", "Termelési adatok", "Generation data"), ("pHuChp", "Hő és villamos energia", "Heat and power")]),
    dict(file="magyar-piac.html", h1=("Mennyibe kerül itthon a villamos energia?", "What does electricity cost in Hungary?"),
         title=("Magyar árak – másnapi ár, olcsó órák, tartalékok | EuroPhase", "Hungarian prices – day-ahead price, cheap hours, reserves | EuroPhase"),
         desc=("A magyar villamosenergia-ár és a szomszédos árak térképen és idősoron, az olcsó és drága órák, árnaptár, előretekintés és a lekötött tartalékok.",
               "The Hungarian electricity price and the prices next door on a map and over time, cheap and expensive hours, a price calendar, outlook and contracted reserves."),
         image="magyar-piac", nav=[("magyar-piac", "Ár és szomszédok", "Price and neighbours"), ("cHuPrice", "Zónaárak", "Zone prices"), ("olcso-orak", "Olcsó órák", "Cheap hours"), ("elore", "Előretekintés", "Outlook")]),
    dict(file="magyar-kiesesek.html", h1=("Melyik erőmű esett ki, és mikor tér vissza?", "Which plant is out, and when is it back?"),
         title=("Erőművi kiesések Magyarországon | EuroPhase", "Power plant outages in Hungary | EuroPhase"),
         desc=("A magyar erőművek közölt kiesései: mennyi teljesítmény hiányzik most, tervezett-e, mi az oka, és mikor tér vissza. Az ENTSO-E és a HUPX közlései alapján.",
               "Reported outages of Hungarian power plants: how much capacity is missing now, whether it was planned, why, and when it returns. Based on ENTSO-E and HUPX notices."),
         image="magyar-kiesesek"),
    dict(file="magyar-halozat.html", h1=("Magyar hálózati térkép", "Hungarian grid map"),
         title=("Magyar hálózati térkép, határáramlás, korlátozások | EuroPhase", "Hungarian grid map, border flows and constraints | EuroPhase"),
         desc=("Határáramlások óráról órára, fizikai és menetrendezett csere, a piacot korlátozó hálózati elemek térképen, és a határkeresztező vezetékek közölt kiesései.",
               "Cross-border flows hour by hour, physical and scheduled exchange, the grid elements that limit the market on a map, and reported outages of cross-border lines."),
         image="magyar-halozat", nav=[("halozat", "Térkép és korlátozások", "Map and constraints"), ("hatar-kiesesek", "Határvezetékek kiesései", "Interconnector outages"), ("hatarok", "Határáramlások", "Border flows"), ("fizikai", "Fizikai és menetrendezett", "Physical and scheduled")]),
    dict(file="magyar-idojaras.html", h1=("Mit okoz az időjárás a termelésben?", "What does the weather do to generation?"),
         title=("Időjárás – hatása a termelésre és a fogyasztásra | EuroPhase", "Weather – its effect on generation and demand | EuroPhase"),
         desc=("Időjárás-térkép Magyarországról, a napsugárzás, a szél és a hőmérséklet a mért termelés és fogyasztás mellett, települések összevetése.",
               "Weather map of Hungary, solar irradiance, wind and temperature next to measured generation and demand, and a comparison of places."),
         image="magyar-idojaras", nav=[("idojaras", "Térkép", "Map"), ("pWxNow", "Most", "Now"), ("idojaras-termeles", "Időjárás és termelés", "Weather and generation")]),
    dict(file="magyar-aszaly.html", h1=("Mennyire száraz a talaj, és mit jelent ez?", "How dry is the soil, and what does it mean?"),
         title=("Aszály és talajnedvesség Magyarországon | EuroPhase", "Drought and soil moisture in Hungary | EuroPhase"),
         desc=("Talajnedvesség és talajhőmérséklet hat mélységben, aszályindex, vízhiány és csapadék az OVF mérőállomásairól, térképen és idősoron, a villamosenergia-rendszer mellett.",
               "Soil moisture and temperature at six depths, drought index, water deficit and rain from the OVF monitoring stations, on a map and over time, next to the electricity system."),
         image="magyar-aszaly",
         nav=[("cNote", "Hogyan olvasd", "How to read it"), ("cMap", "Mérőállomások", "Stations"), ("cSoil", "Talajszelvény", "Soil profile"), ("cDry", "Aszály és vízhiány", "Drought and water deficit"),
              ("cEn", "Kapcsolat a villamosenergia-rendszerrel", "Link to the electricity system")]),
    dict(file="magyar-evek.html", h1=("Hogyan alakult át a magyar rendszer 2019 óta?", "How has the Hungarian system changed since 2019?"),
         title=("Magyar idősorok 2019 óta – termelés, import, ár | EuroPhase", "Hungarian time series since 2019 | EuroPhase"),
         desc=("Havi összesítések 2019 óta: termelés típusonként, a napenergia térnyerése, fogyasztás, déli és esti ár, import és export határonként, éves összefoglaló.",
               "Monthly totals since 2019: generation by type, the rise of solar, demand, midday and evening prices, imports and exports by border, and a yearly summary."),
         image="magyar-evek",
         nav=[("cKey", "12 hónap", "12 months"), ("cMix", "Termelés", "Generation"), ("cSolar", "Napenergia", "Solar"), ("cLoad", "Fogyasztás", "Demand"), ("cDuck", "Déli és esti ár", "Midday and evening price"),
              ("cSame", "Azonos árak", "Same prices"), ("cImp", "Import és export", "Imports and exports"), ("cYear", "Éves összefoglaló", "Yearly summary")]),
    dict(file="stabilitas.html", h1=("Mi történik, ha kiesik egy nagy erőmű?", "What happens when a large power plant trips?"),
         title=("Forgási energia és RoCoF – mi történik kieséskor | EuroPhase", "Rotational energy and RoCoF – when a plant trips | EuroPhase"),
         desc=("Mennyi energiát tárolnak a forgó gépek, hogyan változik a frekvencia egy kiesés után, és mekkora a nem szinkron termelés aránya. Becslések, közölt feltevésekkel.",
               "How much energy rotating machines store, how the frequency changes after an outage, and how large the non-synchronous share is. Estimates with stated assumptions."),
         image="stabilitas",
         nav=[("cNow", "Most", "Now"), ("cTour", "Lépésről lépésre", "Step by step"), ("cCompare", "Két óra", "Two hours"), ("cSupport", "Frekvenciatámogatás", "Frequency support"), ("cAnim", "Első másodpercek", "First seconds"),
              ("cE", "Forgó tömeg", "Rotating mass"), ("cRoc", "RoCoF", "RoCoF"), ("cInv", "Nap és szél", "Solar and wind"), ("cLong", "Hosszabb táv", "Longer term"), ("cZones", "Zónák", "Zones"),
              ("cHow", "Számítás", "Method"), ("nem-szinkron", "Nem szinkron részarány", "Non-synchronous share")]),
    dict(file="frekvencia.html", h1=("Mennyire tér el a frekvencia az 50 Hz-től?", "How far does the frequency stray from 50 Hz?"),
         title=("Hálózati frekvencia – percenként és naponta | EuroPhase", "Grid frequency – by minute and by day | EuroPhase"),
         desc=("Az európai hálózat frekvenciája az elmúlt 24 órában percenként, napi mutatók, eloszlás, és a legnagyobb eltérések időpontja.",
               "The European grid frequency over the past 24 hours by minute, daily indicators, distribution, and when the largest deviations happened."),
         image="frekvencia",
         nav=[("fq_cNow", "Most", "Now"), ("fq_cMin", "24 óra", "24 hours"), ("fq_cDaily", "Napi mutatók", "Daily indicators"), ("fq_cHist", "Eloszlás", "Distribution"), ("fq_cEvents", "Legnagyobb kilengések", "Largest deviations")]),
    dict(file="kiegyenlites.html", h1=("Mennyibe kerül az egyensúly?", "What does it cost to keep the balance?"),
         title=("Kiegyenlítő és szabályozási energia | EuroPhase", "Balancing and regulating energy | EuroPhase"),
         desc=("Mennyi kiegyenlítő energiát használt a magyar rendszerirányító, mennyibe került, eltérési ár, aktivált szabályozási teljesítmény, és mennyire szokatlan a mostani helyzet.",
               "How much balancing energy the Hungarian system operator used and what it cost, the imbalance price, activated capacity, and how unusual the situation is now."),
         image="kiegyenlites", nav=[("kiegyenlites", "Stresszradar", "Stress radar"), ("tartalekok", "Lekötött tartalékok", "Contracted reserves"), ("rendszeregyensuly", "Szabályozás és eltérési ár", "Regulation and imbalance price"), ("ajanlatok", "Ajánlatok", "Bids")]),
    dict(file="rampak.html", h1=("Mekkora ugrást kell követni esténként?", "How steep is the evening ramp?"),
         title=("Nettó terhelés és esti rámpa | EuroPhase", "Net load and the evening ramp | EuroPhase"),
         desc=("Fogyasztás és előrejelzése, a nap- és szélerőművek termelése, és ami utánuk marad: a nettó terhelés és az esti rámpa óráról órára, tíz ajánlattételi zónára.",
               "Demand and its forecast, solar and wind generation, and what remains after them: net load and the evening ramp hour by hour, for ten bidding zones."),
         image="rampak", nav=[("rampak", "24 óra", "24 hours"), ("fedezet", "Mi fedezi?", "What covers it?"), ("nettoterheles", "Több nap, országok", "More days, countries"), ("oraparok", "Órapárok", "Hour pairs")]),
    dict(file="tarolas.html", h1=("Mennyit segít és mennyit keres egy tároló?", "What is energy storage worth?"),
         title=("Energiatárolás – akkumulátor és szivattyús tározó | EuroPhase", "Energy storage – batteries and pumped storage | EuroPhase"),
         desc=("Mennyit keresne egy akkumulátor a villamos energia árán, mennyit vágna le a magyar csúcsterhelésből, és mikor töltenek és termelnek Európa szivattyús tározói.",
               "How much a battery would earn on electricity prices, how much it would cut from Hungary's peak, and when Europe's pumped storage plants charge and generate."),
         image="tarolas", css=["gfeuropa.css", "gfeugaz.css", "gfeuan.css", "gfarak.css", "gftarolas.css"],
         nav=[("akku", "Akkumulátor bevétele", "Battery revenue"), ("nowBattery", "Csúcscsökkentés", "Peak shaving"), ("kerdes-tarozo", "Szivattyús tározók", "Pumped storage"), ("tarozo", "Lélegző tározó", "Breathing reservoir")]),
    dict(file="magyar-foldgaz.html", h1=("Honnan jön, és mennyi van tárolva?", "Where does it come from, and how much is stored?"),
         title=("Magyar földgáz – tárolók, határpontok, vezetékek | EuroPhase", "Hungarian natural gas – storage, border points, pipelines | EuroPhase"),
         desc=("A magyar földgázrendszer: a tárolók töltöttsége, a határpontok napi forgalma, a vezetékhálózat, a kiesések és a havi gázmérleg.",
               "The Hungarian gas system: storage fullness, daily flows at the border points, the pipeline network, outages and the monthly gas balance."),
         image="magyar-foldgaz", nav=[("gaz", "Tárolók és vezetékek", "Storage and pipelines"), ("pGzWay", "A földgáz útja", "The path of gas"), ("pGzOut", "Kiesések", "Outages"), ("pGzAll", "Részletesen", "In detail")]),
    dict(file="magyar-elemzesek.html", h1=("Mit mutatnak a hosszú idősorok?", "What do the long time series show?"),
         title=("Magyar elemzések – konkrét kérdések, valódi adatokból | EuroPhase", "Hungarian analyses – specific questions, real data | EuroPhase"),
         desc=("Adatvezérelt elemzések Magyarországról: napenergia és árak, importfüggőség, termelési mix, rugalmasság. Az ábrák az adatfrissítéssel együtt újraszámolódnak.",
               "Data-driven analyses of Hungary: solar power and prices, import dependence, generation mix, flexibility. The charts are recalculated with every data update."),
         image="magyar-elemzesek", css=["gfeuan.css"]),
    dict(file="eromuvek.html", h1=("Mi termel, hol és hogyan?", "What generates, where and how?"),
         title=("Erőművek – mi termel, hol és hogyan | EuroPhase", "Power plants – what generates, where and how | EuroPhase"),
         desc=("Európa erőművei térképen, erőművenként sémarajzzal, végigvezetett animációval, 3D nézettel és villamos rajzzal, és hogyan működnek a technológiák.",
               "Power plants of Europe on a map, each with a schematic, a guided animation, a 3D view and an electrical diagram, and how the technologies work."),
         image="eromuvek", css=["gfeuropa.css", "gferomuvek.css"],
         nav=[("eromuterkep", "Térkép", "Map"), ("villamos", "Rajzok", "Drawings"), ("hogyan", "Hogyan működnek?", "How do they work?")]),
    # egy technológia oldala közös sablonból (?t=nuclear); a menüben a katalógusa van kijelölve
    dict(file="technologia.html", menu=("Egy technológia belülről", "Inside a technology"), h1=("Hogyan működnek az erőművek?", "How do power plants work?"),
         title=("Erőművi technológiák – hogyan működnek | EuroPhase", "Power plant technologies – how they work | EuroPhase"),
         desc=("Atomerőmű, gázerőmű, vízerőmű, szélerőmű, naperőmű, akkumulátoros tároló és alállomás: mozgó rajz, végigvezetett animáció, európai térkép és friss termelés.",
               "Nuclear, gas, hydro, wind and solar plants, battery storage and substations: moving drawings, guided animations, a map of Europe and current generation."),
         image="technologia", own_h1=True, css=["gfeuropa.css", "gferomuvek.css"]),
    dict(file="piac.html", h1=("Mennyibe kerül, és merre áramlik?", "What does it cost, and where does it flow?"),
         title=("Piac és hálózat – árak és határáramlás | EuroPhase", "Market and grid – prices and cross-border flows | EuroPhase"),
         desc=("Másnapi villamosenergia-árak és fizikai határáramlás Európában: lejátszható ártérkép, áramlási térkép, a zónák összevetése és több éves trendek.",
               "Day-ahead electricity prices and physical cross-border flows in Europe: an animated price map, a flow map, zone comparisons and multi-year trends."),
         image="piac"),
    dict(file="gaz.html", h1=("Mennyi gáz van Európa tárolóiban?", "How much gas does Europe have in storage?"),
         title=("Földgáz Európában – tárolók, LNG, erőművek | EuroPhase", "Natural gas in Europe – storage, LNG, power plants | EuroPhase"),
         desc=("Európa gáztárolói napról napra, lejátszható térképen 2021 óta: töltöttség országonként, a telek összevetése, az LNG-terminálok betáplálása és a gázerőművek részaránya.",
               "Europe's gas storage day by day on an animated map since 2021: fullness by country, winters compared, LNG terminal send-out and the share of gas-fired power."),
         image="foldgaz", own_h1=True, css=["gfeuropa.css", "gfatlas.css", "gfeugaz.css"]),
    dict(file="gaz-halozat.html", h1=("Hol lépi át a gáz Európa határait?", "Where does gas cross Europe's borders?"),
         title=("Európai gázhálózat – vezetékek, határpontok, áramlás | EuroPhase", "European gas network – pipelines, border points, flows | EuroPhase"),
         desc=("Nagyítható térkép Európa földgáz-szállítóvezetékeiről, a határpontokról, az LNG-terminálokról és a tárolókról, a magyar határokon a közölt napi áramlással.",
               "A zoomable map of Europe's gas transmission pipelines, border points, LNG terminals and storage sites, with the reported daily flow at the Hungarian borders."),
         image="gaz-halozat", own_h1=True, css=["gfeuropa.css", "gfatlas.css", "gfgazhalo.css"]),
    dict(file="elemzesek.html", h1=("Hogyan változott a villamos energia ára Európában?", "How has the price of electricity changed in Europe?"),
         title=("Elemzések – villamosenergia-árak Európában 2019 óta | EuroPhase", "Analyses – electricity prices in Europe since 2019 | EuroPhase"),
         desc=("Európa villamosenergia-árai hónapról hónapra mozgó térképen 2019 óta, a negatív árú órák, importfüggőség, esti rámpa és CO₂-intenzitás.",
               "Europe's electricity prices month by month on an animated map since 2019, negative-price hours, import dependence, the evening ramp and CO₂ intensity."),
         image="elemzesek", own_h1=True, css=["gfeuropa.css", "gfeugaz.css", "gfeuan.css", "gfarak.css"]),
    dict(file="tudasbazis.html", h1=("Hogyan működik?", "How does it work?"),
         title=("Tudásbázis – hogyan működnek az erőművek és a tárolók | EuroPhase", "Knowledge base – how power plants and storage work | EuroPhase"),
         desc=("Erőművek, energiatárolók és hálózati berendezések belülről: mozgó rajzok, végigvezetett animációk, és hogy Európában hány van belőlük.",
               "Power plants, energy storage and grid equipment from the inside: moving drawings, guided animations, and how many of each there are in Europe."),
         image="tudasbazis", css=["gfeuropa.css", "gferomuvek.css"],
         nav=[("polc-ter", "Nap, szél, víz", "Sun, wind, water"), ("polc-ho", "Atom és hő", "Nuclear and thermal"), ("tuzeloanyagok", "Más tüzelőanyagok", "Other fuels"), ("polc-tar", "Tárolás", "Storage"), ("polc-hal", "Hálózat", "Grid")]),
    dict(file="kerdesek.html", h1=("Mire vagy kíváncsi?", "What would you like to know?"),
         title=("Összes kérdés az energiarendszerről | EuroPhase", "All questions about the energy system | EuroPhase"),
         desc=("Több mint hatvan kérdés az európai villamosenergia- és gázrendszerről, témák szerint. Mindegyik egy ábrára, térképre vagy szimulációra visz, amely megválaszolja.",
               "More than sixty questions about Europe's electricity and gas systems, by topic. Each leads to a chart, map or simulation that answers it."),
         image="kerdesek", css=["gfeuropa.css"]),
    dict(file="egyensuly.html", h1=("Miért kell minden pillanatban egyensúly?", "Why must the grid balance at every moment?"),
         title=("Egyensúly és frekvencia, lépésenként | EuroPhase", "Balance and frequency, step by step | EuroPhase"),
         desc=("Lépésenként: mi történik a frekvenciával, ha hiányzik a termelés, és mi hozza vissza. Utána röviden az atom-, gáz-, víz-, szél- és naperőmű működése.",
               "Step by step: what happens to the frequency when generation is missing, and what brings it back. Then how nuclear, gas, hydro, wind and solar plants work, in brief."),
         image="egyensuly", nav=[("x_balance", "Egyensúly és frekvencia", "Balance and frequency"), ("x_nuclear", "Atomerőmű", "Nuclear plant"), ("x_gas", "Gázturbina", "Gas turbine"),
              ("x_hydro", "Vízerőmű", "Hydro plant"), ("x_wind", "Szélerőmű", "Wind turbine"), ("x_solar", "Napelem", "Solar panel")]),
    dict(file="adatok.html", h1=("Honnan van, és mennyire pontos?", "Where does it come from, and how accurate is it?"),
         title=("Adatok – lefedettség, források, módszertan | EuroPhase", "Data – coverage, sources, methodology | EuroPhase"),
         desc=("Melyik országról milyen adat van meg, és milyen friss; az adatforrások listája, a számítások leírása és az adatok korlátai.",
               "What data is available for each country and how fresh it is; the list of data sources, how the figures are calculated, and the limits of the data."),
         image="adatok"),
    dict(file="adattar.html", h1=("Historikus adattár", "Historical data archive"),
         title=("Adattár – historikus adatok böngészése és letöltése | EuroPhase", "Data archive – browse and download historical data | EuroPhase"),
         desc=("Európai villamosenergia-adatok évekre visszamenőleg: időszak, felbontás, összehasonlítás és letöltés egy helyen.",
               "European electricity data going back years: period, resolution, comparison and download in one place."),
         image="adattar"),
]

for _p in PAGES:
    _p.setdefault("menu", fomenu.page_name(_p["file"]))      # az oldal neve: a rá mutató menüpont neve (a megosztókép is ezt írja ki)

# A régi, egyoldalas felület horgonyai, amelyek ma már más néven élnek. A többi régi horgony azonosítója változatlan, azokat
# az építő az oldalak tartalmából veszi.
ALIAS = {
    "rendszerallapot": "most", "figyelo": "most", "terkepek": "piac", "historikus": "adattar",
    "technologiak": "katalogus",      # a Tudásbázis E57 előtti kártyái
    "tabPiacEu": "europa", "tabPiacHu": "magyar-piac",
    # az E11–E53 fülei: a tartalmuk ma nyitott szakasz (E54), a címük él tovább
    "nowPMap": "nowMapBox", "nowPDay": "nowMotion", "nowPPrice": "nowPriceClock", "pNetDay": "napigorbek", "pNetSk": "skCard", "pNetOut": "net", "pNetAll": "reszletes",
    "pWxMap": "idojaras", "pWxAll": "idojaras-termeles", "pPrCal": "gfPriceCal", "pPrOut": "gfOutlook", "magyar-nap": "nowMotion", "pGzMap": "gaz",
    "pEuGen": "magyar-evek.html#cMix", "pHuLoad": "magyar-evek.html#cLoad", "pHuDuck": "magyar-evek.html#cDuck", "pHuCmp": "magyar-evek.html#cSame", "pEuYear": "magyar-evek.html#cYear",
    "pEuFlow": "piac.html#cFmap", "pEuPrice": "piac.html#cEu", "pEuMap": "piac.html#cMap", "pEuCmp": "piac.html#cZone",
    "nowMix": "magyar-eromuvek.html#h-tech", "nowSystemTitle": "magyar-eromuvek.html#h-tech", "gh-elemzesek": "gh-rampak",      # E61
    "nowMap": "nowMapBox", "integrated-map": "nowMapBox", "nowDayPower": "magyar-rendszerallapot.html#nowDailyTitle",      # E62: az élő oldalon működő címek
    "egNums": "gaz-terkep", "egRank": "gaz-terkep", "egLine": "gaz-terkep", "egPlay": "gaz-terkep", "egRange": "gaz-terkep", "egWhen": "gaz-terkep", "egWin": "gaz-terkep",      # E73: a régi gáztérkép részei
    "pInTour": "cTour", "pInNow": "cE", "pInRes": "cCompare", "pInLong": "cLong", "pInZone": "cZones", "pInHow": "cHow", "pStNow": "kiegyenlites", "pStHr": "cHr", "pStTbl": "cTbl", "pStHow": "st_cHow",
}
# Azonosítók, amelyeket csak a futó kód tesz ki, de hivatkozás mutathat rájuk: azonosító -> az a doboz vagy modul, amelyet meg kell nyitni, hogy elkészüljön
RUNTIME = {
    "magyarorszag.html": dict({i: "nowHost" for i in ("dtPano", "nowMapBox", "nowWatch", "nowPulse", "nowNums", "rzHost", "nowMotion")}),
    "magyar-rendszerallapot.html": dict({i: "nowDetailHost" for i in ("nowDailyTitle", "nowDetail", "nowDaySelect", "nowSolarValue", "nowCorrelation")}),
    "magyar-idojaras.html": dict(wxPick="wxHost", **{"gh-idojaras": "idojaras"}),
    "magyar-aszaly.html": dict(hChart="aszaly"),
    "magyar-eromuvek.html": {"gh-eromuvek": "eromuvek"},
    "rampak.html": {"gh-rampak": "rampak", "nowRampComponents": "rpHost", "nowRelations": "rpHost"},
    "kiegyenlites.html": {i: "gfReserves" for i in ("olResMw", "olResPrice", "olBal")},
    "magyar-piac.html": {"nowPriceClock": "dayHost", "olLoad": "gfOutlook", "olGen": "gfOutlook"},
    "magyar-foldgaz.html": {"gzRelation": "gzHost", "gh-gaz": "gaz"},
    "piac.html": {"pmSel": "prHost", "euTable": "europa.html"},
    "tudasbazis.html": {"adatlap-gas": "emRest", "adatlap-oil": "emRest", "adatlap-oil_shale": "emRest"},
    "elemzesek.html": {"kerdes-" + q: "eaHost" for q in ("naphullam", "import", "rampa", "arak", "co2", "forgotomeg")},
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
gfiso-bess gfiso-reactors gfiso-hydro gfiso-hydrores gfiso-tidal gfiso-geo gfiso-phs gfiso-caes gfiso-h2 gfiso-syn gfiso-pst gfiso-agr gfiso-laes gfiso-fly gfiso-heat gfiso-flow gfiso-smr gfiso-ccs gfiso-dual gfiso-inv gfiso-offshore gfiso-csp gfiso-ocgt gfiso-coal gfiso-wte gfiso-bio gfiso-chp gfiso-hvdc gfhvdc gfsolarday gfrendszer gfhero gfengineering gfmap-replay gfscene gfnow gfpulse gfcoverage gffriss gfkerdeslista gfkerdes gfeumap gfeuropa gfeupanel gfstate gfatlas gfgassites gfgasnet gfeugaz gfgazmap gfgazhalo gfegynap gforszag gftech gfplantmap gferomuvek gfkatalogus gftechpage gftarozo gfeuan gfeuan2 gfarak gftarolas gframpa gfspa gfreading gfpage""".split()
ALWAYS = ["gfi18n.js", "gfcreator.js", "gfshare.js", "gfmotion.js", "gfspa.js", "gfreading.js", "gfpage.js"]
# Doboz vagy jelölő az oldal tartalmában -> a szkript, amely megtölti (a többit a hivatkozások húzzák be).
HOSTS = {
    'id="nowHost"': "gfnow.js", 'id="nowDetailHost"': "gfnow.js", 'id="flexHost"': "gfflex.js", 'id="regHost"': "gfreg.js", 'id="pvHost"': "gfplants3.js", 'id="wxHost"': "gfwx3.js",
    'id="chpHost"': "gfchp.js", 'id="gzHost"': "gfgas3.js", 'id="lngHost"': "gfgas3.js", 'id="gzOutHost"': "gfoutage.js", 'id="outHost"': "gfoutage.js", 'id="netMap"': "gfmap.js",
    'id="txHost"': "gfoutage.js", 'id="cnHost"': "gfcnec.js", 'id="prHost"': "gfmarket3.js", 'id="prHuHost"': "gfmarket3.js", 'id="gfPriceCal"': "gfpulse.js", 'id="gfOutlook"': "gfoutlook.js", 'id="gfReserves"': "gfoutlook.js", 'id="rpHost"': "gframpa.js",
    'id="covHost"': "gfcoverage.js", 'id="kqList"': "gfkerdes.js", 'id="frHost"': "gffriss.js", 'id="euMap"': "gfeuropa.js", 'id="rsHost"': "gfstate.js", 'id="euNums"': "gfeupanel.js", 'id="nnPlay"': "gfegynap.js", 'id="egMap"': "gfeugaz.js", 'id="gnTable"': "gfgazhalo.js", 'id="arMap"': "gfarak.js", 'id="akChart"': "gfarak.js", 'id="tlBattery"': "gftarolas.js", 'id="tlPumped"': "gfeuan.js", 'id="cxPath"': "gforszag.js", 'id="emMap"': "gferomuvek.js", 'id="polc-ter"': "gfkatalogus.js", 'id="tcPic"': "gftechpage.js", 'id="tzHost"': "gftarozo.js", 'id="eaHost"': "gfeuan.js", 'id="gfHistoryCompare"': "gfhistory-compare.js", "data-gf-engineering": "gfengineering.js",
    # a szakaszok fejlécábrái (GFHero.SPECS)
    'id="eromuvek"': "gfhero.js", 'id="rampak"': "gfhero.js", 'id="idojaras"': "gfhero.js", 'id="gaz"': "gfhero.js", 'id="modszertan"': "gfhero.js",
}
# Oldalak, ahol az első képernyőn fejlécábra lesz: a helyét már a HTML lefoglalja (assets/gfpages.css, .gh-wait), hogy ne tolja le a tartalmat.
HERO_FIRST = ("eromuvek", "rampak")
# Nem exportáló kiegészítők: a megnevezett szkripttel együtt töltődnek.
EXTENDS = {
    "gftour.js": ["gftour-solartrack.js", "gftour-csp.js", "gftour-coal.js", "gftour-wte.js", "gftour-bio.js", "gftour-chp.js", "gftour-hvdc.js", "gftour-offshore.js", "gftour-hydro.js", "gftour-hydrores.js", "gftour-tidal.js", "gftour-geo.js", "gftour-phs.js", "gftour-caes.js", "gftour-h2.js", "gftour-syn.js", "gftour-pst.js", "gftour-agr.js", "gftour-laes.js", "gftour-fly.js", "gftour-heat.js", "gftour-flow.js", "gftour-smr.js", "gftour-ccs.js", "gftour-dual.js", "gftour-inv.js", "gftour-ccgt.js", "gftour-ocgt.js", "gftour-nuclear.js", "gftour-reactors.js", "gftour-solar.js", "gftour-substation.js", "gftour-battery.js"],
    "gfplant-scenes.js": ["gfplant-scenes2.js", "gfplant-scenes3.js", "gfplant-ke.js", "gfplant-el.js"],
    "gfinertia.js": ["gftour-inertia.js"],
    "gfeuan.js": ["gfeuan2.js"],
}
# Ahol a kiegészítőkből semmi sem kell: jelölő -> a szkriptek, amelyek itt a kiegészítőik nélkül töltődnek.
# A Magyar erőművek oldal a gftour.js-ből csak a szélerőmű rajzát mutatja, az magában a gftour.js-ben van; a többi vezetett rajz a Technológia oldalé.
# Az Energiatárolás oldal a gfeuan.js egyetlen kérdését mutatja; a gfeuan2.js további három kérdése az Elemzéseké.
WITHOUT_EXTENDS = {'id="pvHost"': {"gftour.js"}, 'id="tlPumped"': {"gfeuan.js"}}
# Feltételes hivatkozások: a kód a másik modul nélkül is teljes (`root.X &&` őrrel), ezért önmagában nem húzza be.
# Kulcs: a hivatkozó fájl; érték: a globális nevek. A None a közös indító: mindenre hivatkozik, de csak a meglévő dobozokhoz nyúl (HOSTS).
OPTIONAL = {
    "gfpage.js": None,
    "gfplants3.js": {"GFTour", "GFPlant", "GFPlantScenes"},                 # csak az erőműnézet (pvHost) rajzolja, a közös adatbetöltés nem
    "gfgas3.js": {"GFNow", "GFGasPipes", "GFGasLink"},                       # közös segédfüggvény, ha már betöltődött; a hazai vezetékek és az időjárás-kapcsolat csak a magyar oldalon (WITH_HOST)
    "gftech.js": None,                                                       # csak megnevezi a térbeli rajzokat; a gferomuvek.js kérésre tölti be őket
    "gferomuvek.js": {"GFPlants3", "GFEngineering", "GFTour"},               # a négy nézet rajzai csak a kiválasztott erőműhöz töltődnek
    "gfspa.js": {"GFPub"},                                                   # az elemzés-olvasó ábrái
    "gfi18n.js": {"GFOutage"},
    # az európai nap jelenete: a sáv közelébe görgetve tölti be a gfeuropa.js
    "gfeuropa.js": {"GFState", "GFEuPanel", "GFEuDay", "GFEuWx", "GFAtlas", "GFEuCap", "GFEuGaz", "GFGazMap", "GFGasSites", "GFEuGrid", "GFHvdc", "GFEuEnergy", "GFFlowFilm", "GFScene", "GFEuAn", "GFQuestions"},
    "gfkerdes.js": {"GFEuropa", "GFEuMap", "GFEuAn"},                       # az élő képekhez csak akkor tölti be őket, ha ilyen kártya kerül a képernyőre
}
OPTIONAL["gfeuwx.js"] = {"GFAtlas", "GFEuCap"}                              # a gfeuropa.js sorrendben tölti be őket
OPTIONAL["gfatlas.js"] = {"GFEuMap10"}                                     # a részletes alaptérkép csak nagyításkor töltődik
# Ami feltételes, de ezen az oldalon kell: doboz -> szkriptek
WITH_HOST = {
    'id="pvHost"': ["gftour.js", "gfplant.js", "gfplant-scenes.js", "gfplant-i18n.js", "gfplant-en.js"],
    'id="anReader"': ["gfpub.js"],
    'id="outHost"': ["gfplants3.js", "gfmap.js"], 'id="txHost"': ["gfplants3.js"], 'id="gzOutHost"': ["gfplants3.js"], 'id="dayHost"': ["gfplants3.js", "gfsystem.js", "gfpulse.js"],      # a közös adatcsomag (GFPlants3.shared)
    'id="gzHost"': ["gfgrid-gas.js", "gfgaslink.js"],
    "data-hero-slot": ["gfplants3.js"],                                      # a fejlécábra adatai
    'id="gfPriceCal"': ["gfnow.js"],                                         # az ártérkép tartaléka a Piac oldalon (GFNow.mountPrices)
}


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


def noscript_nav(root="", en=0):
    links = "".join(f'<a href="{root}{page}">{esc(name[en])}</a>' for page, name in fomenu.noscript_pages())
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
    A hely a modul fájlja (x.html) vagy a megnyitandó doboz azonosítója. Így minden ábrának van saját címe."""
    out, known = {}, routes(parts)
    for name, body in parts.items():
        own, at = set(re.findall(r'\sid="([\w-]+)"', body)), {}
        for src, box, ids in boxes(body):
            for i in ids:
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
            f"  var MENU = {dump(fomenu.template())};\n"
            f"  var WHERE = {dump({p['file']: fomenu.where(p['file']) for p in PAGES})};\n"
            f"  var ROWS = {dump(fomenu.rows())};\n"
            f"  var SPOTS = {dump(fomenu.spots())};\n"
            f"  var FOOT = {dump(foot_links())};\n"
            f"  var COUNTRIES = {dump(countries())};\n"
            f"  var ROUTES = {dump(routes(parts))};\n"
            f"  var DEEP = {dump(deep(parts))};\n"
            f"  var ALIAS = {dump(ALIAS)};\n"
            "  // [/oldalak]\n")


# ------------------------------------------------------------------------------------------------ oldal
def page_head(p):
    top = fomenu.strip(p["file"])              # a második menüsor: területváltó és a téma feladatai
    # ami a második sorban is megvan, azt telefonon az ugrósor nem ismétli (.dup, gfpages.css); kivétel az Erőművek Rajzok gombja
    above = set(re.findall(r'class="ta" href="([^"]*)"', fomenu.row(*fomenu.where(p["file"])[2:])))
    dup = lambda href: ' class="dup"' if href in above and href != "eromuvek.html#villamos" else ""
    nav = "".join(f'<a{dup(p["file"] + "#" + i)} href="#{i}" data-en="{esc(en)}">{esc(hu)}</a>' for i, hu, en in p.get("nav", ()))
    nav = f'  <nav class="pg-nav" id="pgNav" aria-label="Ezen az oldalon">{nav}</nav>\n' if nav else ""      # tartalomjegyzék az oldal elején
    if p.get("own_h1"):                        # az oldal főcímét az első szakasza adja
        # a magyar oldal teteje: közvetlen ugrások a rendszer mérlegétől, mellettük a rendkívüli jelzés egysoros sávja (szövegét a gfnow.js írja bele)
        go = "".join(f'<a{dup(href)} href="{href}" data-en="{esc(en)}">{esc(hu)}</a>' for href, hu, en in p.get("go", ()))
        strip = f'  <div class="pg-top"><a class="watch-strip" id="nowStrip" href="#most" data-state="pending">…</a><nav class="pg-nav" aria-label="Ezen az oldalon">{go}</nav></div>\n' if go else ""
        return top + strip + nav
    return top + f'  <header class="pg-head">\n    {both("h1", p["h1"])}{fomenu.area(p["file"])}\n  </header>\n{nav}'


def foot_links():
    """A lábléc közös hivatkozásai; a különálló elemzések láblécébe ugyanezt a gf.js írja."""
    return "".join(both("a", fomenu.ITEMS[c]["t"], f' href="{fomenu.ITEMS[c]["href"]}"') for c in fomenu.FOOT)


def address(p, en=0):
    """A lap végleges címe; a főoldalé fájlnév nélküli."""
    return BASE + ("en/" if en else "") + ("" if p["file"] == "index.html" else p["file"])


def tech_cards(shelf):
    """A Tudásbázis katalógusának egy csoportja: kártyák a technológiák oldalaira. A név és a sorrend forrása az assets/gftech.js (TECHS, SHELVES); a rajzot és az
    erőművek számát a gfkatalogus.js teszi bele. Így a hivatkozások JavaScript nélkül is megvannak, és a kártyák helye előre foglalt."""
    text = (ROOT / "assets" / "gftech.js").read_text(encoding="utf-8")
    techs, shelves = text[text.index("const TECHS = ["):text.index("const BRIEFS = [")], text[text.index("const SHELVES = ["):]
    names = dict((i, (hu, en)) for i, hu, en in re.findall(r'^    \{ id: "(\w+)",.*?[ {]t: \["([^"]+)", "([^"]+)"\]', techs, flags=re.S | re.M))
    has = re.findall(r'"(\w+)"', re.search(r'\{ id: "%s", t: [^\n]*?has: \[([^\]]+)\]' % shelf, shelves).group(1))
    return "".join(f'\n      <a class="em-card" href="technologia.html?t={i}" data-tech="{i}"><span class="pic" aria-hidden="true"></span>{both("b", names[i])}<span class="n" data-i18n-ignore>&nbsp;</span></a>' for i in has) + "\n    "


def questions():
    """A kérdésgyűjtemény (assets/gfkerdeslista.js): soronként egy kérdés, érvényes JSON."""
    text = (ROOT / "assets" / "gfkerdeslista.js").read_text(encoding="utf-8")
    return json.loads(text[text.index("LIST = [") + 7:text.index("\n]; if (") + 2])


QUESTION_TOPICS = (("stab", "Rendszerstabilitás", "System stability"), ("ero", "Erőművek", "Power plants"), ("tar", "Energiatárolás", "Energy storage"),
                   ("piac", "Piac és hálózat", "Market and grid"), ("meg", "Megújulók", "Renewables"), ("gaz", "Földgáz", "Natural gas"))


def question_cards():
    """Az „Összes kérdés” oldal kártyái témánként; a hivatkozások JavaScript nélkül is működnek, a képet a gfkerdes.js teszi bele."""
    out, rows = [], questions()
    for s, hu, en in QUESTION_TOPICS:
        out.append(f'\n      <div class="ka-t" data-s="{s}">{both("h2", (hu, en))}<div class="ka-rows">' + "".join(
            f'\n        <a href="{esc(q["href"])}" data-q="{q["id"]}"><span class="pic" aria-hidden="true"></span>{both("b", q["t"])}{both("span", q["d"])}</a>' for q in rows if q["s"] == s) + "\n      </div></div>")
    return "".join(out) + "\n    "


def render(p, parts, graph, template, en=0):
    body = parts[p["file"]].replace("{{magyar-oldalak}}", fomenu.hungary_cards()).rstrip("\n")
    body = re.sub(r"\{\{polc-(\w+)\}\}", lambda m: tech_cards(m.group(1)), body).replace("{{kerdesek}}", question_cards() if "{{kerdesek}}" in body else "")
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
        "menu": fomenu.menu_html(p["file"]), "foot": foot_links(), "noscript": noscript_nav("", en), "nsmsg": noscript_message(p, en), "h1": esc(p["h1"][0]), "page_head": page_head(p), "body": body,
        "skip": p["nav"][0][0] if p.get("nav") else "main",
    }
    for n in p.get("nocss", ()):                                                     # a közös stíluslapok közül az oldal nem használja: le sem töltődik
        line = f'<link rel="stylesheet" href="assets/{n}">\n'
        assert template.count(line) == 1, n
        template = template.replace(line, "")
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
    words = {**{q[k][0]: q[k][1] for q in questions() for k in "td"}, **words}      # a kérdések angolja a saját fájljukban van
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
    if shutil.which("node"):                                                 # a kereső tárgymutatója a kész oldalakból épül
        return subprocess.run(["node", str(ROOT / "scripts" / "build_kereso.js")]).returncode
    print("A kereső tárgymutatója nem frissült (nincs node): node scripts/build_kereso.js")
    return 0


if __name__ == "__main__":
    sys.exit(main())
