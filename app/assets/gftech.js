/* EuroPhase – technológiai katalógus (E13): mit mutat egy technológiaoldal, és melyik erőműtípus tartozik hozzá. Csak adat és tiszta számolás,
   felület nélkül; a térkép (gferomuvek.js), a technológiaoldal (gftechpage.js) és a teszt (tests/test_gftech.js) közösen használja.
   A „jellemző értékek” forrása számonként: DEA, EIA vagy a végigvezetett animáció példagépe (EX). Levezetés: docs/40-technologia-adatok.md.
   Szöveg mindig [magyar, angol]. Global: GFTech. */
(function (root, factory) {
  const api = factory(root); if (typeof module === "object" && module.exports) module.exports = api; else root.GFTech = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const SRC = {
    DEA: ["Dán Energiaügynökség és Energinet: Technology Data – Generation of Electricity and District Heating, illetve Energy Storage; a 2020-as oszlop.", "Danish Energy Agency and Energinet: Technology Data – Generation of Electricity and District Heating, and Energy Storage; the 2020 column.", "https://ens.dk/technologydata"],
    EIA: ["U.S. Energy Information Administration, EIA-860 adatlap, 2025-ös adatév (üzemelő egységek); a PUDL-adatbázisból (Catalyst Cooperative, CC BY 4.0).", "U.S. Energy Information Administration, Form EIA-860, data year 2025 (operating units); from the PUDL database (Catalyst Cooperative, CC BY 4.0).", "https://www.eia.gov/electricity/data/eia860/"],
    HV: ["Az üzemeltetők és a gyártó közlése: TenneT és Hitachi Energy (NordLink), National Grid (Viking Link).", "Statements of the operators and the manufacturer: TenneT and Hitachi Energy (NordLink), National Grid (Viking Link).", "https://www.hitachienergy.com/case-studies/nordlink"],
    EX: ["Az oldal végigvezetett animációjának példagépe, közölt képletekkel; nem egy konkrét erőmű adata.", "The example machine of the guided animation on this page, with published formulas; not data of a specific plant."],
  };
  const ex = ["példagép", "example machine"];
  /* Kész technológiák: van térhatású rajz és végigvezetett animáció. nums: [felirat, érték, mértékegység, megjegyzés, forrás].
     core: a kameraút végén kiemelt berendezés a rajzon; now: melyik közölt termelési adat tartozik hozzá (null: nincs ilyen adat). */
  const TECHS = [
    { id: "nuclear", types: ["nuclear"], k: "n", fuel: "nuclear", iso: "GFIsoPWR", files: ["gfiso-pwr.js"], core: "1", t: ["Atomerőmű", "Nuclear power plant"], s: ["Atomerőmű", "Nuclear"],
      q: ["Hogyan lesz a hasadásból villamos energia?", "How does fission become electricity?"],
      lead: ["A reaktor hője vizet forral, a gőz turbinát forgat. A villamos teljesítmény a hőnek nagyjából a harmada, a többit a hűtővíz viszi el.", "The heat of the reactor boils water, and the steam turns a turbine. The electrical power is about a third of the heat; the cooling water carries the rest away."],
      nums: [[["Egy blokk", "One unit"], "505", "MW", ["VVER-440 példagép, bruttó", "VVER-440 example machine, gross"], "EX"], [["Hatásfok", "Efficiency"], "34", "%", ["példagép, bruttó", "example machine, gross"], "EX"],
        [["Indítási idő", "Start-up time"], "> 12", ["óra", "h"], ["hideg állapotból teljes terhelésig; 96 amerikai blokkból 95-nél", "from cold shutdown to full load; 95 of 96 units in the US"], "EIA"]],
      now: ["nuclear"],
      map: ["A rajz nyomottvizes blokkot mutat. A térképen minden atomerőmű rajta van, a reaktor típusától függetlenül.", "The drawing shows a pressurised-water unit. The map shows every nuclear plant, whatever the reactor type."],
      pro: [["Az időjárástól függetlenül, folyamatosan termel.", "It generates continuously, whatever the weather."], ["Nagy forgó tömege segít tartani a frekvenciát.", "Its large rotating mass helps to hold the frequency."], ["Üzem közben nem bocsát ki szén-dioxidot.", "It emits no carbon dioxide during operation."]],
      con: [["Leállás után is hűteni kell a maradékhő miatt.", "It must be cooled even after shutdown because of the decay heat."], ["A hatásfokot a telített gőz hőmérséklete korlátozza.", "The temperature of the saturated steam limits the efficiency."], ["A kiégett üzemanyagot hosszú ideig biztonságosan kell tárolni.", "The spent fuel must be stored safely for a long time."]] },
    { id: "ccgt", types: ["ccgt"], k: "f", fuel: "gas", iso: "GFIsoCCGTDetailed", files: ["gfiso-ccgt.js", "gfiso-ccgt-detailed.js"], core: "2", t: ["Kombinált ciklusú gázerőmű", "Combined-cycle gas plant"], s: ["Gázerőmű", "Gas plant"],
      q: ["Hogyan hasznosul kétszer ugyanaz a hő?", "How is the same heat used twice?"],
      lead: ["A gázturbina forró füstgáza gőzt fejleszt, a gőz egy második turbinát hajt. Így a tüzelőhő több mint fele villamos energia lesz.", "The hot exhaust of the gas turbine makes steam, and the steam drives a second turbine. More than half of the fuel heat becomes electricity."],
      nums: [[["Egy blokk", "One unit"], "100–500", "MW", ["jellemző tartomány", "typical range"], "DEA"], [["Hatásfok", "Efficiency"], "59", "%", ["új blokk, nettó, névleges terhelésen", "new unit, net, at rated load"], "DEA"],
        [["Indítási idő", "Start-up time"], ["1–2,5", "1–2.5"], ["óra", "h"], ["meleg, illetve hideg állapotból", "from warm and from cold"], "DEA"]],
      now: ["gas"], nowNote: ["Minden földgáztüzelésű erőmű együtt; a kombinált ciklust az adatközlés nem választja külön.", "All gas-fired plants together; the reported data do not separate combined cycle."],
      map: ["Csak a kombinált ciklusú erőművek. Magyarországról az szerepel, amelynek a gáz- és a gőzturbinája is ismert a forrásból.", "Combined-cycle plants only. For Hungary, those whose gas and steam turbines are both known from the source."],
      pro: [["A hőerőművek között magas a hatásfoka.", "Its efficiency is high among thermal plants."], ["Néhány óra alatt hidegen is elindul, és jól követi a terhelést.", "It starts within hours even from cold and follows the load well."], ["Hőt is adhat távfűtésre vagy iparnak.", "It can also supply heat for district heating or industry."]],
      con: [["Földgázt éget, ezért szén-dioxidot és nitrogén-oxidot bocsát ki.", "It burns natural gas, so it emits carbon dioxide and nitrogen oxides."], ["Részterhelésen romlik a hatásfoka.", "Its efficiency drops at part load."], ["A termelés költsége a földgáz árától függ.", "Its generating cost depends on the price of gas."]] },
    { id: "hydro", types: ["hydro_ror"], k: "r", fuel: "hydro", iso: "GFIsoHydro", files: ["gfiso-hydro.js"], core: "3", t: ["Átfolyós vízerőmű", "Run-of-river hydro plant"], s: ["Vízerőmű", "Hydro"],
      q: ["Hogyan lesz a folyó eséséből villamos energia?", "How does the head of a river become electricity?"],
      lead: ["A duzzasztómű szintkülönbséget teremt, a lezúduló víz lapátkereket forgat. A teljesítmény az eséstől és a vízhozamtól függ.", "The dam creates a difference in level, and the falling water turns a runner. The power depends on the head and the flow."],
      nums: [[["Egy gépegység", "One unit"], ["8,7", "8.7"], "MW", ["Kaplan-példagép, 9 m esés", "Kaplan example machine, 9 m head"], "EX"], [["Hatásfok", "Efficiency"], "90", "%", ["példagép, turbina és generátor", "example machine, turbine and generator"], "EX"],
        [["Indítási idő", "Start-up time"], "≤ 10", ["perc", "min"], ["teljes terhelésig, az amerikai vízerőművi gépek 70 %-ánál", "to full load, for 70% of hydro units in the US"], "EIA"]],
      now: ["hydro"], nowNote: ["Az átfolyós és a tározós vízerőművek együtt.", "Run-of-river and reservoir plants together."],
      map: ["Csak az átfolyós erőművek; a szivattyús tározóknak külön oldala van, a tározósok az Erőművek oldal térképén láthatók.", "Run-of-river plants only; pumped storage has its own page, and reservoir plants are on the map of the Power plants page."],
      pro: [["A víz energiájának nagy részét villamos energiává alakítja.", "It turns most of the water's energy into electricity."], ["Gyorsan indul, és jól szabályozható.", "It starts quickly and is easy to control."], ["Nincs tüzelőanyaga, üzem közben nem bocsát ki füstgázt.", "It uses no fuel and emits no flue gas during operation."]],
      con: [["A termelés a folyó vízhozamától függ, aszályban kevesebb.", "Output depends on the river flow and falls in a drought."], ["Nincs nagy tározója, a vizet nem tudja hetekre eltenni.", "It has no large reservoir, so it cannot save water for weeks."], ["A duzzasztás megváltoztatja a folyó élővilágát, hallépcső kell.", "The dam changes the life of the river, and a fish pass is needed."]] },
    { id: "phs", types: ["phs"], k: "r", fuel: "hydro", iso: "GFIsoPHS", files: ["gfiso-phs.js"], core: "3", t: ["Szivattyús tározó", "Pumped storage"], s: ["Szivattyús tározó", "Pumped storage"],
      q: ["Hogyan tárol villamos energiát a hegyre emelt víz?", "How does water lifted up a mountain store electricity?"],
      lead: ["Amikor sok a villamos energia, vizet emel a felső tározóba. Amikor kevés, a víz lezúdul, és villamos energiát termel.", "When there is plenty of electricity, it lifts water to the upper reservoir. When there is little, the water rushes down and generates electricity."],
      nums: [[["Egy gépegység", "One unit"], "353", "MW", ["példagép: 400 m esés, 100 m³/s vízhozam", "example machine: 400 m head, 100 m³/s flow"], "EX"], [["Oda-vissza", "Round trip"], "75", "%", ["a felvett energia ennyi része jön vissza; helytől függően 70–80 %", "this share of the energy taken comes back; 70–80% depending on the site"], "DEA"],
        [["Indítási idő", "Start-up time"], "≤ 10", ["perc", "min"], ["teljes terhelésig, az amerikai szivattyús gépek 77 %-ánál", "to full load, for 77% of pumped-storage units in the US"], "EIA"]],
      now: null, storage: true, nowNote: ["A szivattyús tározók külön adata most nem érhető el.", "Separate data for pumped storage are not available right now."],
      map: ["Csak a szivattyús tározók; a természetes hozzáfolyású erőművek egy része is ide tartozik.", "Pumped-storage plants only; some of them also have a natural inflow."],
      see: [[["Reverzibilis gépekkel", "With reversible machines"], ["gb-dinorwig", "be-coo"]], [["Háromgépes gépcsoportokkal", "With three-machine sets"], ["at-illwerke-vkw-kopswerk"]], [["Mindkettővel", "With both"], ["lu-vianden"]]],
      pro: [["Sok energiát tárol, órákra vagy akár napokra elegendőt.", "It stores a lot of energy, enough for hours or even days."], ["Perceken belül termel, és a többletet is felveszi.", "It generates within minutes and can also take up a surplus."], ["Nagy forgó tömege termeléskor és szivattyúzáskor is segíti a frekvencia tartását.", "Its large rotating mass helps to hold the frequency both when generating and when pumping."]],
      con: [["Nem termelő, hanem tároló: kevesebbet ad vissza, mint amennyit felvett.", "It is a store, not a source: it returns less than it took."], ["Két medence és nagy szintkülönbség kell hozzá, ilyen hely kevés van.", "It needs two reservoirs and a large difference in level, and such sites are few."], ["Az építése évekig tart, és megváltoztatja a tájat.", "Building it takes years and changes the landscape."]] },
    { id: "wind", types: ["wind_on"], k: "r", fuel: "wind", iso: "GFIsoWind", files: ["gfiso-wind.js"], core: "2", t: ["Szárazföldi szélerőmű", "Onshore wind turbine"], s: ["Szélerőmű", "Wind"],
      q: ["Hogyan lesz a szélből villamos energia?", "How does wind become electricity?"],
      lead: ["A lapátok lelassítják a szelet, az elvett energia forgatja a generátort. Kétszeres szélsebesség nyolcszoros teljesítményt hordoz.", "The blades slow the wind down, and the energy taken from it turns the generator. Twice the wind speed carries eight times the power."],
      nums: [[["Egy turbina", "One turbine"], ["4,2", "4.2"], "MW", ["szárazföldi, 130 m átmérőjű rotorral", "onshore, with a 130 m rotor"], "DEA"], [["Hatásfok", "Efficiency"], "42", "%", ["példagép; az elméleti határ 59,3 % (Betz)", "example machine; the theoretical limit is 59.3% (Betz)"], "EX"],
        [["Indulás", "Cut-in"], "3", "m/s", ["ekkora széltől termel a példagép", "the example machine generates from this wind speed"], "EX"]],
      now: ["wind"], nowNote: ["A szárazföldi és a tengeri szélerőművek együtt.", "Onshore and offshore wind together."],
      map: ["Csak a szárazföldi szélparkok; a tengerieknek külön oldala van.", "Onshore wind farms only; offshore ones have their own page."],
      pro: [["Nincs tüzelőanyaga, üzem közben nem bocsát ki füstgázt.", "It uses no fuel and emits no flue gas during operation."], ["Télen jellemzően többet termel, így kiegészíti a napenergiát.", "It typically generates more in winter, so it complements solar power."], ["A tornyok között a föld tovább művelhető.", "The land between the towers can still be farmed."]],
      con: [["Túl gyenge és túl erős szélben áll.", "It stands still when the wind is too weak or too strong."], ["Átalakítón át csatlakozik, magától nem ad forgó tömeget a hálózatnak.", "It is connected through a converter, so by itself it adds no rotating mass to the grid."], ["A termelését előre kell jelezni, az eltérést más erőmű egyenlíti ki.", "Its output must be forecast, and other plants balance the difference."]] },
    { id: "offshore", types: ["wind_off"], k: "r", fuel: "wind", iso: "GFIsoOffshore", files: ["gfiso-offshore.js"], core: "4", t: ["Tengeri szélerőmű", "Offshore wind turbine"], s: ["Tengeri szél", "Offshore wind"],
      q: ["Hogyan jut a partra a tengeri szél energiája?", "How does the energy of offshore wind reach the shore?"],
      lead: ["A tengeren erősebb és egyenletesebb a szél. A gép a fenékbe vert cölöpön vagy horgonyzott úszótesten áll, az energiát tenger alatti kábel viszi a partra.", "At sea the wind is stronger and steadier. The turbine stands on a pile driven into the seabed or on an anchored floating hull, and a submarine cable carries the energy to the shore."],
      nums: [[["Egy turbina", "One turbine"], ["8,4", "8.4"], "MW", ["167 m átmérőjű rotorral; az új gépek 15 MW körüliek", "with a 167 m rotor; new ones are around 15 MW"], "DEA"], [["Kihasználás", "Capacity factor"], "50", "%", ["évi 4400 óra teljes terhelésnek felel meg", "equals 4,400 full-load hours a year"], "DEA"],
        [["Legnagyobb dőlés", "Largest tilt"], "6", "°", ["az úszó példagépé, tartós szélben, számolt érték", "of the floating example turbine in a steady wind, calculated"], "EX"]],
      now: ["wind"], nowNote: ["A szárazföldi és a tengeri szélerőművek együtt; a tengerit külön még nem gyűjtjük.", "Onshore and offshore wind together; we do not yet collect offshore wind separately."],
      map: ["Csak a legalább 100 MW-os tengeri szélparkok, cölöpön és úszótesten állók együtt.", "Only offshore wind farms of at least 100 MW, on piles and on floating hulls together."],
      pro: [["Egy azonos teljesítményű géppel több energiát ad, mint a szárazföldön.", "With the same capacity it yields more energy than on land."], ["Éjjel és télen is sokat termel, így kiegészíti a napenergiát.", "It generates plenty at night and in winter, so it complements solar power."], ["Nincs tüzelőanyaga, üzem közben nem bocsát ki füstgázt.", "It uses no fuel and emits no flue gas during operation."]],
      con: [["Az alap, a kábel és a javítás drágább, mint a szárazföldön.", "The foundation, the cable and the repairs cost more than on land."], ["Hosszú kábel kell a partig, nagy távolságra egyenfeszültségű.", "It needs a long cable to the shore, and a direct-current one for long distances."], ["Átalakítón át csatlakozik, magától nem ad forgó tömeget a hálózatnak.", "It is connected through a converter, so by itself it adds no rotating mass to the grid."]] },
    { id: "solar", types: ["solar"], k: "r", fuel: "solar", iso: "GFIsoSolar", files: ["gfiso-solar.js"], core: "4", t: ["Naperőmű", "Solar power plant"], s: ["Naperőmű", "Solar"],
      q: ["Hogyan lesz a napfényből villamos energia?", "How does sunlight become electricity?"],
      lead: ["A cella a fényből egyenfeszültséget állít elő, az inverter ebből csinál hálózati váltakozó feszültséget. Forgó gép nincs benne.", "The cell turns light into a direct voltage, and the inverter makes grid alternating voltage from it. There is no rotating machine."],
      nums: [[["Egy naperőmű", "One plant"], "40", "MW", ["földre telepített, nagy méretű", "ground-mounted, utility scale"], "DEA"], [["Hatásfok", "Efficiency"], ["20,5", "20.5"], "%", ["a napelemmodulé", "of the solar module"], "DEA"],
        [["Indulás", "Cut-in"], "20", "W/m²", ["ekkora besugárzástól termel a példagép", "the example machine generates from this irradiance"], "EX"]],
      now: ["solar"], nowNote: ["A háztetőkre telepített rendszerek termelése országonként eltérően szerepel benne.", "Rooftop systems are included differently from country to country."],
      map: ["Csak a legalább 100 MW-os parkok (Magyarországról a kisebbek is). A naperőművek többsége ennél kisebb.", "Only plants of at least 100 MW (for Hungary, smaller ones too). Most solar plants are smaller than this."],
      pro: [["Kevés a mozgó alkatrésze, egyszerű az üzemeltetése.", "It has few moving parts and is simple to operate."], ["A háztetőtől a több száz MW-os parkig bármekkora lehet.", "It can be any size, from a roof to a park of several hundred MW."], ["Nincs tüzelőanyaga, üzem közben nem bocsát ki füstgázt.", "It uses no fuel and emits no flue gas during operation."]],
      con: [["Éjszaka nem termel, télen keveset.", "It does not generate at night, and little in winter."], ["Délben a többi naperőművel együtt termel, ez lenyomja az árat.", "It generates at noon together with other solar plants, which pushes the price down."], ["A felmelegedett modul kevesebbet ad.", "A hot module delivers less."]] },
    { id: "battery", types: ["battery"], k: "r", fuel: null, iso: "GFIsoBESS", files: ["gfiso-bess.js"], core: "1", t: ["Akkumulátoros tároló", "Battery storage"], s: ["Tároló", "Storage"],
      q: ["Hogyan tehető el a villamos energia későbbre?", "How can electricity be kept for later?"],
      lead: ["A cellák töltéskor vegyi energiaként tárolják, kisütéskor visszaadják. A betöltött energia nagyjából kilenctizede jön vissza.", "The cells store it as chemical energy when charging and give it back when discharging. About nine tenths of the energy put in comes back."],
      nums: [[["Egy tároló", "One plant"], "20", "MW", ["példagép, 41 MWh tárolt energiával", "example machine, storing 41 MWh"], "EX"], [["Hatásfok, oda-vissza", "Round-trip efficiency"], "91", "%", ["a váltakozó áramú oldalon mérve", "measured on the AC side"], "DEA"],
        [["Indítási idő", "Start-up time"], ["0,08", "0.08"], ["mp", "s"], ["üresjáratból teljes kisütésig", "from idle to full discharge"], "DEA"]],
      now: null, nowNote: ["A tárolók töltését és kisütését országonként még nem gyűjtjük, ezért itt nincs adat. Ez hiányzó adat, nem nulla.", "We do not yet collect the charging and discharging of storage by country, so there are no data here. This is missing data, not zero."],
      map: ["Csak a legalább 100 MW-os tárolók (Magyarországról a kisebbek is).", "Only plants of at least 100 MW (for Hungary, smaller ones too)."],
      pro: [["A másodperc tört része alatt teljes teljesítményre vált.", "It reaches full power in a fraction of a second."], ["Tölt és kisüt is, így a hiányt és a többletet is kezeli.", "It can both charge and discharge, so it handles shortage and surplus."], ["Kis helyen, alállomás mellé is telepíthető.", "It needs little space and fits next to a substation."]],
      con: [["Nem termel: kevesebbet ad vissza, mint amennyit felvett.", "It does not generate: it returns less than it took."], ["Néhány órára elegendő energiát tárol, évszakokra nem.", "It stores enough for hours, not for seasons."], ["A cellák öregszenek, és tűzvédelem kell hozzájuk.", "The cells age and need fire protection."]] },
    { id: "caes", types: ["caes"], k: "r", fuel: null, iso: "GFIsoCAES", files: ["gfiso-caes.js"], core: "1", t: ["Sűrített levegős tározó", "Compressed-air storage"], s: ["Sűrített levegő", "Compressed air"],
      q: ["Hogyan tárol villamos energiát az összenyomott levegő?", "How does compressed air store electricity?"],
      lead: ["Amikor sok a villamos energia, levegőt sűrít egy föld alatti kavernába. Amikor kevés, a kiáramló levegő turbinát hajt.", "When there is plenty of electricity, it compresses air into an underground cavern. When there is little, the air flowing out drives a turbine."],
      nums: [[["Egy erőmű", "One plant"], "321", "MW", ["példagép a huntorfi erőmű adataiból, kb. 3 órán át", "example machine based on the Huntorf plant, for about 3 hours"], "EX"], [["1 kWh-hoz kell", "Needed for 1 kWh"], ["0,7 + 1,6", "0.7 + 1.6"], "kWh", ["villamos energia és földgáz; ezért nincs egyetlen hatásfok", "electricity and natural gas; hence no single efficiency"], "EX"],
        [["Indítási idő", "Start-up time"], "10–12", ["perc", "min"], ["rendes indítás a két első erőműnél; vészindítás kb. 5 perc", "normal start at the first two plants; emergency start about 5 minutes"], "DEA"]],
      now: null, nowNote: ["A sűrített levegős tárolás töltését és kisütését külön nem közlik, ezért itt nincs adat. Ez hiányzó adat, nem nulla.", "The charging and discharging of compressed-air storage is not reported separately, so there are no data here. This is missing data, not zero."],
      map: ["A 100 MW-os és nagyobb erőművek listáján Európában egyetlen ilyen van: a németországi Huntorf, 1978 óta.", "The list of plants of 100 MW or more contains a single one in Europe: Huntorf in Germany, since 1978."],
      pro: [["Nagy mennyiségű energiát tárol a föld alatt, kis felszíni helyen.", "It stores a large amount of energy underground and needs little space on the surface."], ["Percek alatt teljes teljesítményre ér.", "It reaches full power within minutes."], ["Forgó géppel dolgozik, ezért segíti a frekvencia és a feszültség tartását.", "It uses a rotating machine, so it helps to hold the frequency and the voltage."]],
      con: [["A hagyományos változat kisütéskor földgázt is éget, és szén-dioxidot bocsát ki.", "The conventional version also burns natural gas when discharging and emits carbon dioxide."], ["Megfelelő földtani hely kell hozzá, jellemzően kősó.", "It needs suitable geology, typically rock salt."], ["A hőtárolós, földgáz nélküli változatból Európában még csak kísérleti berendezés épült.", "In Europe, only a pilot plant has been built of the version with a heat store and no natural gas."]] },
    { id: "hvdc", types: [], links: true, k: null, fuel: null, iso: "GFIsoHvdc", files: ["gfiso-hvdc.js"], core: "4", t: ["Egyenáramú összeköttetés", "Direct-current link"], s: ["Egyenáramú kábel", "HVDC link"],
      q: ["Hogyan jut át a villamos energia a tenger alatt?", "How does electricity cross under the sea?"],
      lead: ["Hosszú tenger alatti kábelen egyenáram folyik. A két végén egy-egy átalakítóállomás váltja át a hálózat váltakozó áramát, majd vissza.", "A long submarine cable carries direct current. A converter station at each end turns the alternating current of the grid into direct current and back again."],
      nums: [[["Egy összeköttetés", "One link"], ["1400", "1,400"], "MW", ["±525 kV-on, a NordLink adata", "at ±525 kV, data of NordLink"], "HV"], [["Megérkezik", "Arrives"], "96", "%", ["600 km után, teljes terhelésen, számolt érték", "after 600 km at full load, calculated"], "EX"], [["Leghosszabb Európában", "Longest in Europe"], "765", "km", ["Viking Link, Dánia és Nagy-Britannia között", "Viking Link, between Denmark and Great Britain"], "HV"]],
      now: null, nowNote: ["A határáramlás adatai most nem érhetők el.", "Cross-border flow data are not available right now."],
      map: ["Az üzemelő, 300 MW-os és nagyobb összeköttetések, amelyek országhatárt vagy tengert kereszteznek.", "Links in operation of 300 MW or more that cross a border or the sea."],
      pro: [["Több száz kilométerre is elér a tenger alatt.", "It reaches hundreds of kilometres under the sea."], ["Két olyan hálózatot is összeköt, amelyek nem járnak együtt.", "It connects even two grids that do not run in step."], ["Az átvitt teljesítmény pontosan beállítható.", "The transmitted power can be set exactly."]],
      con: [["Drága átalakító kell mindkét végére, ezért rövid távon nem éri meg.", "It needs a costly converter at each end, so it does not pay off over short distances."], ["Egy kábelhiba javítása hetekig, hónapokig tarthat.", "Repairing a cable fault can take weeks or months."], ["Magától nem ad forgó tömeget a hálózatnak.", "By itself it adds no rotating mass to the grid."]] },
    { id: "sub", types: [], k: null, fuel: null, iso: "GFIsoSubstation", files: ["gfiso-substation.js"], core: "4", t: ["Alállomás", "Substation"], s: ["Alállomás", "Substation"],
      q: ["Hogyan jut az energia a távvezetékről a városba?", "How does energy get from the transmission line to the town?"],
      lead: ["A transzformátor a nagy feszültséget kisebbre váltja, a kapcsolóberendezés elosztja az energiát, és hiba esetén lekapcsol.", "The transformer steps the high voltage down; the switchgear distributes the energy and disconnects in a fault."],
      nums: [[["Egy transzformátor", "One transformer"], "40", "MVA", ex, "EX"], [["Hatásfok", "Efficiency"], ["99,5", "99.5"], "%", ["példagép, névleges terhelésen", "example machine, at rated load"], "EX"], [["Feszültség", "Voltage"], "120 / 20", "kV", ex, "EX"]],
      now: null, map: null,
      pro: [["Nagyobb feszültségen kisebb áram viszi ugyanazt a teljesítményt, így kisebb a veszteség.", "At a higher voltage a smaller current carries the same power, so losses are lower."], ["A védelem és a megszakítók leválasztják a hibás szakaszt.", "Protection and circuit breakers isolate the faulty section."], ["Terhelés alatt is tudja szabályozni a feszültséget.", "It can regulate the voltage under load."]],
      con: [["A nagy transzformátort nehéz gyorsan pótolni, ezért tartalék kell.", "A large transformer is hard to replace quickly, so a spare is needed."], ["Olajat tartalmaz: tűz- és környezetvédelem kell hozzá.", "It contains oil, so fire and environmental protection are needed."], ["Üresjárásban is van vesztesége.", "It has losses even at no load."]] },
  ];
  /** Az erőműtípusok szűrőcsoportjai: [azonosító, felirat, típuskódok, színosztály]. A típuskódok a plants-eu.json types mezőjéből valók. */
  const GROUPS = [
    ["nuclear", ["Atom", "Nuclear"], ["nuclear"], "n"], ["coal", ["Szén", "Coal"], ["lignite", "hard_coal", "oil_shale"], "f"], ["gas", ["Gáz és olaj", "Gas and oil"], ["ccgt", "gas", "oil"], "f"],
    ["hydro", ["Víz", "Hydro"], ["hydro_res", "phs", "hydro_ror", "tidal"], "r"], ["wind", ["Szél", "Wind"], ["wind_on", "wind_off"], "r"], ["solar", ["Nap", "Solar"], ["solar", "csp"], "r"],
    ["bio", ["Biomassza, hulladék", "Biomass, waste"], ["bio", "waste"], "r"], ["storage", ["Akkumulátor, sűrített levegő", "Battery, compressed air"], ["battery", "caes"], "r"], ["other", ["Geotermikus", "Geothermal"], ["geo"], "r"],
  ];
  const CLASSES = [["n", ["atomerőmű", "nuclear"], "nuclear"], ["f", ["fosszilis", "fossil"], "gas"], ["r", ["megújuló és tárolás", "renewable and storage"], "wind"]];
  const byId = (id) => TECHS.find((x) => x.id === id) || null, ofType = (t) => TECHS.find((x) => x.types.indexOf(t) >= 0) || null, groupOf = (t) => GROUPS.find((g) => g[2].indexOf(t) >= 0) || null;

  /** A magyar lista típusa az európai típuskódokon. A gázerőmű csak akkor kombinált ciklusú, ha a neve vagy a felsorolt gépei ezt mutatják. */
  function huType(p) {
    if (p.kind === "gas") { const u = (p.units || []).map((x) => x.l || "").join("|"); return /kombinált ciklus/i.test(p.name) || (/gázturbina|gáz- és/i.test(u) && /gőzturbina/i.test(u)) ? "ccgt" : "gas"; }
    return { nuclear: "nuclear", coal: "lignite", solar: "solar", wind: "wind_on", bio: "bio", hydro: "hydro_ror", storage: "battery", other: "geo" }[p.kind] || null;
  }
  /** A két erőműlista egy közös alakban, nagyság szerint. Magyarország minden erőműve benne van, a többi országból a 100 MW-osak és a nagyobbak. */
  function join(eu, hu, project) {
    const T = eu.types, row = (p, t, more) => Object.assign({ id: p.id, t, k: (groupOf(t) || [0, 0, 0, "f"])[3], type: T[t] ? [T[t].hu, T[t].en] : ["Egyéb", "Other"], mw: p.mw, at: project(p.lat, p.lon) }, more);
    return eu.plants.filter((p) => p.lat != null && p.mw != null).map((p) => row(p, p.t, { n: p.n, c: p.c, y: p.y, s: p.s || "", units: p.units || 0, w: p.with || "" }))
      .concat(((hu && hu.plants) || []).filter((p) => p.lat != null && p.mw != null && huType(p)).map((p) => row(p, huType(p), { n: p.name, c: "HU", y: p.since || null, s: "", units: 0, w: "" })))
      .sort((a, b) => b.mw - a.mw || (a.n < b.n ? -1 : 1));
  }
  const plain = (s) => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l").replace(/ø/g, "o").replace(/đ/g, "d").trim();
  /** Szűrés: g csoport, t típus, c ország, min MW, q keresett szöveg; ami üres, az nem szűr. */
  function pick(list, f) {
    const g = f.g && GROUPS.find((x) => x[0] === f.g), q = f.q ? plain(f.q) : "";
    return list.filter((p) => (!g || g[2].indexOf(p.t) >= 0) && (!f.t || p.t === f.t) && (!f.c || p.c === f.c || p.w === f.c) && (!f.min || p.mw >= f.min) && (!q || plain(p.n).indexOf(q) >= 0));
  }
  const sum = (list) => list.reduce((s, p) => s + p.mw, 0);
  /** A közölt termelés országonként, csökkenő sorban; none: ahonnan az órában nincs forrásonkénti adat. */
  function now(EU, m, fuels, i) {
    const rows = [], none = [], zero = [];
    EU.COUNTRIES.forEach((z) => { const v = i < 0 ? null : EU.part(m, z, i, fuels); if (v == null) { if (EU.gen(m, z, i) == null) none.push(z); } else if (v >= 0.5) rows.push({ z, mw: v }); else zero.push(z); });
    return { rows: rows.sort((a, b) => b.mw - a.mw), none, zero, total: rows.reduce((s, x) => s + x.mw, 0) };
  }
  /** Szivattyús tározók egy órában, a közös modell m.sto mezőjéből: országonként a termelés és a szivattyúzás külön (null: nem közölt). none: ahonnan az órában nincs adat. */
  function storage(EU, m, i) {
    const rows = [], none = [], zero = [], S = m && m.sto || {};
    EU.COUNTRIES.forEach((z) => { const o = EU.store(m, z, i); if (!o) return; if (o.gen == null && o.pump == null) none.push(z); else if ((o.gen || 0) < 0.5 && (o.pump || 0) < 0.5) (o.gen == null || o.pump == null ? none : zero).push(z); else rows.push({ z, gen: o.gen, pump: o.pump }); });
    const all = (k) => rows.reduce((s, o) => s + (o[k] || 0), 0);
    return { rows: rows.sort((a, b) => Math.max(b.gen || 0, b.pump || 0) - Math.max(a.gen || 0, a.pump || 0)), none, zero, gen: all("gen"), pump: all("pump"), any: Object.keys(S).length > 0 };
  }
  return { SRC, TECHS, GROUPS, CLASSES, byId, ofType, groupOf, huType, join, pick, plain, sum, now, storage };
});
