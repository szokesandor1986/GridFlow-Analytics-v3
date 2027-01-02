# EuroPhase: navigációs audit és új menüterv

*Készült: 2026-12-30 · Vizsgált állapot: `epites/europa` ág, `fe390f9` · Állapot: **a tulajdonos 2026-12-31-én jóváhagyta**; módosítás ugyanaznap a 8.4. fejezetben*

Ez a dokumentum a terv. A megvalósítás állása az `app/docs/35-haladas.md` naplóban van; az éles főoldal érintetlen.

## Röviden

- **A leltár 270 funkciót tart számon**, mindegyiket saját azonosítóval. Ebből 145 kiemelt jelentőségű (★★★).
- **Nem a tartalommal van baj, hanem a helyével.** A menüből elérhető 143 kiemelt funkcióból 69 vagy kettőnél több kattintásra van, vagy legalább három képernyőnyi görgetés után látszik. A frekvencia például a Magyarország oldal egyik fülén, 8–12 képernyő mélyen található.
- **A menü két elvet kever.** Magyarország hely szerint, minden más téma szerint szerepel. Emiatt négy téma kétszer van a menüben, és európai adat került magyar cím alá.
- **Javaslat: hét téma, és minden témán belül külön magyar és európai oldal.** A Rendszerstabilitás önálló főmenüpont. A „Magyarország most” oldal egyben elosztólap: onnan minden magyar oldal egy kattintás.
- **Új program alig kell.** Kilenc új cím jön létre, mindegyik meglévő, ma eltemetett tartalommal. Üres oldal egy sincs.
- **Eredmény:** asztali gépen minden funkció legfeljebb két kattintás. Telefonon minden oldal két érintés, a füleken lévő részletek három.
- **Tőled öt döntés kell**, a lap alján, a „Döntések” részben. A legfontosabb: legyen-e Magyarország külön főmenüpont.

![Az új asztali menü látványterve](navigacios-audit/asztali-menu.png)

*Látványterv a mostani oldal valódi képére rajzolva. Még nem működik.*

### Hogyan készült

A teljes alkalmazást bejártam böngészővel: a 16 oldalt, a hat magyar cikk egyikét, mind a 42 fület és mind a 33 technológialapot, asztali (1440×900) és telefonos (390×844) nézetben. A leltárt a forráskóddal is összevetettem (`app/scripts/pages/`, `app/scripts/build_pages.py`, `app/assets/`), és két irányból ellenőriztem: minden leírt horgony létezik a futó oldalon, és minden kirajzolt ábra, térkép és táblázat szerepel a leltárban. A nyilvános `/uj/` előnézet menüje és hivatkozásai megegyeznek a vizsgált ággal; csak az előnézeti réteg és a kikapcsolt demómód tér el.

`CLAUDE.md` nincs a repóban, az `AGENTS.md` és az `app/AGENTS.md` szabályait követtem. Más ágat nem módosítottam. Két munka vár félbehagyva, ezekhez most nem nyúltam: az európai időjárási gyűjtő javítása, és a rá épülő kezdőlapi térkép ([154-es kérés](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/154)).

## Tartalom

