# 43 – Az elemzőtérképek módszertana

A főoldal és a Földgáz oldal térképei (`gfatlas.js` motor) ezek szerint számolnak. A felületen ugyanez áll rövidebben; eltérés esetén a kód és a tesztje a mérvadó.

## Közös szabályok

- **Hiány:** ahol nincs közölt érték, a terület csíkozott, a szám helyén „nincs adat” áll. A valódi nulla 0. Hiányból nem lesz nulla.
- **Skála:** egy réteg skálája a teljes betöltött adatsorhoz igazodik, ezért lejátszás közben ugyanaz a szín ugyanazt az értéket jelenti.
- **Egy évvel korábban:** ugyanaz a naptári nap egy évvel előbb; február 29-hez február 28.
- **Határok:** Natural Earth; a Krím az áttekintő és a nagyított alaptérképen is Ukrajna része (ENSZ 68/262. határozat).
- **Lefedettség:** a panel alján látszik, hány ország közölt adatot az adott napra.

## Gáztárolók (GIE AGSI+)

| Réteg | Mező | Jelleg |
|---|---|---|
| Töltöttség, % | `full` | közölt |
| Tárolt energia, TWh | `gis` | közölt |
| Munkagáz-kapacitás, TWh | `wgv` | közölt |
| Nettó mozgás, GWh/nap | `inj − wdr`; ahol nincs, a `gis` napi változása × 1000 | közölt, illetve számított |
| Eltérés egy évhez képest, százalékpont | `full` most − `full` egy éve | számított |

- **Az EU-27 értéke a GIE közölt összesítése**, nem az itt látható országok átlaga. Országok töltöttségét sehol nem átlagoljuk.
- **A nettó mozgás előjele:** pozitív = betárolás (nő a készlet), negatív = kitárolás (csökken). A Földgáz oldal más részei a kitárolást külön számként, előjel nélkül írják.
- **Be- és kitárolást** a gyűjtőnk most csak az EU-ra és Magyarországra tárol. A többi országnál a készlet napi változása áll, „számított” jelöléssel.
- **Átsorolás:** a forrás időnként egy nap alatt átsorol tárolókat (például Ukrajna, 2022. április 16.). A munkagáz-kapacitás 3 %-ánál és 100 GWh-nál is nagyobb egynapos, számított ugrást nem mutatjuk mozgásként: „nincs adat”.
- **A nettó réteg skálája** a napi értékek 99,5 százalékát fogja át; ami kívül esik, a szélső színt kapja (≤, ≥), a szám pontos marad.

## LNG (GIE ALSI)

- **LNG a hálózatba** (`send`): a terminálok napi betáplálása a gázhálózatba. **Nem azonos a hajón érkező mennyiséggel**: azt nem gyűjtjük, a panel ezt kiírja.
- **Terminálok kihasználtsága** = `send / dtrs` (közölt legnagyobb teljesítmény), számított. **LNG a tartályokban** = `inv`, és a `dtmi` arányában.
- **Utolsó közölt nap** (`last_day`): a gyűjtött fájl ez után az előző értéket ismétli. Az ismételt sor nem számít új mérésnek; a hasonlítás az utolsó közölt nap egy évvel korábbi párjával készül.

## Tárolók és terminálok helye

`gfgassites.js`, a `build_gas_sites.py` állítja elő az OpenStreetMapből (ODbL 1.0), az Overture Maps 2026-12-16.0 kiadásán át (`fetch_overture_gas.py`, egyszeri letöltés). A koordináta mindig a név szerint megtalált térképi elemé; kézzel beírt hely nincs.

- **Szerepel:** 23 LNG-terminál és 97 tároló. Az üzemi állapotukat a forrás nem közli, ezt a súgó kiírja.
- **Kimaradt, mert nincs név szerinti elemük.** LNG: Cartagena, Huelva, Revithoussa, Klaipėda, Inkoo, Wilhelmshaven, Mukran, Alexandroupolis, OLT Toscana, Piombino, Ravenna. Tároló: Hajdúszoboszló, Szőreg-1, Tvrdonice, Lobodice, Kiel-Rönne, Jemgum, Nüttermoor, Bernburg, Fronhofen, Loenhout, Tersanne, Étrez, Lussagnet, Izaute, Cornegliano, Bilche-Volytsko-Uherske, Bilciurești, Urziceni, Sărmășel, Târgu Mureș, Banatski Dvor.
- Az országos adatuk ettől megvan; csak a pont hiányzik a térképről.

