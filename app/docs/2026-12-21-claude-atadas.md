# GridFlow Analytics v3 — teljes átadás Claude Code / Codex számára
Dátum: 2026-12-21. Tulajdonos: Szőke Sándor. Repository: szokesandor1986/GridFlow-Analytics-v3.

## 0. Alapcél és döntések
A GridFlow független, nem hivatalos, mérnöki és ismeretterjesztő elemzőplatform. Ne újabb átlagos energetikai dashboard legyen: mutassa be, hogyan tart egyensúlyt a magyar VER az átalakuló termelési szerkezet, változó fogyasztás, inverteres termelők, szinkrongépek, tárolók és import mellett. Tárgyilagos, forrásolt, közérthető; ne ítélkezzen nap- és széltechnológia fölött. A nap/szél részarány nem azonos a rendszer tehetetlenségével; forgó mozgási energia (GWs), teljesítmény/tartalék (MW), energia (MWh), frekvencia (Hz) külön. A magyar termelési mixből nem következik önálló magyar frekvenciaválasz: a CE szinkronterületet külön jelölni kell.
- Elsődleges Magyarország, másodlagos CE/ENTSO-E. Dánia nem fókusz, csak elkülönített diagnosztikai referencia.
- V3 önálló, a v2 csak olvasási történeti referencia. Ne építsük újra az oldalt, ne duplikáljuk a meglévő jó ábrákat. A jól működő részletes SVG erőművi sémák és vezetett animációk megtartandók; új ábra akkor kell, ha érdemben magyaráz. A forgótömeg/rendszerstabilitási modul egyelőre az oldal végén marad.
- HU/EN saját fordítás, mobil 320/390 px és desktop 1440 px, dark/light, billentyűzet, redukált mozgás; egyik nyelven se maradjon kevert szöveg az új modulban. Meglévő navigáció, deep linkek, források és adatok maradnak.
- Nincs main merge, Pages deploy, éles konfiguráció- vagy adatági módosítás, új token, tömeges adatgyűjtés tulajdonosi jóváhagyás nélkül. Olvasási archívum/review/check megengedett. 
- A MAVIR megkeresés tervezete elkészült és a tulajdonos saját levelezőből küldi; elküldés és engedély nincs igazolva. Külső forráshivatkozás nem adatbemenet. Engedély és tényleges export-séma tisztázásáig nincs automatizált letöltés vagy újraközlés.

