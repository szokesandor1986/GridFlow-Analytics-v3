# 38 – Magyarország: ellenőrző lista

Az E54 csomag (2026-12-31) megszüntette a füleket: ami a régi oldalon nyitva látszott, az itt is kattintás nélkül látszik. Ami egy oldalra
sok volna, saját oldalt kapott (hálózat, időjárás, aszály, évek; az E55-ben a részletes rendszerállapot és az erőművi kiesések is). A listát a `tests/test_magyarorszag_browser.py` soronként végigjárja:
megnyitja a megadott oldalt, és megnézi, hogy az elem látszik-e, és nem üres-e. Ha egy funkció elköltözik, itt kell átírni.

- **Oldal**: ahol a funkció ma van.
- **Lenyíló**: ha a tartalom egy lenyitható részben van, annak a kijelölője. Csak olyan rész lehet lenyíló, amely a régi oldalon is az volt.

## Most

| Funkció | Régen | Oldal | Lenyíló | Elem |
| --- | --- | --- | --- | --- |
| Rendkívüli jelenségek figyelője | a fejléc alatt | `magyarorszag.html` | – | `#nowWatch` |
| Főcím | fejléc | `magyarorszag.html` | – | `.dash-top h1` |
| Hálózati frekvencia a nap görbéjével | fejléc | `magyarorszag.html` | – | `#dtFreq` |
| Az adatok ideje és kora | fejléc | `magyarorszag.html` | – | `#nowWhen` |
| Nyolc fő szám | fejléc | `magyarorszag.html` | – | `#nowNums` |
| Rendszerkép (energiaút) | a jelenet alatt | `magyarorszag.html` | – | `#rzHost svg` |
| Térkép: áramlások, erőművek, hálózat | saját rész | `magyarorszag.html` | – | `#nowMap svg` |
| Térképrétegek ki- és bekapcsolása | a térkép fölött | `magyarorszag.html` | – | `#nowMapBox .now-ctl` |
| Öt térképnézet | a térkép alatt | `magyarorszag.html` | – | `#nowMapBox .network-modes` |
| A választott nézet adatai | a térkép alatt | `magyarorszag.html` | – | `#nowMapBox .network-mode-data` |
| Archív visszajátszás | a térkép alatt | `magyarorszag.html` | – | `#nowMapBox .map-replay` |
| Hálózati elem műszaki adatlapja, kereső | a térkép alatt | `magyarorszag.html` | – | `#nowMapBox .network-inspector` |
| Feszültségszintek jelmagyarázata | a térkép alatt | `magyarorszag.html` | – | `#nowGridLg` |
| Erőművi jelmagyarázat | a térkép alatt | `magyarorszag.html` | `#nowMapBox .map-explain` | `#nowLegend` |
| Miből jött a villamos energia | a Rendszerkép alatt | `magyarorszag.html` | – | `#nowPulse` |
| Egy nap mozgásban | a fejléc alatt | `magyarorszag.html` | – | `#nowMotion .sc-stage` |
| Erőművek képekben, az aktuális értékekkel | fejléc | `magyarorszag.html` | – | `#dtPano svg` |
| Olcsó és drága órák | a térkép alatt | `magyar-piac.html` | – | `#nowPriceClock` |
| Részletes rendszerállapot, számított mutatók | További elemzések | `magyar-rendszerallapot.html` | – | `#nowDetail` |
| Termelés és beépített teljesítmény technológiánként | További elemzések | `magyar-eromuvek.html` | – | `#h-tech` |
| Nap választása az elemzésekhez | További elemzések | `magyar-rendszerallapot.html` | – | `#nowDaySelect` |
| Napon belüli teljesítmény | További elemzések | `magyar-rendszerallapot.html` | – | `#nowDayPower svg` |
| Napon belüli ár | További elemzések | `magyar-rendszerallapot.html` | – | `#nowDayPrice svg` |
| Napenergia és ár összefüggése | További elemzések | `magyar-rendszerallapot.html` | – | `#nowCorrelation` |
| Az esti rámpa összetevői, napválasztóval | További elemzések | `rampak.html` | – | `#nowRampComponents` |
| Nettó terhelés és termelési válasz | További elemzések | `rampak.html` | – | `#nowRelations` |

## Hálózat

| Funkció | Régen | Oldal | Lenyíló | Elem |
| --- | --- | --- | --- | --- |
| Napi terhelés, termelés és ár | saját rész | `magyarorszag.html` | – | `#napigorbek svg` |
| Energiamérleg | a fejezet elején | `magyar-rendszerallapot.html` | – | `#skCard svg` |
| Kiesések és korlátozások térképe | saját rész | `magyar-halozat.html` | – | `#netMap svg` |
| A térkép rétegei | a térkép fölött | `magyar-halozat.html` | – | `#netCtl` |
| Korlátozó hálózati elemek listája | a térkép mellett | `magyar-halozat.html` | – | `#cnHost` |
| Egy korlátozó elem részletei | a térkép alatt | `magyar-halozat.html` | – | `#netDetail` |
| Közölt kiesések (ENTSO-E, HUPX) | saját rész | `magyar-kiesesek.html` | – | `#outHost` |
| Részletes rendszerállapot | lenyíló | `magyar-rendszerallapot.html` | – | `#genChart svg` |
| Forgó tömeg és frekvencia (hivatkozás) | ugrósor | `magyar-rendszerallapot.html` | – | `main .pg-more a[href^="stabilitas.html"]` |

## Időjárás

| Funkció | Régen | Oldal | Lenyíló | Elem |
| --- | --- | --- | --- | --- |
| Időjárás-térkép rétegekkel, időcsúszkával | saját rész | `magyar-idojaras.html` | – | `#wxMap svg` |
| Időcsúszka és lejátszás | a térkép alatt | `magyar-idojaras.html` | – | `#wxRange` |
| Szél- és naperőművek becsült termelése | a térkép mellett | `magyar-idojaras.html` | – | `#wxEst` |
| Időjárás és termelés most (ábra) | a fejezet elején | `magyar-idojaras.html` | – | `#gh-idojaras svg` |
| Időjárás, termelés és fogyasztás együtt | lenyíló | `magyar-idojaras.html` | – | `#idojaras-termeles .mod svg` |
| Aszály és talajnedvesség | lenyíló | `magyar-aszaly.html` | – | `#aszaly .mod` |

## Földgáz (magyar-foldgaz.html)

Az E45 csomagban saját oldalt kapott a Magyarország menüpont alatt; az európai rész a `gaz.html`.

| Funkció | Régen | Oldal | Lenyíló | Elem |
| --- | --- | --- | --- | --- |
| Tárolók, határpontok, LNG, vezetékek térképe | saját rész | `magyar-foldgaz.html` | – | `#gzMap svg` |
| Tárolói kivétel, időjárás és gázerőművek | a térkép alatt | `magyar-foldgaz.html` | – | `#gzRelation` |
| A földgáz útja (ábra) | a fejezet elején | `magyar-foldgaz.html` | – | `#gh-gaz svg` |
| Kiesések a gázrendszerben | saját rész | `magyar-foldgaz.html` | – | `#gzOutHost` |
| Földgáz részletesen | lenyíló | `magyar-foldgaz.html` | – | `#pGzAll .mod svg` |