## Gázhálózat (`gaz-halozat.html`)

**Vezetékek és határpontok:** `gfgasnet.js`, a `build_gas_network.py` állítja elő ugyanabból az Overture/OpenStreetMap-kiadásból (ODbL 1.0) és a Natural Earth országhatáraiból.

- **Vezeték:** csak szállítóvezeték. Átmérő és üzemeltető az OSM-címkéből; ahol nincs, „nincs megadva”.
- **Határpont:** a vezeték és az országhatár valódi metszéspontja. 14 pontnál a vezeték a térképen a határ előtt (legfeljebb 3 km-re) véget ér; ezt a pont panelje kiírja.
- **Tengeri vezeték:** a partot érés helye. Az Északi Áramlat „2022 óta nem szállít” jelöléssel.
- **Kapcsolat nyomvonal nélkül:** Pfronten, Zvornik, Ruse–Giurgiu, Kyustendil–Žideľovo. Szaggatott, sematikus vonal a két ország közepe között; nincs koordinátája.
- **IGB (Komotini – Sztara Zagora):** az OSM még építés alattinak jelöli, de 2022 októbere óta üzemel, ezért szerepel.
- A lista nem teljes hálózati nyilvántartás, és nem jelenti, hogy egy vezeték éppen szállít.

**Mért áramlás:** ENTSOG TP, napi fizikai áramlás (`gas.json → flows`), csak a magyar határpontokon. Nettó = belépés − kilépés; **+ Magyarországra érkezik, − távozik**. A 30 és a 365 napos átlaghoz minden napnak meg kell lennie. Más pontnál sem szám, sem irány nincs. A beregi érték a VIP Bereg virtuális ponté; a jel a beregi vezeték határmetszésénél áll.

**Műszaki kapacitás:** ENTSOG–GIE System Capacity Map, referencianap 2026. január 1. Az engedélyig csak helyben látható ([42](42-entsog-kapacitasterkep.md)):

1. `python scripts/import_entsog_capacity.py --fetch`
2. `python scripts/match_gas_capacity.py` (pontnév és országpár szerint illeszt; az illesztetleneket a `local/gas-network-report.md` sorolja fel)
3. helyi kiszolgálón: `gaz-halozat.html?helyi`

- Az üres cella „nincs közölt érték”, a 0 nulla, a forrásban nem szereplő irány „nem szerepel”.
- A virtuális pont sematikus vonal, hely nélkül. Kivétel, ha a neve megnevezi a határpontot (például Bereg): ott a vezetéknél áll, „virtuális” jelöléssel.
- **Kihasználtság** = mért áramlás / műszaki kapacitás, csak a kapacitás referencianapján, azonos irányban. Más napon „nem számítható”.
- A kapacitás nem jelent szállítást, foglalást vagy szabad kapacitást; nyila nem mozog.

## Szél- és napenergia

- **Termelés:** ENTSO-E, óránként, árzónákból összegezve. **Beépített teljesítmény:** Eurostat `nrg_inf_epc`, országonként a legfrissebb év; Magyarországnál az ENTSO-E értéke.
- **Kihasználtság** = termelés / beépített teljesítmény, számított. Összesítésnél csak azok az országok vannak a nevezőben, amelyek arra az órára közöltek; a két szám a százalék mellett áll (E77). 100 % fölött a két szám is látszik, mert olyankor a kettő köre vagy éve eltér.
- **Pótolt termelés (E79):** ha az ENTSO-E német vagy dán órája hiányzik vagy hibás, az egész óra az Energy-Charts, illetve az Energinet adata; a felirat megnevezi. Szabály: `GF.fillIn` a `gf.js`-ben.
- **Időjárás** csak az Open-Meteo modell rácsából, külön rétegen. A termelésből szelet, szélirányt vagy besugárzást nem számolunk.

## Terület: EU-27 és Európa

A kezdőlap három szakaszát („Az elmúlt 24 óra számokban”, „Mennyi villamos energiát termel Európa?”, „Mi változott 2017 óta?”) egyetlen kapcsoló vezérli. A választás mindenre hat: csempék, összesítő, országlista, táblázat, grafikonok, megállapítások. A böngésző megjegyzi (`gf-area`).