1. [Jelenlegi oldalstruktúra](#1-jelenlegi-oldalstruktúra)
2. [Teljes funkcionális leltár](#2-teljes-funkcionális-leltár)
3. [Feltárt navigációs problémák](#3-feltárt-navigációs-problémák)
4. [Ismétlődések](#4-ismétlődések)
5. [Javasolt új menühierarchia](#5-javasolt-új-menühierarchia)
6. [Jelenlegi és új elérési utak](#6-jelenlegi-és-új-elérési-utak)
7. [A kezdőoldal javasolt szerkezete](#7-a-kezdőoldal-javasolt-szerkezete)
8. [Asztali és mobilos navigáció](#8-asztali-és-mobilos-navigáció)
9. [Fejlesztések sorrendje](#9-fejlesztések-sorrendje)
10. [Kockázatok és regressziós tesztek](#10-kockázatok-és-regressziós-tesztek)
11. [Döntések](#döntések)

## 1. Jelenlegi oldalstruktúra

Kilenc főmenüpont, 15 menübejegyzés, 16 oldal. Minden oldalnak van angol párja (`en/`).

| Menüpont | Oldal | Fül | Hossz asztalon | Hossz telefonon | Kérések | Betöltés |
|---|---|---|---|---|---|---|
| Európa | `index.html` | – | 3,9 | 7,0 | 37 | 2,5 MB |
| Európa › gomb a térkép alatt | `egynap.html` | – | 2,1 | 3,5 | 35 | 2,4 MB |
| Országok | `orszagok.html` | – | 4,9 | 7,9 | 87 | 2,8 MB |
| Magyarország | `magyarorszag.html` | 11 | 6,5 | 12,0 | 73 | 4,9 MB |
| Magyarország › Magyar erőművek | `magyar-eromuvek.html` | 4 | 3,9 | 7,7 | 57 | 4,8 MB |
| Magyarország › Magyar piac és határok | `magyar-piac.html` | 9 | 7,3 | 9,6 | 62 | 4,3 MB |
| Magyarország › Magyar stabilitás | `stabilitas.html` | 10 | 5,6 | 10,1 | 104 | 3,9 MB |
| Magyarország › Magyar földgáz | `magyar-foldgaz.html` | 4 | 2,2 | 3,7 | 49 | 4,1 MB |
| Magyarország › Magyar elemzések | `magyar-elemzesek.html` | – | 5,6 | 10,9 | 64 | 4,8 MB |
| Erőművek | `eromuvek.html` | – | 3,8 | 5,5 | 44 | 2,2 MB |
| Erőművek › kártya | `technologia.html?t=…` (33 lap) | – | 4,0 | 6,1 | 129 | 5,4 MB |
| Piac és hálózat | `piac.html` | 4 | 4,4 | 5,1 | 40 | 4,2 MB |
| Földgáz | `gaz.html` | – | 3,8 | 6,1 | 35 | 3,7 MB |
| Elemzések | `elemzesek.html` | – | 4,8 | 8,0 | 43 | 3,1 MB |
| Tudásbázis | `tudasbazis.html` | – | 2,7 | 3,4 | 40 | 1,8 MB |
| Adatok | `adatok.html` | – | 5,3 (kinyitva 25,5) | 7,9 | 53 | 3,6 MB |

*A hossz képernyőben értendő, zárt lenyílókkal, az első fülön. A betöltés tömörítetlen adat, helyi mérés; a képernyőn kívüli részek később töltődnek.*

**Ami ezen felül él:** hat magyar cikk (`adatelemzesek/`), 292 régi horgony átirányítása (`assets/gf.js`), és 19 önálló modullap. A modullapok (`hatarok.html`, `muszaki.html`, `idojaras.html` és társaik) az oldalakba ágyazva jelennek meg, kézzel beírt régi címük az új helyre visz.

**A mostani menü viselkedése:** asztali gépen az almenü egérre nyílik, 1100 képpont alatt a menü gombbá zárul. Telefonon 14–15 sor látszik egymás alatt, az almenük mindig nyitva vannak. Morzsaút és teljes oldalra kiterjedő kereső nincs. A lábléc csak a Rólunk és a Módszertan részre mutat.

## 2. Teljes funkcionális leltár

**Kattintás:** a kezdőoldalról, asztali gépen / telefonon. Az asztali almenü egérre nyílik, ezért nem számít kattintásnak; telefonon a „Menü” gomb igen. A **↓** azt mutatja, hány képernyőnyit kell még görgetni.
**Jelentőség:** ★★★ kiemelt, ★★ fontos, ★ kiegészítő.
**Kinek:** É érdeklődő, D diák és oktató, M mérnök, P piaci elemző, S sajtó és döntéshozó.
**Új hely:** az 5. fejezet kódjai.

Ugyanez táblázatkezelőben: [`navigacios-audit/leltar.csv`](navigacios-audit/leltar.csv). Később ebből készül az átalakítás előtti és utáni funkciólista összevetése.

| Típus | Funkciók száma |
|---|---|
| ábra | 90 |
| animáció | 66 |
| műszaki séma | 46 |
| szimuláció vagy kalkulátor | 41 |
| térkép vagy térképréteg | 34 |
| idősor | 21 |
| elemző cikk vagy összevetés | 8 |

*Egy funkció több típusba is tartozhat.*

### 2.1. Európa (kezdőlap)

| ID | Funkció | Típus | Terület | Jelenlegi út | Jelenlegi cím | Katt. | Jelentőség | Kinek | Új hely | Kapcsolódó |
|---|---|---|---|---|---|---|---|---|---|---|
| EU-01 | Élő Európa-térkép: nagyítás, országra kattintva adatkártya | térkép | Európa, ország | Európa | `index.html#europa-most` | 0/0 | ★★★ az oldal arca | É S M | **R1** Európa most | OR-01, PI-04 |
| EU-02 | Réteg: Áramlás (fizikai határáramlás, mozgó nyilak) | térképréteg | országhatárok | Európa | `index.html#euSeg` | 0/0 | ★★★ élő áramlási kép | M P É | **R1** Európa most | PI-02, PI-04, MP-01 |
| EU-03 | Réteg: Ár (másnapi) | térképréteg | ajánlattételi zóna | Európa › Ár gomb | `index.html#euSeg` | 1/1 | ★★★ európai árkép | P É S | **R1** Európa most | PI-01, PI-05, PI-07, EN-02 |
| EU-04 | Réteg: Termelés | térképréteg | ország | Európa › Termelés gomb | `index.html#euSeg` | 1/1 | ★★ ki termel sokat | É M | **R1** Európa most | PI-07, OR-01 |
| EU-05 | Réteg: CO₂-intenzitás (számított) | térképréteg | ország | Európa › CO₂ gomb | `index.html#euSeg` | 1/1 | ★★ tisztasági kép | S É | **R1** Európa most | PI-07, HH-10, EL-10 |
| EU-06 | Réteg: Erőművek | térképréteg | telephely | Európa › Erőművek gomb | `index.html#euSeg` | 1/1 | ★★ átvezetés az erőművekhez | É D | **R1** Európa most | ER-01 |
| EU-07 | 24 órás lejátszó a térképen | animáció | Európa | Európa | `index.html#euPlay` | 0/0 | ★★★ időbeli változás | É M | **R1** Európa most | EN-01, EU-11 |
| EU-08 | Országkereső | vezérlő | ország | Európa | `index.html#euFind` | 0/0 | ★★ gyors út az országokhoz | É S | **R1** Európa most | OR-06 |
| EU-09 | Fő számok (termelés, nap és szél aránya, legdrágább, legolcsóbb, frekvencia) | adat | Európa | Európa | `index.html#euNums` | 0/0 | ★★★ azonnali összkép | S É | **R1** Európa most | EU-15 |
| EU-10 | Minden ország táblázatban | táblázat | ország | Európa › lenyíló | `index.html#euTab` | 1/1 ↓1,1 | ★★ ellenőrizhető számok | M S | **R1** Európa most | OR-07 |
| EU-11 | Európa egy nap mozgásban (animált jelenet, 24 óra) | animáció | Európa | Európa | `index.html#nap` | 0/0 ↓1,1 | ★★ látványos összefoglaló | É D | **R1** Európa most | HU-07, EN-01 |
| EU-12 | A jelenet óránkénti adatai | táblázat | Európa | Európa › lenyíló | `index.html#euScene` | 1/1 ↓1,9 | ★ háttéradat | M | **R1** Európa most | EU-11 |
| EU-13 | Hol fúj a szél, hol süt a nap? (termelésből, 24 óra) | térkép, animáció | ország | Európa | `index.html#szel-nap` | 0/0 ↓2,0 | ★★ időjárásfüggő termelés | É M | **R1** Európa most | ID-01, EN-01 |
| EU-14 | Mennyi gáz van a tárolókban? (egy év lejátszva) | térkép, animáció | ország | Európa | `index.html#gaz-tarolok` | 0/0 ↓2,0 | ★★ ellátásbiztonság | S É | **R1** Európa most | GZ-01 |
| EU-15 | Mi a különös ma? (szabályból írt megállapítások) | lista | Európa | Európa | `index.html#kulonos` | 0/0 ↓2,8 | ★★★ napi érdekesség | S É | **R1** Európa most | HU-02 |
| EU-16 | Ki ad el, és ki vesz villamos energiát? | adatkártya | ország | Európa | `index.html#tovabb` | 0/0 ↓3,1 | ★★ exportőrök és importőrök | S P | **R1** Európa most | EL-07, OR-07 |
| EU-17 | Mennyibe kerül a villamos energia Európában? | adatkártya | ajánlattételi zóna | Európa | `index.html#tovabb` | 0/0 ↓3,1 | ★★ átvezetés az elemzéshez | S É | **R1** Európa most | EL-01 |

### 2.2. Európa egy napja

| ID | Funkció | Típus | Terület | Jelenlegi út | Jelenlegi cím | Katt. | Jelentőség | Kinek | Új hely | Kapcsolódó |
|---|---|---|---|---|---|---|---|---|---|---|
| EN-01 | Napkelte és naptermelés vonulása | térkép, animáció | Európa, ország | Európa › „Európa egy napja →” gomb | `egynap.html#nnSunMap` | 1/1 | ★★★ egyedi látvány | É D S | **R4** Európa egy napja | EL-06, EU-13 |
| EN-02 | Másnapi ár óránként, közös órával | térkép, animáció | ajánlattételi zóna | Európa › „Európa egy napja →” gomb | `egynap.html#nnPriceMap` | 1/1 | ★★★ nap és ár együtt | P É | **R4** Európa egy napja | PI-01, EU-03 |
| EN-03 | Óránkénti oszlopok, választható országgal, három nappal | ábra | Európa, ország | Európa › „Európa egy napja →” gomb | `egynap.html#nnZone` | 1/1 ↓1,0 | ★★ részletek | P M | **R4** Európa egy napja | OR-02 |
| EN-04 | Mit mutatott a nap? | lista | Európa | Európa › „Európa egy napja →” gomb | `egynap.html#nap-tanulsag` | 1/1 ↓1,3 | ★★ következtetés | S É | **R4** Európa egy napja | EU-15 |
| EN-05 | Minden óra táblázatban, források és módszer | táblázat, szöveg | Európa | Európa › „Európa egy napja →” gomb › lenyíló | `egynap.html#nnTab` | 2/2 ↓1,5 | ★ ellenőrizhetőség | M | **R4** Európa egy napja | AD-07 |

### 2.3. Országok

| ID | Funkció | Típus | Terület | Jelenlegi út | Jelenlegi cím | Katt. | Jelentőség | Kinek | Új hely | Kapcsolódó |
|---|---|---|---|---|---|---|---|---|---|---|
| OR-01 | Energiaút: honnan jön a villamos energia | séma, élő adat | ország | Országok › ország a listából | `orszagok.html?orszag=AT` | 1/3 | ★★★ egy ország egy ábrán | É S M | **R3** Országok | HU-03, HH-03 |
| OR-02 | A nap menete (termelés forrásonként, fogyasztás) | ábra | ország | Országok › ország a listából | `orszagok.html#cxDay` | 1/3 ↓1,0 | ★★★ napi lefolyás | M P | **R3** Országok | HU-12, HH-09 |
| OR-03 | Mi látszik, és mi nem? (az ország lefedettsége) | adatkártya | ország | Országok › ország a listából | `orszagok.html#cxCover` | 1/3 ↓1,0 | ★★ adathiány kimondva | M S | **R3** Országok | AD-01 |
| OR-04 | Erőművek 100 MW-tól: térkép és a tíz legnagyobb | térkép, táblázat | ország | Országok › ország a listából | `orszagok.html#cxMap` | 1/3 ↓1,5 | ★★ az ország erőművei | É M | **R3** Országok | ER-01 |
| OR-05 | Óránkénti adattábla | táblázat | ország | Országok › lenyíló | `orszagok.html#cxTab` | 2/4 ↓2,0 | ★ háttéradat | M | **R3** Országok | AD-02 |
| OR-06 | Országválasztó: legördülő lista adathiány-jelzéssel, kereső | vezérlő | ország | Országok › menü | `orszagok.html#cxFind` | 1/2 | ★★★ belépő minden országhoz | É S M | **R3** Országok | EU-08 |
| OR-12 | Ajánlattételi zónák egy országon belül (IT, NO, SE, DK) | vezérlő | ajánlattételi zóna | Országok › ország a listából | `orszagok.html#cxZones` | 2/4 | ★★ ország és zóna szétválasztva | P M | **R3** Országok | PI-07 |
| OR-07 | Összehasonlító táblázat (12 hónap, naptári évek) | táblázat | ajánlattételi zóna | Országok › Országok egymás mellett | `orszagok.html#orszagtabla` | 1/2 ↓0,4 | ★★★ országok egymás mellett | S P M | **L4** Országok összehasonlítása | EU-10 |
| OR-08 | Rangsor hat mutató szerint | ábra | ajánlattételi zóna | Országok › Országok egymás mellett | `orszagok.html#cRank` | 1/2 ↓1,4 | ★★ gyors rangsor | S P | **L4** Országok összehasonlítása | EL-01 |
| OR-09 | Termelési mix zónánként | ábra | ajánlattételi zóna | Országok › Országok egymás mellett › lenyíló | `orszagok.html#cMix` | 2/3 ↓2,2 | ★★ szerkezet összevetve | S D | **L4** Országok összehasonlítása | MP-13 |
| OR-10 | Hónapról hónapra (hőtérkép, hat mutató) | ábra | ajánlattételi zóna | Országok › Országok egymás mellett › lenyíló | `orszagok.html#cHeat` | 2/3 ↓2,8 | ★★ időbeli összevetés | P M | **L4** Országok összehasonlítása | EL-03, AD-03 |
| OR-11 | Mit hasonlítunk össze, és mit nem? | szöveg | – | Országok › Országok egymás mellett › lenyíló | `orszagok.html#cDef` | 2/3 ↓2,2 | ★★ fogalmak | M D | **L4** Országok összehasonlítása | AD-07 |

### 2.4. Magyarország › Most

| ID | Funkció | Típus | Terület | Jelenlegi út | Jelenlegi cím | Katt. | Jelentőség | Kinek | Új hely | Kapcsolódó |
|---|---|---|---|---|---|---|---|---|---|---|
| HU-01 | Élő panoráma és kulcsszámok | animáció, adat | Magyarország | Magyarország | `magyarorszag.html#dtPano` | 1/2 | ★★★ magyar nyitókép | É S | **R2** Magyarország most | EU-11 |
| HU-02 | Figyelő: rendkívüli jelenségek, küszöbökkel | lista | Magyarország | Magyarország | `magyarorszag.html#nowWatch` | 1/2 ↓0,9 | ★★★ saját jelzőrendszer | M S | **R2** Magyarország most | EU-15, HH-07 |
| HU-03 | Rendszerkép: termelés → hálózat → fogyasztás, óránként léptethető | séma, élő adat | Magyarország | Magyarország | `magyarorszag.html#rzHost` | 1/2 ↓1,1 | ★★★ a rendszer egy ábrán | M D É | **R2** Magyarország most | HU-10, HH-03, OR-01 |
| HU-04 | Vezénylőtábla-térkép (áramlás, erőművek, hálózat; visszajátszás) | térkép | Magyarország | Magyarország › Térkép fül | `magyarorszag.html#nowMapBox` | 1/2 ↓2,2 | ★★★ egyedi térkép | M É | **R2** Magyarország most | MP-01, HH-04 |
| HU-05 | Átviteli hálózat: elemválasztó (kb. 700 elem), adatlap, öt feszültségszint | térkép, adatlap | Magyarország és környéke | Magyarország › Térkép fül | `magyarorszag.html#nowMapBox` | 1/2 ↓2,7 | ★★★ hálózati adatlapok | M D | **P4** Magyar hálózat és határok | HH-04, TE-30 |
| HU-06 | Órás rendszermérleg | adatkártya | Magyarország | Magyarország › Térkép fül | `magyarorszag.html#nowMapBox` | 1/2 ↓2,5 | ★★ mérleg számokban | M | **R2** Magyarország most | HU-03 |
| HU-07 | Egy nap mozgásban (animált jelenet) | animáció | Magyarország | Magyarország › Egy nap mozgásban fül | `magyarorszag.html#nowMotion` | 2/3 ↓2,2 | ★★ közérthető | É D | **R2** Magyarország most | MP-10, EU-11 |
| HU-08 | Mikor olcsó a villamos energia? (ma és holnap) | ábra | magyar ajánlattételi zóna | Magyarország › Olcsó órák fül | `magyarorszag.html#nowPriceClock` | 2/3 ↓2,2 | ★★★ gyakorlati haszon | É P | **P3** Magyar árak | MP-11, MP-05 |
| HU-09 | Részletes rendszerállapot (számok) | adat | Magyarország | Magyarország › További elemzések › lenyíló | `magyarorszag.html#nowDetail` | 3/4 ↓3,2 | ★★ műszaki számok | M | **R2** Magyarország most | HH-09…21 |
| HU-10 | A rendszer összetevői (műszaki ábra) | séma | Magyarország | Magyarország › További elemzések | `magyarorszag.html#nowSystemTitle` | 2/3 ↓3,3 | ★★ összetevők | M D | **R2** Magyarország most | HU-03 |
| HU-11 | Termelés és beépített teljesítmény technológiánként | adatkártyák | Magyarország | Magyarország › További elemzések › lenyíló | `magyarorszag.html#nowMix` | 3/4 ↓3,5 | ★★ kihasználtság | M | **E3** Termelés és kihasználtság | EH-05 |
| HU-12 | Napon belüli teljesítmény és ár, napválasztóval | ábra | Magyarország | Magyarország › További elemzések | `magyarorszag.html#nowDaySelect` | 2/3 ↓3,5 | ★★★ nap szerinti visszanézés | M P | **S4** Nettó terhelés és rámpák | HH-01, HH-11 |
| HU-13 | Mennyit ért a napenergia a másnapi piacon? | számítás | magyar ajánlattételi zóna | Magyarország › További elemzések | `magyarorszag.html#nowSolarValue` | 2/3 ↓4,8 | ★★ kannibalizáció | P M | **L2** Magyar elemzések | EM-04, EM-09 |
| HU-14 | Az esti rámpa összetevői, órás visszajátszás | ábra, animáció | Magyarország | Magyarország › További elemzések | `magyarorszag.html#nowRampComponents` | 2/3 ↓4,9 | ★★★ mi fedezi a rámpát | M | **S4** Nettó terhelés és rámpák | EM-02, MP-16 |
| HU-15 | Nettó terhelés és termelési válasz | ábra | Magyarország | Magyarország › További elemzések | `magyarorszag.html#nowRelations` | 2/3 ↓5,5 | ★★★ rugalmasság képe | M P | **S4** Nettó terhelés és rámpák | HH-12, EM-01 |
| HU-16 | Akkumulátoros tárolás: csúcscsökkentés | szimuláció | Magyarország | Magyarország › További elemzések | `magyarorszag.html#nowBattery` | 2/3 ↓6,1 | ★★★ saját szimuláció, elrejtve | M P | **S5** Energiatárolás | EL-04 |
| HU-17 | Napenergia és ár (pontfelhő, korreláció) | ábra | magyar ajánlattételi zóna | Magyarország › További elemzések | `magyarorszag.html#nowCorrelation` | 2/3 ↓6,4 | ★★ összefüggés | P M | **L2** Magyar elemzések | EM-04 |

### 2.5. Magyarország › Hálózat

| ID | Funkció | Típus | Terület | Jelenlegi út | Jelenlegi cím | Katt. | Jelentőség | Kinek | Új hely | Kapcsolódó |
|---|---|---|---|---|---|---|---|---|---|---|
| HH-01 | Napi terhelés, termelés és ár: lépésenként magyarázott görbék, három nap | ábra, animáció | Magyarország | Magyarország › Hálózat szakasz › Napi görbék fül | `magyarorszag.html#napigorbek` | 1/2 ↓3,5 | ★★★ a napi menet magyarázata | D É M | **S4** Nettó terhelés és rámpák | HU-12, HU-15 |
| HH-02 | Napi megfigyelés | szöveg | Magyarország | Magyarország › Hálózat szakasz › Napi görbék fül | `magyarorszag.html#obs` | 1/2 ↓4,6 | ★ napi megállapítás | S É | **S4** Nettó terhelés és rámpák | HU-02 |
| HH-03 | Energiamérleg (Sankey): honnan jön és hová megy | ábra | Magyarország | Magyarország › Hálózat szakasz › Energiamérleg fül | `magyarorszag.html#pNetSk` | 2/3 ↓3,5 | ★★ mérleg egy ábrán | É D | **R2** Magyarország most | HU-03, OR-01 |
| HH-04 | Kiesések és korlátozó elemek térképe, három réteggel | térkép | Magyarország és határai | Magyarország › Hálózat szakasz › Kiesések és korlátozások fül | `magyarorszag.html#netMap` | 2/3 ↓3,5 | ★★★ egyedi hálózati térkép | M | **P4** Magyar hálózat és határok | HU-05 |
| HH-05 | Korlátozó hálózati elemek (JAO Core): RAM/Fmax lépései | lista, ábra | Core kapacitásszámítási régió | Magyarország › Hálózat szakasz › Kiesések és korlátozások fül | `magyarorszag.html#cnHost` | 2/3 ↓4,5 | ★★★ mérnöki mélység | M P | **P4** Magyar hálózat és határok | HH-18 |
| HH-06 | Nettó pozíciók és a legnagyobb kétoldalú csere (MaxBex) | ábra, táblázat | Core kapacitásszámítási régió | Magyarország › Hálózat szakasz › Kiesések és korlátozások fül | `magyarorszag.html#cnHost` | 2/3 ↓5,5 | ★★ kereskedelmi kapacitás | P M | **P4** Magyar hálózat és határok | HH-18, HH-17 |
| HH-07 | Közölt erőmű-kiesések: hiányzó kapacitás, visszatérési idővonal | lista, ábra | Magyarország | Magyarország › Hálózat szakasz › Kiesések és korlátozások fül | `magyarorszag.html#outHost` | 2/3 ↓6,5 | ★★★ ellátásbiztonság | M P S | **E4** Erőművi kiesések | HU-02, EH-07 |
| HH-08 | Határkeresztező vezetékek bejelentett korlátozásai | lista | magyar határok | Magyarország › Hálózat szakasz › Kiesések és korlátozások fül | `magyarorszag.html#outHost` | 2/3 ↓7,3 | ★★ importlehetőség | M P | **P4** Magyar hálózat és határok | HH-18 |
| HH-09 | Termelés típusonként, 52 ország és zóna közül választva | ábra | ország, ajánlattételi zóna | Magyarország › Hálózat szakasz › Részletes rendszerállapot fül | `magyarorszag.html#cGen` | 2/3 ↓3,7 | ★★★ európai adat magyar lapon | M | **R3** Országok | OR-02 |
| HH-10 | Termelés-alapú CO₂-intenzitás és az országok összevetése | ábra | ország, ajánlattételi zóna | Magyarország › Hálózat szakasz › Részletes rendszerállapot fül | `magyarorszag.html#co2Rank` | 2/3 ↓5,3 | ★★ európai adat magyar lapon | M S | **R3** Országok | EL-10, EU-05 |
| HH-11 | Fogyasztás: tény, előrejelzés és az előrejelzés hibája | ábra | ország, ajánlattételi zóna | Magyarország › Hálózat szakasz › Részletes rendszerállapot fül | `magyarorszag.html#cLoad` | 2/3 ↓5,9 | ★★ előrejelzési minőség | M P | **S4** Nettó terhelés és rámpák | HU-12 |
| HH-12 | Nettó (maradék) terhelés, esti rámpa; nap és szél: előrejelzés és tény | ábra | ország, ajánlattételi zóna | Magyarország › Hálózat szakasz › Részletes rendszerállapot fül | `magyarorszag.html#cRes` | 2/3 ↓6,9 | ★★★ rugalmassági igény | M P | **S4** Nettó terhelés és rámpák | HU-15, ID-05 |
| HH-13 | Hálózati frekvencia most, és az elmúlt 24 óra percenként | ábra | kontinentális szinkronterület | Magyarország › Hálózat szakasz › Részletes rendszerállapot fül | `magyarorszag.html#fq_cMin` | 2/3 ↓8,4 | ★★★ kulcsmutató, 8 képernyő mélyen | M D É | **S2** Frekvencia | ST-01, TU-01 |
| HH-14 | Frekvencia napi mutatói: szórás, ±50 mHz-en kívüli idő, szélsőértékek | ábra | kontinentális szinkronterület | Magyarország › Hálózat szakasz › Részletes rendszerállapot fül | `magyarorszag.html#fq_cDaily` | 2/3 ↓9,6 | ★★★ frekvenciaminőség | M | **S2** Frekvencia | ST-05 |
| HH-15 | Frekvencia-eloszlás | ábra | kontinentális szinkronterület | Magyarország › Hálózat szakasz › Részletes rendszerállapot fül | `magyarorszag.html#fq_cHist` | 2/3 ↓10,8 | ★★ statisztika | M | **S2** Frekvencia | HH-14 |
| HH-16 | A legnagyobb frekvenciakilengések | táblázat | kontinentális szinkronterület | Magyarország › Hálózat szakasz › Részletes rendszerállapot fül | `magyarorszag.html#fq_cEvents` | 2/3 ↓11,7 | ★★★ eseménylista | M S | **S2** Frekvencia | HU-02 |
| HH-17 | Fizikai és menetrendezett határáramlás, és a különbségük | ábra | magyar határok | Magyarország › Hálózat szakasz › Részletes rendszerállapot fül | `magyarorszag.html#cFlow` | 2/3 ↓12,3 | ★★★ nem tervezett áramlás | M P | **P4** Magyar hálózat és határok | MP-01 |
| HH-18 | Határkapacitás-kihasználtság (NTC) | táblázat | magyar határok | Magyarország › Hálózat szakasz › Részletes rendszerállapot fül | `magyarorszag.html#cFlow` | 2/3 ↓13,4 | ★★★ kereskedelmi kapacitás | P M | **P4** Magyar hálózat és határok | HH-06 |
| HH-19 | Rendszeregyensúly: eltérési ár, aktivált és ajánlott teljesítmény, ár, mennyiség | ábra | magyar szabályozási zóna | Magyarország › Hálózat szakasz › Részletes rendszerállapot fül | `magyarorszag.html#cBal` | 2/3 ↓13,9 | ★★★ kiegyenlítés részletesen | M P | **S3** Kiegyenlítő és szabályozási energia | ST-14, MP-09 |
| HH-20 | Mennyibe kerül a kiegyenlítés? Havi pénzügyi mérleg | táblázat | magyar szabályozási zóna | Magyarország › Hálózat szakasz › Részletes rendszerállapot fül | `magyarorszag.html#finBox` | 2/3 ↓14,0 | ★★★ egyedi, elrejtve | P S M | **S3** Kiegyenlítő és szabályozási energia | ST-14 |
| HH-21 | Nem-szinkron részarány és importfüggés | ábra | Magyarország | Magyarország › Hálózat szakasz › Részletes rendszerállapot fül | `magyarorszag.html#cSnsp` | 2/3 ↓17,0 | ★★★ a lap legalján | M | **S1** Forgási energia és RoCoF | ST-07 |

### 2.6. Magyarország › Időjárás

| ID | Funkció | Típus | Terület | Jelenlegi út | Jelenlegi cím | Katt. | Jelentőség | Kinek | Új hely | Kapcsolódó |
|---|---|---|---|---|---|---|---|---|---|---|
| ID-01 | Időjárás-térkép, öt réteg (szél, csapadék, napsugárzás, felhőzet, hőmérséklet), időcsúszka | térkép, animáció | Magyarország és környéke | Magyarország › Időjárás szakasz › Térkép fül | `magyarorszag.html#wxHost` | 1/2 ↓5,0 | ★★★ a termelés hajtóereje | É M | **R5** Időjárás és aszály | EU-13 |
| ID-02 | Helyi előrejelzés, becsült szél- és naptermelés | adat | kiválasztott hely | Magyarország › Időjárás szakasz › Térkép fül | `magyarorszag.html#wxPick` | 1/2 ↓5,1 | ★★ helyi adat | É | **R5** Időjárás és aszály | ID-05 |
| ID-03 | Időjárás és termelés egy órán | séma, élő adat | Magyarország | Magyarország › Időjárás szakasz › Időjárás és termelés most fül | `magyarorszag.html#pWxNow` | 2/3 ↓5,0 | ★★ ok és okozat | D É | **R5** Időjárás és aszály | ID-06 |
| ID-04 | Helyek összevetése: sugárzás, szél, hőmérséklet, felhő, csapadék | ábra | 13 hely, hat szomszéd fővárosával | Magyarország › Időjárás szakasz › Összefüggések fül | `magyarorszag.html#cPlaces` | 2/3 ↓5,5 | ★★ regionális kép | M | **R5** Időjárás és aszály | ID-01 |
| ID-05 | Tényleges és előrejelzett nap- és széltermelés az időjárás mellett | ábra | Magyarország | Magyarország › Időjárás szakasz › Összefüggések fül | `magyarorszag.html#cSun` | 2/3 ↓5,8 | ★★ előrejelzési hiba | M P | **R5** Időjárás és aszály | HH-12 |
| ID-13 | Helyek és napok összesítő táblázata | táblázat | 13 hely, Magyarország | Magyarország › Időjárás szakasz › Összefüggések fül | `magyarorszag.html#cTable` | 2/3 ↓8,9 | ★ számok az ábrákhoz | M | **R5** Időjárás és aszály | ID-04, ID-05 |
| ID-06 | Időjárás–energia összefüggések (sugárzás–nap, szél–szél, hőmérséklet–fogyasztás) | ábra | Magyarország | Magyarország › Időjárás szakasz › Összefüggések fül | `magyarorszag.html#h-rel` | 2/3 ↓10,2 | ★★★ elemzés, 10 képernyő mélyen | M D | **L3** Magyar idősorok 2019 óta | ID-12, MG-05 |
| ID-07 | Aszály: OVF-állomások térképe, 19 réteg, állomás-adatlap | térkép | magyar mérőállomások | Magyarország › Időjárás szakasz › Aszály fül | `magyarorszag.html#aszaly` | 2/3 ↓5,6 | ★★ egyedi adatforrás | M S | **R5** Időjárás és aszály | – |
| ID-08 | Talajszelvény, talajnedvesség és -hőmérséklet mélység szerint | séma, ábra | magyar mérőállomások | Magyarország › Időjárás szakasz › Aszály fül | `magyarorszag.html#h-soil` | 2/3 ↓7,2 | ★★ szakági mélység | M D | **R5** Időjárás és aszály | ID-07 |
| ID-09 | Állomások összevetése, területi szélsőértékek | ábra, táblázat | magyar mérőállomások | Magyarország › Időjárás szakasz › Aszály fül | `magyarorszag.html#cmpChart` | 2/3 ↓8,4 | ★ részletek | M | **R5** Időjárás és aszály | ID-07 |
| ID-10 | Aszályindex, vízhiány, napi csapadék | ábra | magyar mérőállomások | Magyarország › Időjárás szakasz › Aszály fül | `magyarorszag.html#h-dry` | 2/3 ↓9,2 | ★★ aszályhelyzet | M S | **R5** Időjárás és aszály | ID-11 |
| ID-11 | Országos napi medián 2010 óta, évek egymáson | ábra, idősor | Magyarország | Magyarország › Időjárás szakasz › Aszály fül | `magyarorszag.html#hChart` | 2/3 ↓11 | ★★ hosszú sor | M S | **R5** Időjárás és aszály | AD-02 |
| ID-12 | Aszály és villamosenergia-rendszer: korrelációk, hőségnapok, vízerőművek | ábra | Magyarország | Magyarország › Időjárás szakasz › Aszály fül | `magyarorszag.html#h-en` | 2/3 ↓12,3 | ★★★ egyedi elemzés, elrejtve | M S | **L3** Magyar idősorok 2019 óta | ID-06 |

### 2.7. Erőművek

| ID | Funkció | Típus | Terület | Jelenlegi út | Jelenlegi cím | Katt. | Jelentőség | Kinek | Új hely | Kapcsolódó |
|---|---|---|---|---|---|---|---|---|---|---|
| ER-01 | Európai erőműtérkép (1819 telephely), szűrés energiahordozó, típus, ország, teljesítmény szerint | térkép | telephely | Erőművek | `eromuvek.html#eromuterkep` | 1/2 | ★★★ alapfunkció | É M S | **E1** Európai erőművek | EU-06, OR-04 |
| ER-02 | Kiválasztott erőmű adatkártyája | adatlap | telephely | Erőművek › pont a térképen | `eromuvek.html?e=…` | 2/3 | ★★★ erőműszintű adat | M É | **E1** Európai erőművek | EH-04 |
| ER-03 | Minden európai erőmű rajza: sémarajz | séma | telephely, típus szerint | Erőművek | `eromuvek.html#villamos` | 1/2 ↓1,3 | ★★★ egyedi | D M | **E1** Európai erőművek | TP-03 |
| ER-04 | Minden európai erőmű rajza: végigvezetett sémarajz | animáció | telephely, típus szerint | Erőművek › Végigvezetett gomb | `eromuvek.html#villamos` | 2/3 ↓1,6 | ★★★ egyedi | D É | **E1** Európai erőművek | TP-02 |
| ER-05 | Minden európai erőmű rajza: 3D nézet | animáció | telephely, típus szerint | Erőművek › 3D gomb | `eromuvek.html#villamos` | 2/3 ↓1,6 | ★★★ egyedi | É D | **E1** Európai erőművek | TP-01 |
| ER-06 | Minden európai erőmű rajza: villamos egyvonalas rajz | séma | telephely, típus szerint | Erőművek › Villamos rajz gomb | `eromuvek.html#villamos` | 2/3 ↓1,6 | ★★★ egyedi | M D | **E1** Európai erőművek | EH-03 |
| ER-07 | Technológiai katalógus: 33 lap öt polcon (3 rövid adatlappal) | lista | – | Erőművek | `eromuvek.html#katalogus` | 1/2 ↓2,7 | ★★★ kapu a technológiákhoz | D É M | **T1–T3** technológialap | TU-02 |
| ER-08 | Rövid adatlap: egyéb gáztüzelés és kohógáz | adatlap | – | Erőművek › Más tüzelőanyagok polc | `eromuvek.html#adatlap-gas` | 2/3 ↓2,8 | ★ kiegészítő | D | **T1** Erőművi technológiák | TE-05 |
| ER-09 | Rövid adatlap: olajtüzelés | adatlap | – | Erőművek › Más tüzelőanyagok polc | `eromuvek.html#adatlap-oil` | 2/3 ↓2,8 | ★ kiegészítő | D | **T1** Erőművi technológiák | TE-06 |
| ER-10 | Rövid adatlap: olajpala | adatlap | – | Erőművek › Más tüzelőanyagok polc | `eromuvek.html#adatlap-oil_shale` | 2/3 ↓2,8 | ★ kiegészítő | D | **T1** Erőművi technológiák | TE-07 |

### 2.8. Magyar erőművek

| ID | Funkció | Típus | Terület | Jelenlegi út | Jelenlegi cím | Katt. | Jelentőség | Kinek | Új hely | Kapcsolódó |
|---|---|---|---|---|---|---|---|---|---|---|
| EH-01 | Az erőművek most: termelés a beépített teljesítményhez képest | ábra | Magyarország | Magyarország › Magyar erőművek | `magyar-eromuvek.html#gh-eromuvek` | 1/2 ↓0,5 | ★★★ gyors állapotkép | É M | **E2** Magyar erőművek | EH-05 |
| EH-02 | Működés közben: kattintható technológiai séma, kilenc típus, paramétercsúszkákkal (Paks, Kelenföld saját rajzzal) | séma, szimuláció | erőmű | Magyarország › Magyar erőművek › Működés közben fül | `magyar-eromuvek.html#pvRun` | 1/2 ↓1,3 | ★★★ mérnöki mélység | M D | **E2** Magyar erőművek | ER-03, TP-03 |
| EH-03 | Kattintható villamos egyvonalas séma, rétegekkel és végigvezetéssel | séma | erőmű | Magyarország › Magyar erőművek › Működés közben fül | `magyar-eromuvek.html#pvElec` | 1/2 ↓2,6 | ★★★ mérnöki mélység | M D | **E2** Magyar erőművek | ER-06 |
| EH-04 | Magyarország minden erőműve térképen és listában, típusszűrővel, adatlappal | térkép, lista | Magyarország, Budapest | Magyarország › Magyar erőművek › Térkép és lista fül | `magyar-eromuvek.html#pHuMap` | 2/3 ↓1,3 | ★★★ teljes magyar lista | É M S | **E2** Magyar erőművek | ER-01 |
| EH-05 | Kapacitás, tényleges termelés és kihasználtság technológiánként | táblázat | Magyarország | Magyarország › Magyar erőművek › Termelési adatok fül | `magyar-eromuvek.html#h-tech` | 2/3 ↓1,3 | ★★★ kihasználtság | M S | **E3** Termelés és kihasználtság | HU-11 |
| EH-06 | Termelés időben, nyolc technológia (48 óra, 7 nap) | ábra | Magyarország | Magyarország › Magyar erőművek › Termelési adatok fül | `magyar-eromuvek.html#h-time` | 2/3 ↓2,3 | ★★★ tényleges termelés | M P | **E3** Termelés és kihasználtság | HH-09 |
| EH-07 | Blokkszintű termelés | ábra, táblázat | erőművi egység | Magyarország › Magyar erőművek › Termelési adatok fül | `magyar-eromuvek.html#cUnits` | 2/3 ↓3,8 | ★★★ egységszintű adat | M P | **E3** Termelés és kihasználtság | HH-07 |
| EH-08 | Beépített teljesítmény évenként, két forrásból | ábra, idősor | Magyarország | Magyarország › Magyar erőművek › Termelési adatok fül | `magyar-eromuvek.html#h-inst` | 2/3 ↓4,6 | ★★ átalakulás | M S | **E3** Termelés és kihasználtság | MP-14 |
| EH-09 | Erőművek táblázata, lefedettség és forrásellenőrzés | táblázat | Magyarország | Magyarország › Magyar erőművek › Termelési adatok fül › lenyíló | `magyar-eromuvek.html#plant-production` | 3/4 ↓3,5 | ★★ ellenőrizhetőség | M | **E3** Termelés és kihasználtság | AD-01 |
| EH-10 | Kapcsolt termelés kalkulátora: megtakarítás, gőzelvétel, hulladékhő | kalkulátor | elvi számítás, nem magyar adat | Magyarország › Magyar erőművek › Hő és villamos energia fül › lenyíló | `magyar-eromuvek.html#chpHost` | 3/4 ↓1,3 | ★★★ egyedi, rossz helyen | M D | **T6** Kapcsolt termelés kalkulátora | TE-11 |

### 2.9. Technológialapok közös részei

| ID | Funkció | Típus | Terület | Jelenlegi út | Jelenlegi cím | Katt. | Jelentőség | Kinek | Új hely | Kapcsolódó |
|---|---|---|---|---|---|---|---|---|---|---|
| TP-01 | Mozgó térhatású rajz és három jellemző szám | animáció | – | Erőművek › kártya › technológia kártyája | `technologia.html?t=nuclear` | 2/3 | ★★★ belépő kép | É D | **T1–T3** technológialap | ER-05 |
| TP-02 | Végigvezetett, 8–9 lépéses animáció állítható csúszkával | animáció, szimuláció | – | Erőművek › kártya › technológia kártyája | `technologia.html#engHead` | 2/3 ↓0,9 | ★★★ a tudásbázis magja | D M É | **T1–T3** technológialap | RJ-01…05 |
| TP-03 | Nézetváltó: sémarajz, végigvezetett, 3D, villamos rajz | séma, animáció | – | Erőművek › kártya › nézetgomb | `technologia.html&nezet=villamos` | 3/4 ↓1,1 | ★★★ műszaki rajzok | M D | **T1–T3** technológialap | ER-03…06 |
| TP-04 | Hol van Európában? Térkép és a tíz legnagyobb | térkép, lista | telephely | Erőművek › kártya › technológia kártyája | `technologia.html#hol` | 2/3 ↓1,9 | ★★ valós példák | É D | **T1–T3** technológialap | ER-01 |
| TP-05 | Mennyit termel most? (országonként) | ábra | ország | Erőművek › kártya › technológia kártyája | `technologia.html#termeles` | 2/3 ↓2,7 | ★★★ híd a valós adathoz | M S | **T1–T3** technológialap | EH-06, HH-09 |
| TP-06 | Előnyök és korlátok, források, feltevések | szöveg | – | Erőművek › kártya › technológia kártyája | `technologia.html#elonyok` | 2/3 ↓3,2 | ★★ hitelesség | D S | **T1–T3** technológialap | AD-06 |
| TP-07 | Napkövető és kétoldalas napelem (külön végigvezetett rajz) | animáció | – | Erőművek › kártya › Naperőmű kártyája | `technologia.html?t=solar#napkoveto` | 2/3 ↓2 | ★★ részmodul, menüből nem látszik | D M | **T1** Erőművi technológiák | TE-19 |
| TP-08 | A nap útja és a napelemes termelés (egy budapesti nap) | animáció | Budapest, számított | Erőművek › kártya › Naperőmű › sémarajz | `technologia.html?t=solar#engHost` | 3/4 ↓1,1 | ★★ közérthető | É D | **T1** Erőművi technológiák | EN-01 |
| TP-09 | Lélegző tározó: szivattyús tározók és az ár együtt | animáció, élő adat | ország | Erőművek › kártya › Tárolás polc › Szivattyús tározó | `technologia.html?t=phs#tarozo` | 3/4 ↓3 | ★★★ L4 látványelem, elrejtve | É P M | **S5** Energiatárolás | EL-05 |
| TP-10 | Egyenáramú összeköttetések térképe és listája | térkép, lista | országhatárok | Erőművek › kártya › Hálózat polc › Egyenáramú | `technologia.html?t=hvdc#hol` | 3/4 ↓1,9 | ★★★ egyetlen hálózati térkép róluk | M D | **T3** Hálózati berendezések | PI-04 |

### 2.10. A 33 technológialap

Mindegyik lapon van mozgó térhatású rajz, sémarajz és végigvezetett sémarajz. A négynézetes lapokon villamos egyvonalas rajz is.

| ID | Funkció | Típus | Terület | Jelenlegi út | Jelenlegi cím | Katt. | Jelentőség | Kinek | Új hely | Kapcsolódó |
|---|---|---|---|---|---|---|---|---|---|---|
| TE-01 | Atomerőmű: 4 nézet, 8 lépés, csúszka: Hőteljesítmény | animáció, séma, szimuláció | – | Erőművek › Atom és hő polc › kártya | `technologia.html?t=nuclear` | 3/4 | ★★★ a hazai termelés alapja | D M É | **T1** Erőművi technológiák | ER-03, EH-02, RJ-04 |
| TE-02 | Három másik reaktortípus: 4 nézet, 9 lépés, csúszka: Reaktor hője | animáció, séma, szimuláció | – | Erőművek › Atom és hő polc › kártya | `technologia.html?t=reactors` | 3/4 | ★★★ EPR, BWR, CANDU egy lapon | D M É | **T1** Erőművi technológiák | ER-03 |
| TE-03 | Gázhűtésű reaktor (AGR): 4 nézet, 9 lépés, csúszka: Reaktor teljesítménye | animáció, séma, szimuláció | – | Erőművek › Atom és hő polc › kártya | `technologia.html?t=agr` | 3/4 | ★★ brit különlegesség | D M É | **T1** Erőművi technológiák | ER-03 |
| TE-04 | Kis moduláris reaktor (SMR): 4 nézet, 9 lépés, csúszka: Teljesítmény (nincs európai térkép) | animáció, séma, szimuláció | – | Erőművek › Atom és hő polc › kártya | `technologia.html?t=smr` | 3/4 | ★★★ aktuális, tervezett típus | D M É | **T1** Erőművi technológiák | ER-03 |
| TE-05 | Kombinált ciklusú gázerőmű: 4 nézet, 9 lépés, csúszka: Terhelés | animáció, séma, szimuláció | – | Erőművek › Atom és hő polc › kártya | `technologia.html?t=ccgt` | 3/4 | ★★★ a rugalmas termelés alapja | D M É | **T1** Erőművi technológiák | RJ-03, RJ-10 |
| TE-06 | Nyílt ciklusú gázturbina: 4 nézet, 9 lépés, csúszka: Idő az indítástól | animáció, séma, szimuláció | – | Erőművek › Atom és hő polc › kártya | `technologia.html?t=ocgt` | 3/4 | ★★★ gyorsindítású tartalék | D M É | **T1** Erőművi technológiák | RJ-03 |
| TE-07 | Szén- és lignittüzelésű erőmű: 4 nézet, 8 lépés, csúszka: Terhelés | animáció, séma, szimuláció | – | Erőművek › Atom és hő polc › kártya | `technologia.html?t=coal` | 3/4 | ★★ kivezetés alatt | D M É | **T1** Erőművi technológiák | ER-03 |
| TE-08 | Szén-dioxid-leválasztás és -tárolás (CCS): 4 nézet, 9 lépés, csúszka: Leválasztás (nincs európai térkép) | animáció, séma, szimuláció | – | Erőművek › Atom és hő polc › kártya | `technologia.html?t=ccs` | 3/4 | ★★ fejlesztés alatt | D M É | **T1** Erőművi technológiák | ER-03 |
| TE-09 | Hulladékhasznosító mű: 4 nézet, 9 lépés, csúszka: Távhőigény | animáció, séma, szimuláció | – | Erőművek › Atom és hő polc › kártya | `technologia.html?t=wte` | 3/4 | ★★ hő és villamos energia hulladékból | D M É | **T1** Erőművi technológiák | ER-03 |
| TE-10 | Biomassza-erőmű és biogáz: 4 nézet, 9 lépés, csúszka: A fa nedvessége | animáció, séma, szimuláció | – | Erőművek › Atom és hő polc › kártya | `technologia.html?t=bio` | 3/4 | ★★ megújuló, tüzeléssel | D M É | **T1** Erőművi technológiák | ER-03 |
| TE-11 | Kapcsolt hő- és villamosenergia-termelés: 4 nézet, 8 lépés, csúszka: Hőigény | animáció, séma, szimuláció | – | Erőművek › Atom és hő polc › kártya | `technologia.html?t=chp` | 3/4 | ★★★ távhő és hatásfok | D M É | **T1** Erőművi technológiák | EH-10 |
| TE-12 | Átfolyós vízerőmű: 4 nézet, 8 lépés, csúszka: Vízhozam | animáció, séma, szimuláció | – | Erőművek › Nap, szél, víz polc › kártya | `technologia.html?t=hydro` | 2/3 | ★★★ folyami vízerőmű | D M É | **T1** Erőművi technológiák | RJ-05 |
| TE-13 | Tározós vízerőmű: 4 nézet, 9 lépés, csúszka: Vízhozam | animáció, séma, szimuláció | – | Erőművek › Nap, szél, víz polc › kártya | `technologia.html?t=hydrores` | 2/3 | ★★★ Francis és Pelton | D M É | **T1** Erőművi technológiák | RJ-05 |
| TE-14 | Árapály-erőmű: 4 nézet, 9 lépés, csúszka: Idő a dagály óta | animáció, séma, szimuláció | – | Erőművek › Nap, szél, víz polc › kártya | `technologia.html?t=tidal` | 2/3 | ★★ ritka típus | D M É | **T1** Erőművi technológiák | ER-03 |
| TE-15 | Geotermikus erőmű: 4 nézet, 9 lépés, csúszka: A kút mélysége | animáció, séma, szimuláció | – | Erőművek › Atom és hő polc › kártya | `technologia.html?t=geo` | 3/4 | ★★ állandó megújuló | D M É | **T1** Erőművi technológiák | ER-03 |
| TE-16 | Szivattyús tározó: 4 nézet, 9 lépés, csúszka: A hálózaton | animáció, séma, szimuláció | – | Erőművek › Tárolás polc › kártya | `technologia.html?t=phs` | 3/4 | ★★★ a legnagyobb tárolók | D M É | **T2** Tárolási technológiák | TP-09, EL-05 |
| TE-17 | Szárazföldi szélerőmű: 4 nézet, 8 lépés, csúszka: Szélsebesség | animáció, séma, szimuláció | – | Erőművek › Nap, szél, víz polc › kártya | `technologia.html?t=wind` | 2/3 | ★★★ alaptechnológia | D M É | **T1** Erőművi technológiák | RJ-01, EU-13 |
| TE-18 | Tengeri szélerőmű: 4 nézet, 8 lépés, csúszka: Szél | animáció, séma, szimuláció | – | Erőművek › Nap, szél, víz polc › kártya | `technologia.html?t=offshore` | 2/3 | ★★★ rögzített és úszó | D M É | **T1** Erőművi technológiák | RJ-01 |
| TE-19 | Naperőmű: 4 nézet, 8 lépés, csúszka: Besugárzás | animáció, séma, szimuláció | – | Erőművek › Nap, szél, víz polc › kártya | `technologia.html?t=solar` | 2/3 | ★★★ alaptechnológia | D M É | **T1** Erőművi technológiák | RJ-02, TP-07, TP-08 |
| TE-20 | Úszó naperőmű és agrár-napelem: 4 nézet, 9 lépés, csúszka: Lefedettség (nincs európai térkép) | animáció, séma, szimuláció | – | Erőművek › Nap, szél, víz polc › kártya | `technologia.html?t=dual` | 2/3 | ★★ egy terület, két haszon | D M É | **T1** Erőművi technológiák | ER-03 |
| TE-21 | Naphőerőmű: 4 nézet, 8 lépés, csúszka: Napszak | animáció, séma, szimuláció | – | Erőművek › Nap, szél, víz polc › kártya | `technologia.html?t=csp` | 2/3 | ★★ sóolvadékos tároló | D M É | **T1** Erőművi technológiák | ER-03 |
| TE-22 | Akkumulátoros tároló: 4 nézet, 8 lépés, csúszka: Teljesítmény (a névleges %-a) | animáció, séma, szimuláció | – | Erőművek › Tárolás polc › kártya | `technologia.html?t=battery` | 3/4 | ★★★ a leggyorsabban terjedő tároló | D M É | **T2** Tárolási technológiák | EL-04, HU-16 |
| TE-23 | Folyadékáramos akkumulátor: 3 nézet, 9 lépés, csúszka: Töltöttség (nincs európai térkép) | animáció, séma, szimuláció | – | Erőművek › Tárolás polc › kártya | `technologia.html?t=flow` | 3/4 | ★★ órákra méretezhető | D M É | **T2** Tárolási technológiák | ER-03 |
| TE-24 | Sűrített levegős tározó: 4 nézet, 9 lépés, csúszka: Példanap | animáció, séma, szimuláció | – | Erőművek › Tárolás polc › kártya | `technologia.html?t=caes` | 3/4 | ★★ levegővel tárol | D M É | **T2** Tárolási technológiák | ER-03 |
| TE-25 | Folyékonylevegős tároló: 3 nézet, 9 lépés, csúszka: Példanap (nincs európai térkép) | animáció, séma, szimuláció | – | Erőművek › Tárolás polc › kártya | `technologia.html?t=laes` | 3/4 | ★★ cseppfolyós levegő | D M É | **T2** Tárolási technológiák | ER-03 |
| TE-26 | Lendkerekes tároló: 3 nézet, 9 lépés, csúszka: Fordulatszám (nincs európai térkép) | animáció, séma, szimuláció | – | Erőművek › Tárolás polc › kártya | `technologia.html?t=fly` | 3/4 | ★★ másodperces tároló | D M É | **T2** Tárolási technológiák | ST-08 |
| TE-27 | Hőtároló (kőtorony): 3 nézet, 9 lépés, csúszka: Töltöttség (nincs európai térkép) | animáció, séma, szimuláció | – | Erőművek › Tárolás polc › kártya | `technologia.html?t=heat` | 3/4 | ★★ ipari hő | D M É | **T2** Tárolási technológiák | ER-03 |
| TE-28 | Hidrogénlánc: 3 nézet, 9 lépés, csúszka: Fölösleges teljesítmény (nincs európai térkép) | animáció, séma, szimuláció | – | Erőművek › Tárolás polc › kártya | `technologia.html?t=h2` | 3/4 | ★★★ hetekre tárol | D M É | **T2** Tárolási technológiák | ER-03 |
| TE-29 | Egyenáramú összeköttetés: 3 nézet, 8 lépés, csúszka: Átvitel | animáció, séma, szimuláció | – | Erőművek › Hálózat polc › kártya | `technologia.html?t=hvdc` | 3/4 | ★★★ tengeri és nagy távolságú kapcsolat | D M É | **T3** Hálózati berendezések | TP-10, PI-04 |
| TE-30 | Alállomás: 3 nézet, 8 lépés, csúszka: Terhelés (a névleges %-a) (nincs európai térkép, nincs élő termelés) | animáció, séma, szimuláció | – | Erőművek › Hálózat polc › kártya | `technologia.html?t=sub` | 3/4 | ★★★ a hálózat csomópontja, transzformátorral | D M É | **T3** Hálózati berendezések | HU-05, EH-03 |
| TE-31 | Szinkronkompenzátor és STATCOM: 3 nézet, 9 lépés, csúszka: A hálózat feszültsége (nincs európai térkép, nincs élő termelés) | animáció, séma, szimuláció | – | Erőművek › Hálózat polc › kártya | `technologia.html?t=syn` | 3/4 | ★★★ feszültség és forgó tömeg termelés nélkül | D M É | **T3** Hálózati berendezések | ST-08, HH-21 |
| TE-32 | Hálózatkövető és hálózatképző inverter: 3 nézet, 9 lépés, csúszka: A hálózat ereje (nincs európai térkép) | animáció, séma, szimuláció | – | Erőművek › Hálózat polc › kártya | `technologia.html?t=inv` | 3/4 | ★★★ a jövő stabilitásának kulcsa | D M É | **T3** Hálózati berendezések | ST-08, ST-07 |
| TE-33 | Fázistoló transzformátor: 3 nézet, 9 lépés, csúszka: Elfordítás (nincs európai térkép, nincs élő termelés) | animáció, séma, szimuláció | – | Erőművek › Hálózat polc › kártya | `technologia.html?t=pst` | 3/4 | ★★★ áramlásterelő transzformátor | D M É | **T3** Hálózati berendezések | HH-17 |

### 2.11. Piac és hálózat

| ID | Funkció | Típus | Terület | Jelenlegi út | Jelenlegi cím | Katt. | Jelentőség | Kinek | Új hely | Kapcsolódó |
|---|---|---|---|---|---|---|---|---|---|---|
| PI-01 | Másnapi ártérkép óránkénti lejátszóval | térkép, animáció | ajánlattételi zóna | Piac és hálózat | `piac.html#prHost` | 1/2 | ★★★ piaci alapkép | P É | **P1** Európai árak | EU-03, EN-02 |
| PI-02 | Ugyanezen a térképen: áramlás | térképréteg | országhatárok | Piac és hálózat › Áramlás gomb | `piac.html#prHost` | 2/3 | ★★ áram és ár együtt | P M | **P2** Európai áramlások és zónák | EU-02, PI-04 |
| PI-03 | Egy zóna árgörbéje, országok az ár szerint | ábra, lista | ajánlattételi zóna | Piac és hálózat | `piac.html#pmSel` | 1/2 ↓1,5 | ★★ részlet | P | **P1** Európai árak | OR-02 |
| PI-04 | Európai áramlási térkép (MW értékek, mozgó nyilak, óracsúszka) | térkép | országhatárok | Piac és hálózat › Áramlási térkép fül | `piac.html#cFmap` | 1/2 ↓2,7 | ★★★ számszerű áramlás | M P | **P2** Európai áramlások és zónák | EU-02 |
| PI-05 | Árhőtérkép: minden zóna × óra | ábra | ajánlattételi zóna | Piac és hálózat › Árak fül | `piac.html#cEu` | 2/3 ↓3,1 | ★★★ minden zóna egyszerre | P | **P1** Európai árak | EN-02 |
| PI-06 | Az aktuális óra ára 55 zónában | táblázat | ajánlattételi zóna | Piac és hálózat › Árak fül › lenyíló | `piac.html#euTable` | 3/4 ↓4,5 | ★ háttéradat | P | **P1** Európai árak | EU-10 |
| PI-07 | Zónák térképe: nyolc mutató, három időablak, korábbi nap az archívumból | térkép | ajánlattételi zóna | Piac és hálózat › Zónák térképe fül | `piac.html#cMap` | 2/3 ↓2,7 | ★★★ a legtöbbet tudó térkép | P M | **P2** Európai áramlások és zónák | EU-02…05 |
| PI-08 | Kiválasztott zóna: fogyasztás és termelés 48 órán át | ábra | ajánlattételi zóna | Piac és hálózat › Zónák térképe fül | `piac.html#mapPanel` | 2/3 ↓3,7 | ★★ részlet | P M | **P2** Európai áramlások és zónák | OR-02 |
| PI-09 | Havi átlagárak zónánként 2019 óta | ábra, idősor | ajánlattételi zóna | Piac és hálózat › Árak összevetése fül | `piac.html#cZone` | 2/3 ↓3,0 | ★★★ hosszú idősor | P S | **P1** Európai árak | EL-01, MP-17 |
| PI-10 | Negatív árú órák havonta | ábra, idősor | ajánlattételi zóna | Piac és hálózat › Árak összevetése fül | `piac.html#cZone` | 2/3 ↓3,4 | ★★★ aktuális téma | P S | **P1** Európai árak | EL-02, MP-17 |
| PI-11 | Gyűjtési napló, adatminőség | szöveg | – | Piac és hálózat › lenyíló | `piac.html#mapMiss` | 3/4 ↓4,2 | ★ átláthatóság | M | **A3** Adatminőség és lefedettség | AD-01 |

### 2.12. Magyar piac és határok

| ID | Funkció | Típus | Terület | Jelenlegi út | Jelenlegi cím | Katt. | Jelentőség | Kinek | Új hely | Kapcsolódó |
|---|---|---|---|---|---|---|---|---|---|---|
| MP-01 | Határáramlás-térkép óracsúszkával | térkép | magyar határok | Magyarország › Magyar piac és határok › Határáramlások fül | `magyar-piac.html#hatarok` | 1/2 ↓1,0 | ★★★ merre folyik | É M P | **P4** Magyar hálózat és határok | EU-02, HU-04 |
| MP-02 | Határonkénti áramlás | táblázat | magyar határok | Magyarország › Magyar piac és határok › Határáramlások fül | `magyar-piac.html#bordersWrap` | 1/2 ↓1,9 | ★★ számok | M P | **P4** Magyar hálózat és határok | HH-17 |
| MP-03 | Nettó import (24 óra – 7 nap) | ábra | Magyarország | Magyarország › Magyar piac és határok › Határáramlások fül | `magyar-piac.html#winNet` | 1/2 ↓2,4 | ★★ importhelyzet | M S | **P4** Magyar hálózat és határok | MP-18 |
| MP-04 | A magyar ár és a környező árak térképen (ár, különbség, áramlás) | térkép, animáció | ajánlattételi zóna | Magyarország › Magyar piac és határok › Ár és szomszédok fül | `magyar-piac.html#piacHu` | 2/3 ↓0,5 | ★★★ árkülönbség | P | **P3** Magyar árak | PI-01 |
| MP-05 | Árnaptár | ábra | magyar ajánlattételi zóna | Magyarország › Magyar piac és határok › Árnaptár fül | `magyar-piac.html#gfPriceCal` | 2/3 ↓0,5 | ★★ napok egymás mellett | P É | **P3** Magyar árak | HU-08 |
| MP-06 | Lekötött kiegyenlítő tartalékok (FCR, aFRR, mFRR): mennyiség és ár | ábra | magyar szabályozási zóna | Magyarország › Magyar piac és határok › Előretekintés fül | `magyar-piac.html#gfOutlook` | 2/3 ↓0,6 | ★★★ tartalékpiac | M P | **S3** Kiegyenlítő és szabályozási energia | EM-03, HH-19 |
| MP-07 | Fogyasztás-előrejelzés: heti, havi, éves | ábra | Magyarország | Magyarország › Magyar piac és határok › Előretekintés fül | `magyar-piac.html#olLoad` | 2/3 ↓1,2 | ★★ előretekintés | M P | **S4** Nettó terhelés és rámpák | HH-11 |
| MP-08 | Másnapi termelési előrejelzés | ábra | Magyarország | Magyarország › Magyar piac és határok › Előretekintés fül | `magyar-piac.html#olGen` | 2/3 ↓1,9 | ★★ holnap | P M | **P3** Magyar árak | HU-08 |
| MP-09 | A rendszer egyensúlya negyedóránként | ábra | magyar szabályozási zóna | Magyarország › Magyar piac és határok › Előretekintés fül | `magyar-piac.html#olBal` | 2/3 ↓2,3 | ★★ egyensúly | M | **S3** Kiegyenlítő és szabályozási energia | HH-19 |
| MP-10 | Egy nap mozgásban: Magyarország | animáció | Magyarország | Magyarország › Magyar piac és határok | `magyar-piac.html#magyar-nap` | 1/2 ↓3,1 | ★★ ugyanaz, mint HU-07 | É D | **R2** Magyarország most | HU-07 |
| MP-11 | Mikor olcsó a villamos energia? | ábra | magyar ajánlattételi zóna | Magyarország › Magyar piac és határok | `magyar-piac.html#nowPriceClock` | 1/2 ↓4,0 | ★★★ ugyanaz, mint HU-08 | É P | **P3** Magyar árak | HU-08 |
| MP-12 | Az elmúlt 12 lezárt hónap számokban | adat | Magyarország | Magyarország › Magyar piac és határok › Termelés fül | `magyar-piac.html#cKey` | 1/2 ↓4,7 | ★★ éves kép | S | **L3** Magyar idősorok 2019 óta | MP-19 |
| MP-13 | Termelés típusonként, havonta | ábra, idősor | Magyarország | Magyarország › Magyar piac és határok › Termelés fül | `magyar-piac.html#cMix` | 1/2 ↓5,2 | ★★★ átalakulás | S M D | **L3** Magyar idősorok 2019 óta | EM-06 |
| MP-14 | A napenergia térnyerése: részarány, havi csúcs, beépített teljesítmény | ábra, idősor | Magyarország | Magyarország › Magyar piac és határok › Termelés fül | `magyar-piac.html#cSolar` | 1/2 ↓5,8 | ★★★ átalakulás | S M | **L3** Magyar idősorok 2019 óta | EM-07, EH-08 |
| MP-15 | Fogyasztás: terhelési tartamgörbe, havi csúcs és minimum | ábra, idősor | Magyarország | Magyarország › Magyar piac és határok › Fogyasztás fül | `magyar-piac.html#cLoad` | 2/3 ↓4,7 | ★★★ mérnöki alapgörbe | M | **L3** Magyar idősorok 2019 óta | HH-11 |
| MP-16 | „Kacsagörbe”: déli és esti ár, déli minimum, esti rámpa | ábra, idősor | Magyarország | Magyarország › Magyar piac és határok › Dél és este fül | `magyar-piac.html#cDuck` | 2/3 ↓4,7 | ★★★ rugalmassági igény | M P | **S4** Nettó terhelés és rámpák | EL-08, EM-04 |
| MP-17 | Más zónákhoz képest: átlagár, negatív órák, azonos árú órák | ábra, idősor | ajánlattételi zóna | Magyarország › Magyar piac és határok › Más zónákhoz képest fül | `magyar-piac.html#cZone` | 2/3 ↓4,7 | ★★★ piaci integráció | P | **P1** Európai árak | PI-09, PI-10, EM-08 |
| MP-18 | Import és export határonként; nettó import aránya | ábra, idősor | magyar határok | Magyarország › Magyar piac és határok › Import, export fül | `magyar-piac.html#cImp` | 2/3 ↓4,7 | ★★★ importfüggés | S P M | **P4** Magyar hálózat és határok | EM-05, EL-07 |
| MP-19 | Éves összefoglaló | táblázat | Magyarország | Magyarország › Magyar piac és határok › Import, export fül | `magyar-piac.html#cYear` | 2/3 ↓5,6 | ★★ évek számokban | S | **L3** Magyar idősorok 2019 óta | MP-12 |

### 2.13. Magyar stabilitás

| ID | Funkció | Típus | Terület | Jelenlegi út | Jelenlegi cím | Katt. | Jelentőség | Kinek | Új hely | Kapcsolódó |
|---|---|---|---|---|---|---|---|---|---|---|
| ST-01 | Egy kiesés lépésről lépésre: végigvezetett animáció, állítható kieséssel | animáció, szimuláció | szinkronterület | Magyarország › Magyar stabilitás › Egy kiesés fül | `stabilitas.html#cTour` | 1/2 ↓1,0 | ★★★ az oldal legegyedibb eleme | M D É | **S1** Forgási energia és RoCoF | TU-01, HH-13 |
| ST-02 | A kiesés utáni első másodpercek (forgórész és frekvencia) | animáció | szinkronterület | Magyarország › Magyar stabilitás › Egy kiesés fül | `stabilitas.html#cAnim` | 1/2 ↓1,9 | ★★★ egyedi | D M | **S1** Forgási energia és RoCoF | ST-08 |
| ST-03 | Becsült forgó tömeg (mozgási energia) idősora | ábra | kontinentális és északi szinkronterület | Magyarország › Magyar stabilitás › Forgó tömeg most fül | `stabilitas.html#cE` | 2/3 ↓0,6 | ★★★ saját becslés | M | **S1** Forgási energia és RoCoF | HH-21 |
| ST-04 | Mely termelők adják a forgó tömeget | ábra | szinkronterület | Magyarország › Magyar stabilitás › Forgó tömeg most fül | `stabilitas.html#cMix` | 2/3 ↓1,3 | ★★★ egyedi | M D | **S1** Forgási energia és RoCoF | HH-09 |
| ST-05 | Kezdeti RoCoF példa-kiesésnél (1000, 1500, 3000 MW) | ábra | szinkronterület | Magyarország › Magyar stabilitás › Forgó tömeg most fül | `stabilitas.html#cRoc` | 2/3 ↓2,2 | ★★★ egyedi | M | **S1** Forgási energia és RoCoF | HH-14 |
| ST-06 | Azonos termelés, eltérő tehetetlenség (A/B összevetés) | szimuláció | szinkronterület | Magyarország › Magyar stabilitás › Nap, szél, gyors tartalék fül | `stabilitas.html#cCompare` | 2/3 ↓0,6 | ★★★ szemléletes | D M | **S1** Forgási energia és RoCoF | ST-07 |
| ST-07 | Nap- és szélrészarány és a forgó tömeg | ábra | szinkronterület | Magyarország › Magyar stabilitás › Nap, szél, gyors tartalék fül | `stabilitas.html#cInv` | 2/3 ↓1,8 | ★★★ összefüggés | M | **S1** Forgási energia és RoCoF | HH-21, EL-11 |
| ST-08 | Frekvenciatámogatás: GFL, GFM, szinkronkompenzátor; számoló három csúszkával | szimuláció | szinkronterület | Magyarország › Magyar stabilitás › Nap, szél, gyors tartalék fül | `stabilitas.html#cSupport` | 2/3 ↓2,7 | ★★★ egyedi szimuláció, elrejtve | M D | **S1** Forgási energia és RoCoF | TE-31, TE-32 |
| ST-09 | Hosszabb távú alakulás (12 hónap, teljes időszak) | ábra, idősor | szinkronterület | Magyarország › Magyar stabilitás › Hosszabb távon fül | `stabilitas.html#cLong` | 2/3 ↓0,6 | ★★ trend | M S | **S1** Forgási energia és RoCoF | EL-11 |
| ST-10 | Napszak és hónap szerint | ábra | szinkronterület | Magyarország › Magyar stabilitás › Hosszabb távon fül | `stabilitas.html#cHeat` | 2/3 ↓1,2 | ★★ mintázat | M | **S1** Forgási energia és RoCoF | AD-03 |
| ST-11 | Zónák hozzájárulása | táblázat | ajánlattételi zónák a szinkronterületen belül | Magyarország › Magyar stabilitás › Zónák fül | `stabilitas.html#cZones` | 2/3 ↓0,6 | ★★ ki mennyit ad | M | **S1** Forgási energia és RoCoF | EL-11 |
| ST-12 | Ellenőrzés a Fingrid becslésével | ábra | északi szinkronterület | Magyarország › Magyar stabilitás › Módszer fül | `stabilitas.html#cRef` | 2/3 ↓1,2 | ★★★ hitelesítés | M | **S1** Forgási energia és RoCoF | AD-11 |
| ST-13 | A forgó tömeg számítása és korlátai | szöveg | – | Magyarország › Magyar stabilitás › Módszer fül | `stabilitas.html#tm-h-how` | 2/3 ↓0,6 | ★★ módszer | M | **S1** Forgási energia és RoCoF | AD-11 |
| ST-14 | Stresszradar: 12 mutató a saját múltjához mérve | ábra | magyar szabályozási zóna | Magyarország › Magyar stabilitás › Stresszradar fül | `stabilitas.html#kiegyenlites` | 1/2 ↓3,2 | ★★★ egyedi | M P S | **S3** Kiegyenlítő és szabályozási energia | HH-19 |
| ST-15 | A kiválasztott mutató alakulása (90 nap, 1 év, 2024 óta) | ábra, idősor | magyar szabályozási zóna | Magyarország › Magyar stabilitás › Stresszradar fül | `stabilitas.html#cDet` | 1/2 ↓4,5 | ★★ előzmény | M P | **S3** Kiegyenlítő és szabályozási energia | AD-02 |
| ST-16 | Kiegyenlítő energia ára óránként, 7 nap | ábra | magyar szabályozási zóna | Magyarország › Magyar stabilitás › Óránként fül | `stabilitas.html#cHr` | 2/3 ↓3,1 | ★★ részlet | P M | **S3** Kiegyenlítő és szabályozási energia | HH-19 |
| ST-17 | Összefoglaló táblázat | táblázat | magyar szabályozási zóna | Magyarország › Magyar stabilitás › Összefoglaló táblázat fül | `stabilitas.html#cTbl` | 2/3 ↓3,1 | ★ számok | M | **S3** Kiegyenlítő és szabályozási energia | ST-14 |
| ST-18 | A stresszradar számítása | szöveg | – | Magyarország › Magyar stabilitás › Módszer fül | `stabilitas.html#h-how` | 2/3 ↓3,1 | ★★ módszer | M | **S3** Kiegyenlítő és szabályozási energia | AD-11 |

### 2.14. Földgáz

| ID | Funkció | Típus | Terület | Jelenlegi út | Jelenlegi cím | Katt. | Jelentőség | Kinek | Új hely | Kapcsolódó |
|---|---|---|---|---|---|---|---|---|---|---|
| GZ-01 | Megtelő Európa-térkép és görbe 2021 óta, napról napra | térkép, animáció, idősor | ország, Európai Unió | Földgáz | `gaz.html#gaz-terkep` | 1/2 | ★★★ látványos és pontos | É S M | **G1** Európai gáztárolók | EU-14, MG-03 |
| GZ-02 | Kiválasztott ország számai, rangsor | adat, lista | ország | Földgáz | `gaz.html#egRank` | 1/2 | ★★ részlet | S P | **G1** Európai gáztárolók | MG-12 |
| GZ-03 | Milyen ez a tél? (gázévek egymáson) | ábra, idősor | ország, Európai Unió | Földgáz | `gaz.html#gaz-telek` | 1/2 ↓1,4 | ★★★ ellátásbiztonság | S M | **G2** Telek egymás mellett | MG-10 |
| GZ-04 | LNG-beszállítás havonta, országonként | ábra, idősor | ország | Földgáz | `gaz.html#gaz-lng` | 1/2 ↓2,0 | ★★★ importútvonal | S P | **G3** LNG | MG-15 |
| GZ-05 | Hol készül gázból villamos energia? | lista, élő adat | ország | Földgáz | `gaz.html#gaz-aram` | 1/2 ↓2,7 | ★★ gáz és villamos energia | S M | **G4** Gáz és villamos energia | MG-05 |

### 2.15. Magyar földgáz

| ID | Funkció | Típus | Terület | Jelenlegi út | Jelenlegi cím | Katt. | Jelentőség | Kinek | Új hely | Kapcsolódó |
|---|---|---|---|---|---|---|---|---|---|---|
| MG-01 | Hazai gázrendszer térképe: vezetékek, tárolók, kompresszorállomások | térkép | Magyarország | Magyarország › Magyar földgáz › Tárolók és vezetékek fül | `magyar-foldgaz.html#gzHost` | 1/2 ↓0,5 | ★★★ egyedi térkép | M É | **G5** Magyar földgázrendszer | – |
| MG-02 | Magyar határpontok réteg, napcsúszkával | térképréteg | magyar határpontok | Magyarország › Magyar földgáz › Határpontok gomb | `magyar-foldgaz.html#gzHost` | 2/3 ↓0,5 | ★★★ honnan jön | M S | **G5** Magyar földgázrendszer | MG-13 |
| MG-03 | Tárolók töltöttsége réteg | térképréteg | ország | Magyarország › Magyar földgáz › Tárolók gomb | `magyar-foldgaz.html#gzHost` | 2/3 ↓0,5 | ★★ európai adat magyar lapon | S | **G1** Európai gáztárolók | GZ-01 |
| MG-04 | LNG-terminálok réteg | térképréteg | terminál | Magyarország › Magyar földgáz › LNG gomb | `magyar-foldgaz.html#gzHost` | 2/3 ↓0,5 | ★★ európai adat magyar lapon | P | **G3** LNG | GZ-04, MG-15 |
| MG-05 | Tárolói kivétel, időjárás és gázerőművek (30, 90, 365 nap) | ábra | Magyarország | Magyarország › Magyar földgáz › Tárolók és vezetékek fül | `magyar-foldgaz.html#gzRelation` | 1/2 ↓1,5 | ★★★ három rendszer együtt | M S | **G6** Időjárás, gáz és villamos energia | ID-06, GZ-05 |
| MG-06 | A földgáz útja: honnan jön, ki használja el | ábra | Magyarország | Magyarország › Magyar földgáz › A földgáz útja fül | `magyar-foldgaz.html#pGzWay` | 2/3 ↓0,5 | ★★★ közérthető | É D | **G5** Magyar földgázrendszer | MG-09 |
| MG-07 | Kiesések a gázrendszerben | lista | közölt létesítmények | Magyarország › Magyar földgáz › Kiesések fül | `magyar-foldgaz.html#pGzOut` | 2/3 ↓0,5 | ★★ ellátásbiztonság | M P | **G5** Magyar földgázrendszer | MG-16 |
| MG-08 | Magyar tározók: legutóbbi gáznap, meddig tartana a készlet | adat, számítás | Magyarország | Magyarország › Magyar földgáz › Részletes adatok fül | `magyar-foldgaz.html#gz_cHu` | 2/3 ↓0,7 | ★★★ kézzelfogható | S É | **G5** Magyar földgázrendszer | GZ-02 |
| MG-09 | Havi földgázmérleg | ábra, idősor | Magyarország | Magyarország › Magyar földgáz › Részletes adatok fül | `magyar-foldgaz.html#gz_cBal` | 2/3 ↓1,5 | ★★ felhasználás | M S | **G5** Magyar földgázrendszer | MG-06 |
| MG-10 | Töltöttség gázévenként, területválasztóval | ábra, idősor | Magyarország, ország, EU | Magyarország › Magyar földgáz › Részletes adatok fül | `magyar-foldgaz.html#gz_cSeason` | 2/3 ↓2,3 | ★★ kettőzött | M | **G2** Telek egymás mellett | GZ-03 |
| MG-11 | Betáplálás és kivétel, magyar tározók | ábra | Magyarország | Magyarország › Magyar földgáz › Részletes adatok fül | `magyar-foldgaz.html#gz_cInj` | 2/3 ↓3,1 | ★★ tárolói üzem | M | **G5** Magyar földgázrendszer | MG-05 |
| MG-12 | Szomszédok és az EU | táblázat | ország | Magyarország › Magyar földgáz › Részletes adatok fül | `magyar-foldgaz.html#gz_cNb` | 2/3 ↓4,0 | ★ összevetés | S | **G1** Európai gáztárolók | GZ-02 |
| MG-13 | Határpontok: térkép, nettó áramlás országonként, pontonként | térkép, ábra, táblázat | magyar határpontok | Magyarország › Magyar földgáz › Részletes adatok fül | `magyar-foldgaz.html#gz_cFlow` | 2/3 ↓4,5 | ★★★ importirányok | M S | **G5** Magyar földgázrendszer | MG-02 |
| MG-14 | Mennyi gáz áll a rendszer rendelkezésére? | ábra, számítás | Magyarország | Magyarország › Magyar földgáz › Részletes adatok fül | `magyar-foldgaz.html#gz_cProxy` | 2/3 ↓6,4 | ★★ közelítő mérleg | M | **G5** Magyar földgázrendszer | MG-09 |
| MG-15 | LNG-terminálok: kiadás, készlet, országok, terminálok | ábra, táblázat | ország, terminál | Magyarország › Magyar földgáz › Részletes adatok fül | `magyar-foldgaz.html#gz_cLng` | 2/3 ↓7,0 | ★★★ európai adat magyar lap alján | P S | **G3** LNG | GZ-04 |
| MG-16 | Gáz-infrastruktúra kiesések a HUPX közlései szerint | táblázat | közölt létesítmények | Magyarország › Magyar földgáz › Részletes adatok fül | `magyar-foldgaz.html#gz_cRemit` | 2/3 ↓10,3 | ★ második forrás | P | **G5** Magyar földgázrendszer | MG-07 |

### 2.16. Elemzések

| ID | Funkció | Típus | Terület | Jelenlegi út | Jelenlegi cím | Katt. | Jelentőség | Kinek | Új hely | Kapcsolódó |
|---|---|---|---|---|---|---|---|---|---|---|
| EL-01 | Havi átlagárak mozgó térképen 2019 óta | térkép, animáció, idősor | ajánlattételi zóna | Elemzések | `elemzesek.html#ar-film` | 1/2 | ★★★ látványos idősor | S P É | **L1** Európai elemzések | PI-09 |
| EL-02 | Negatív árú órák mozgó térképen | térkép, animáció, idősor | ajánlattételi zóna | Elemzések › Negatív árú órák gomb | `elemzesek.html#arMode` | 2/3 | ★★★ aktuális téma | S P | **L1** Európai elemzések | PI-10 |
| EL-03 | Az egész időszak egy képen; éves táblázat | ábra, táblázat | ajánlattételi zóna | Elemzések | `elemzesek.html#arMatrix` | 1/2 ↓1,4 | ★★ áttekintés | S P | **L1** Európai elemzések | OR-10 |
| EL-04 | Mennyit keresne egy akkumulátor? (1 MW, 4 MWh) | szimuláció | ajánlattételi zóna | Elemzések | `elemzesek.html#akku` | 1/2 ↓2,2 | ★★★ saját számítás | P M É | **S5** Energiatárolás | HU-16 |
| EL-05 | Mikor töltenek és mikor termelnek a szivattyús tározók? | ábra | ország | Elemzések › kérdéskártya | `elemzesek.html#kerdes-tarozo` | 2/3 ↓3,3 | ★★★ tárolás a gyakorlatban | M P | **S5** Energiatárolás | TP-09 |
| EL-06 | Hogyan vonul végig a napenergia keletről nyugatra? | ábra | ország | Elemzések › kérdéskártya | `elemzesek.html#kerdes-naphullam` | 2/3 ↓3,3 | ★★ egyedi | É D M | **L1** Európai elemzések | EN-01 |
| EL-07 | Kinek mekkora az importfüggősége? | ábra | ország | Elemzések › kérdéskártya | `elemzesek.html#kerdes-import` | 2/3 ↓3,5 | ★★★ ellátásbiztonság | S | **L1** Európai elemzések | EM-05, MP-18 |
| EL-08 | Hol a legnagyobb az esti rámpa a fogyasztáshoz képest? | ábra | ország | Elemzések › kérdéskártya | `elemzesek.html#kerdes-rampa` | 2/3 ↓3,5 | ★★★ európai rámpakép | M S | **S4** Nettó terhelés és rámpák | MP-16 |
| EL-09 | Mennyire mozognak együtt az árak a magyar árral? | ábra | ajánlattételi zóna | Elemzések › kérdéskártya | `elemzesek.html#kerdes-arak` | 2/3 ↓3,8 | ★★ piaci integráció | P | **L1** Európai elemzések | MP-17, EM-08 |
| EL-10 | Mekkora a termelés CO₂-intenzitása, és miért? | ábra | ország | Elemzések › kérdéskártya | `elemzesek.html#kerdes-co2` | 2/3 ↓3,8 | ★★★ klímatéma | S É | **L1** Európai elemzések | HH-10 |
| EL-11 | Hol fogy el a legtöbbször a forgó tömeg? | ábra | ország | Elemzések › kérdéskártya | `elemzesek.html#kerdes-forgotomeg` | 2/3 ↓4,0 | ★★★ európai stabilitáskép | M S | **S1** Forgási energia és RoCoF | ST-11 |

### 2.17. Magyar elemzések

| ID | Funkció | Típus | Terület | Jelenlegi út | Jelenlegi cím | Katt. | Jelentőség | Kinek | Új hely | Kapcsolódó |
|---|---|---|---|---|---|---|---|---|---|---|
| EM-01 | A maradék terhelés az elmúlt 24 órában | ábra | Magyarország | Magyarország › Magyar elemzések | `magyar-elemzesek.html#gh-elemzesek` | 1/2 ↓0,5 | ★★ kettőzött | M | **S4** Nettó terhelés és rámpák | HU-15, HH-12 |
| EM-02 | Mi történik, amikor változik a nettó terhelés? (órapárok) | elemzés | Magyarország | Magyarország › Magyar elemzések | `magyar-elemzesek.html#flexHost` | 1/2 ↓1,1 | ★★★ egyedi felbontás | M | **S4** Nettó terhelés és rámpák | HU-14 |
| EM-03 | Szabályozási ajánlatok a nettó terhelés változása mellett | elemzés | magyar szabályozási zóna | Magyarország › Magyar elemzések | `magyar-elemzesek.html#regHost` | 1/2 ↓1,5 | ★★★ egyedi | M P | **S3** Kiegyenlítő és szabályozási energia | MP-06, HH-19 |
| EM-04 | Cikk: a napenergia, a délutáni maradék terhelés és az árak | elemzés | Magyarország | Magyarország › Magyar elemzések | `adatelemzesek/napenergia-es-arak.html` | 2/3 ↓2,9 | ★★★ kiemelt cikk | S M P | **L2** Magyar elemzések | MP-16 |
| EM-05 | Cikk: Mekkora részben függ Magyarország az importtól? | elemzés | Magyarország | Magyarország › Magyar elemzések | `adatelemzesek/importfuggoseg-2020-2026.html` | 2/3 ↓3,4 | ★★★ közérdekű | S | **L2** Magyar elemzések | MP-18, EL-07 |
| EM-06 | Cikk: Hogyan változott a termelés összetétele? | elemzés | Magyarország | Magyarország › Magyar elemzések | `adatelemzesek/termelesi-mix-2020-2026.html` | 2/3 ↓3,4 | ★★★ közérdekű | S D | **L2** Magyar elemzések | MP-13 |
| EM-07 | Cikk: Mekkora a nap és a szél szerepe? | elemzés | Magyarország | Magyarország › Magyar elemzések | `adatelemzesek/nap-es-szel.html` | 2/3 ↓3,4 | ★★★ közérdekű | S D | **L2** Magyar elemzések | MP-14 |
| EM-08 | Cikk: Mennyivel drágább vagy olcsóbb nálunk? | elemzés | ajánlattételi zóna | Magyarország › Magyar elemzések | `adatelemzesek/arak-europaban.html` | 2/3 ↓4,3 | ★★★ közérdekű | S P | **L2** Magyar elemzések | MP-17, EL-09 |
| EM-09 | Cikk: Honnan jön a villamos energia, és mikor lesz negatív ár? | elemzés | Magyarország | Magyarország › Magyar elemzések | `adatelemzesek/energiamerleg-es-nap.html` | 2/3 ↓4,3 | ★★★ közérdekű | S P | **L2** Magyar elemzések | HH-03, HU-13 |

### 2.18. Tudásbázis

| ID | Funkció | Típus | Terület | Jelenlegi út | Jelenlegi cím | Katt. | Jelentőség | Kinek | Új hely | Kapcsolódó |
|---|---|---|---|---|---|---|---|---|---|---|
| TU-01 | Rendszeregyensúly és frekvencia: hétlépéses animált magyarázat, élő frekvenciával | animáció | szinkronterület | Tudásbázis | `tudasbazis.html#magyarazo` | 1/2 ↓0,5 | ★★★ alapfogalom | D É | **T4** Egyensúly és frekvencia | ST-01, HH-13 |
| TU-02 | Három belépőkártya (technológiák, forgó tömeg, módszertan) | lista | – | Tudásbázis | `tudasbazis.html#technologiak` | 1/2 ↓2,0 | ★ a lap többi része üres | D | **T1–T4** Tudásbázis nyitó | ER-07 |

### 2.19. Adatok

| ID | Funkció | Típus | Terület | Jelenlegi út | Jelenlegi cím | Katt. | Jelentőség | Kinek | Új hely | Kapcsolódó |
|---|---|---|---|---|---|---|---|---|---|---|
| AD-01 | Lefedettségi táblázat: kilenc adatfajta országonként, frissességgel | táblázat | ország | Adatok | `adatok.html#lefedettseg` | 1/2 ↓0,3 | ★★★ átláthatóság | M S | **A3** Adatminőség és lefedettség | OR-03 |
| AD-02 | Historikus adatböngésző: 17 kategória, négy felbontás, összehasonlítás, ábratípus | ábra, idősor, letöltés | ország, ajánlattételi zóna, szinkronterület | Adatok | `adatok.html#adattar` | 1/2 ↓2,1 | ★★★ kutatási eszköz | M P S | **L5** Historikus adattár | minden idősor |
| AD-03 | További nézetek: hónap × év, napszak × hónap, szórásábra | ábra | mint AD-02 | Adatok | `adatok.html#cMore` | 1/2 ↓3,5 | ★★ mintázatok | M P | **L5** Historikus adattár | OR-10 |
| AD-04 | Éves havi árprofilok összehasonlítása | ábra, idősor | ajánlattételi zóna | Adatok | `adatok.html#gfHistoryCompare` | 1/2 ↓4,2 | ★★ évek egymáson | P | **L5** Historikus adattár | EL-03 |
| AD-05 | Honnan tudjuk, mennyire biztos egy szám | ábra | – | Adatok › lenyíló | `adatok.html#modszertan` | 2/3 ↓4,6 | ★★★ mért, számított, becsült | D M S | **A3** Adatminőség és lefedettség | AD-08 |
| AD-06 | Adatforrások táblázata (24 sor) | táblázat | – | Adatok › lenyíló | `adatok.html#modszertan` | 2/3 ↓5,1 | ★★★ hitelesség | M S | **A1** Adatforrások | KO-05 |
| AD-07 | Számított mutatók képletei | szöveg | – | Adatok › lenyíló | `adatok.html#modszertan` | 2/3 ↓10,9 | ★★★ ellenőrizhetőség | M | **A2** Módszertan | AD-11 |
| AD-08 | Adatminőségi címkék, végleges és előzetes adat | szöveg | – | Adatok › lenyíló | `adatok.html#modszertan` | 2/3 ↓9,0 | ★★★ hitelesség | M S | **A3** Adatminőség és lefedettség | KO-05 |
| AD-09 | Időkezelés és összevonási szabályok | szöveg | – | Adatok › lenyíló | `adatok.html#modszertan` | 2/3 ↓10 | ★★ módszer | M | **A2** Módszertan | AD-07 |
| AD-10 | Ismert korlátok, frissítés rendje | szöveg | – | Adatok › lenyíló | `adatok.html#modszertan` | 2/3 ↓20 | ★★ átláthatóság | M S | **A2** Módszertan | AD-01 |
| AD-11 | Témánkénti módszertan (erőművek, időjárás, aszály, forgó tömeg, kiegyenlítés, jelzések, sémák) | szöveg | – | Adatok › lenyíló | `adatok.html#modszertan` | 2/3 ↓12–20 | ★★★ szakmai alap | M | **A2** Módszertan | ST-13, ST-18 |
| AD-12 | Rólunk: cél, függetlenség, készítő, kapcsolat | szöveg | – | Adatok › lenyíló | `adatok.html#rolunk` | 2/3 ↓4,7 | ★★ bemutatkozás | S | **A5** Az EuroPhase-ról és kapcsolat | – |
| AD-13 | Licenc, hivatkozás, adatvédelem, forrásonkénti feltételek | szöveg | – | Adatok › lenyíló | `adatok.html#rolunk` | 2/3 ↓6 | ★★★ felhasználási feltételek | S P | **A4** Felhasználási feltételek | AD-06 |

### 2.20. Közös funkciók

| ID | Funkció | Típus | Terület | Jelenlegi út | Jelenlegi cím | Katt. | Jelentőség | Kinek | Új hely | Kapcsolódó |
|---|---|---|---|---|---|---|---|---|---|---|
| KO-01 | Magyar–angol váltás, külön angol címek (en/…) | vezérlő | – | fejléc, lábléc, ábrák › fejléc | `/en/…` | 1/1 | ★★★ nemzetközi közönség | mind | fejléc | – |
| KO-02 | Sötét és világos téma | vezérlő | – | fejléc, lábléc, ábrák › fejléc | – | 1/1 | ★★ olvashatóság | mind | fejléc | – |
| KO-03 | Mozgás ki- és bekapcsolása | vezérlő | – | fejléc, lábléc, ábrák › fejléc | – | 1/1 | ★★ hozzáférhetőség | mind | fejléc | – |
| KO-04 | Kép készítése és megosztás minden fejezetből | vezérlő | – | fejléc, lábléc, ábrák › fényképező gomb | – | 1/1 | ★★ terjesztés | S É | változatlan | – |
| KO-05 | Mért, számított, becsült, előrejelzett jelölés, frissesség | jelölés | – | fejléc, lábléc, ábrák › ábrák mellett | – | 0/0 | ★★★ hitelesség | mind | változatlan | AD-08 |
| KO-06 | Ábránként adattábla, CSV- és SVG-letöltés | letöltés | – | fejléc, lábléc, ábrák › ábrák alatt | – | 1/1 | ★★★ kutathatóság | M P S | változatlan | AD-02 |
| KO-07 | Helyi ugrósor és szakaszon belüli tartalomjegyzék | vezérlő | – | fejléc, lábléc, ábrák › oldalak teteje | – | 1/2 | ★★ tájékozódás | mind | minden oldal | – |

### 2.21. Elrejtett vagy elárvult tartalom

Kész, működő tartalom, amelyhez ma nem vezet menüpont vagy hivatkozás. Csak kézzel beírt címmel nyílik.

| ID | Funkció | Típus | Terület | Jelenlegi út | Jelenlegi cím | Katt. | Jelentőség | Kinek | Új hely | Kapcsolódó |
|---|---|---|---|---|---|---|---|---|---|---|
| RJ-01 | Hogyan működik egy szélerőmű? (hajtóműves, direkt hajtású) | animáció | – | a Tudásbázis nem jeleníti meg | `magyarazo.html?modul=1#x_wind` | – | ★★ belépő szintű magyarázat | É D | **T5** Öt rövid magyarázat | TE-17 |
| RJ-02 | Hogyan termel egy napelem? | animáció | – | a Tudásbázis nem jeleníti meg | `magyarazo.html?modul=1#x_solar` | – | ★★ belépő szintű magyarázat | É D | **T5** Öt rövid magyarázat | TE-19 |
| RJ-03 | Hogyan működik egy gázturbinás erőmű? (egyszerű, kombinált) | animáció | – | a Tudásbázis nem jeleníti meg | `magyarazo.html?modul=1#x_gas` | – | ★★ belépő szintű magyarázat | É D | **T5** Öt rövid magyarázat | TE-05 |
| RJ-04 | Hogyan működik egy nyomottvizes atomerőmű? | animáció | – | a Tudásbázis nem jeleníti meg | `magyarazo.html?modul=1#x_nuclear` | – | ★★ belépő szintű magyarázat | É D | **T5** Öt rövid magyarázat | TE-01 |
| RJ-05 | Hogyan működik egy vízerőmű? | animáció | – | a Tudásbázis nem jeleníti meg | `magyarazo.html?modul=1#x_hydro` | – | ★★ belépő szintű magyarázat | É D | **T5** Öt rövid magyarázat | TE-12 |
| RJ-06 | Egyvonalas séma: a magyar határkeresztező kapcsolatok, óracsúszkával | séma, élő adat | magyar határok | a piaci lap elrejti (data-hide) | `hatarok.html?modul=1#schCard` | – | ★★★ egyedi műszaki séma | M D | **P4** Magyar hálózat és határok | MP-01 |
| RJ-07 | Zónaárak idősora: 24 órától 60 napig, tetszőleges zónákkal | ábra | ajánlattételi zóna | a piaci lap elrejti (data-hide) | `hatarok.html?modul=1#cHuPrice` | – | ★★★ nincs máshol | P | **P3** Magyar árak | PI-03 |
| RJ-08 | Vizuális nyelv: színek, jelölések, mozgás | szöveg | – | a rá mutató hivatkozás a Módszertanra visz | `stilus.html` | – | ★ háttér | D | **A2** Módszertan | AD-08 |
| RJ-09 | HUPX-közlések az erőmű-kiesésekről, külön nézet | táblázat | Magyarország | a Magyarország lap elrejti (data-hide) | `muszaki.html?modul=1#cHupx` | – | ★ a HH-07 már tartalmazza a forrást | M P | **E4** Erőművi kiesések | HH-07 |
| RJ-10 | Kombinált ciklus általános működési folyamatábrája | séma | – | egyik oldal sem tölti be | `assets/gfiso-ccgt-flow.js` | – | ★ kiváltotta a TE-05 | D | döntés kell (D5) | TE-05 |
| RJ-11 | Elvi blokksémák (GFBlock) | séma | – | egyik oldal sem tölti be | `assets/gfblock.js` | – | ★ kiváltották a végigvezetett rajzok | D | döntés kell (D5) | TP-02 |

## 3. Feltárt navigációs problémák

### 3.1. Számokban

| Mutató | Most | Terv |
|---|---|---|
| Legfeljebb két kattintás, asztali gépen | 224 / 259 | 259 / 259 |
| Legfeljebb két érintés, telefonon | 82 / 259 | 197 / 259 |
| Három érintés telefonon | 140 | 62 |
| Négy érintés telefonon | 37 | 0 |
| Legalább 3 képernyő görgetés a kattintás után | 100 | kiemelt funkciónál cél: 0 |
| Legalább 5 képernyő görgetés | 44 | cél: 0 |
| Legalább 8 képernyő görgetés | 21 | cél: 0 |

A két kattintás tehát asztali gépen ma is többnyire megvan. **A valódi gond a görgetés és az, hogy a cím nem árulja el, mi van a lapon.** (A menüből el nem érhető 11 tétel nincs a számokban.)

### 3.2. Szerkezeti okok

| # | Probléma | Bizonyíték | Érintett |
|---|---|---|---|
| N1 | **A menü két elvet kever.** Magyarország hely, a többi téma szerint tagolódik | Erőművek, piac, földgáz és elemzések kétszer szerepelnek a menüben, a stabilitás viszont csak a magyar ágon | egész menü |
| N2 | **Európai adat magyar cím alatt** | A „Magyar stabilitás” forgó tömege a kontinentális és az északi szinkronterületé. A frekvencia is a kontinentális szinkronterületé. A „Részletes rendszerállapot” fülön 52 ország és zóna választható | ST-01…13, HH-09…16, MG-03, MG-04, MG-15 |
| N3 | **A legegyedibb tartalom a legmélyebben van** | Frekvencia 8–12, rendszeregyensúly 14, nem-szinkron részarány 17 képernyő mélyen | HH-13…21, HU-14…17, ID-06, ID-12 |
| N4 | **Egy téma több helyen, összekötés nélkül** | Kiegyenlítő energia 4, nettó terhelés 5 oldalon, a tárolás számításai 4 külön részben | 4. fejezet |
| N5 | **Azonos név, más tartalom** | „Részletes rendszerállapot” egy lenyíló és egy fül is; „Rendszerkép” ábra és szakasz is | HU-03, HU-09, HH-09 |
| N6 | **Egy lap, több feladat** | Az Adatok lap egyszerre lefedettség, adattár, módszertan és bemutatkozás. Az Országok lapon az országprofil alatt van az összehasonlítás | AD-*, OR-07…11 |
| N7 | **Nincs kereső és morzsaút** | Keresni csak országra és hálózati elemre lehet | EU-08, OR-06, HU-05 |
| N8 | **Kevés a kereszthivatkozás** | A `magyar-piac.html` tartalmából sehová nem vezet hivatkozás, a `stabilitas.html` csak az Adatok, a technológialap csak az Erőművek lapra | egész oldal |
| N9 | **Kész tartalom rejtve maradt** | Öt magyarázó animáció, a határok egyvonalas sémája és a zónaárak idősora | RJ-01…07 |
| N10 | **A Tudásbázis majdnem üres** | Egy animáció és három kártya, miközben 33 technológialap az Erőművek alján nyílik | TU-*, ER-07 |

### 3.3. Hibák, amelyeket közben találtam

Ezek a tervtől függetlenül javítandók. Ebben a szakaszban nem nyúltam hozzájuk.

| # | Hiba | Hol | Mi legyen |
|---|---|---|---|
| H1 | **A „Hol készül gázból villamos energia?” 14 országlinkje mind Ausztriát nyitja meg.** A hivatkozás `?c=NL`, az oldal az `?orszag=NL` alakot érti | `assets/gfeugaz.js:256` | `?orszag=` |
| H2 | A minőségi címkék „mit jelent” hivatkozása zárt lenyílóhoz visz, a kért részt nem nyitja ki | `modszertan.html#minoseg` → `adatok.html#modszertan` | nyíljon ki a megfelelő rész |
| H3 | Régi, mély hivatkozások elvesztik a céljukat: `muszaki.html#cBal` a Magyarország lap tetejére visz, `foldgaz.html#gz_cLng` a gázlap tetejére | `assets/gf.js` (ROUTES) | az ábrához vigyen |
| H4 | A 42 fülből 19 nem nyitható közvetlen címmel | `stabilitas.html` (10), `piac.html` (4), `magyar-piac.html#magyar-evek` (5) | minden fülnek legyen címe |
| H5 | Ismétlődő azonosítók egy lapon belül (`cNow`, `cHow`, `cWin`, `winChips`) | `stabilitas.html` | egyedi azonosítók |
| H6 | A „Vizuális nyelv” lapra mutató hivatkozás a Módszertanra visz | `stilus.html` | saját cím vagy beépítés |

## 4. Ismétlődések

Nem minden ismétlés hiba: a kezdőlapi rövid nézet jó belépő, ha a teljes változatra mutat. A gond ott van, ahol két teljes értékű hely verseng, vagy ahol a felhasználó nem tudja, melyik az „igazi”.

| Téma | Hol van ma | Elsődleges hely | A többi |
|---|---|---|---|
| **Ártérkép** | EU-03, EN-02, PI-01, PI-05, PI-07, MP-04, EL-01 | **P1** Európai árak (PI-01) | EU-03 marad mint belépő; EN-02 marad (nap és ár együtt); PI-05 és PI-07 ugyanazon az oldalon további nézet; MP-04 a magyar oldalon a szomszédokra szűkített nézet; EL-01 a historikus változat |
| **Áramlástérkép** | EU-02, PI-02, PI-04, HU-04, MP-01, MP-04 | **P2** Európai áramlások (PI-04) | EU-02 belépő; PI-02 réteg marad; MP-01 a magyar határok részletes nézete (P4); HU-04 vezénylőtábla marad |
| **Egy nap mozgásban, magyar** | HU-07, MP-10 (ugyanaz a jelenet kétszer) | **R2** Magyarország most | MP-10 helyén hivatkozás |
| **Olcsó órák** | HU-08, MP-11 (ugyanaz az ábra kétszer) | **P3** Magyar árak | a Magyarország lapon egy mondat és hivatkozás |
| **Nettó terhelés, rámpa** | HU-12, HU-14, HU-15, HH-01, HH-12, EM-01, EM-02, MP-16, EL-08 | **S4** Nettó terhelés és rámpák | mind ide kerül, egymás után felépítve |
| **Kiegyenlítő energia** | HH-19, HH-20, ST-14…18, MP-06, MP-09, EM-03 | **S3** Kiegyenlítő és szabályozási energia | mind ide kerül |
| **Tárolás** | HU-16, EL-04, EL-05, TP-09, TE-16, TE-22…28 | **S5** Energiatárolás | számítások és élő adatok itt; a műszaki rajzok a Tudásbázisban, kölcsönös hivatkozással |
| **Forgó tömeg** | ST-01…13, HH-21, EL-11 | **S1** Forgási energia és RoCoF | EL-11 kártyája az Elemzésekben hivatkozás marad |
| **Frekvencia** | kezdőlapi szám, HH-13…16, TU-01, ST-01 | **S2** Frekvencia | a kezdőlapi szám ide mutat |
| **CO₂-intenzitás** | EU-05, PI-07, HH-10, EL-10 | **R3** Országok (HH-10) | EL-10 a magyarázat; a rétegek maradnak |
| **Gáztárolók** | EU-14, GZ-01…03, MG-03, MG-10, MG-12 | **G1–G2** | MG-03, MG-10 és MG-12 országválasztása beépül; a magyar számok maradnak a magyar lapon |
| **LNG** | GZ-04, MG-04, MG-15 | **G3** | a terminálok adatai átkerülnek az európai lapra |
| **Magyar gázhatárok** | MG-02, MG-13 | **G5** | a rétegből hivatkozás a részletekre |
| **Kiesések** | HU-02, HH-04, HH-07, RJ-09 | **E4** (erőmű), **P4** (vezeték) | a Figyelő jelzése ide mutat |
| **Import** | HU-06, MP-03, MP-18, EL-07, EM-05 | **P4** Magyar hálózat és határok | cikk és európai rangsor marad az Elemzésekben |
| **Zónaárak idősora** | PI-09, PI-10, MP-17 (ugyanaz a kártya kétszer), RJ-07, AD-04 | **P1** (havi), **P3** (órás), **L5** (évek egymáson) | a kettőzött kártya egy helyen marad |
| **Magyar évek** | MP-12…15, MP-19, EH-08, EM-06, EM-07 | **L3** Magyar idősorok | a cikkek az ábrákra mutatnak és viszont |
| **Időjárás és fogyasztás** | ID-06, ID-12, MG-05 | **L3**, **G6** | kölcsönös hivatkozás |
| **Erőműrajzok** | ER-03…06, EH-02, EH-03, TE-*, RJ-01…05 | **TE** technológialap | Paks és Kelenföld saját rajza a magyar lapon marad; a többi oda hivatkozik |

**Szabály:** egy ábrához egy programrész tartozik. Ahol két helyen kell, ott ugyanaz a komponens jelenik meg más beállítással, nem másolat.

## 5. Javasolt új menühierarchia

### 5.1. Az alapkérdés: hol legyen Magyarország?

| | A) Marad a mostani | B) Magyarország külön főmenüpont, a többi téma európai | **C) Témák szerint, magyar és európai oldal egymás mellett** |
|---|---|---|---|
| Főmenüpontok | 9 | 8 | **7** |
| Egy téma hány helyen van | két helyen | két helyen | **egy helyen, két oszlopban** |
| Magyar tartalom egy kattintásra | igen | igen | **igen, a „Magyarország most” elosztólapról** |
| Szinkronterületi adat helye | magyar cím alatt | nehéz besorolni | **saját téma, saját területjelzéssel** |
| Nemzetközi közönségnek | zavaró | elfogadható | **érthető** |

**A C változatot javaslom.** Aki az árakra kíváncsi, az egy helyen találja az európai és a magyar árat. A két terület mégsem keveredik: külön oldalon vannak, és az oldal tetején váltó köti össze őket.

Ez módosítja a mai rendet, ahol a magyar oldalak egy menüpont alatt vannak. Pótlásul a **Magyarország most** a magyar elosztólap: minden magyar oldalt felsorol, és minden menüpanel alján ott a „Magyarország minden oldala” hivatkozás. Ha mégis külön főmenüpontot szeretnél, a C terv azzal is működik: nyolcadik elemként ugyanerre az elosztólapra mutat, más nem változik.

### 5.2. A hét téma

**Rendszerkép**

| Kód | Menüpont | Kérdés, amire válaszol | Cím | Terület | Állapot | Funkciók |
|---|---|---|---|---|---|---|
| R1 | Európa most | Mi történik most Európa villamosenergia-rendszerében? | `index.html` | Európa (ország, zóna rétegenként) | megmarad | 17 |
| R2 | Magyarország most | Mi történik most Magyarországon, és hol van a többi magyar oldal? | `magyarorszag.html` | Magyarország | rövidül, elosztólap lesz | 10 |
| R3 | Országok | Hogyan látja el magát egy ország? | `orszagok.html?orszag=…` | ország, ajánlattételi zóna | megmarad, bővül | 9 |
| R4 | Európa egy napja | Hogyan követi az ár a napot? | `egynap.html` | Európa | megmarad | 5 |
| R5 | Időjárás és aszály | Mit okoz ma az időjárás a termelésben? | `magyar-idojaras.html` | Magyarország | új cím, meglévő tartalom | 11 |

**Erőművek**

| Kód | Menüpont | Kérdés, amire válaszol | Cím | Terület | Állapot | Funkciók |
|---|---|---|---|---|---|---|
| E1 | Európai erőművek | Hol vannak, és hogyan néznek ki belül? | `eromuvek.html` | telephely, 100 MW-tól | megmarad | 6 |
| E2 | Magyar erőművek | Mit tudnak a magyar erőművek? | `magyar-eromuvek.html` | Magyarország | megmarad | 4 |
| E3 | Termelés és kihasználtság | Mennyit termelnek a beépített teljesítményhez képest? | `magyar-eromuvek.html#plant-production` | Magyarország | közvetlen belépő | 6 |
| E4 | Erőművi kiesések | Mekkora kapacitás hiányzik, és mikor tér vissza? | `magyar-eromuvek.html#kiesesek` | Magyarország | áthelyezett szakasz | 2 |

**Piac és hálózat**

| Kód | Menüpont | Kérdés, amire válaszol | Cím | Terület | Állapot | Funkciók |
|---|---|---|---|---|---|---|
| P1 | Európai árak | Mennyibe kerül a villamos energia, hol és mikor? | `piac.html` | ajánlattételi zóna | megmarad | 7 |
| P2 | Európai áramlások és zónák | Merre folyik a villamos energia? | `piac.html#europa` | országhatár, zóna | megmarad, saját menüpont | 4 |
| P3 | Magyar árak | Mikor olcsó, és miért? | `magyar-piac.html` | magyar ajánlattételi zóna | rövidül | 6 |
| P4 | Magyar hálózat és határok | Mennyi fér át a határokon, és mi korlátoz? | `magyar-halozat.html` | magyar határok, Core régió | új cím, meglévő tartalom | 12 |

**Rendszerstabilitás**

| Kód | Menüpont | Kérdés, amire válaszol | Cím | Terület | Állapot | Funkciók |
|---|---|---|---|---|---|---|
| S1 | Forgási energia és RoCoF | Mi történik, ha kiesik egy nagy erőmű? | `stabilitas.html` | szinkronterület | megmarad, új névvel | 15 |
| S2 | Frekvencia | Milyen pontosan tartja a rendszer az 50 Hz-et? | `frekvencia.html` | kontinentális szinkronterület | új cím, meglévő tartalom | 4 |
| S3 | Kiegyenlítő és szabályozási energia | Mennyibe kerül az egyensúly? | `kiegyenlites.html` | magyar szabályozási zóna | új cím, négy helyről összevonva | 10 |
| S4 | Nettó terhelés és rámpák | Mekkora ugrást kell követni esténként? | `rampak.html` | Magyarország, választható ország és zóna | új cím, öt helyről összevonva | 12 |
| S5 | Energiatárolás | Mennyit segít és mennyit keres egy tároló? | `tarolas.html` | zóna, ország, Magyarország | új cím, négy helyről összevonva | 4 |

**Földgáz**

| Kód | Menüpont | Kérdés, amire válaszol | Cím | Terület | Állapot | Funkciók |
|---|---|---|---|---|---|---|
| G1 | Európai gáztárolók | Mennyi gáz van a tárolókban? | `gaz.html` | ország, Európai Unió | megmarad | 4 |
| G2 | Telek egymás mellett | Milyen ez a tél a korábbiakhoz képest? | `gaz.html#gaz-telek` | ország, Európai Unió | közvetlen belépő | 2 |
| G3 | LNG | Mennyi gáz érkezik hajón? | `gaz.html#gaz-lng` | ország, terminál | bővül a terminálokkal | 3 |
| G4 | Gáz és villamos energia | Hol készül gázból villamos energia? | `gaz.html#gaz-aram` | ország | közvetlen belépő | 1 |
| G5 | Magyar földgázrendszer | Honnan jön, hol tároljuk, ki használja? | `magyar-foldgaz.html` | Magyarország | megmarad, rövidül | 10 |
| G6 | Időjárás, gáz és villamos energia | Mit tesz egy hideg nap a gázzal és az erőművekkel? | `magyar-foldgaz.html#gzRelation` | Magyarország | közvetlen belépő | 1 |

**Elemzések**

| Kód | Menüpont | Kérdés, amire válaszol | Cím | Terület | Állapot | Funkciók |
|---|---|---|---|---|---|---|
| L1 | Európai elemzések | Mi változott 2019 óta, és mit jelent? | `elemzesek.html` | zóna, ország | megmarad | 7 |
| L2 | Magyar elemzések | Mit mutatnak a magyar adatok? | `magyar-elemzesek.html` | Magyarország | megmarad, rövidül | 8 |
| L3 | Magyar idősorok 2019 óta | Hogyan alakult át a magyar rendszer? | `magyar-evek.html` | Magyarország | új cím, meglévő tartalom | 7 |
| L4 | Országok összehasonlítása | Ki hol tart hat mutató szerint? | `osszehasonlitas.html` | ajánlattételi zóna | új cím, meglévő tartalom | 5 |
| L5 | Historikus adattár | Nézd meg és töltsd le magad. | `adattar.html` | ország, zóna, szinkronterület | új cím, meglévő tartalom | 3 |

**Tudásbázis**

| Kód | Menüpont | Kérdés, amire válaszol | Cím | Terület | Állapot | Funkciók |
|---|---|---|---|---|---|---|
| T1 | Erőművi technológiák | 20 erőműtípus és 3 rövid adatlap, mozgó rajzzal. | `tudasbazis.html#erotechnologiak` | – | ide költözik a katalógus | 25 |
| T2 | Tárolási technológiák | 8 tároló, belülről. | `tudasbazis.html#tarolok` | – | ide költözik a katalógus | 8 |
| T3 | Hálózati berendezések | Alállomás, HVDC, inverter, szinkronkompenzátor, fázistoló. | `tudasbazis.html#halozati-berendezesek` | – | ide költözik a katalógus | 6 |
| T4 | Egyensúly és frekvencia | Miért kell másodpercre egyensúlyban lenni? | `tudasbazis.html#magyarazo` | szinkronterület | megmarad | 1 |
| T5 | Öt rövid magyarázat | Szél, nap, gáz, atom, víz: egy-egy perc alatt. | `tudasbazis.html#roviden` | – | elrejtett tartalom visszahozva | 5 |
| T6 | Kapcsolt termelés kalkulátora | Mennyit takarít meg a közös hő- és villamosenergia-termelés? | `technologia.html?t=chp#chpHost` | – | áthelyezett kalkulátor | 1 |

**Másodlagos (lábléc és a menüpanel alja)**

| Kód | Menüpont | Kérdés, amire válaszol | Cím | Terület | Állapot | Funkciók |
|---|---|---|---|---|---|---|
| A1 | Adatforrások | Honnan jön minden szám. | `adatok.html#forrasok` | – | közvetlen cím | 1 |
| A2 | Módszertan | Hogyan számolunk. | `adatok.html#modszertan` | – | közvetlen cím | 5 |
| A3 | Adatminőség és lefedettség | Mi hiányzik, és mennyire biztos. | `adatok.html#lefedettseg` | – | megmarad | 4 |
| A4 | Felhasználási feltételek | Mit szabad az adatokkal. | `adatok.html#felhasznalas` | – | közvetlen cím | 1 |
| A5 | Az EuroPhase-ról és kapcsolat | Ki készíti, és miért. | `adatok.html#rolunk` | – | közvetlen cím | 1 |

*A 33 technológialap és a közös részeik (TP, TE) a T1–T3 alatt nyílnak, a számuk ott a teljes lapokat jelenti.*

### 5.3. Miben térek el a kiinduló koncepciódtól, és miért

| A koncepcióban | A tervben | Ok |
|---|---|---|
| Aktuális energetikai érdekességek | nem külön oldal, hanem közvetlen hivatkozás: „Mi a különös ma?” (EU-15) és a magyar Figyelő (HU-02) | két rövid lista van, külön oldal szinte üres lenne |
| Országok összehasonlítása a Rendszerképben | az **országprofil** marad ott, az **összehasonlítás** az Elemzésekbe kerül (L4) | két külön feladat: „mi van Ausztriában?” és „ki hol tart?” |
| Tényleges termelés; Kapacitáskihasználás | egy menüpont (E3) | ugyanazon a lapon, egymás alatt van |
| Erőművi kiesések | E4, **csak magyar** adattal | európai kiesési adatot nem gyűjtünk |
| Kereskedelmi kapacitások; Import és export; Villamosenergia-hálózatok | egy oldal: Magyar hálózat és határok (P4) | mind a magyar határokról szól; az európai rész az áramlásokban van (P2) |
| RoCoF külön | a forgási energiával egy lapon (S1) | egyik a másikból számolódik |
| Nettó terhelés; Esti rámpák; Rendszerflexibilitás | egy oldal (S4) | ugyanaz a kérdés három lépésben |
| Gázáramlások | a Magyar földgázrendszerben (G5) | csak a magyar határpontokról van adat |
| Historikus események visszajátszása | nincs a menüben | még nem készült el |
| Villamos gépek | nincs a menüben | nincs saját lapja. A generátor és a transzformátor az Alállomás, a Fázistoló és a Szinkronkompenzátor lapon szerepel, a kereső oda visz |
| Interaktív műszaki animációk | nem külön pont | mind a 33 technológialapon ez a fő elem |

### 5.4. Területi választó

Minden adatos oldal címe mellett ott áll, **mire érvényes** az adat. A váltó csak olyan területet kínál, amelyre van adat.

| Terület | Mi érvényes rá | Hol |
|---|---|---|
| Ország | termelési szerkezet, fogyasztás, CO₂, gáztárolók, országprofil | R3, G1, G4, L1 |
| Ajánlattételi zóna | másnapi ár, negatív árú órák, akkumulátor bevétele, összehasonlítás. Olaszország, Norvégia, Svédország és Dánia több zóna; Németország és Luxemburg egy | P1, P2, L4, S5 |
| Szinkronterület | frekvencia, forgó tömeg, RoCoF | S1, S2, T4 |
| Magyar szabályozási zóna | eltérési ár, tartalékok, szabályozási energia, stresszradar | S3 |
| Core kapacitásszámítási régió | korlátozó hálózati elemek, nettó pozíciók, MaxBex | P4 |
| Magyarország | erőművek adatlapja, kiesések, hálózat, aszály, gázrendszer | R2, R5, E2–E4, P3, P4, G5, L2, L3 |

**Európa és Magyarország közti váltó csak ott jelenik meg, ahol van párja az oldalnak:**

| Európa | Magyarország |
|---|---|
| R1 Európa most | R2 Magyarország most |
| E1 Európai erőművek | E2 Magyar erőművek |
| P1 Európai árak | P3 Magyar árak |
| P2 Európai áramlások és zónák | P4 Magyar hálózat és határok |
| G1 Európai gáztárolók | G5 Magyar földgázrendszer |
| L1 Európai elemzések | L2 Magyar elemzések |

A Rendszerstabilitás S1, S2 és S3 lapján nincs váltó, csak a terület neve, mert a frekvencia nem magyar, a kiegyenlítés pedig nem európai adat. Az S4 lapon ország- és zónaválasztó van.

### 5.5. Kereső

Egy kereső az egész oldalra: a fejlécben mező, `/` vagy `Ctrl+K` billentyűvel is nyílik. A találati lista az oldal építésekor készül a leltárból, ezért nem marad le a tartalomról. Az 1819 erőmű neve csak az első betű beírása után töltődik.

**Mit talál meg:** funkciók és ábrák, 33 technológia, országok és zónák, erőművek, módszertani fogalmak, cikkek. Minden találatnál ott a téma és a terület.

| Keresés | Első találat | További találatok |
|---|---|---|
| CCGT | Kombinált ciklusú gázerőmű (TE-05) | Nyílt ciklusú gázturbina, Gázturbina röviden (RJ-03), gázerőművek a térképen |
| Transzformátor | Alállomás (TE-30) | Fázistoló transzformátor (TE-33), Átviteli hálózat adatlapjai (HU-05) |
| Forgási energia | Forgási energia és RoCoF (S1) | Egy kiesés lépésről lépésre (ST-01), Szinkronkompenzátor (TE-31), módszertan |
| Negatív villamosenergia-ár | Negatív árú órák havonta (PI-10) | mozgó térképen (EL-02), magyar cikk (EM-09) |
| Gáztároló | Európai gáztárolók (G1) | Telek egymás mellett (G2), magyar tározók (MG-08) |
| Szivattyús energiatároló | Szivattyús tározó (TE-16) | Lélegző tározó (TP-09), Mikor töltenek? (EL-05) |
| Kiegyenlítő energia | Kiegyenlítő és szabályozási energia (S3) | Mennyibe kerül? (HH-20), Stresszradar (ST-14) |
| Frekvencia | Frekvencia (S2) | Legnagyobb kilengések (HH-16), Egyensúly és frekvencia (T4) |

Rokon szavak is működnek: „áram ára”, „inercia”, „tehetetlenség”, „SEE”, „akksi”, „PSH”, és angolul is. Az ékezet elhagyható.

### 5.6. Kereszthivatkozások

| Innen | Ide | Példa |
|---|---|---|
| Erőmű adatkártyája (ER-02, EH-04) | technológialap → mennyit termel most → kiesések | Paks → Atomerőmű → Blokkszintű termelés → Erőművi kiesések |
| Technológialap (TE) | a térkép erre szűrve; élő termelés; témaoldal | Szivattyús tározó → tározók a térképen → Energiatárolás |
| Országprofil (R3) | ára, tárolói, erőművei, helye a rangsorban | Ausztria → AT ár → AT gáztárolók → összehasonlítás |
| Ár (P1, P3) | nettó terhelés, akkumulátor, negatív árak | olcsó dél → kacsagörbe → akkumulátor |
| Frekvencia (S2) | egy kiesés lépésről lépésre, kiegyenlítés | kilengés → mi történik ilyenkor? |
| Kiesés (E4) | ár és tartalék az adott napon, technológialap | blokk kiesett → kiegyenlítő energia |
| Időjárás (R5) | nap- és széltermelés, gáz és villamos energia | hideg nap → tárolói kivétel |
| Bármely ábra | a hozzá tartozó módszertan és adattár | „Hogyan számoljuk?” · „Teljes idősor” |

Minden nagy ábra alatt legfeljebb három hivatkozás van, konkrét céllal, nem általános ajánló.

## 6. Jelenlegi és új elérési utak

### 6.1. Oldalak

| Mostani cím | Új helyzet |
|---|---|
| `index.html` | R1, címe változatlan |
| `egynap.html` | R4, címe változatlan, bekerül a menübe |
| `orszagok.html` | R3 országprofil; az összehasonlítás (`#orszagtabla`) → `osszehasonlitas.html` |
| `magyarorszag.html` | R2; a hálózat → `magyar-halozat.html`, az időjárás → `magyar-idojaras.html`, a stabilitási részek → S2, S3, S4 |
| `magyar-eromuvek.html` | E2, E3 és E4, címe változatlan |
| `magyar-piac.html` | P3; a határok → `magyar-halozat.html`, az évek → `magyar-evek.html`, a tartalékok → `kiegyenlites.html` |
| `stabilitas.html` | S1; a stresszradar (`#kiegyenlites`) → `kiegyenlites.html` |
| `magyar-foldgaz.html` | G5 és G6; az LNG-terminálok → `gaz.html` |
| `magyar-elemzesek.html` | L2; a szabályozási elemzés → S3, a terhelésbontás → S4 |
| `eromuvek.html` | E1; a technológiai katalógus → `tudasbazis.html` |
| `technologia.html?t=…` | változatlan |
| `piac.html` | P1 és P2, címe változatlan |
| `gaz.html` | G1–G4, címe változatlan |
| `elemzesek.html` | L1; az akkumulátor → `tarolas.html` |
| `tudasbazis.html` | T1–T5 |
| `adatok.html` | A1–A5; az adattár → `adattar.html` |

**Kilenc új cím:** `magyar-idojaras.html`, `magyar-halozat.html`, `frekvencia.html`, `kiegyenlites.html`, `rampak.html`, `tarolas.html`, `magyar-evek.html`, `osszehasonlitas.html`, `adattar.html`. Mindegyiknek lesz angol párja. Egyik név sem ütközik a meglévő modullapokkal (`idojaras.html`, `historikus.html`, `nemzetkozi.html` és társaik foglaltak).

**Szabály a régi címekre:** minden ábra megtartja az azonosítóját, csak a fájlnév változik. A régi cím magától az új helyre visz, és a megfelelő fület is megnyitja. Ez a mostani átirányító tábla (ROUTES) bővítése, nem új megoldás.

### 6.2. Funkciónként

A kattintás asztali gép / telefon. A terv telefonos értéke a kezdőlapi belépőcsempékkel és az oldalak tetején lévő témasávval számol (8. fejezet).

**R1 · Európa most**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| EU-01 | Élő Európa-térkép | `index.html#europa-most` | változatlan | 0/0 | 0/0 |
| EU-02 | Réteg | `index.html#euSeg` | változatlan | 0/0 | 0/0 |
| EU-03 | Réteg | `index.html#euSeg` | változatlan | 1/1 | 1/1 |
| EU-04 | Réteg | `index.html#euSeg` | változatlan | 1/1 | 1/1 |
| EU-05 | Réteg | `index.html#euSeg` | változatlan | 1/1 | 1/1 |
| EU-06 | Réteg | `index.html#euSeg` | változatlan | 1/1 | 1/1 |
| EU-07 | 24 órás lejátszó a térképen | `index.html#euPlay` | változatlan | 0/0 | 0/0 |
| EU-08 | Országkereső | `index.html#euFind` | változatlan | 0/0 | 0/0 |
| EU-09 | Fő számok | `index.html#euNums` | változatlan | 0/0 | 0/0 |
| EU-10 | Minden ország táblázatban | `index.html#euTab` | változatlan | 1/1 | 1/1 |
| EU-11 | Európa egy nap mozgásban | `index.html#nap` | változatlan | 0/0 | 0/0 |
| EU-12 | A jelenet óránkénti adatai | `index.html#euScene` | változatlan | 1/1 | 1/1 |
| EU-13 | Hol fúj a szél, hol süt a nap? | `index.html#szel-nap` | változatlan | 0/0 | 0/0 |
| EU-14 | Mennyi gáz van a tárolókban? | `index.html#gaz-tarolok` | változatlan | 0/0 | 0/0 |
| EU-15 | Mi a különös ma? | `index.html#kulonos` | változatlan | 0/0 | 0/0 |
| EU-16 | Ki ad el, és ki vesz villamos energiát? | `index.html#tovabb` | változatlan | 0/0 | 0/0 |
| EU-17 | Mennyibe kerül a villamos energia Európában? | `index.html#tovabb` | változatlan | 0/0 | 0/0 |

**R2 · Magyarország most**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| HU-01 | Élő panoráma és kulcsszámok | `magyarorszag.html#dtPano` | változatlan | 1/2 | 1/2 |
| HU-02 | Figyelő | `magyarorszag.html#nowWatch` | változatlan | 1/2 | 1/2 |
| HU-03 | Rendszerkép | `magyarorszag.html#rzHost` | változatlan | 1/2 | 1/2 |
| HU-04 | Vezénylőtábla-térkép | `magyarorszag.html#nowMapBox` | változatlan | 1/2 | 1/2 |
| HU-06 | Órás rendszermérleg | `magyarorszag.html#nowMapBox` | változatlan | 1/2 | 1/2 |
| HU-07 | Egy nap mozgásban | `magyarorszag.html#nowMotion` | változatlan | 2/3 | 2/3 |
| HU-09 | Részletes rendszerállapot | `magyarorszag.html#nowDetail` | változatlan | 3/4 | 2/3 |
| HU-10 | A rendszer összetevői | `magyarorszag.html#nowSystemTitle` | változatlan | 2/3 | 2/3 |
| HH-03 | Energiamérleg | `magyarorszag.html#pNetSk` | változatlan | 2/3 | 2/3 |
| MP-10 | Egy nap mozgásban | `magyar-piac.html#magyar-nap` | `magyarorszag.html#magyar-nap` | 1/2 | 1/2 |

**R3 · Országok**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| OR-01 | Energiaút | `orszagok.html?orszag=AT` | változatlan | 1/3 | 1/2 |
| OR-02 | A nap menete | `orszagok.html#cxDay` | változatlan | 1/3 | 1/2 |
| OR-03 | Mi látszik, és mi nem? | `orszagok.html#cxCover` | változatlan | 1/3 | 1/2 |
| OR-04 | Erőművek 100 MW-tól | `orszagok.html#cxMap` | változatlan | 1/3 | 1/2 |
| OR-05 | Óránkénti adattábla | `orszagok.html#cxTab` | változatlan | 2/4 | 2/3 |
| OR-06 | Országválasztó | `orszagok.html#cxFind` | változatlan | 1/2 | 1/2 |
| OR-12 | Ajánlattételi zónák egy országon belül | `orszagok.html#cxZones` | változatlan | 2/4 | 2/3 |
| HH-09 | Termelés típusonként, 52 ország és zóna közül választva | `magyarorszag.html#cGen` | `orszagok.html#cGen` | 2/3 | 2/3 |
| HH-10 | Termelés-alapú CO₂-intenzitás és az országok összevetése | `magyarorszag.html#co2Rank` | `orszagok.html#co2Rank` | 2/3 | 2/3 |

**R4 · Európa egy napja**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| EN-01 | Napkelte és naptermelés vonulása | `egynap.html#nnSunMap` | változatlan | 1/1 | 1/1 |
| EN-02 | Másnapi ár óránként, közös órával | `egynap.html#nnPriceMap` | változatlan | 1/1 | 1/1 |
| EN-03 | Óránkénti oszlopok, választható országgal, három nappal | `egynap.html#nnZone` | változatlan | 1/1 | 1/1 |
| EN-04 | Mit mutatott a nap? | `egynap.html#nap-tanulsag` | változatlan | 1/1 | 1/1 |
| EN-05 | Minden óra táblázatban, források és módszer | `egynap.html#nnTab` | változatlan | 2/2 | 2/2 |

**R5 · Időjárás és aszály**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| ID-01 | Időjárás-térkép, öt réteg | `magyarorszag.html#wxHost` | `magyar-idojaras.html#wxHost` | 1/2 | 1/2 |
| ID-02 | Helyi előrejelzés, becsült szél- és naptermelés | `magyarorszag.html#wxPick` | `magyar-idojaras.html#wxPick` | 1/2 | 1/2 |
| ID-03 | Időjárás és termelés egy órán | `magyarorszag.html#pWxNow` | `magyar-idojaras.html#pWxNow` | 2/3 | 1/2 |
| ID-04 | Helyek összevetése | `magyarorszag.html#cPlaces` | `magyar-idojaras.html#cPlaces` | 2/3 | 1/2 |
| ID-05 | Tényleges és előrejelzett nap- és széltermelés az időjárás mellett | `magyarorszag.html#cSun` | `magyar-idojaras.html#cSun` | 2/3 | 1/2 |
| ID-13 | Helyek és napok összesítő táblázata | `magyarorszag.html#cTable` | `magyar-idojaras.html#cTable` | 2/3 | 1/2 |
| ID-07 | Aszály | `magyarorszag.html#aszaly` | `magyar-idojaras.html#aszaly` | 2/3 | 2/3 |
| ID-08 | Talajszelvény, talajnedvesség és -hőmérséklet mélység szerint | `magyarorszag.html#h-soil` | `magyar-idojaras.html#h-soil` | 2/3 | 2/3 |
| ID-09 | Állomások összevetése, területi szélsőértékek | `magyarorszag.html#cmpChart` | `magyar-idojaras.html#cmpChart` | 2/3 | 2/3 |
| ID-10 | Aszályindex, vízhiány, napi csapadék | `magyarorszag.html#h-dry` | `magyar-idojaras.html#h-dry` | 2/3 | 2/3 |
| ID-11 | Országos napi medián 2010 óta, évek egymáson | `magyarorszag.html#hChart` | `magyar-idojaras.html#hChart` | 2/3 | 2/3 |

**E1 · Európai erőművek**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| ER-01 | Európai erőműtérkép | `eromuvek.html#eromuterkep` | változatlan | 1/2 | 1/2 |
| ER-02 | Kiválasztott erőmű adatkártyája | `eromuvek.html?e=…` | változatlan | 2/3 | 2/3 |
| ER-03 | Minden európai erőmű rajza | `eromuvek.html#villamos` | változatlan | 1/2 | 1/2 |
| ER-04 | Minden európai erőmű rajza | `eromuvek.html#villamos` | változatlan | 2/3 | 2/3 |
| ER-05 | Minden európai erőmű rajza | `eromuvek.html#villamos` | változatlan | 2/3 | 2/3 |
| ER-06 | Minden európai erőmű rajza | `eromuvek.html#villamos` | változatlan | 2/3 | 2/3 |

**E2 · Magyar erőművek**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| EH-01 | Az erőművek most | `magyar-eromuvek.html#gh-eromuvek` | változatlan | 1/2 | 1/2 |
| EH-02 | Működés közben | `magyar-eromuvek.html#pvRun` | változatlan | 1/2 | 1/2 |
| EH-03 | Kattintható villamos egyvonalas séma, rétegekkel és végigvezetéssel | `magyar-eromuvek.html#pvElec` | változatlan | 1/2 | 1/2 |
| EH-04 | Magyarország minden erőműve térképen és listában, típusszűrővel, adatlappal | `magyar-eromuvek.html#pHuMap` | változatlan | 2/3 | 2/3 |

**E3 · Termelés és kihasználtság**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| HU-11 | Termelés és beépített teljesítmény technológiánként | `magyarorszag.html#nowMix` | `magyar-eromuvek.html#nowMix` | 3/4 | 1/2 |
| EH-05 | Kapacitás, tényleges termelés és kihasználtság technológiánként | `magyar-eromuvek.html#h-tech` | változatlan | 2/3 | 1/2 |
| EH-06 | Termelés időben, nyolc technológia | `magyar-eromuvek.html#h-time` | változatlan | 2/3 | 1/2 |
| EH-07 | Blokkszintű termelés | `magyar-eromuvek.html#cUnits` | változatlan | 2/3 | 1/2 |
| EH-08 | Beépített teljesítmény évenként, két forrásból | `magyar-eromuvek.html#h-inst` | változatlan | 2/3 | 1/2 |
| EH-09 | Erőművek táblázata, lefedettség és forrásellenőrzés | `magyar-eromuvek.html#plant-production` | változatlan | 3/4 | 2/3 |

**E4 · Erőművi kiesések**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| HH-07 | Közölt erőmű-kiesések | `magyarorszag.html#outHost` | `magyar-eromuvek.html#outHost` | 2/3 | 1/2 |
| RJ-09 | HUPX-közlések az erőmű-kiesésekről, külön nézet | `muszaki.html?modul=1#cHupx` | `magyar-eromuvek.html#cHupx` | – | 1/2 |

**P1 · Európai árak**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| PI-01 | Másnapi ártérkép óránkénti lejátszóval | `piac.html#prHost` | változatlan | 1/2 | 1/2 |
| PI-03 | Egy zóna árgörbéje, országok az ár szerint | `piac.html#pmSel` | változatlan | 1/2 | 1/2 |
| PI-05 | Árhőtérkép | `piac.html#cEu` | változatlan | 2/3 | 1/2 |
| PI-06 | Az aktuális óra ára 55 zónában | `piac.html#euTable` | változatlan | 3/4 | 2/3 |
| PI-09 | Havi átlagárak zónánként 2019 óta | `piac.html#cZone` | változatlan | 2/3 | 1/2 |
| PI-10 | Negatív árú órák havonta | `piac.html#cZone` | változatlan | 2/3 | 1/2 |
| MP-17 | Más zónákhoz képest | `magyar-piac.html#cZone` | `piac.html#cZone` | 2/3 | 1/2 |

**P2 · Európai áramlások és zónák**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| PI-02 | Ugyanezen a térképen | `piac.html#prHost` | változatlan | 2/3 | 2/3 |
| PI-04 | Európai áramlási térkép | `piac.html#cFmap` | változatlan | 1/2 | 1/2 |
| PI-07 | Zónák térképe | `piac.html#cMap` | változatlan | 2/3 | 1/2 |
| PI-08 | Kiválasztott zóna | `piac.html#mapPanel` | változatlan | 2/3 | 1/2 |

**P3 · Magyar árak**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| HU-08 | Mikor olcsó a villamos energia? | `magyarorszag.html#nowPriceClock` | `magyar-piac.html#nowPriceClock` | 2/3 | 1/2 |
| MP-04 | A magyar ár és a környező árak térképen | `magyar-piac.html#piacHu` | változatlan | 2/3 | 1/2 |
| MP-05 | Árnaptár | `magyar-piac.html#gfPriceCal` | változatlan | 2/3 | 1/2 |
| MP-08 | Másnapi termelési előrejelzés | `magyar-piac.html#olGen` | változatlan | 2/3 | 1/2 |
| MP-11 | Mikor olcsó a villamos energia? | `magyar-piac.html#nowPriceClock` | változatlan | 1/2 | 1/2 |
| RJ-07 | Zónaárak idősora | `hatarok.html?modul=1#cHuPrice` | `magyar-piac.html#cHuPrice` | – | 1/2 |

**P4 · Magyar hálózat és határok**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| HU-05 | Átviteli hálózat | `magyarorszag.html#nowMapBox` | `magyar-halozat.html#nowMapBox` | 1/2 | 1/2 |
| HH-04 | Kiesések és korlátozó elemek térképe, három réteggel | `magyarorszag.html#netMap` | `magyar-halozat.html#netMap` | 2/3 | 1/2 |
| HH-05 | Korlátozó hálózati elemek | `magyarorszag.html#cnHost` | `magyar-halozat.html#cnHost` | 2/3 | 1/2 |
| HH-06 | Nettó pozíciók és a legnagyobb kétoldalú csere | `magyarorszag.html#cnHost` | `magyar-halozat.html#cnHost` | 2/3 | 1/2 |
| HH-08 | Határkeresztező vezetékek bejelentett korlátozásai | `magyarorszag.html#outHost` | `magyar-halozat.html#outHost` | 2/3 | 1/2 |
| HH-17 | Fizikai és menetrendezett határáramlás, és a különbségük | `magyarorszag.html#cFlow` | `magyar-halozat.html#cFlow` | 2/3 | 1/2 |
| HH-18 | Határkapacitás-kihasználtság | `magyarorszag.html#cFlow` | `magyar-halozat.html#cFlow` | 2/3 | 1/2 |
| MP-01 | Határáramlás-térkép óracsúszkával | `magyar-piac.html#hatarok` | `magyar-halozat.html#hatarok` | 1/2 | 1/2 |
| MP-02 | Határonkénti áramlás | `magyar-piac.html#bordersWrap` | `magyar-halozat.html#bordersWrap` | 1/2 | 1/2 |
| MP-03 | Nettó import | `magyar-piac.html#winNet` | `magyar-halozat.html#winNet` | 1/2 | 1/2 |
| MP-18 | Import és export határonként; nettó import aránya | `magyar-piac.html#cImp` | `magyar-halozat.html#cImp` | 2/3 | 1/2 |
| RJ-06 | Egyvonalas séma | `hatarok.html?modul=1#schCard` | `magyar-halozat.html#schCard` | – | 1/2 |

**S1 · Forgási energia és RoCoF**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| HH-21 | Nem-szinkron részarány és importfüggés | `magyarorszag.html#cSnsp` | `stabilitas.html#cSnsp` | 2/3 | 1/2 |
| ST-01 | Egy kiesés lépésről lépésre | `stabilitas.html#cTour` | változatlan | 1/2 | 1/2 |
| ST-02 | A kiesés utáni első másodpercek | `stabilitas.html#cAnim` | változatlan | 1/2 | 1/2 |
| ST-03 | Becsült forgó tömeg | `stabilitas.html#cE` | változatlan | 2/3 | 2/3 |
| ST-04 | Mely termelők adják a forgó tömeget | `stabilitas.html#cMix` | változatlan | 2/3 | 2/3 |
| ST-05 | Kezdeti RoCoF példa-kiesésnél | `stabilitas.html#cRoc` | változatlan | 2/3 | 2/3 |
| ST-06 | Azonos termelés, eltérő tehetetlenség | `stabilitas.html#cCompare` | változatlan | 2/3 | 2/3 |
| ST-07 | Nap- és szélrészarány és a forgó tömeg | `stabilitas.html#cInv` | változatlan | 2/3 | 2/3 |
| ST-08 | Frekvenciatámogatás | `stabilitas.html#cSupport` | változatlan | 2/3 | 1/3 |
| ST-09 | Hosszabb távú alakulás | `stabilitas.html#cLong` | változatlan | 2/3 | 2/3 |
| ST-10 | Napszak és hónap szerint | `stabilitas.html#cHeat` | változatlan | 2/3 | 2/3 |
| ST-11 | Zónák hozzájárulása | `stabilitas.html#cZones` | változatlan | 2/3 | 2/3 |
| ST-12 | Ellenőrzés a Fingrid becslésével | `stabilitas.html#cRef` | változatlan | 2/3 | 2/3 |
| ST-13 | A forgó tömeg számítása és korlátai | `stabilitas.html#tm-h-how` | változatlan | 2/3 | 2/3 |
| EL-11 | Hol fogy el a legtöbbször a forgó tömeg? | `elemzesek.html#kerdes-forgotomeg` | `stabilitas.html#kerdes-forgotomeg` | 2/3 | 1/2 |

**S2 · Frekvencia**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| HH-13 | Hálózati frekvencia most, és az elmúlt 24 óra percenként | `magyarorszag.html#fq_cMin` | `frekvencia.html#fq_cMin` | 2/3 | 1/2 |
| HH-14 | Frekvencia napi mutatói | `magyarorszag.html#fq_cDaily` | `frekvencia.html#fq_cDaily` | 2/3 | 1/2 |
| HH-15 | Frekvencia-eloszlás | `magyarorszag.html#fq_cHist` | `frekvencia.html#fq_cHist` | 2/3 | 1/2 |
| HH-16 | A legnagyobb frekvenciakilengések | `magyarorszag.html#fq_cEvents` | `frekvencia.html#fq_cEvents` | 2/3 | 1/2 |

**S3 · Kiegyenlítő és szabályozási energia**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| HH-19 | Rendszeregyensúly | `magyarorszag.html#cBal` | `kiegyenlites.html#cBal` | 2/3 | 1/2 |
| HH-20 | Mennyibe kerül a kiegyenlítés? Havi pénzügyi mérleg | `magyarorszag.html#finBox` | `kiegyenlites.html#finBox` | 2/3 | 1/2 |
| MP-06 | Lekötött kiegyenlítő tartalékok | `magyar-piac.html#gfOutlook` | `kiegyenlites.html#gfOutlook` | 2/3 | 1/2 |
| MP-09 | A rendszer egyensúlya negyedóránként | `magyar-piac.html#olBal` | `kiegyenlites.html#olBal` | 2/3 | 1/2 |
| ST-14 | Stresszradar | `stabilitas.html#kiegyenlites` | `kiegyenlites.html#kiegyenlites` | 1/2 | 1/2 |
| ST-15 | A kiválasztott mutató alakulása | `stabilitas.html#cDet` | `kiegyenlites.html#cDet` | 1/2 | 1/2 |
| ST-16 | Kiegyenlítő energia ára óránként, 7 nap | `stabilitas.html#cHr` | `kiegyenlites.html#cHr` | 2/3 | 2/3 |
| ST-17 | Összefoglaló táblázat | `stabilitas.html#cTbl` | `kiegyenlites.html#cTbl` | 2/3 | 2/3 |
| ST-18 | A stresszradar számítása | `stabilitas.html#h-how` | `kiegyenlites.html#h-how` | 2/3 | 2/3 |
| EM-03 | Szabályozási ajánlatok a nettó terhelés változása mellett | `magyar-elemzesek.html#regHost` | `kiegyenlites.html#regHost` | 1/2 | 1/2 |

**S4 · Nettó terhelés és rámpák**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| HU-12 | Napon belüli teljesítmény és ár, napválasztóval | `magyarorszag.html#nowDaySelect` | `rampak.html#nowDaySelect` | 2/3 | 1/2 |
| HU-14 | Az esti rámpa összetevői, órás visszajátszás | `magyarorszag.html#nowRampComponents` | `rampak.html#nowRampComponents` | 2/3 | 1/2 |
| HU-15 | Nettó terhelés és termelési válasz | `magyarorszag.html#nowRelations` | `rampak.html#nowRelations` | 2/3 | 1/2 |
| HH-01 | Napi terhelés, termelés és ár | `magyarorszag.html#napigorbek` | `rampak.html#napigorbek` | 1/2 | 1/2 |
| HH-02 | Napi megfigyelés | `magyarorszag.html#obs` | `rampak.html#obs` | 1/2 | 1/2 |
| HH-11 | Fogyasztás | `magyarorszag.html#cLoad` | `rampak.html#cLoad` | 2/3 | 1/2 |
| HH-12 | Nettó | `magyarorszag.html#cRes` | `rampak.html#cRes` | 2/3 | 1/2 |
| MP-07 | Fogyasztás-előrejelzés | `magyar-piac.html#olLoad` | `rampak.html#olLoad` | 2/3 | 1/2 |
| MP-16 | „Kacsagörbe” | `magyar-piac.html#cDuck` | `rampak.html#cDuck` | 2/3 | 1/2 |
| EL-08 | Hol a legnagyobb az esti rámpa a fogyasztáshoz képest? | `elemzesek.html#kerdes-rampa` | `rampak.html#kerdes-rampa` | 2/3 | 1/2 |
| EM-01 | A maradék terhelés az elmúlt 24 órában | `magyar-elemzesek.html#gh-elemzesek` | `rampak.html#gh-elemzesek` | 1/2 | 1/2 |
| EM-02 | Mi történik, amikor változik a nettó terhelés? | `magyar-elemzesek.html#flexHost` | `rampak.html#flexHost` | 1/2 | 1/2 |

**S5 · Energiatárolás**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| HU-16 | Akkumulátoros tárolás | `magyarorszag.html#nowBattery` | `tarolas.html#nowBattery` | 2/3 | 1/2 |
| TP-09 | Lélegző tározó | `technologia.html?t=phs#tarozo` | `tarolas.html#tarozo` | 3/4 | 1/2 |
| EL-04 | Mennyit keresne egy akkumulátor? | `elemzesek.html#akku` | `tarolas.html#akku` | 1/2 | 1/2 |
| EL-05 | Mikor töltenek és mikor termelnek a szivattyús tározók? | `elemzesek.html#kerdes-tarozo` | `tarolas.html#kerdes-tarozo` | 2/3 | 1/2 |

**G1 · Európai gáztárolók**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| GZ-01 | Megtelő Európa-térkép és görbe 2021 óta, napról napra | `gaz.html#gaz-terkep` | változatlan | 1/2 | 1/2 |
| GZ-02 | Kiválasztott ország számai, rangsor | `gaz.html#egRank` | változatlan | 1/2 | 1/2 |
| MG-03 | Tárolók töltöttsége réteg | `magyar-foldgaz.html#gzHost` | `gaz.html#gzHost` | 2/3 | 1/2 |
| MG-12 | Szomszédok és az EU | `magyar-foldgaz.html#gz_cNb` | `gaz.html#gz_cNb` | 2/3 | 1/2 |

**G2 · Telek egymás mellett**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| GZ-03 | Milyen ez a tél? | `gaz.html#gaz-telek` | változatlan | 1/2 | 1/2 |
| MG-10 | Töltöttség gázévenként, területválasztóval | `magyar-foldgaz.html#gz_cSeason` | `gaz.html#gz_cSeason` | 2/3 | 1/2 |

**G3 · LNG**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| GZ-04 | LNG-beszállítás havonta, országonként | `gaz.html#gaz-lng` | változatlan | 1/2 | 1/2 |
| MG-04 | LNG-terminálok réteg | `magyar-foldgaz.html#gzHost` | `gaz.html#gzHost` | 2/3 | 1/2 |
| MG-15 | LNG-terminálok | `magyar-foldgaz.html#gz_cLng` | `gaz.html#gz_cLng` | 2/3 | 1/2 |

**G4 · Gáz és villamos energia**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| GZ-05 | Hol készül gázból villamos energia? | `gaz.html#gaz-aram` | változatlan | 1/2 | 1/2 |

**G5 · Magyar földgázrendszer**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| MG-01 | Hazai gázrendszer térképe | `magyar-foldgaz.html#gzHost` | változatlan | 1/2 | 1/2 |
| MG-02 | Magyar határpontok réteg, napcsúszkával | `magyar-foldgaz.html#gzHost` | változatlan | 2/3 | 2/3 |
| MG-06 | A földgáz útja | `magyar-foldgaz.html#pGzWay` | változatlan | 2/3 | 2/3 |
| MG-07 | Kiesések a gázrendszerben | `magyar-foldgaz.html#pGzOut` | változatlan | 2/3 | 2/3 |
| MG-08 | Magyar tározók | `magyar-foldgaz.html#gz_cHu` | változatlan | 2/3 | 2/3 |
| MG-09 | Havi földgázmérleg | `magyar-foldgaz.html#gz_cBal` | változatlan | 2/3 | 2/3 |
| MG-11 | Betáplálás és kivétel, magyar tározók | `magyar-foldgaz.html#gz_cInj` | változatlan | 2/3 | 2/3 |
| MG-13 | Határpontok | `magyar-foldgaz.html#gz_cFlow` | változatlan | 2/3 | 2/3 |
| MG-14 | Mennyi gáz áll a rendszer rendelkezésére? | `magyar-foldgaz.html#gz_cProxy` | változatlan | 2/3 | 2/3 |
| MG-16 | Gáz-infrastruktúra kiesések a HUPX közlései szerint | `magyar-foldgaz.html#gz_cRemit` | változatlan | 2/3 | 2/3 |

**G6 · Időjárás, gáz és villamos energia**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| MG-05 | Tárolói kivétel, időjárás és gázerőművek | `magyar-foldgaz.html#gzRelation` | változatlan | 1/2 | 1/2 |

**L1 · Európai elemzések**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| EL-01 | Havi átlagárak mozgó térképen 2019 óta | `elemzesek.html#ar-film` | változatlan | 1/2 | 1/2 |
| EL-02 | Negatív árú órák mozgó térképen | `elemzesek.html#arMode` | változatlan | 2/3 | 2/3 |
| EL-03 | Az egész időszak egy képen; éves táblázat | `elemzesek.html#arMatrix` | változatlan | 1/2 | 1/2 |
| EL-06 | Hogyan vonul végig a napenergia keletről nyugatra? | `elemzesek.html#kerdes-naphullam` | változatlan | 2/3 | 2/3 |
| EL-07 | Kinek mekkora az importfüggősége? | `elemzesek.html#kerdes-import` | változatlan | 2/3 | 2/3 |
| EL-09 | Mennyire mozognak együtt az árak a magyar árral? | `elemzesek.html#kerdes-arak` | változatlan | 2/3 | 2/3 |
| EL-10 | Mekkora a termelés CO₂-intenzitása, és miért? | `elemzesek.html#kerdes-co2` | változatlan | 2/3 | 2/3 |

**L2 · Magyar elemzések**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| HU-13 | Mennyit ért a napenergia a másnapi piacon? | `magyarorszag.html#nowSolarValue` | `magyar-elemzesek.html#nowSolarValue` | 2/3 | 1/2 |
| HU-17 | Napenergia és ár | `magyarorszag.html#nowCorrelation` | `magyar-elemzesek.html#nowCorrelation` | 2/3 | 1/2 |
| EM-04 | Cikk | `adatelemzesek/napenergia-es-arak.html` | változatlan | 2/3 | 2/3 |
| EM-05 | Cikk | `adatelemzesek/importfuggoseg-2020-2026.html` | változatlan | 2/3 | 2/3 |
| EM-06 | Cikk | `adatelemzesek/termelesi-mix-2020-2026.html` | változatlan | 2/3 | 2/3 |
| EM-07 | Cikk | `adatelemzesek/nap-es-szel.html` | változatlan | 2/3 | 2/3 |
| EM-08 | Cikk | `adatelemzesek/arak-europaban.html` | változatlan | 2/3 | 2/3 |
| EM-09 | Cikk | `adatelemzesek/energiamerleg-es-nap.html` | változatlan | 2/3 | 2/3 |

**L3 · Magyar idősorok 2019 óta**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| ID-06 | Időjárás–energia összefüggések | `magyarorszag.html#h-rel` | `magyar-evek.html#h-rel` | 2/3 | 1/2 |
| ID-12 | Aszály és villamosenergia-rendszer | `magyarorszag.html#h-en` | `magyar-evek.html#h-en` | 2/3 | 1/2 |
| MP-12 | Az elmúlt 12 lezárt hónap számokban | `magyar-piac.html#cKey` | `magyar-evek.html#cKey` | 1/2 | 1/2 |
| MP-13 | Termelés típusonként, havonta | `magyar-piac.html#cMix` | `magyar-evek.html#cMix` | 1/2 | 1/2 |
| MP-14 | A napenergia térnyerése | `magyar-piac.html#cSolar` | `magyar-evek.html#cSolar` | 1/2 | 1/2 |
| MP-15 | Fogyasztás | `magyar-piac.html#cLoad` | `magyar-evek.html#cLoad` | 2/3 | 1/2 |
| MP-19 | Éves összefoglaló | `magyar-piac.html#cYear` | `magyar-evek.html#cYear` | 2/3 | 1/2 |

**L4 · Országok összehasonlítása**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| OR-07 | Összehasonlító táblázat | `orszagok.html#orszagtabla` | `osszehasonlitas.html#orszagtabla` | 1/2 | 1/2 |
| OR-08 | Rangsor hat mutató szerint | `orszagok.html#cRank` | `osszehasonlitas.html#cRank` | 1/2 | 1/2 |
| OR-09 | Termelési mix zónánként | `orszagok.html#cMix` | `osszehasonlitas.html#cMix` | 2/3 | 2/3 |
| OR-10 | Hónapról hónapra | `orszagok.html#cHeat` | `osszehasonlitas.html#cHeat` | 2/3 | 2/3 |
| OR-11 | Mit hasonlítunk össze, és mit nem? | `orszagok.html#cDef` | `osszehasonlitas.html#cDef` | 2/3 | 2/3 |

**L5 · Historikus adattár**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| AD-02 | Historikus adatböngésző | `adatok.html#adattar` | `adattar.html#adattar` | 1/2 | 1/2 |
| AD-03 | További nézetek | `adatok.html#cMore` | `adattar.html#cMore` | 1/2 | 1/2 |
| AD-04 | Éves havi árprofilok összehasonlítása | `adatok.html#gfHistoryCompare` | `adattar.html#gfHistoryCompare` | 1/2 | 1/2 |

**T1 · Erőművi technológiák**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| ER-08 | Rövid adatlap | `eromuvek.html#adatlap-gas` | `tudasbazis.html#erotechnologiak` | 2/3 | 2/3 |
| ER-09 | Rövid adatlap | `eromuvek.html#adatlap-oil` | `tudasbazis.html#erotechnologiak` | 2/3 | 2/3 |
| ER-10 | Rövid adatlap | `eromuvek.html#adatlap-oil_shale` | `tudasbazis.html#erotechnologiak` | 2/3 | 2/3 |
| TP-07 | Napkövető és kétoldalas napelem | `technologia.html?t=solar#napkoveto` | változatlan | 2/3 | 2/2 |
| TP-08 | A nap útja és a napelemes termelés | `technologia.html?t=solar#engHost` | változatlan | 3/4 | 2/2 |
| TE-01 | Atomerőmű | `technologia.html?t=nuclear` | változatlan | 3/4 | 2/2 |
| TE-02 | Három másik reaktortípus | `technologia.html?t=reactors` | változatlan | 3/4 | 2/2 |
| TE-03 | Gázhűtésű reaktor | `technologia.html?t=agr` | változatlan | 3/4 | 2/2 |
| TE-04 | Kis moduláris reaktor | `technologia.html?t=smr` | változatlan | 3/4 | 2/2 |
| TE-05 | Kombinált ciklusú gázerőmű | `technologia.html?t=ccgt` | változatlan | 3/4 | 2/2 |
| TE-06 | Nyílt ciklusú gázturbina | `technologia.html?t=ocgt` | változatlan | 3/4 | 2/2 |
| TE-07 | Szén- és lignittüzelésű erőmű | `technologia.html?t=coal` | változatlan | 3/4 | 2/2 |
| TE-08 | Szén-dioxid-leválasztás és -tárolás | `technologia.html?t=ccs` | változatlan | 3/4 | 2/2 |
| TE-09 | Hulladékhasznosító mű | `technologia.html?t=wte` | változatlan | 3/4 | 2/2 |
| TE-10 | Biomassza-erőmű és biogáz | `technologia.html?t=bio` | változatlan | 3/4 | 2/2 |
| TE-11 | Kapcsolt hő- és villamosenergia-termelés | `technologia.html?t=chp` | változatlan | 3/4 | 2/2 |
| TE-12 | Átfolyós vízerőmű | `technologia.html?t=hydro` | változatlan | 2/3 | 2/2 |
| TE-13 | Tározós vízerőmű | `technologia.html?t=hydrores` | változatlan | 2/3 | 2/2 |
| TE-14 | Árapály-erőmű | `technologia.html?t=tidal` | változatlan | 2/3 | 2/2 |
| TE-15 | Geotermikus erőmű | `technologia.html?t=geo` | változatlan | 3/4 | 2/2 |
| TE-17 | Szárazföldi szélerőmű | `technologia.html?t=wind` | változatlan | 2/3 | 2/2 |
| TE-18 | Tengeri szélerőmű | `technologia.html?t=offshore` | változatlan | 2/3 | 2/2 |
| TE-19 | Naperőmű | `technologia.html?t=solar` | változatlan | 2/3 | 2/2 |
| TE-20 | Úszó naperőmű és agrár-napelem | `technologia.html?t=dual` | változatlan | 2/3 | 2/2 |
| TE-21 | Naphőerőmű | `technologia.html?t=csp` | változatlan | 2/3 | 2/2 |

**T2 · Tárolási technológiák**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| TE-16 | Szivattyús tározó | `technologia.html?t=phs` | `tudasbazis.html?t=phs` | 3/4 | 2/2 |
| TE-22 | Akkumulátoros tároló | `technologia.html?t=battery` | `tudasbazis.html?t=battery` | 3/4 | 2/2 |
| TE-23 | Folyadékáramos akkumulátor | `technologia.html?t=flow` | `tudasbazis.html?t=flow` | 3/4 | 2/2 |
| TE-24 | Sűrített levegős tározó | `technologia.html?t=caes` | `tudasbazis.html?t=caes` | 3/4 | 2/2 |
| TE-25 | Folyékonylevegős tároló | `technologia.html?t=laes` | `tudasbazis.html?t=laes` | 3/4 | 2/2 |
| TE-26 | Lendkerekes tároló | `technologia.html?t=fly` | `tudasbazis.html?t=fly` | 3/4 | 2/2 |
| TE-27 | Hőtároló | `technologia.html?t=heat` | `tudasbazis.html?t=heat` | 3/4 | 2/2 |
| TE-28 | Hidrogénlánc | `technologia.html?t=h2` | `tudasbazis.html?t=h2` | 3/4 | 2/2 |

**T3 · Hálózati berendezések**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| TP-10 | Egyenáramú összeköttetések térképe és listája | `technologia.html?t=hvdc#hol` | változatlan | 3/4 | 2/2 |
| TE-29 | Egyenáramú összeköttetés | `technologia.html?t=hvdc` | változatlan | 3/4 | 2/2 |
| TE-30 | Alállomás | `technologia.html?t=sub` | változatlan | 3/4 | 2/2 |
| TE-31 | Szinkronkompenzátor és STATCOM | `technologia.html?t=syn` | változatlan | 3/4 | 2/2 |
| TE-32 | Hálózatkövető és hálózatképző inverter | `technologia.html?t=inv` | változatlan | 3/4 | 2/2 |
| TE-33 | Fázistoló transzformátor | `technologia.html?t=pst` | változatlan | 3/4 | 2/2 |

**T4 · Egyensúly és frekvencia**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| TU-01 | Rendszeregyensúly és frekvencia | `tudasbazis.html#magyarazo` | változatlan | 1/2 | 1/2 |

**T5 · Öt rövid magyarázat**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| RJ-01 | Hogyan működik egy szélerőmű? | `magyarazo.html?modul=1#x_wind` | `tudasbazis.html#x_wind` | – | 1/2 |
| RJ-02 | Hogyan termel egy napelem? | `magyarazo.html?modul=1#x_solar` | `tudasbazis.html#x_solar` | – | 1/2 |
| RJ-03 | Hogyan működik egy gázturbinás erőmű? | `magyarazo.html?modul=1#x_gas` | `tudasbazis.html#x_gas` | – | 1/2 |
| RJ-04 | Hogyan működik egy nyomottvizes atomerőmű? | `magyarazo.html?modul=1#x_nuclear` | `tudasbazis.html#x_nuclear` | – | 1/2 |
| RJ-05 | Hogyan működik egy vízerőmű? | `magyarazo.html?modul=1#x_hydro` | `tudasbazis.html#x_hydro` | – | 1/2 |

**T6 · Kapcsolt termelés kalkulátora**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| EH-10 | Kapcsolt termelés kalkulátora | `magyar-eromuvek.html#chpHost` | `technologia.html?t=chp#chpHost` | 3/4 | 1/2 |

**A1 · Adatforrások**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| AD-06 | Adatforrások táblázata | `adatok.html#modszertan` | `adatok.html#forrasok` | 2/3 | 1/2 |

**A2 · Módszertan**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| AD-07 | Számított mutatók képletei | `adatok.html#modszertan` | változatlan | 2/3 | 1/2 |
| AD-09 | Időkezelés és összevonási szabályok | `adatok.html#modszertan` | változatlan | 2/3 | 1/2 |
| AD-10 | Ismert korlátok, frissítés rendje | `adatok.html#modszertan` | változatlan | 2/3 | 1/2 |
| AD-11 | Témánkénti módszertan | `adatok.html#modszertan` | változatlan | 2/3 | 1/2 |
| RJ-08 | Vizuális nyelv | `stilus.html` | `adatok.html#modszertan` | – | 1/2 |

**A3 · Adatminőség és lefedettség**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| PI-11 | Gyűjtési napló, adatminőség | `piac.html#mapMiss` | `adatok.html#lefedettseg` | 3/4 | 2/3 |
| AD-01 | Lefedettségi táblázat | `adatok.html#lefedettseg` | változatlan | 1/2 | 1/2 |
| AD-05 | Honnan tudjuk, mennyire biztos egy szám | `adatok.html#modszertan` | `adatok.html#lefedettseg` | 2/3 | 1/2 |
| AD-08 | Adatminőségi címkék, végleges és előzetes adat | `adatok.html#modszertan` | `adatok.html#lefedettseg` | 2/3 | 1/2 |

**A4 · Felhasználási feltételek**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| AD-13 | Licenc, hivatkozás, adatvédelem, forrásonkénti feltételek | `adatok.html#rolunk` | `adatok.html#felhasznalas` | 2/3 | 1/2 |

**A5 · Az EuroPhase-ról és kapcsolat**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| AD-12 | Rólunk | `adatok.html#rolunk` | változatlan | 2/3 | 1/2 |

**TP · A technológialapok közös részei**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| ER-07 | Technológiai katalógus | `eromuvek.html#katalogus` | `tudasbazis.html#katalogus` | 1/2 | 1/2 |
| TP-01 | Mozgó térhatású rajz és három jellemző szám | `technologia.html?t=nuclear` | változatlan | 2/3 | 2/2 |
| TP-02 | Végigvezetett, 8–9 lépéses animáció állítható csúszkával | `technologia.html#engHead` | változatlan | 2/3 | 2/2 |
| TP-03 | Nézetváltó | `technologia.html&nezet=villamos` | változatlan | 3/4 | 2/2 |
| TP-04 | Hol van Európában? Térkép és a tíz legnagyobb | `technologia.html#hol` | változatlan | 2/3 | 2/2 |
| TP-05 | Mennyit termel most? | `technologia.html#termeles` | változatlan | 2/3 | 2/2 |
| TP-06 | Előnyök és korlátok, források, feltevések | `technologia.html#elonyok` | változatlan | 2/3 | 2/2 |

**Mindenhol jelen lévő, közös vagy döntésre váró**

| ID | Funkció | Mostani cím | Új cím | Most | Terv |
|---|---|---|---|---|---|
| TU-02 | Három belépőkártya | `tudasbazis.html#technologiak` | `tudasbazis.html` | 1/2 | 1/2 |
| KO-01 | Magyar–angol váltás, külön angol címek | `/en/…` | – | 1/1 | 1/1 |
| KO-02 | Sötét és világos téma | – | változatlan | 1/1 | 1/1 |
| KO-03 | Mozgás ki- és bekapcsolása | – | változatlan | 1/1 | 1/1 |
| KO-04 | Kép készítése és megosztás minden fejezetből | – | változatlan | 1/1 | 1/1 |
| KO-05 | Mért, számított, becsült, előrejelzett jelölés, frissesség | – | változatlan | 0/0 | 0/0 |
| KO-06 | Ábránként adattábla, CSV- és SVG-letöltés | – | változatlan | 1/1 | 1/1 |
| KO-07 | Helyi ugrósor és szakaszon belüli tartalomjegyzék | – | változatlan | 1/2 | 1/2 |
| RJ-10 | Kombinált ciklus általános működési folyamatábrája | `assets/gfiso-ccgt-flow.js` | – | – | – |
| RJ-11 | Elvi blokksémák | `assets/gfblock.js` | – | – | – |

Mind a 270 azonosító szerepel a fenti táblákban, egyik sem marad ki; ezt a dokumentumot előállító program ellenőrzi.

## 7. A kezdőoldal javasolt szerkezete

A nyitó Európa-térkép **változatlan marad**: rétegek, lejátszó, országkereső, fő számok. Alatta új, vizuális belépősor jön.

![A kezdőlapi belépők látványterve](navigacios-audit/kezdolap-belepok.png)

*Látványterv. A képek a mostani oldal saját ábrái, valódi adattal.*

| Sorrend | Szakasz | Változás | Hossz (képernyő) |
|---|---|---|---|
| 1 | Élő Európa-térkép (EU-01…10) | változatlan | 1,1 |
| 2 | **Fedezd fel: kilenc belépő** | új; a mostani két záró kártya (EU-16, EU-17) is ide kerül | 0,8 |
| 3 | Európa egy nap mozgásban (EU-11, EU-12) | változatlan | 0,9 |
| 4 | Szél és nap; gáztárolók (EU-13, EU-14) | változatlan | 0,8 |
| 5 | Mi a különös ma? (EU-15) | változatlan | 0,3 |
| | **Összesen** | a 4 képernyős határon belül | **kb. 3,9** |

**A kilenc belépő**

| Belépő | Kép | Hová visz |
|---|---|---|
| Erőművek Európában | az erőműtérkép pontjai (ER-01) | E1 |
| Magyarország most | a magyar panoráma (HU-01) | R2 |
| Rendszerstabilitás | a kiesés animációjának állóképe (ST-01) | S1 |
| Technológiák, belülről | a gázerőmű térhatású rajza (TP-01) | Tudásbázis |
| Energetikai összefüggések | a naphullám ábrája (EL-06) | L1 |
| Földgáz | a megtelő térkép (GZ-01) | G1 |
| Historikus adatok | az ármátrix (EL-03) | L5 |
| Ki ad el, és ki vesz? | az áramlási térkép (PI-04), a mostani élő számmal (EU-16) | P2 |
| Mennyibe kerül a villamos energia? | az ártérkép (PI-01), a mostani élő számmal (EU-17) | P1 |

**Szabályok a belépőkhöz**

- Mindegyik a saját ábránkat mutatja, és közvetlenül a hozzá tartozó oldalra visz. Díszkártya nincs.
- **Állókép**, nem futó animáció: korábbi kérésed szerint a kezdőlapon ne működjenek erőművek. Magyar adat sem kerül az európai oldalra, a magyar csempe csak belépő.
- A képek az oldal építésekor, a saját rajzolóinkkal készülnek, sötét és világos változatban. Ahol a kép adatot mutat, ott az időpont is látszik; elavult képet nem mutatunk élőként.
- Telefonon egy sor egy belépő: kis kép balra, név és egy mondat jobbra. Így a kilenc belépő egy képernyő.
- Ha a félbehagyott európai időjárási térkép elkészül, a 4. szakaszba kerül, a belépőket nem érinti.

## 8. Asztali és mobilos navigáció

### 8.1. Asztali gép és táblagép fekve (1101 képponttól)

- **Hét menüpont egy sorban**, mellettük a kereső. A téma, a mozgás és a nyelv kapcsolója változatlanul a jobb szélen marad.
- **Menüpanel:** egérrel rávitelre, érintésre és Enterre is nyílik, teljes szélességben, két-négy oszloppal. Az oszlopok címe a téma saját logikája: „Európa” és „Magyarország” az erőműveknél, a piacnál és a gáznál; „Most”, „Rugalmasság” és „Szimulációk” a stabilitásnál.
- **Egy szint van.** A panelen belül nincs újabb nyíló menü. Az országválasztó a Rendszerkép paneljén kereshető lista, a „nincs adat” jelzéssel együtt, ahogy most.
- **A név alatt kis betűvel ott a terület**, ahol félreérthető lenne.
- A téma első oldala a panel első, kiemelt sora. Külön, üres gyűjtőoldal nincs.

| Téma | 1. oszlop | 2. oszlop | 3. oszlop | Kapcsolódó |
|---|---|---|---|---|
| Rendszerkép | R1, R4, „Mi a különös ma?” | R2, R5, Figyelő | R3 országválasztó | L4 |
| Erőművek | E1 és a négy rajznézet | E2, E3, E4 | – | T1, T2 |
| Piac és hálózat | P1, P2 | P3, P4, „Mikor olcsó?” | – | S5, L4 |
| Rendszerstabilitás | S2, S1, S3 | S4, S5 | ST-01, ST-08, EL-04, HU-16 | TE-31, TE-32, T4, A2 |
| Földgáz | G1, G2, G3, G4 | G5, G6 | – | TE-05 |
| Elemzések | L1 és a hét kérdés | L2, L3 | L4, L5 | A3 |
| Tudásbázis | T1 | T2, T3 | T4, T5, T6 | E1, A2 |

### 8.2. Telefon és táblagép állítva (1100 képpontig)

![A telefonos menü látványterve](navigacios-audit/telefon-menu.png)

- **Teljes képernyős menü, hét lenyíló témával.** Egyszerre egy téma van nyitva, induláskor az, amelyikben épp jársz. Második szint nincs.
- Legfelül a kereső, legalul a kapcsolók és a másodlagos hivatkozások.
- Minden sor legalább 48 képpont magas, és hüvelykujjal elérhető.
- **Menüből** egy oldal három érintés: Menü, téma, oldal. **A kezdőlapról a belépőkkel kettő:** belépő, majd a témasáv. Ez teljesíti a kétkattintásos szabályt. Ha a menüben is két érintést akarnánk, mind a 35 menüpontot egyszerre kellene kiírni, ami két képernyőnyi lista lenne.

### 8.3. Minden oldalon

| Elem | Mit csinál | Miért |
|---|---|---|
| **Témasáv** a cím fölött | a téma összes oldala egy sorban, a mostani kiemelve; telefonon oldalra húzható | mindig látszik, hol vagy, és egy kattintás a testvéroldal |
| **Morzsaút** | „Rendszerstabilitás › Frekvencia” | keresőből vagy hivatkozásból érkezőknek |
| **Területjelzés és váltó** | „Kontinentális szinkronterület”, illetve „Európa / Magyarország” | nem keveredik az ország, a zóna és a szinkronterület |
| **Helyi ugrósor** | a mostani `pg-nav`, görgetéskor a fejléc alatt marad, jelzi az aktuális szakaszt | hosszú oldalon sem kell keresgélni |
| **Fülek címmel** | minden fül saját címet kap, a böngésző Vissza gombja is működik | megosztható, kereshető |

### 8.4. Oldalon belüli rend

> **Módosítás (tulajdonosi döntés, 2026-12-31).** Fül egyáltalán nem marad: ami a régi oldalon nyitva látszott, az új oldalon is kattintás nélkül látszik. Az oldalhosszra
> vonatkozó sorok közül csak a kezdőlapé (4), az országé és a technológiáé (6) érvényes. Ez a 9. fejezet E54, E55 és E56 csomagját egy csomagba vonta (E54 Kinyitás).

- Az első képernyőn a legfontosabb ábra van, nem bevezető szöveg.
- Kiemelt (★★★) funkció nem lehet három képernyőnél mélyebben. Ha mégis, saját szakaszt vagy oldalt kap.
- Fül csak egyenrangú nézetek között marad (például Működés közben, Térkép és lista). Egymásra épülő tartalom görgethető szakasz lesz.
- A koncepció hosszkorlátai érvényben maradnak: ország és technológia legfeljebb 6, Magyarország legfeljebb 8, kezdőlap legfeljebb 4 képernyő.

### 8.5. Az E53 visszajelzése utáni menü (E55)

A tulajdonos az E53 kipróbálása után új leírást adott; ahol a 8.1–8.4. ettől eltér, ez az érvényes.

- **Két állandó sor.** Az első a témáké és az Adattáré, a második az aktuális téma területválasztójáé és feladataié. Az oldalon belüli ugrósor a tartalommal együtt görög.
- **A téma neve hivatkozás, a nyíl külön gomb.** A név azonnal a téma oldalára visz, új lapon is megnyitható. A nyíl rövid panelt nyit, 4–6 céllal. A rámutatás nem nyit semmit, ezért nem takarja el a térképet.
- **Egyetlen területválasztó** van, a második sorban. Az országlista és az adathiány jelzése az Országok oldalra került. A nyelvváltás nem vált országot.
- **Saját oldalt kapott** az Adattár (`adattar.html`), a Magyar részletes rendszerállapot (`magyar-rendszerallapot.html`) és az Erőművi kiesések (`magyar-kiesesek.html`). A határkeresztező vezetékek kiesései a magyar hálózat oldalán maradtak, a két oldal egymásra hivatkozik.
- **Kis hely:** ha a sor nem fér ki kényelmesen, a fejléc előbb tömör menüre vált (a gép betűkészletétől és a nyelvtől függően 1200–1360 képpont alatt), a betű nem kisebb. 1366 képponttól minden kipróbált
  betűkészlettel a teljes sor látszik.

Előtte: az élő `/uj/` az E53 állapotában. Utána: ez a változat, mintaadattal. A kiindulás mindkétszer a betöltött kezdőlap, csukott menüvel; a menü megnyitása, a nyíl és egy nézet kiválasztása külön kattintás.

| Útvonal | Asztali előtte | Asztali utána | Határ | Telefon előtte | Telefon utána | Határ | A menü jelölése előtte |
|---|---|---|---|---|---|---|---|
| Európa most → Magyarország most | 1 | 1 | 1 | 1 | 1 | 1 | jó |
| → Adattár böngésző | 2 | 1 | 1 | 3 | 2 | 2 | hibás: „Lefedettség” |
| → Magyar részletes rendszerállapot | 3 | 2 | 2 | 3 | 3 | 3 | hibás: „Magyarország most” |
| → Magyar erőművi kiesések | 2 | 2 | 2 | 3 | 3 | 3 | hibás: a Rendszerkép témát jelölte |
| → Frekvencia | 2 | 2 | 2 | 3 | 3 | 3 | hibás: a Rendszerkép témát jelölte |
| → Kiesési szimuláció | 2 | 2 | 2 | 3 | 3 | 3 | részben |
| → Magyar hálózati térkép | 3 (fül mögött) | 2 | 2 | 4 (fül mögött) | 3 | 3 | jó |
| → Mikor olcsó? | 2 | 2 | 2 | 3 | 3 | 3 | hibás: „Magyar árak” |
| → Működési rajzok, 3D nézet | 2 | 3 | 3 | 3 | 4 | 4 | hibás: „Európai erőművek” |

- **Görgetés:** a látogatónak egyik útvonalon sem kell görgetnie, a kért ábra vagy vezérlő érkezéskor látszik és használható. Előtte az oldal magától ugrott a célhoz (telefonon akár 11 600 képpontot); most
  a legtöbb cél saját oldal tetején van.
- **Egy útvonal hosszabb lett:** a 3D nézet eddig külön menüpont volt, most a Működési rajzok nézetváltójában van, ezért egy kattintással több, a megadott határon belül. A közvetlen cím (`eromuvek.html?nezet=3d#villamos`) megmaradt.
- **A menü hivatkozásai:** 78 helyett témánként 4–6. Ami a panelekből kimaradt, az a téma oldalán látható: hivatkozásként, kártyán vagy nyitott szakaszként; a tételes ellenőrzést a `tests/funkciok.json` végzi.
- **Teszt:** `test_menupontok_browser.py` (a kilenc útvonal hat összeállításban, minden menü- és lábléc-hivatkozás két nyelven, 17 régi mély hivatkozás; a téma, a helyi jelölés és a tartalom együtt), `test_menu_browser.py`
  (320–1920 képpont, egér, billentyűzet, érintés, JavaScript nélkül).

Tartalomáthelyezést igénylő, külön jóváhagyandó lépések: a technológiai katalógus a Tudásbázisba (E57), a tárolás saját oldala (E63), a magyar energiamérleg egyetlen helye. A keresés (E58) kiegészítés lett volna, nem a menü pótlása; a tulajdonos 2026-12-31-én egyelőre nem kért keresőt.

### 8.6. A Tudásbázis megvalósult rendje (E57)

A 8. fejezet táblázatának T1–T6 sora így valósult meg; ahol a fenti címektől eltér, ez az érvényes.

| Kód | Menüpont | Cím | Mi van ott |
|---|---|---|---|
| T1 | Erőművi technológiák | `tudasbazis.html` | a katalógus erőművi csoportjai és a három rövid adatlap, mind nyitva |
| T2 | Tárolási technológiák | `tudasbazis.html#polc-tar` | nyolc tároló |
| T3 | Hálózati berendezések | `tudasbazis.html#polc-hal` | öt berendezés |
| T4, T5 | Egyensúly és frekvencia | `egyensuly.html` | a hétlépéses magyarázat és az öt rövid erőművi rajz |
| T6 | Kapcsolt termelés kalkulátora | `magyar-eromuvek.html#chpHost` | egyelőre a helyén maradt, a menüpont ide visz; a tervezett új helyére (`technologia.html?t=chp#chpHost`) nem költözött át |

Az egyes technológiák címe változatlan (`technologia.html?t=…`). Az `eromuvek.html` és a `tudasbazis.html` régi horgonyai az új helyre visznek.

### 8.7. Az Energiatárolás oldal (E63)

A 8. fejezet S5 pontja és a 4. fejezet „Tárolás” sora így valósult meg: a számítások és az élő adatok egy oldalon, a műszaki rajzok a Tudásbázisban, kölcsönös hivatkozással.

| Kód | Rész | Cím | Korábbi cím |
|---|---|---|---|
| EL-04 | Mennyit keresne egy akkumulátor? | `tarolas.html#akku` | `elemzesek.html#akku` |
| HU-16 | Csúcscsökkentés akkumulátorral | `tarolas.html#nowBattery` | `magyar-rendszerallapot.html#nowBattery`, `magyarorszag.html#nowBattery` |
| EL-05 | Mikor töltenek és mikor termelnek a szivattyús tározók? | `tarolas.html#kerdes-tarozo` | `elemzesek.html#kerdes-tarozo` |
| TP-09 | Lélegző tározó: a víz szintje és az ár együtt | `tarolas.html#tarozo`, országgal `tarolas.html?tarozo=AT#tarozo` | `technologia.html?t=phs#tarozo` |

- **Menü:** a Rendszerstabilitás „Energiatárolás” pontja nyitja, és a Magyarország most oldal kártyái között is szerepel. Az Elemzések panelje hat helyett öt pont, mert az akkumulátor onnan ide került.
- **Terület részenként kiírva:** az oldalon ajánlattételi zóna, ország és Magyarország is előfordul, ezért minden rész címe alatt ott áll, mire vonatkozik, és hogy számított vagy mért adat.
- **Marad a helyén:** a szivattyús tározó technológiai oldalán az országonkénti pillanatnyi termelés és szivattyúzás; a tárolási technológiák rajzai a Tudásbázisban.

### 8.8. Az ismétlődések rendezése (E61)

A 4. fejezet táblázata így valósult meg. Ami eddig két helyen szerepelt teljes méretben, annak egy fő helye van, a másik helyen hivatkozás áll. A régi címek az új helyre visznek.

| Kód | Rész | Cím | Korábbi cím |
|---|---|---|---|
| HU-14 | Mi fedezi az esti rámpát? (órás visszajátszás) | `rampak.html#nowRampComponents` | `magyar-rendszerallapot.html#nowRampComponents` |
| HU-15 | Nettó terhelés és termelés a nap folyamán | `rampak.html#nowRelations` | `magyar-rendszerallapot.html#nowRelations` |
| EM-01 | A maradék terhelés az elmúlt 24 órában | `rampak.html#gh-rampak` | `magyar-elemzesek.html#gh-elemzesek` |
| EM-02 | Mi történik, amikor változik a nettó terhelés? | `rampak.html#flexHost` | `magyar-elemzesek.html#flexHost` |
| MP-06, MP-09 | Lekötött tartalékok; a rendszer egyensúlya negyedóránként | `kiegyenlites.html#gfReserves`, `#olBal` | `magyar-piac.html#gfOutlook`, `#olBal` |
| EM-03 | Szabályozási ajánlatok | `kiegyenlites.html#regHost` | `magyar-elemzesek.html#regHost` |
| HU-10, HU-11 | Termelés és beépített teljesítmény technológiánként | `magyar-eromuvek.html#h-tech` | `magyar-rendszerallapot.html#nowSystemTitle`, `#nowMix` |
| HH-03 | Energiamérleg (Sankey) | `magyar-rendszerallapot.html#skCard` | `magyarorszag.html#skCard` |
| MP-17 | Zónák havi átlagára és negatív árú órái | `piac.html#cZone` | `magyar-evek.html#cZone` |
| MP-17 | Azonos árú órák a magyar zónával | `magyar-evek.html#cSame` | `magyar-evek.html#cZone` |
| MG-03, MG-12 | Tárolók országonként, térképen és számokban | `gaz.html#gaz-terkep`, `#gz_cNb` | `magyar-foldgaz.html#gzHost`, `#gz_cNb` |
| MG-04, MG-15 | LNG-terminálok, térképen és számokban | `gaz.html#lngHost`, `#gz_cLng` | `magyar-foldgaz.html#gzHost`, `#gz_cLng` |
| MG-16 | Gáz-infrastruktúra kiesések táblázata | `magyar-foldgaz.html#gz_cRemit`, a kiesések kártyái alatt | ugyanott, a részletes adatok végén |

- **A magyar ártérkép (MP-04)** Magyarországra és a szomszédaira nyílik, a rangsora is őket mutatja; Európa összes árzónája a `piac.html` oldalon van.
- **A töltöttség gázévenként (MG-10)** a magyar oldalon Magyarországé; más ország és az EU a `gaz.html#gaz-telek` ábráján választható.
- **Ami látszólag kettős, de marad:** a rövid nézetek (Magyarország most, kezdőlap), mert a teljes változatra visznek; a Magyarország oldal háromnapos görbéi; a talajnedvesség és az időjárás ábrái; a rövid magyarázatok az Egyensúly oldalon, amelyek
  a részletes technológiai lapokra mutatnak.
- **A 4. fejezet tervétől eltér:** a HU-12 (napon belüli teljesítmény és ár) és a HH-01 a helyén maradt, mert a teljes rendszerről szól, nem csak a rámpáról.

## 9. Fejlesztések sorrendje

Minden csomag külön ágon készül, teljes teszttel, és a gyűjtőágba kerül. A `/uj/` előnézet csomagonként frissül, az éles főoldal nem változik. Méret: **S** kicsi, **M** közepes, **L** nagy.

| Sorrend | Csomag | Tartalom | Méret | Kész, ha |
|---|---|---|---|---|
| 1 | **E52 Alapozás** | a H1–H6 hibák javítása; minden fülnek és ábrának közvetlen címe; a leltár géppel olvasható listája és az „előtte” mérés | M | mind a 42 fül megnyílik címről; a funkciólista-teszt fut |
| 2 | **E53 Új menükeret** | hét téma, menüpanel, telefonos menü, témasáv, morzsaút, területjelzés. A tartalom még a mostani helyén van, a menü már oda mutat | L | minden menüpont a megfelelő szakaszhoz visz, magyarul és angolul |
| 3 | **E54 Rendszerstabilitás** | frekvencia, kiegyenlítés, rámpák és tárolás saját oldala a meglévő ábrákból; a forgási energia lap új neve | L | a HH-11…16, HH-19…21 és a HU-12…16 funkciók legfeljebb 3 képernyő mélyen |
| 4 | **E55 Hálózat és kiesések** | Magyar hálózat és határok oldal, az egyvonalas határséma visszahozása; erőművi kiesések az erőművekhez | M | a `magyar-piac.html` legfeljebb 6 képernyő |
| 5 | **E56 Magyarország most és időjárás** | az elosztólap; időjárás és aszály külön oldala | M | a `magyarorszag.html` legfeljebb 5 képernyő, minden magyar oldal egy kattintás |
| 6 | **E57 Tudásbázis** | a technológiai katalógus ide kerül három csoportban; az öt rövid magyarázat visszajön; a kapcsolt termelés kalkulátora | M | minden technológia két kattintás |
| 7 | **E58 Kereső** | az építéskor készülő találati lista, rokon szavak, billentyűk, angol | M | az 5.5. fejezet nyolc példája az első találat. **Elhalasztva:** a tulajdonos 2026-12-31-én egyelőre nem kért keresőt |
| 8 | **E59 Kezdőlapi belépők** | a kilenc belépő | M | a kezdőlap legfeljebb 4 képernyő, a térkép változatlan |
| 9 | **E60 Elemzések és adattár** | országok összehasonlítása, magyar idősorok, historikus adattár külön oldala; az Adatok lap közvetlen címei | M | az `adatok.html` minden része címről nyílik |
| 10 | **E61 Összekötések** | kereszthivatkozások; LNG-terminálok az európai lapra; kettőzések megszüntetése | M | minden adatlapról elérhető a technológia és a termelés |
| 11 | **E62 Teljes ellenőrzés** | a 10. fejezet összes tesztje, „előtte–utána” összevetés, dokumentáció | M | nulla hiányzó funkció; ezután kérem az élesítést |

**Miért ez a sorrend:** az E52 nélkül a menü nem tudna a fülekre mutatni. Az E53 után már látható az új rend, és ha nem tetszik, itt még olcsó a változtatás. **Az E53 után megállok, hogy telefonon és gépen is megnézhesd.** Az E54 adja a legnagyobb szakmai nyereséget.

A sorrendből bármelyik csomag kihagyható, az E52 és az E53 kivételével.

## 10. Kockázatok és regressziós tesztek

### 10.1. Kockázatok

| Kockázat | Miért valós | Védekezés |
|---|---|---|
| Elveszik egy funkció | a 270 tételből 111 új címre kerül | géppel olvasott leltár: minden azonosítónak léteznie és látszania kell, „előtte” és „utána” is |
| Eltörnek a régi címek | 292 horgony, 19 modullap és kívülről mutató hivatkozások | a mostani átirányító tábla bővül, minden régi cím külön teszt |
| Azonosítók ütközése | több modulban azonos nevű ábra van (`cMix`, `cHeat`, `cZone`, `cNow`) | oldalanként egyedi azonosító, automatikus vizsgálat |
| Lassabb oldalak | egy modul ma 80–130 kérést is indíthat | új oldal csak a saját moduljait tölti; egyik oldal sem lehet nehezebb a mostani megfelelőjénél |
| Félreérthető terület | az új oldalakon ország, zóna és szinkronterület is lesz | kötelező területjelzés, teszt minden adatos oldalra |
| Angol változat lemarad | minden új oldalnak párja kell | az építő hibát jelez hiányzó fordításnál |
| Jogok | a JAO-adatok felhasználása tisztázatlan; az OVF, a HUPX és az Open-Meteo feltételei a jelenlegi megjelenésre érvényesek | csak a mostani adatkör költözik, ugyanazzal a forrásjelöléssel; új adat, letöltés vagy kivonat nem készül. A nem használható források (JRC tárolólista, MEKH, FGSZ) nem kerülnek be |
| Keresőtalálatok visszaesése | új címek, régi indexelés | a kanonikus cím és az oldaltérkép az élesítéskor készül, a régi cím átirányít |
| Ütközés a félbehagyott munkával | a kezdőlapi időjárási térkép ugyanazt a lapot érinti | az E59 csak a döntésed után indul, vagy a nélküle lévő állapotra épül |
| Túl sok menüpont | 35 menüpont lesz a hét téma alatt, 25 oldalon | egy téma alatt legfeljebb hat; a kereső és a belépők segítenek |

### 10.2. Tesztek

| Követelmény | Teszt | Mivel |
|---|---|---|
| Asztali, táblagépes, mobilos navigáció | minden menüpont megnyitása 1440, 1024, 768, 390 és 320 képponton, sötét és világos témában; nincs vízszintes túlcsordulás | `test_menu_browser` bővítése |
| Nyelvváltás és nyelvmegőrzés | minden oldalon váltás, majd menü, kereső, témasáv és kereszthivatkozás: végig az adott nyelven marad, a fül és a kiválasztott ország is | `test_angol_browser` bővítése |
| Minden funkció elérhető | a leltár minden azonosítójához: megnyitás a menüből, az ábra látszik és nem üres; a kattintásszám nem nagyobb a tervezettnél | **új** `test_funkciok_browser` |
| Régi címek | mind a 292 horgony és 19 modullap a megfelelő ábrához visz, nyitott füllel | `test_oldalak_browser` bővítése |
| Hibás és üres hivatkozások | minden belső hivatkozás célja létezik, a paraméteres is (a H1 hibát ez fogta volna meg) | **új** `test_hivatkozasok` |
| Billentyűzet és képernyőolvasó | menüpanel és kereső Tab, nyilak, Enter, Esc; látható fókusz; Esc után a fókusz visszatér | `test_menu_browser` bővítése |
| Ábrák és animációk | a teljes mostani tesztsor (220 bejegyzés) változatlan szigorral fut; az áthelyezett ábrák számai egyeznek a nyers adattal | meglévő tesztek, új címmel |
| Sebesség és felesleges letöltés | oldalanként kérések száma és adatmennyiség az „előtte” méréshez képest; ugyanaz az adat nem töltődik kétszer | `test_perf_browser` bővítése |
| Hiányzó adat | az új oldalakon hiányzó adatfájllal: kimondott hiány, nem nulla | új esetek az új oldalakra |
| Funkciólista előtte és utána | a [`leltar.csv`](navigacios-audit/leltar.csv) összevetése az új állapottal: nulla eltűnt tétel | **új**, az E52-ben készül |
| Kereső | a nyolc példa első találata, ékezet nélkül és angolul is; nincs találat esetén segítő szöveg | **új** `test_kereso_browser` |

## Döntések

| # | Kérdés | Javaslatom |
|---|---|---|
| D1 | **Hét téma, és Magyarország azokon belül**, vagy Magyarország maradjon külön főmenüpont? | hét téma; a „Magyarország most” az elosztólap (5.1. fejezet, C változat) |
| D2 | A technológiai katalógus átkerülhet az Erőművekből a Tudásbázisba? Korábban azt kérted, hogy erőmű csak az Erőművek alatt legyen; az új koncepciód viszont a Tudásbázisba teszi | igen; az Erőművek lapon marad minden erőmű négy rajza és egy sor hivatkozás a technológiákra |
| D3 | Visszajöhet a hét elrejtett, kész tartalom (öt rövid magyarázat, a határok sémája, a zónaárak idősora)? | igen |
| D4 | A magyar „Egy nap mozgásban” és az „Olcsó órák” ma két oldalon is szerepel. Elég egy hely, hivatkozással? | igen |
| D5 | Két régi, sehol nem használt programrész (RJ-10, RJ-11) törölhető? | igen, de csak külön jóváhagyással |

Ha csak annyit írsz, hogy „mehet”, mind az öt javaslatot elfogadottnak veszem, a törlést (D5) kivéve: azt külön kérdezem meg.
