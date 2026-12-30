# 38 – Magyarország oldal: ellenőrző lista

Az E11 csomagban a Magyarország oldal 19 képernyőről 8 alá rövidült. A fejezetek fülekre bomlottak, tartalom nem maradt ki.
Ez a lista tételesen megmutatja, melyik régi funkció hol van most. A listát a `tests/test_magyarorszag_browser.py` soronként végigjárja:
megnyitja a megadott fület, és megnézi, hogy az elem látszik-e, és nem üres-e. Ha egy funkció elköltözik, itt kell átírni.

- **Fül**: a fülgomb azonosítója; „–” esetén a tartalom fül nélkül, azonnal látszik.
- **Lenyíló**: ha a tartalom egy lenyitható részben van, annak a kijelölője.

## Most

| Funkció | Régen | Fül | Lenyíló | Elem |
| --- | --- | --- | --- | --- |
| Rendkívüli jelenségek figyelője | a fejléc alatt | – | – | `#nowWatch` |
| Főcím | fejléc | – | – | `.dash-top h1` |
| Hálózati frekvencia a nap görbéjével | fejléc | – | – | `#dtFreq` |
| Az adatok ideje és kora | fejléc | – | – | `#nowWhen` |
| Nyolc fő szám | fejléc | – | – | `#nowNums` |
| Rendszerkép (energiaút) | a jelenet alatt | – | – | `#rzHost svg` |
| Térkép: áramlások, erőművek, hálózat | saját rész | `nowTMap` | – | `#nowMap svg` |
| Térképrétegek ki- és bekapcsolása | a térkép fölött | `nowTMap` | – | `#nowMapBox .now-ctl` |
| Öt térképnézet | a térkép alatt | `nowTMap` | – | `#nowMapBox .network-modes` |
| A választott nézet adatai | a térkép alatt | `nowTMap` | – | `#nowMapBox .network-mode-data` |
| Archív visszajátszás | a térkép alatt | `nowTMap` | – | `#nowMapBox .map-replay` |
| Hálózati elem műszaki adatlapja, kereső | a térkép alatt | `nowTMap` | – | `#nowMapBox .network-inspector` |
| Feszültségszintek jelmagyarázata | a térkép alatt | `nowTMap` | – | `#nowGridLg` |
| Erőművi jelmagyarázat | a térkép alatt | `nowTMap` | `#nowMapBox .map-explain` | `#nowLegend` |
| Miből jött a villamos energia | a Rendszerkép alatt | `nowTDay` | – | `#nowPulse` |
| Egy nap mozgásban | a fejléc alatt | `nowTDay` | – | `#nowMotion .sc-stage` |
| Erőművek képekben, az aktuális értékekkel | fejléc | `nowTDay` | – | `#dtPano svg` |
| Olcsó és drága órák | a térkép alatt | `nowTPrice` | – | `#nowPriceClock` |
| Részletes rendszerállapot, számított mutatók | További elemzések | – | `.now-extra`, `.now-detail` | `#nowDetail` |
| Termelés és beépített teljesítmény | További elemzések | – | `.now-extra`, `.now-more` | `#nowMix` |
| Nap választása az elemzésekhez | További elemzések | – | `.now-extra` | `#nowDaySelect` |
| Napon belüli teljesítmény | További elemzések | – | `.now-extra` | `#nowDayPower svg` |
| Napon belüli ár | További elemzések | – | `.now-extra` | `#nowDayPrice svg` |
| Energetikai összefüggések | További elemzések | – | `.now-extra` | `#nowRelations` |

## Hálózat

| Funkció | Régen | Fül | Lenyíló | Elem |
| --- | --- | --- | --- | --- |
| Napi terhelés, termelés és ár | saját rész | `tNetDay` | – | `#napigorbek svg` |
| Energiamérleg | a fejezet elején | `tNetSk` | – | `#skCard svg` |
| Kiesések és korlátozások térképe | saját rész | `tNetOut` | – | `#netMap svg` |
| A térkép rétegei | a térkép fölött | `tNetOut` | – | `#netCtl` |
| Korlátozó hálózati elemek listája | a térkép mellett | `tNetOut` | – | `#cnHost` |
| Egy korlátozó elem részletei | a térkép alatt | `tNetOut` | – | `#netDetail` |
| Közölt kiesések (ENTSO-E, HUPX) | saját rész | `tNetOut` | – | `#outHost` |
| Részletes rendszerállapot | lenyíló | `tNetAll` | – | `#pNetAll #genChart svg` |
| Forgó tömeg és frekvencia (hivatkozás) | ugrósor | – | – | `#halozat a[href^="stabilitas.html"]` |

## Időjárás

| Funkció | Régen | Fül | Lenyíló | Elem |
| --- | --- | --- | --- | --- |
| Időjárás-térkép rétegekkel, időcsúszkával | saját rész | `tWxMap` | – | `#wxMap svg` |
| Időcsúszka és lejátszás | a térkép alatt | `tWxMap` | – | `#wxRange` |
| Szél- és naperőművek becsült termelése | a térkép mellett | `tWxMap` | – | `#wxEst` |
| Időjárás és termelés most (ábra) | a fejezet elején | `tWxNow` | – | `#gh-idojaras svg` |
| Időjárás, termelés és fogyasztás együtt | lenyíló | `tWxAll` | – | `#pWxAll .mod svg` |
| Aszály és talajnedvesség | lenyíló | `tWxDry` | – | `#aszaly .mod` |

## Földgáz (magyar-foldgaz.html)

Az E45 csomagban saját oldalt kapott a Magyarország menüpont alatt; az európai rész a `gaz.html`.

| Funkció | Régen | Fül | Lenyíló | Elem |
| --- | --- | --- | --- | --- |
| Tárolók, határpontok, LNG, vezetékek térképe | saját rész | `tGzMap` | – | `#gzMap svg` |
| Tárolói kivétel, időjárás és gázerőművek | a térkép alatt | `tGzMap` | – | `#gzRelation` |
| A földgáz útja (ábra) | a fejezet elején | `tGzWay` | – | `#gh-gaz svg` |
| Kiesések a gázrendszerben | saját rész | `tGzOut` | – | `#gzOutHost` |
| Földgáz részletesen | lenyíló | `tGzAll` | – | `#pGzAll .mod svg` |