| | EU-27 | Európa |
|---|---|---|
| Óránkénti adat (ENTSO-E) | a 27 tagállam; Németország és Luxemburg közös sor, Málta nem közöl | minden közlő ország (legfeljebb 36 sor) |
| Havi adat (Eurostat) | az Eurostat saját EU-összege | EU-27 és azok az országok, amelyek 2017 óta **minden** hónapra közöltek |
| Határáramlás | csak a tagállamok közötti határok | minden határ |
| Árak | a tagállamok árzónái | minden árzóna |

- A havi Európa-összeg országköre állandó, mert így az évek összevethetők. Aki kimarad, azt az oldal név szerint felsorolja; a listában ott van, csillaggal. Az Egyesült Királyság és Koszovó Eurostat-adatát a felhasználási feltételek miatt nem vesszük át.
- Törökország és Grúzia a havi listában szerepel, az összegben nem: az óránkénti adatban sincsenek benne.
- A víznél külön sor mutatja a termelést Norvégiával és nélküle.

## Adatfrissesség

Minden európai modul alatt ugyanaz a sor áll, ugyanabban a sorrendben (`GFQ.fresh`, `assets/gfquality.js`):

| Név | Mit jelent |
|---|---|
| MÉRT, SZÁMÍTOTT, BECSÜLT, ELŐREJELZETT | az adat jellege (Módszertan: Adatminőség) |
| Adat | az utolsó közölt időszak **vége**, budapesti idő szerint; gáznál a gáznap |
| Referenciaidő | rögzített adatnál (beépített teljesítmény, hálózat, kapacitás): mikori állapot |
| A forrás közlése | mikor frissítette a forrás; csak ahol közli (Eurostat) |
| Letöltve | a gyűjtőnk futása |
| Késés | letöltés mínusz az adat vége; óraátállításkor is a valódi eltelt idő. A gáznap vége reggel 6 óra |
| Lefedettség | hány ország, árzóna vagy határ közölt |
| Nem frissült | csak akkor látszik, ha a letöltés a szokásosnál háromszor régebbi |

Amit a forrás nem ad meg, az kimarad a sorból; helyette nem írunk becslést.

## Kihasználtság

Termelés osztva a beépített teljesítménnyel (ENTSO-E 14.1.A, a legutóbbi közölt év). Egyetlen szabály formázza mindenhol (`GFCap.pct`): 10 % alatt és a 100 % közelében egy tizedes, egyébként egész; a 0,05 % alatti érték „<0,1 %”, a 0 % csak valódi nulla. 100 % fölött az érték nem kerül levágásra: már az első nézet figyelmeztet, mert a két szám köre eltérhet (bruttó vagy nettó érték, más egységek).

## Naphullám: súlypont

A „súlypont” az óra közepének termeléssel súlyozott átlaga: Σ(óra közepe × termelés) / Σ termelés. Nem medián. A mérési időszakba csak olyan óra számít, amelyre volt közölt nappali termelés, ezért a felirat nem mutathat jövőbeli napot.

## Telefon és érintőképernyő

- **Nagyítás:** gomb, két ujj, nagyítva egyujjas húzás. Nagyítás nélkül az egy ujj az oldalt görgeti, a térkép nem állítja meg.
- **Feliratok:** ugyanaz az ütközésvizsgálat dolgozik, mint asztalin, de telefonon nagyobb hézaggal; ami nem fér el, az nagyításkor jelenik meg. A szám a koppintásra nyíló kártyán mindig ott van.
- **Jelmagyarázat:** 640 képpont alatt a térkép alatt áll, nem rajta. Az árkép kivágása telefonon közel négyzetes.
- **Húzható sor** (`GF.edges`): amerre még van tovább, ott a sor elhalványul és nyilat kap. Új, oldalra görgethető sornál is ezt kell használni.
- **Ismétlődés:** ha az ugrósor egy pontja a fölötte lévő második sorban is szerepel, telefonon csak az egyik látszik (`scripts/build_pages.py`, `dup` osztály).
- **Útmutató szövegek:** a kódba az egeres változat kerül („Kattints…”). Érintőképernyőn a `gf.js` (`GF.tap`) írja át koppintásra, és kihagyja, ami ott nem működik (húzás egérrel, dupla kattintás, Ctrl + görgő). Külön telefonos szöveget nem kell írni.
- **Előnézeti jelzés:** a fejléc fölötti sáv, a lappal elgördül (`gf-elonezet` osztály).