## 1. Kiindulási ágak és PR-ek, ellenőrizd újra a HEAD-et és CI-t
A main ellenőrzött csúcsa: `f72162dc176d69cf07ad1d46d2ce709005f6bece` (eddig változatlan).
| PR | Fejlesztői ág / ellenőrzött SHA | Mit adott és miért | CI utoljára ellenőrizve |
|---|---|---|---|
| [#21](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/21) | development/v3-rendszerstabilitas / 19bdcabb4fa0ef01042c05906c27f8c52899c195 | Valós történeti órák összevetése, 4 saját kapcsolási ábra és 0–2 s frekvenciatámogatási modell. Nem valós tartalék, nem műszaki stabilitási határ. | 50868732891 sikeres |
| [#22](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/22) | development/v3-inertia-adatminoseg / a4a73aa437b5022be2212438339e349ca21317f9 | B11 alias és pontos nodata diagnosztika; a historikus becsléseket még nem számolta újra. | 50876756001 sikeres |
| [#23](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/23) | development/v3-energinet-diagnosztika / 77fc985b56133d605313e4f7b7c2544aab13f074 | #22-re épülő DK1/DK2 összevető referencia, célzott 72 h ENTSO-E próba 0/72 mindkét zónában, Energinet 72/72 minőségjelzéssel. Nem fallback, nem HU prioritás. | 50882151883 sikeres |
| [#24](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/24) | development/v3-mavir-adatkapcsolat / 39491ec37c49db13886a3c16c306685aaeed31aa | Offline MAVIR PV normalizáló (explicit profil, UTC, null, becsült vs mért, max. 72 h), engedélyfüggő. Nincs valódi MAVIR export, adatkapcsolat vagy import. | 50885835294 sikeres |
| [#25](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/25) | development/v3-hu-rendszeralkalmazkodas / 150f893c74f51378d423093744295a1edcf84639 | Azonos szomszédos órák nettóterhelés-változásának kétoldali felbontása; 8/8 típus, 7/7 határ, terhelés. Valós dec 20 +313,6 MW, teljes 24/24 és 23/23. MAVIR szakaszokra bontott forrásstratégia. | 50888102007 folyamatban, utolsó ellenőrzéskor 16/18 job zöld |
| Jelen ág: development/v3-hu-szabalyozas | #25 csúcsából indítva | A következő, külön review-olható P1 fejlesztés, a két elemzőmodul együtt ellenőrizhető. PR alapja a #25 fejlesztői ága, nem main. | lásd aktuális PR |

Az ágak nem lettek egyesítve. Review sorrend: először #25 és a jelen stacked PR együtt tesztelve; #21 és #22 független fejlesztés, azonos fájlok módosításait valódi diff alapján, csak új review integrációs ágon egyesíteni. #24 offline MAVIR adapter elkülönítve. #23 opcionális diagnosztika; nem kell a HU felületbe beépíteni, nem ismételném az engedélyezett tokenes próbát. Semmilyen main-merge/telepítés/adatarchívum-javítás automatikusan. Rögzítsük az új integrációs ág SHA-ját, az összeütközéseket és az új teszteket. Csak az owner review után tegyünk ki éles változást.

## 2. A mostani fejlesztés: szabályozási adatbizonyíték
Miért: a GFFlex a fizikai MW-mérleg változását magyarázza, de nem állítja, hogy mely termelő járt el szabályozási célból. A következő panel a már közölt ENTSO-E aFRR/mFRR energiaajánlatokat a nettóterhelés-változással időben egyeztetve mutatja, anélkül, hogy az ajánlatokat vagy aktiválást ténylegesen rendelkezésre álló tartalékként, vagy fizikai teljesítményként értelmezné.

Fájlok:
- `app/assets/gfreg.js` + `gfreg.css`: új HU/EN blokk közvetlenül a GFFlex után az Elemzésekben, lazy mount; 12.3.E ajánlott/aktivált mezők irányonként; 8 külön adatsor időszaki lefedettsége és utolsó közölt MW + időbélyeg; hónap/termék/irány választás. Közvetlenül elérhető ellenőrzött 2026. júliusi aFRR lefelé példa (nem demo). A kiválasztott legfrissebb hónap adathiányát mutatja, nem rejti el egy régi példával. A júliusi adatot felhasználó által választható példa hozza. 
- `app/index.html`: új panel és JS/CSS hivatkozások, a meglévő #25 blokk megmarad. Egy főoldal, sem új navigáció, sem új API.
- `app/assets/gfstress.js`, `app/stresszradar.html`, `app/modszertan.html`, `app/assets/gfi18n.js`: korrigált szakmai megfogalmazás: az aggregált energiaajánlat mennyisége nem önmagában rendelkezésre álló tartalék; a percentilis leíró eloszlási szél, nem tartalékhiány vagy operatív feszességi bizonyíték. A régi percentilis számítása változatlan, nincs összetett pontszám.
- `app/tests/test_gfreg.js`: 11/11 offline célzott Node-teszt sikeres (null vs 0, UTC illesztés, séma, DST, részidőszak, közös minta, hiány és kevés minta, termék/irány). A meglévő `test_gfstress.js` sikeres; JS/Python szintaxisellenőrzés sikeres.
- `app/tests/test_reg_browser.py` és suite: standalone szintetikus browser teszt, 1440/390/320 px, HU/EN, dark/light, hónap/termék/irány, hiány és nulla. Helyben Chromium wrapper van, valódi bináris nincs, ezért ezt CI-ben kell futtatni. Ne állítsd, hogy a tényleges látvány ellenőrzött, amíg nem nézted meg a képernyőképet.
- Forrás és részletes számítás a következő pontban; fennálló korlát: a nyers válasz standard/specific/scheduled/direct és platform/local részleteinek aggregálását a tényleges nyers ENTSO-E válaszon még auditálni kell. Nem írunk vissza archívumot vagy más forrásra.

### Számítás
R(t)=L(t)−PV(t)−wind(t), ΔR=R(t)−R(t−1 h). Csak UTC szerint szomszédos órás átlagok, ugyanabban a helyi naptári hónapban (helyes DST). A hónap első órája nincs váltásként számolva. A terhelés + nap/szél kell hozzá, nem szükséges teljes 8 típus/7 határ (az a GFFlex mérlege). A t órához közölt, azonos termék és irány ajánlat/aktiválás értékeit kapcsoljuk, külön mezőnként. A csoportok: ΔR < −100 MW, −100…+100 MW, ΔR > 100 MW. Ez vizsgálati felosztás, nem műszaki határ. Mediánok pontosan ugyanazon páros órákból, ha legalább 20 páros érték, legalább 50% páros lefedettség a csoportban és legalább 50% teljes rámpaóra-lefedettség. Alacsony minta → nincs medián. Az explicit 0 adat, null/nemvéges/negatív irányonkénti magnitúdó hiányzó/érvénytelen. Nincs rés kihidalás, nincs százalékos tartalék-kihasználás, nincs ajánlott mínusz aktivált "szabad tartalék", nincs oksági állítás és nincs FCR energiaajánlat e forrásban.
A 2026-10-01 üzleti nap MAVIR adatközlési határa; nem egyesítünk különböző hónapokat és nem feltételezzük, hogy az adathiány oka e határ. A cutoff a terhelés és nap/szél közös archívum vége, nem a legfrissebb ajánlat dátuma. Részidőszakban a már eltelt archívumi órákat számoljuk, a jövő nem hiány. A felület forrásszintű lefedettséget mutat, nem bizonyított natív negyedórás teljességet.

### Valós magyar archívum ellenőrzése (olvasás, nem új adatgyűjtés)
V3 data ág `hist/manifest.json`, 2026-12-21T11:24:39Z. Blob SHA: bal_afrr `7b8fe436eb6664dc4691826a16450e86634ca3ca`, bal_mfrr `dc4e3507fc6eabc7f56805d87803f70aa9ea6ae5`, generation `09b7bddc617de2c96a26f5aa102ce0e41d959ab1`, load `6551f4ea58ca1f3f6a91f5dc78bc7cc91f590c5c`. ENTSO-E adatdefiníció: [Detailed Data Descriptions, v3r4, 85–86. oldal](https://eepublicdownloads.entsoe.eu/clean-documents/Transparency/MoP_Ref2_DDD_v3r4.pdf#page=86): termék, irány, MW, explicit nulla, FCR kapacitásajánlat külön. [MAVIR aktuális VER katalógus](https://www.mavir.hu/web/mavir/aktualis-ver-adatok) és [igénybe vehető tartalékok](https://www.mavir.hu/web/mavir/szabalyozasi_adatok_1), csak külső referencia.

**2026-os teljes elérhető archívum** (összes 8508 terhelési óra, év még részleges; utolsó érvényes sorok UTC-ben):
| Mező | Érvényes órák | Utolsó érvényes óra UTC |
|---|---:|---|
| aFRR fel ajánlott | 6821 | 2026-12-21 08:00 |
| aFRR le ajánlott | 7251 | 2026-12-21 10:00 |
| aFRR fel aktivált | 5897 | 2026-09-03 15:00 |
| aFRR le aktivált | 6325 | 2026-09-21 11:00 |
| mFRR fel ajánlott | 4284 | 2026-12-11 16:00 |
| mFRR le ajánlott | 6079 | 2026-12-12 10:00 |
| mFRR fel aktivált | 3451 | 2026-05-24 17:00 |
| mFRR le aktivált | 5037 | 2026-07-29 19:00 |
A hiány oka nem igazolt. A fenti adatok kizárják, hogy a késői null/üres helyeket tényleges nulla aktiválásnak tekintsük.

**2026. december 1–21.** 492 archívumi óra; 491/491 rámpaóra. aFRR fel ajánlott 490/492, le 492/492; mFRR fel 258/492, le 276/492. Mind a négy aktivált sor 0/492 KÖZÖLT érték (ADATHIÁNY, nem 0 MW!). A decemberi panel ezért nem számol páros mediánokat. 
**2026. július** 744/744 rámpa-adatóra, 743/743 hónapon belüli szomszédos váltás; aFRR mind a 4 mező 744/744. Példa aFRR lefelé (MW mediánok azonos páros órákból):
| ΔR kategória | n / rámpaóra | Ajánlott | Aktivált |
|---|---:|---:|---:|
| ΔR < −100 MW | 325/325 | 776 | 11,6 |
| −100…+100 MW | 192/192 | 899 | 18,35 |
| ΔR > +100 MW | 226/226 | 989,5 | 18,1 |
Ez a minta leíró, nem igazolja, hogy a nettó terhelés egy adott irányú változása okozta volna az aFRR aktiválását. A mFRR felfelé júliusban nincs közölt adat, lefelé 694/744 mező; nem helyettesítjük nullával. Node offline visszajátszás valódi archívumszelettel sikeres, nyers adatok nem kerültek commitba.

## 3. Claude konkrét következő teendői
1. Fetch és ellenőrzés az összes fenti ref/PR, AGENTS.md és app/AGENTS.md alapján. Olvasd el a hozzájuk tartozó 2026-12-21-* naplókat; ezt a naplót tekintsd a legfrissebb iránynak.
2. Vizuális és funkcionális regresszió a jelen review ágon valódi meglévő HU adattárral (read-only), és synthetic fixture-rel: 1440/390/320 px, HU/EN round trip, dark/light, GFFlex és GFReg részben hiányzó nap/hónap, valódi 0 MW megjelenítés, gombok, közös skála, túlcsordulás, forráslinkek. CI konkrét futás/artefaktum, képernyőkép tényleges megtekintése. Ha #25/#26 CI hibát jelez, az okot javítsd, ne gyengítsd az állításokat.
3. Ellenőrizd a `balancing.py` és `collector.py` aggregated balancing bids feldolgozását: nyers terméktípus, standard/specifikus, központi/helyi, ütemezett/közvetlen, unavailable, irány és egység. Az ENTSO-E DDD szerint az explicit nulla közlés szükséges; archive gap ≠ nulla. Ne feltételezz okot a 2026-os eltűnésre. Élő tokenes lekérdezést ne indíts a tulajdonos jóváhagyása nélkül. Ha szükséges, először meglévő cache/log/XML/fixture és célzott HU mintaterv. A #22 aliasjavítás archivális újraszámolása szintén külön kérdés.
4. MAVIR prioritás a #24/#25 dokumentáció szerint: terhelés, mix/PV, határáramlás, frekvencia, tartalék/aktiválás, később kiesés/tárolók. Várd meg a felhasználási feltételeket, akkor kis jóváhagyott HU export, pontos séma/termékhatár/kvóta, párhuzamos ENTSO-E összevetés. A tartalékár, ténylegesen igénybe vehető és lekötött tartalék (MW), aktiválás és GWs ne kerüljön egy mutatóba. 
5. A teljes jelenlegi fejlesztési csomagot egy külön review-integrációs ágon konszolidáld a fenti sorrend alapján, ne main-en. Ellenőrizd az átfedéseket (index, suite, gfi18n, collector, stabilitási blokkok); ne írj felül más ágak munkáját. A #23 csak külön diagnosztika. Vizuális és adatsemantikai audit után mutasd meg a tulajdonosnak a review diffet, screenshotokat és CI-t. Közös release csak kifejezett jóváhagyással.
6. A következő valódi fejlesztési lépés: engedélyezett forrásból adatbiztos **lekötött / igénybe vehető / aktivált** kapacitás (nem a mostani aggregált energiaajánlat-különbség), natív időfelbontás, előrejelzési eltérés; CE frekvenciatámogatás külön. Csak meglévő adatból vagy igazolt szerződésből számolj.
7. Minden munkacsomag végén: mit módosítottál, miért, források, mérnöki korlát, teszt és SHA, következő lépés. Ne jelents sikeres böngészőtesztet, adatimportot vagy publikálást igazolás nélkül.

## 4. Claude belépő prompt
"Folytasd a GridFlow Analytics v3-at a development/v3-hu-szabalyozas review ág csúcsából. Olvasd el a 2026-12-21-claude-atadas.md-t és az AGENTS.md fájlokat. A cél Magyarország és a CE rendszerintegráció tárgyilagos, műszakilag pontos elemzése, nem újabb adat-dashboard. Először validáld az elkészült PR-eket, a nettóterhelés-felbontást és a szabályozási adatbizonyítékot. A MAVIR-forráshivatkozás nem automatikus adathozzáférés; a jogi feltételek tisztázásáig csak offline. A main, Pages, data ág és gyűjtő ne változzon. A történeti hiányt ne töltsd nullával. Készíts külön review-integrációs ágat, igazolt tesztekkel, változatlan éles oldallal, és adj át világos mit/miért/teszt/korlát összefoglalót."
