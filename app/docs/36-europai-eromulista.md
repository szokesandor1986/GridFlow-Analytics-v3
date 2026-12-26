# 36 – Az európai erőműlista ellenőrzése

Ezt a fájlt a `scripts/build_plants_eu.py` írja, kézzel ne szerkeszd. A javítások és a nyitott pontok a `plants-eu-fixes.json`-ban vannak.

- **Forrás:** [powerplantmatching](https://github.com/PyPSA/powerplantmatching/blob/4832b83fb64b91c29b1ff179c8e6302666721e55/powerplants.csv), CC BY 4.0, letöltve 2026-12-25.
- **Tartalom:** 1819 erőmű 100 MW-tól, 35 ország. Magyarország a `plants3.json`-ban van.
- **Pontosság:** közösségi, összefésült adat, nem hatósági nyilvántartás. A teljesítmény tájékoztató.

## Mi történt a nyers adattal

| Lépés | Tétel (100 MW-tól) |
|---|---|
| lezárt | 359 |
| magyar (a plants3.json az irányadó) | 25 |
| jövőbeli | 40 |
| területi összesítő | 11 |
| csak a JRC tárolóleltárában szerepel | 30 |
| összevont atomblokk | 73 |
| ismeretlen helyű | 5 |
| összevont kettős tétel | 7 |
| kézi javítás, forrással | 127 |

## Országonként, GW

Csak a legalább 100 MW-os erőművek, ezért a szél, a nap és a kis vízerőművek összege jóval kisebb az országos kapacitásnál.

| Ország | Db | Atom | Szén | Gáz, olaj | Víz | Szél | Nap | Bio | Tároló | Egyéb | Összesen |
|---|---|---|---|---|---|---|---|---|---|---|---|
| AL | 5 | – | – | – | 1,5 | – | 0,1 | – | – | – | 1,7 |
| AT | 48 | – | – | 4,6 | 10,1 | 0,2 | 0,2 | – | – | – | 15,0 |
| BA | 15 | – | 2,1 | – | 1,6 | 0,1 | 0,1 | – | – | – | 4,0 |
| BE | 30 | 2,1 | – | 6,5 | 1,3 | 2,3 | 0,1 | – | – | – | 12,3 |
| BG | 30 | 2,1 | 4,9 | 0,6 | 2,1 | 0,2 | 1,4 | – | – | – | 11,2 |
| CH | 49 | 3,1 | – | – | 12,2 | – | – | – | – | – | 15,3 |
| CZ | 29 | 4,2 | 6,7 | 1,5 | 1,7 | – | 0,1 | – | – | – | 14,2 |
| DE | 205 | – | 27,4 | 28,8 | 6,7 | 13,3 | 3,0 | 0,3 | 1,8 | – | 81,4 |
| DK | 25 | – | 0,7 | 1,0 | – | 2,7 | 1,5 | 1,4 | – | – | 7,3 |
| EE | 8 | – | 1,2 | 0,5 | – | 0,4 | 0,1 | – | – | – | 2,1 |
| ES | 228 | 7,4 | 1,2 | 26,7 | 13,1 | 4,5 | 22,4 | 0,1 | – | – | 75,5 |
| FI | 72 | 4,6 | 1,1 | 2,4 | 1,3 | 4,9 | 0,3 | 2,4 | – | – | 17,1 |
| FR | 130 | 65,7 | 1,9 | 10,0 | 16,9 | 4,3 | 1,1 | 0,1 | 0,1 | – | 100,1 |
| GB | 140 | 6,5 | – | 36,9 | 3,4 | 26,1 | 0,5 | 3,6 | 0,9 | – | 78,0 |
| GR | 47 | – | 0,7 | 9,1 | 3,2 | 0,2 | 4,2 | – | – | – | 17,2 |
| HR | 12 | – | 0,3 | 0,9 | 1,5 | 0,4 | – | – | – | – | 3,1 |
| IE | 33 | – | – | 6,6 | 0,3 | 0,8 | 0,5 | – | 0,2 | – | 8,3 |
| IT | 149 | – | 5,8 | 48,1 | 13,6 | 0,8 | 1,3 | 0,1 | 0,4 | 0,1 | 70,2 |
| LT | 5 | – | – | 1,0 | 1,0 | 0,5 | 0,1 | – | – | – | 2,6 |
| LU | 1 | – | – | – | 1,3 | – | – | – | – | – | 1,3 |
| LV | 6 | – | – | 1,0 | 1,5 | – | 0,1 | – | – | – | 2,7 |
| MD | 2 | – | – | 1,2 | – | – | – | – | – | – | 1,2 |
| ME | 3 | – | 0,2 | – | 0,6 | – | – | – | – | – | 0,9 |
| MK | 7 | – | 0,8 | 0,4 | 0,3 | – | 0,1 | – | – | – | 1,6 |
| NL | 68 | 0,5 | 3,5 | 12,5 | – | 8,3 | 1,0 | 0,9 | – | – | 26,6 |
| NO | 104 | – | – | 0,5 | 21,6 | 3,5 | – | – | – | – | 25,7 |
| PL | 74 | – | 25,5 | 6,3 | 1,9 | 2,9 | 1,1 | 0,4 | – | – | 38,1 |
| PT | 50 | – | – | 4,0 | 7,2 | 2,2 | 1,4 | – | – | – | 14,8 |
| RO | 58 | 1,4 | 1,6 | 5,7 | 3,6 | 3,6 | 1,3 | – | 0,2 | – | 17,4 |
| RS | 18 | – | 4,8 | 0,6 | 2,7 | 0,4 | – | – | – | – | 8,5 |
| SE | 117 | 7,2 | – | 3,2 | 10,0 | 10,4 | 0,1 | 1,6 | – | – | 32,5 |
| SI | 8 | 0,7 | 1,1 | 0,5 | 0,4 | – | – | – | – | – | 2,7 |
| SK | 9 | 2,5 | 0,2 | 0,8 | 1,7 | – | – | – | – | – | 5,1 |
| UA | 31 | 13,8 | 3,5 | 4,3 | 6,2 | 0,3 | 0,7 | – | – | – | 28,8 |
| XK | 3 | – | 1,3 | – | – | 0,1 | 0,1 | – | – | – | 1,5 |

## Összevetés az Eurostattal

Forrás: Eurostat [nrg_inf_epc](https://ec.europa.eu/eurostat/databrowser/view/nrg_inf_epc/default/table), nettó beépített teljesítmény, letöltve 2026-12-26. A cella: a mi listánk / az Eurostat, GW. A mi listánk csak a 100 MW-os és nagyobb
erőműveket tartalmazza, ezért a szél, a nap és a kis vízerőművek összege jóval kisebb. Csak az számít, ami az Eurostat évében már üzemelt.

| Ország | Év | Atom | Tüzelőanyag | Víz | Szél | Nap |
|---|---|---|---|---|---|---|
| AL | 2024 | 0,0 / 0,0 | 0,0 / 0,1 | 1,5 / 2,7 | 0,0 / 0,0 | 0,1 / 0,7 |
| AT | 2024 | 0,0 / 0,0 | 4,6 / 5,6 | 9,9 / 15,2 | 0,2 / 4,1 | 0,2 / 8,1 |
| BA | 2024 | 0,0 / 0,0 | 2,1 / 2,0 | 1,6 / 2,3 | 0,0 / 0,2 | 0,0 / 0,6 |
| BE | 2025 | 2,1 / 2,1 | 6,5 / 8,7 | 1,3 / 1,4 | 2,3 / 5,8 | 0,1 / 10,8 |
| BG | 2024 | 2,1 / 2,0 | 5,5 / 5,5 | 2,1 / 3,4 | 0,2 / 0,7 | 1,2 / 4,6 |
| CH | – | 3,1 / – | – | 12,2 / – | – | – |
| CZ | 2024 | 4,2 / 4,3 | 8,1 / 12,1 | 1,7 / 2,3 | 0,0 / 0,4 | 0,1 / 4,0 |
| DE | 2024 | 0,0 / 0,0 | 55,8 / 90,2 | 6,7 / 10,8 | 10,0 / 72,7 | 2,2 / 91,2 |
| DK | 2024 | 0,0 / 0,0 | 3,1 / 7,4 | 0,0 / 0,0 | 2,7 / 7,5 | 1,1 / 3,9 |
| EE | 2024 | 0,0 / 0,0 | 1,7 / 1,8 | 0,0 / 0,0 | 0,4 / 0,7 | 0,1 / 0,9 |
| ES | 2025 | 7,4 / 7,1 | 28,0 / 38,0 | 13,1 / 20,1 | 4,4 / 33,3 | 20,8 / 52,6 |
| FI | 2024 | 4,6 / 4,4 | 6,0 / 7,5 | 1,3 / 3,2 | 4,1 / 8,4 | 0,0 / 1,2 |
| FR | 2024 | 65,7 / 61,4 | 12,0 / 20,4 | 16,6 / 26,0 | 3,8 / 24,2 | 1,1 / 25,1 |
| GB | – | 6,5 / – | 39,9 / – | 3,4 / – | 19,0 / – | 0,5 / – |
| GR | 2024 | 0,0 / 0,0 | 8,0 / 11,0 | 3,2 / 3,5 | 0,0 / 5,4 | 4,2 / 8,8 |
| HR | 2024 | 0,0 / 0,0 | 1,2 / 1,3 | 1,5 / 2,2 | 0,4 / 1,3 | 0,0 / 0,9 |
| IE | 2025 | 0,0 / 0,0 | 6,4 / 5,3 | 0,3 / 0,5 | 0,8 / 5,1 | 0,5 / 2,1 |
| IT | 2024 | 0,0 / 0,0 | 53,2 / 60,0 | 13,6 / 23,3 | 0,8 / 13,0 | 1,3 / 35,4 |
| LT | 2024 | 0,0 / 0,0 | 1,0 / 1,9 | 1,0 / 0,9 | 0,0 / 1,8 | 0,1 / 2,4 |
| LU | 2025 | 0,0 / 0,0 | 0,0 / 0,2 | 1,3 / 1,3 | 0,0 / 0,2 | 0,0 / 0,7 |
| LV | 2024 | 0,0 / 0,0 | 1,0 / 1,2 | 1,5 / 1,6 | 0,0 / 0,1 | 0,0 / 0,7 |
| MD | 2024 | 0,0 / 0,0 | 1,2 / 0,5 | 0,0 / 0,0 | 0,0 / 0,2 | 0,0 / 0,4 |
| ME | 2024 | 0,0 / 0,0 | 0,2 / 0,2 | 0,6 / 0,7 | 0,0 / 0,1 | 0,0 / 0,1 |
| MK | 2024 | 0,0 / 0,0 | 1,2 / 1,1 | 0,3 / 0,7 | 0,0 / 0,1 | 0,1 / 0,9 |
| NL | 2025 | 0,5 / 0,5 | 16,8 / 23,9 | 0,0 / 0,0 | 8,3 / 11,8 | 0,8 / 25,9 |
| NO | 2024 | 0,0 / 0,0 | 0,5 / 0,5 | 21,6 / 34,5 | 3,5 / 5,1 | 0,0 / 0,8 |
| PL | 2024 | 0,0 / 0,0 | 30,7 / 34,4 | 1,9 / 2,3 | 1,8 / 10,2 | 1,0 / 21,7 |
| PT | 2025 | 0,0 / 0,0 | 4,0 / 5,9 | 7,2 / 8,4 | 2,2 / 5,6 | 1,4 / 6,8 |
| RO | 2024 | 1,4 / 1,4 | 5,2 / 5,5 | 3,6 / 6,7 | 3,1 / 3,1 | 0,8 / 4,3 |
| RS | 2024 | 0,0 / 0,0 | 5,4 / 5,1 | 2,7 / 3,1 | 0,4 / 0,6 | 0,0 / 0,2 |
| SE | 2024 | 7,2 / 7,0 | 4,8 / 8,2 | 10,0 / 16,3 | 9,8 / 16,8 | 0,0 / 4,8 |
| SI | 2025 | 0,7 / 0,7 | 1,5 / 1,7 | 0,4 / 1,4 | 0,0 / 0,0 | 0,0 / 1,6 |
| SK | 2024 | 2,5 / 2,5 | 1,0 / 2,3 | 1,7 / 2,5 | 0,0 / 0,0 | 0,0 / 0,7 |
| UA | – | 13,8 / – | 7,8 / – | 6,2 / – | 0,3 / – | 0,7 / – |
| XK | – | – | 1,3 / – | – | 0,1 / – | 0,1 / – |

### Eltérések

Ami több a hivatalosnál (5 % fölött), az atomerőmű bármely irányú 5 % fölötti eltérése, és ahol a hivatalosnak a fele sincs meg.

| Ország | Csoport | Lista, GW | Eurostat, GW | Jelzés | Ok |
|---|---|---|---|---|---|
| DK | Tüzelőanyag | 3,1 | 7,4 | a fele sincs meg | A 100 MW alatti erőművek a forrás szerint további 0,9 GW-ot adnak. A többi hiány nem tisztázott. |
| FI | Atom | 4,6 | 4,4 | több a hivatalosnál | A lista bruttó, az Eurostat nettó teljesítményt közöl (Olkiluoto 1: 920 és 890 MW, Loviisa 1: 531 és 507 MW). |
| FI | Víz | 1,3 | 3,2 | a fele sincs meg | A 100 MW alatti vízerőművek a forrás szerint további 1,9 GW-ot adnak; azokkal együtt az összeg egyezik. |
| FR | Atom | 65,7 | 61,4 | több a hivatalosnál | A lista bruttó, az Eurostat nettó teljesítményt közöl (például Cattenom egy blokkja 1362 bruttó és 1300 nettó MW). A lista a 2024. decemberben hálózatra kapcsolt Flamanville 3-at is tartalmazza. |
| IE | Tüzelőanyag | 6,4 | 5,3 | több a hivatalosnál | Moneypoint (915 MW) 2025 óta piacon kívüli tartalék; az Eurostat olajos és szenes sora szerint már nem számolják. |
| LT | Víz | 1,0 | 0,9 | több a hivatalosnál | A kruonisi szivattyús tározó névleges teljesítménye 900 MW, az Eurostat 760 MW-ot közöl. |
| MD | Tüzelőanyag | 1,2 | 0,5 | több a hivatalosnál | A kucsurgani erőmű (910 MW) a Dnyeszter menti területen áll; az Eurostat moldovai adatában nem látszik. |
| MK | Tüzelőanyag | 1,2 | 1,1 | több a hivatalosnál | A negotinói olajerőmű (198 MW) az Eurostatnál 2024-re már nem szerepel. |
| NO | Tüzelőanyag | 0,5 | 0,5 | több a hivatalosnál | nem tisztázott |
| RS | Tüzelőanyag | 5,4 | 5,1 | több a hivatalosnál | nem tisztázott |
| SI | Víz | 0,4 | 1,4 | a fele sincs meg | A 100 MW alatti vízerőművek a forrás szerint további 0,8 GW-ot adnak; a maradék eltérés 0,1 GW. |
| SK | Tüzelőanyag | 1,0 | 2,3 | a fele sincs meg | A 100 MW alatti erőművek a forrás szerint további 0,3 GW-ot adnak. A többi hiány nem tisztázott. |

## Nem folyamatosan termelő erőművek

| Ország | Erőmű | MW | Állapot |
|---|---|---|---|
| DE | Scholven | 690 | tartalékban |
| DE | Nordseecluster A | 660 | üzembe helyezés alatt |
| GB | Dogger Bank | 3600 | üzembe helyezés alatt |
| GB | East Anglia ONE és THREE | 2114 | üzembe helyezés alatt |
| GB | Sofia | 1400 | üzembe helyezés alatt |
| GB | Millbrook | 299 | üzembe helyezés alatt |
| GB | Progress | 299 | üzembe helyezés alatt |
| GR | Ptolemaida V | 660 | tartalékban |
| IE | Moneypoint | 915 | tartalékban |
| IT | Brindisi Sud | 2640 | tartalékban |
| IT | Torrevaldaliga Nord | 1980 | tartalékban |
| PL | Baltic Power | 1140 | üzembe helyezés alatt |
| RO | Mintia | 1700 | üzembe helyezés alatt |
| UA | Zaporizhzhia | 6000 | nem termel |
| UA | Dnipro | 1539 | nem termel |

## Nem igazolt, nyitott pontok

| Ország | Mi | Miért nyitott |
|---|---|---|
| DE | Stuttgart-Münster (179 MW) | A telepen a hulladékot és a földgázt külön blokkok égetik; a hulladékos rész külön teljesítményét nem találtuk meg. |
| DE | Rheinhafen, Marbach, Walsum 10, Gersteinwerk | Egyes blokkok hálózati tartalékban lehetnek; a piaci és a tartalék rész nincs szétválasztva. |
| DE | Heizkraftwerk Berlin-Mitte és „Gud Sud” (237 MW) | Ugyanazon a ponton állnak; nem tudtuk eldönteni, hogy külön egység-e. |
| PL | Rybnik, Jaworzno, Skawina | A 2026 végi blokkállapotot nem tudtuk igazolni; a rybniki 888 MW számított érték. |
| IT | Tavazzano (2270 MW), Ponti sul Mincio, Ostiglia | Lehet benne régi, leállított blokk. |
| AT | Kaprun Limberg két tétele (480 és 740 MW) | A Limberg I–III. teljes teljesítményére nincs egyező forrásunk; átfedhetnek. |
| BE | Seraing (1170 MW) | A régi és az új blokk aránya nem igazolt. |
| BG | Belmeken (375 MW) | A JRC szerint részben szivattyús; itt tározósként szerepel. |
| HR | TE-TO Zagreb, Rijeka, Sisak | A forrásban olajtüzelésűek; a mai tüzelőanyagot nem ellenőriztük. |
| NL | Maxima, Rijnmond, Eem gas (131 MW) | Az üzemállapotot nem tudtuk igazolni. |
| ES | Ca’s Tresorer, Soto de Ribera szénblokk | Az üzemállapotot nem tudtuk igazolni. |
| GB | Coryton | Az üzemállapotot nem tudtuk igazolni. |
| több | Szél- és naperőművek indulási év nélkül | Többségük egyetlen forrásból (GEM) ismert; lehet köztük még épülő. |
| UA | Minden erőmű | A háborús károk miatt a tényleges állapot nem ellenőrizhető; a névleges teljesítmény szerepel. A forrásban lezártnak jelölt szénerőműveket (pl. Trypilska) nem hoztuk vissza. |
| IE | Adatközpontok saját erőművei (Microsoft 258 és 167 MW, Echelon 204 és 120 MW) | Egyetlen forrásból ismertek, az Eurostat kapacitásában nem látszanak. Lehet, hogy csak tartalékok, vagy még épülnek. |
| MK | Negotino (198 MW, olaj) | Az Eurostat 2024-re már nem jelent olajos kapacitást az országban; a lezárását nem tudtuk igazolni. |
| SK | Mochovce 4 (471 MW) | Próbaüzem; a kereskedelmi indulás után vissza kell venni. |
| több | Vízerőművek indulási éve | Ahol egy régi erőmű helyén új épült, a forrás sokszor a régi évét adja (például Lang-Sima, Saheim, Bjolvo). Csak a forrással igazolt éveket javítottuk. |

## Kézi javítások

| Sor | Tétel | Mi történt | Miért | Forrás |
|---|---|---|---|---|
| 312 | Jochenstein | összevonva | Határon közös erőmű, két országnál is szerepel azonos helyen; egyszer számoljuk, a másik ország a „with” mezőben. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 1146 | Jochenstein | javítva | Határon közös erőmű, két országnál is szerepel azonos helyen; egyszer számoljuk, a másik ország a „with” mezőben. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 1416 | Braunau Simbach | összevonva | Határon közös erőmű, két országnál is szerepel azonos helyen; egyszer számoljuk, a másik ország a „with” mezőben. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 2069 | Braunau Simbach | javítva | Határon közös erőmű, két országnál is szerepel azonos helyen; egyszer számoljuk, a másik ország a „with” mezőben. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 7099 | Kembs | összevonva | Határon közös erőmű, két országnál is szerepel azonos helyen; egyszer számoljuk, a másik ország a „with” mezőben. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 22 | Kembs | javítva | Határon közös erőmű, két országnál is szerepel azonos helyen; egyszer számoljuk, a másik ország a „with” mezőben. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 17950 | Iffezheim | összevonva | Határon közös erőmű, két országnál is szerepel azonos helyen; egyszer számoljuk, a másik ország a „with” mezőben. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 498 | Iffezheim | javítva | Határon közös erőmű, két országnál is szerepel azonos helyen; egyszer számoljuk, a másik ország a „with” mezőben. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 11990 | Laufenburg | összevonva | Határon közös erőmű, két országnál is szerepel azonos helyen; egyszer számoljuk, a másik ország a „with” mezőben. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 323 | Laufenburg | javítva | Határon közös erőmű, két országnál is szerepel azonos helyen; egyszer számoljuk, a másik ország a „with” mezőben. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 3448 | Psw Vianden Luxembourg | összevonva | Határon közös erőmű, két országnál is szerepel azonos helyen; egyszer számoljuk, a másik ország a „with” mezőben. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 1234 | Vianden | javítva | Határon közös erőmű, két országnál is szerepel azonos helyen; egyszer számoljuk, a másik ország a „with” mezőben. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 1147 | Dubrovnik | összevonva | Határon közös erőmű, két országnál is szerepel azonos helyen; egyszer számoljuk, a másik ország a „with” mezőben. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 4858 | Dubrovnik | javítva | Határon közös erőmű, két országnál is szerepel azonos helyen; egyszer számoljuk, a másik ország a „with” mezőben. Teljes teljesítmény a GEM és az ENTSO-E alapján. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 1971 | Iron Gate | javítva | A Vaskapu I. két gépháza külön erőmű: a román tétel a teljes, két országra jutó teljesítményt tartalmazta. | https://ro.wikipedia.org/wiki/Porțile_de_Fier_I (Hidroelectrica: 1166,4 MW); JRC vízerőmű-adatbázis (CC BY 4.0), https://github.com/energy-modelling-toolkit/hydro-power-database, tétel: H8 |
| 3444 | Iron Gate | javítva | A román oldal 251,2 MW; a tétel a két ország összegét tartalmazta. | https://cursdeguvernare.ro/cele-mai-mari-hidrocentrale-din-romania-top-7-centrale.html |
| 302793 | He Djerdap | javítva | A szerb oldal 10 × 27 MW. | https://en.wikipedia.org/wiki/Iron_Gate_II_Hydroelectric_Power_Station |
| 10237 | Malta Main Stage | összevonva | A Malta főlépcső kétszer: 730 MW mindkettő; az egyik a felső lépcső helyére került. | powerplantmatching (rögzített változat): a két tétel saját adatai; JRC vízerőmű-adatbázis (CC BY 4.0), https://github.com/energy-modelling-toolkit/hydro-power-database, tétel: H34 |
| 302732 | Mannheim | összevonva | Ugyanaz az erőmű két forrásból, azonos helyen; a teljesítmény nem adódik össze. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 302738 | Voelklingen Fenne Model | összevonva | Ugyanaz az erőmű két forrásból, azonos helyen; a teljesítmény nem adódik össze. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 302735 | Scholven Buer Scholven | összevonva | Ugyanaz az erőmű két forrásból, azonos helyen; a teljesítmény nem adódik össze. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 6333 | Gt | összevonva | A mainzi erőmű gáz- és gőzturbinája külön tételként is szerepelt. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 86313 | Dt | összevonva | A mainzi erőmű gáz- és gőzturbinája külön tételként is szerepelt. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 108484 | Gudi | összevonva | Ugyanaz az erőmű két forrásból, azonos helyen; a teljesítmény nem adódik össze. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 271537 | Wd Ffw | összevonva | Ugyanaz az erőmű két forrásból, azonos helyen; a teljesítmény nem adódik össze. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 70769 | Bonn Nord Gud Anlage | összevonva | Ugyanaz az erőmű két forrásból, azonos helyen; a teljesítmény nem adódik össze. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 11959 | Eemshaven | összevonva | Ugyanaz az erőmű két forrásból, azonos helyen; a teljesítmény nem adódik össze. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 7442 | Mk | összevonva | Ugyanaz az erőmű két forrásból, azonos helyen; a teljesítmény nem adódik össze. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 12477 | Amazon Shell Hkn Offshore Wind Farm | összevonva | Ugyanaz az erőmű két forrásból, azonos helyen; a teljesítmény nem adódik össze. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 10153 | Est Iig | összevonva | A San Esteban II. gépegység a fő tétel része (451 MW). | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 10186 | Chiotas Entracque | összevonva | Entracque kétszer szerepel. Ugyanaz az erőmű két forrásból, azonos helyen; a teljesítmény nem adódik össze. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 302752 | Centrale Di Premadio Giacomo | összevonva | Ugyanaz az erőmű két forrásból, azonos helyen; a teljesítmény nem adódik össze. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 17605 | Hammerfest Snohvit Terminal | összevonva | Ugyanaz az erőmű két forrásból, azonos helyen; a teljesítmény nem adódik össze. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 19012 | Kozani Elpe Solar Farm | összevonva | Ugyanaz az erőmű két forrásból, azonos helyen; a teljesítmény nem adódik össze. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 3320 | Protergia Cc | összevonva | Az Agios Nikolaos-i telephely egyik blokkja, a fő tétel (1604 MW) már tartalmazza. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 11847 | Belwind Phase | összevonva | A Belwind és a Nobelwind együtt 330 MW, a fő tétel ezt tartalmazza. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 11845 | Thorntonbank Area Sw | összevonva | A C-Power park két része külön is szerepelt (178 + 148 = 326 MW). | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 11846 | Thorntonbank Area Ne | összevonva | A C-Power park két része külön is szerepelt (178 + 148 = 326 MW). | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 11972 | Offshore Wind | javítva | A név a park nevét nem tartalmazta. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 11844 | Tpp Moldavskaya Gres | összevonva | Ugyanaz az erőmű; a 2520 MW a fájl szerint 2024-ben lezárt szénblokkokat is tartalmazza. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 19023 | Kozienice | összevonva | A 11. blokk (1075 MW) kőszenes, nem lignites, és ugyanahhoz az erőműhöz tartozik. | https://en.wikipedia.org/wiki/Kozienice_Power_Station (összesen 4016 MW) |
| 5963 | Vejo | kihagyva | Nem egy erőmű: a „vėjo” litvánul szél, a tétel az ENTSO-E országos szélösszesítője. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 16694 | Falciu Wind Farm | kihagyva | Hibás összevonás: 1243 MW az ország földrajzi középpontjában, miközben egész Romániában 3381 MW szélerőmű van. | https://en.wikipedia.org/wiki/Wind_power_in_Romania |
| 11873 | Montalto Alessandro Volta | kihagyva | A 3,6 GW-os gőzerőmű 2019-ben bezárt. | https://it.wikipedia.org/wiki/Centrale_termoelettrica_%22Alessandro_Volta%22 |
| 403 | Rance Tidal Rance Tidal | javítva | Árapály-erőmű, nem szivattyús tározó. | https://en.wikipedia.org/wiki/Rance_Tidal_Power_Station |
| 503 | Luftspeicher Gasturbinenkraftwerk Huntorf | javítva | Sűrített levegős tározó, nem egyszerű gázturbina. | https://de.wikipedia.org/wiki/Kraftwerk_Huntorf |
| 35 | Illwerke Vkw Rodundwerk | javítva | Szivattyús tározó (szivattyúzás 327 MW). | JRC vízerőmű-adatbázis (CC BY 4.0), https://github.com/energy-modelling-toolkit/hydro-power-database, tétel: H60 |
| 518 | Conso | javítva | Szivattyús tározó (szivattyúzás 216 MW). | JRC vízerőmű-adatbázis (CC BY 4.0), https://github.com/energy-modelling-toolkit/hydro-power-database, tétel: H166 |
| 1514 | Perucica | javítva | Nem szivattyús: a JRC-ben nincs szivattyúzási teljesítménye. | JRC vízerőmű-adatbázis (CC BY 4.0), https://github.com/energy-modelling-toolkit/hydro-power-database, tétel: H143 |
| 146 | Bajina Basta | javítva | A tétel a külön is szereplő szivattyús tározót (614 MW) is tartalmazta: 1034 − 614 = 420 MW. | powerplantmatching (rögzített változat): a két tétel saját adatai; JRC vízerőmű-adatbázis (CC BY 4.0), https://github.com/energy-modelling-toolkit/hydro-power-database, tétel: H106 |
| 302804 | Rhe Bajina Basta Bajina Basta | javítva | A név kétszer tartalmazta a helyet. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 280 | Neurath | javítva | A tétel a már leállított blokkokat is összeadta. Működik: F és G blokk, 2 × 1060 MW nettó. | https://www.gesetze-im-internet.de/kvbg/anlage_2.html |
| 281 | Niederaussem | javítva | A tétel a már leállított blokkokat is összeadta. Működik: G, H és K blokk, 628 + 648 + 944 MW nettó. | https://www.gesetze-im-internet.de/kvbg/anlage_2.html |
| 285 | Weissweiler | javítva | A tétel a már leállított blokkokat is összeadta. Működik: G és H blokk, 663 + 656 MW nettó; az F blokk 2025. január 1-jén leállt. | https://www.gesetze-im-internet.de/kvbg/anlage_2.html; https://www.ee-news.ch/de/medien/fachartikel/article/55290/ |
| 278 | Janschwalde | javítva | A tétel a már leállított blokkokat is összeadta. Az A, E és F blokk leállt; 1500 MW maradt. | https://maerkischer-bote.de/region/50-jahre-jaenschwalde-251227 |
| 1068 | Scholven | javítva | A tétel a már leállított blokkokat is összeadta. A B és a C blokk maradt, 2 × 345 MW, hálózati tartalékban. | https://www.uniper.energy/system/files/2026-03/2026_03_11_GJ_2025_Uniper_Geschaeftsbericht.pdf |
| 1259 | Prunerov Phase | javítva | A tétel a már leállított blokkokat is összeadta. Az I. erőmű 2020. június 30-án bezárt; a II. 750 MW. | https://www.tyden.cz/rubriky/domaci/prunerov-i-funguje-od-60-let-k-30-cervnu-ukonci-provoz_544660.html; https://hnutiduha.cz/aktualne/zavre-se-elektrarna-pocerady-uz-pristi-rok-ekologicke-organizace-zverejnuji-jizdni-rad/ |
| 1262 | Ledvice | javítva | A tétel a már leállított blokkokat is összeadta. A 4. és a 6. blokk működik: 110 + 660 MW. | https://hnutiduha.cz/aktualne/zavre-se-elektrarna-pocerady-uz-pristi-rok-ekologicke-organizace-zverejnuji-jizdni-rad/ |
| 1261 | Melnik Phase | javítva | A tétel a már leállított blokkokat is összeadta. A III. blokk (500 MW) 2021. augusztus 17-én leállt: 960 − 500 = 460 MW. | https://oenergetice.cz/elektrarny-cr/elektrarna-melnik-iii-je-ode-dneska-definitivne-odstavena-lokalitu-ceka-promena |
| 522 | Belchatow Phase | javítva | A tétel a már leállított blokkokat is összeadta. Beépített teljesítmény 5096,7 MW. | https://elbelchatow.pgegiek.pl/o-oddziale |
| 494 | Rybnik | javítva | A tétel a már leállított blokkokat is összeadta. A nyolc hasonló blokkból a négy legrégebbi leállt; a teljesítmény fele számított érték. | https://inzynieria.com/energetyka/wiadomosci/67787,w-rybnickiej-elektrowni-wylaczono-najstarsze-bloki-weglowe |
| 500 | Lagisza | javítva | A tétel a már leállított blokkokat is összeadta. A 460 MW-os blokk maradt. | https://energia.rp.pl/energetyka-zawodowa/art41516991-prezes-grupy-tauron-kazdy-pracownik-bedzie-mogl-zdecydowac-o-swojej-przyszlosci |
| 941 | Laziska | javítva | A tétel a már leállított blokkokat is összeadta. A 9–12. blokk működik, összesen 905 MW. | https://www.gov.pl/attachment/164d21cf-3dff-4b76-a0c0-836e564bfcac |
| 493 | Siersza | javítva | A tétel a már leállított blokkokat is összeadta. Két blokk működik, 2 × 153 MW. | https://media.tauron.pl/pr/857814/elektrownia-siersza-w-rynku-mocy-na-2026-rok |
| 2274 | Turceni | javítva | A tétel a már leállított blokkokat is összeadta. Egy 330 MW-os blokk működik. | https://www.gds.ro/Actualitate/2026-08-14/complexul-energetic-oltenia-pregatit-sa-creasca-productia-pentru-a-acoperi-necesarul-din-sistemul-national/ |
| 2237 | Rovinari | javítva | A tétel a már leállított blokkokat is összeadta. Három 330 MW-os blokk működik. | https://www.gds.ro/Actualitate/2026-08-14/complexul-energetic-oltenia-pregatit-sa-creasca-productia-pentru-a-acoperi-necesarul-din-sistemul-national/ |
| 2239 | Craiova | javítva | A tétel a már leállított blokkokat is összeadta. Az engedélyt 130 MW-ra csökkentették. | https://din-craiova.ro/un-nou-plan-de-restructurare-la-complexul-energetic-oltenia/ |
| 137 | Maasvlakte Uniper | javítva | A tétel a már leállított blokkokat is összeadta. Az 1. és a 2. blokk (1040 MW) 2017-ben bezárt, a 3. blokk 1070 MW. | https://www.uniper.energy/netherlands/power-plants-in-the-netherlands; https://en.wikipedia.org/wiki/List_of_power_stations_in_the_Netherlands |
| 757 | Eem | javítva | A tétel a szomszédos Magnum erőművet is tartalmazta; az öt blokk együtt 1800 MW. | https://www.engie.nl/over-ons/kennisbank/nieuws/20241125-e-boiler-eemscentrale |
| 4359 | Magnum Centrale | javítva | Három blokk, összesen 1410 MW. | https://group.vattenfall.com/press-and-media/pressreleases/2022/vattenfall-to-sell-dutch-power-plant-magnum-to-rwe/ |
| 1196 | Doel | javítva | A tétel a már leállított blokkokat is összeadta. Az 1. és a 2. blokk 2025-ben leállt; a 4. blokk 1026 MW nettó. | https://world-nuclear.org/information-library/country-profiles/countries-a-f/belgium |
| 4244 | Tihange | javítva | A tétel a már leállított blokkokat is összeadta. Az 1. blokk 2025. október 1-jén leállt; a 3. blokk 1030 MW nettó. | https://world-nuclear.org/information-library/country-profiles/countries-a-f/belgium |
| 16408 | Emile Huchet | javítva | A tétel a már leállított blokkokat is összeadta. Csak a 6. blokk maradt, 618 MW, kőszenes. | https://fr.wikipedia.org/wiki/Liste_des_centrales_thermiques_à_flamme_en_France |
| 136 | Emile Huchet | kihagyva | A 6. blokkon kívül más szénblokk már nem működik. | https://fr.wikipedia.org/wiki/Liste_des_centrales_thermiques_à_flamme_en_France |
| 82 | San Fiorano | javítva | A teljes teljesítmény 568 MW; a tételben csak a szivattyús rész közelítő értéke állt. | JRC vízerőmű-adatbázis (CC BY 4.0), https://github.com/energy-modelling-toolkit/hydro-power-database, tétel: H49 |
| 501 | Opole | visszahozva | A fájl egy régi blokk leállása miatt az egész erőművet lezártnak mutatja. Teljesítőképessége 3340 MW. | https://pgegiek.pl/strona-glowna |
| 491 | Turow | visszahozva | A fájl egy régi blokk leállása miatt az egész erőművet lezártnak mutatja. Hét blokk, 2029 MW. | https://pgegiek.pl/strona-glowna; https://en.wikipedia.org/wiki/Turów_Power_Station |
| 508 | Polaniec | visszahozva | A fájl egy régi blokk leállása miatt az egész erőművet lezártnak mutatja. 2026-ban is hét blokkja termel. A biomasszás blokk külön tétel, ezért kb. 1700 MW-ból 225 MW-ot levontunk (számított). | https://energetyka24.com/gospodarka/spolki/susza-uderza-w-elektrownie-enei-szesc-blokow-ogranicza-prace |
| 3214 | Kosovo | visszahozva | A fájl egy régi blokk leállása miatt az egész erőművet lezártnak mutatja. A3, A4 (200–200 MW), A5 (210 MW), B1 és B2 (339–339 MW). | https://www.gem.wiki/Kosovo_B_power_station; https://seenews.com/news/kosovo-eyes-expansion-of-thermal-power-capacity-1306889 |
| 142 | Trianel Kohlekraftwerk Lunen | visszahozva | A fájl egy régi blokk leállása miatt az egész erőművet lezártnak mutatja. 2013 óta üzemel, 746 MW. | https://www.trianel-luenen.de/kraftwerk |
| 3825 | Swm Sued Gud | visszahozva | A fájl egy régi blokk leállása miatt az egész erőművet lezártnak mutatja. Villamos teljesítménye 698 MW. | https://de.wikipedia.org/wiki/Heizkraftwerk_Süd_(München) |
| 288 | Gud Mitte | visszahozva | A fájl egy régi blokk leállása miatt az egész erőművet lezártnak mutatja. 444 MW. | https://openinframap.org/stats/area/Germany/plants |
| 2004 | Lichterfelde | visszahozva | A fájl egy régi blokk leállása miatt az egész erőművet lezártnak mutatja. Az új erőmű 2020-ban indult, 300 MW. | https://de.wikipedia.org/wiki/Heizkraftwerk_Lichterfelde |
| 112 | Psw Hohenwarte Pss | visszahozva | A fájl egy régi blokk leállása miatt az egész erőművet lezártnak mutatja. A Hohenwarte II. 320 MW. | https://openinframap.org/stats/area/Germany/plants |
| 338 | Didcot | visszahozva | A fájl egy régi blokk leállása miatt az egész erőművet lezártnak mutatja. A B erőmű működik, 1490 MW. | https://uk.rwe.com/press-and-news/2026-11-19-powering-the-transition/; https://energycount.co.uk/tools/grid-mix/power-stations/didcot-b/ |
| 340 | Amercoeur | visszahozva | A fájl egy régi blokk leállása miatt az egész erőművet lezártnak mutatja. 2009 óta gázerőmű, 451 MW. | https://corporate.engie.be/fr/presse/premiere-installation-photovoltaique-de-belgique-sur-le-site-dune-centrale-au-gaz |
| 139 | Hemweg | visszahozva | A fájl egy régi blokk leállása miatt az egész erőművet lezártnak mutatja. A 9. blokk 2012 óta üzemel, 440 MW. | https://powerplants.vattenfall.com/hemweg-9/ |
| 7553 | Brestanica Teb | visszahozva | A fájl egy régi blokk leállása miatt az egész erőművet lezártnak mutatja. Kb. 337 MW üzemel. | https://www.gem.wiki/Brestanica_(TEB)_power_station |
| 2157 | Aghada | visszahozva | A fájl egy régi blokk leállása miatt az egész erőművet lezártnak mutatja. A kombinált ciklusú blokk (432 MW, 2010) üzemel; a gőzblokk 2023-ban leállt. | https://epawebapp.epa.ie/licences/lic_eDMS/090151b2803db744.pdf; https://www.gem.wiki/Aghada_power_station |
| 3269 | Brindisi Sud | visszahozva | A piacról 2025 végén kivonták, tartalékban áll (riserva fredda). | https://www.civonline.it/news/energia-e-ambiente/1339588/tvn-e-brindisi-il-ministro-pichetto-conferma-la-riserva-fredda.html |
| 2193 | Torrevaldaliga Nord | visszahozva | A piacról 2025 végén kivonták, tartalékban áll (riserva fredda). | https://www.civonline.it/news/energia-e-ambiente/1339588/tvn-e-brindisi-il-ministro-pichetto-conferma-la-riserva-fredda.html |
| 22793 | Ptolemaida Timepoint | visszahozva | A rendszerirányító kérésére 2027 márciusáig tartalékban marad. | https://energypress.eu/tag/ptolemaida-v/ |
| 5938 | Zaporizhzhia | javítva | Orosz megszállás alatt; mind a hat blokk hidegen leállítva, nem termel. | https://www.pravda.com.ua/eng/news/2026/12/18/8068354/ |
| 154587 | Nc | javítva | Üzembe helyezés alatt: a teljes teljesítménynek még csak egy része termel. 44 toronyból 2026. augusztus végén 22 állt; a teljes indulás 2027 elejére várható. | https://www.rwe.com/en/press/rwe-offshore-wind-gmbh/2026-07-22-first-electricity-fed-into-grid-from-nordseecluster-a-offshore-wind-farm-off-german-coast/ |
| 16067 | Dogger Bank Wind Farm | javítva | Üzembe helyezés alatt: a teljes teljesítménynek még csak egy része termel. 2026 novemberében kb. 150 torony állt és kb. 100 termelt; a teljes indulás 2027. | https://www.offshorewind.biz/2026/11/20/around-150-turbines-installed-at-36-gw-dogger-bank-wind-farm-remediation-work-underway-at-dogger-bank-a |
| 24074 | Sofia Wind Farm | javítva | Üzembe helyezés alatt: a teljes teljesítménynek még csak egy része termel. Mind a száz torony áll, a próbaüzem tart. | https://www.rwe.com/en/press/rwe-ag/2026-06-11-rwe-completes-installation-of-all-turbines-at-sofia-offshore-wind-farm/ |
| 16255 | East Anglia Wind Farm | javítva | Üzembe helyezés alatt: a teljes teljesítménynek még csak egy része termel. Az ONE (714 MW) üzemel, a THREE (1400 MW) 2026. december 15-én adott először áramot. | https://www.offshorewind.biz/2026/12/15/first-power-from-east-anglia-three-reaches-uk-grid |
| 13136 | Baltic Offshore Wind Farm | javítva | Üzembe helyezés alatt: a teljes teljesítménynek még csak egy része termel. Mind a 76 torony áll, 1140 MW; az első áram 2026. július 10-én. | https://globenergia.pl/wszystkie-76-turbin-juz-stoi-na-baltyku-pierwsza-polska-morska-farma-wiatrowa-prawie-gotowa/ |
| 20636 | Mintia Deva | javítva | Üzembe helyezés alatt: a teljes teljesítménynek még csak egy része termel. Az első gázturbina próbaüzemben; a szerződéses határidő 2027. június 30. | https://www.stiripesurse.ro/centrala-de-la-mintia-poate-vinde-energie-electrica_3946031 |
| 17994 | Inch Cape Wind Farm | kihagyva | Még építik: az első áram 2026 végére, a teljes üzem 2027-re várható; eddig nem jelentették be. | https://www.energyglobal.com/wind/03062026/all-monopiles-installed-at-inch-cape-offshore-wind-farm/amp/ |
| 17836 | Hordavind Wind Farm | kihagyva | Nem épült meg: a norvég hatóság (NVE) a bejelentést hiányosnak minősítette, engedély nincs. | https://webfileservice.nve.no/API/PublishedFiles/Download/5f4db558-27bf-4f38-ba18-87c14bcb6919/201902985/3449568 |
| 13830 | Borssele Offshore Wind Farm | javítva | A III–V. rész; a megadott hely (52,69 É) nem a borsselei terület, ezért a hely ismeretlen. | powerplantmatching (rögzített változat): a két tétel saját adatai |
| 12038 | Oresundsverket | összevonva | Ugyanaz az erőmű; teljes teljesítménye 448 MW. | https://www.uniper.energy/sweden/power-plants-sweden/oresundsverket |
| add-ee-eesti | Eesti | pótolva | Az észt olajpala-erőművek hiányoznak a forrásfájlból. | https://public-docs.enefit.com/ettevottest/investorile/2025/EE-aruanne-2025-EN_FINAL.pdf (teljesítmény); https://en.wikipedia.org/wiki/Narva_Power_Plants (hely) |
| add-ee-balti | Balti | pótolva | Az észt olajpala-erőművek hiányoznak a forrásfájlból. | https://public-docs.enefit.com/ettevottest/investorile/2025/EE-aruanne-2025-EN_FINAL.pdf (teljesítmény); https://en.wikipedia.org/wiki/Narva_Power_Plants (hely) |
| add-ee-auvere | Auvere | pótolva | Az észt olajpala-erőművek hiányoznak a forrásfájlból. | https://public-docs.enefit.com/ettevottest/investorile/2025/EE-aruanne-2025-EN_FINAL.pdf (teljesítmény); https://en.wikipedia.org/wiki/Narva_Power_Plants (hely) |
| 19764 | Lezhe Wind Farm | kihagyva | Még épül; az Eurostat szerint Albániában 2024-ben nem volt szélerőmű. | https://gem.wiki/Lezhe_wind_farm |
| 24505 | Stip Wind Farm | kihagyva | Még épül: a finanszírozás 2026-ban zárult le, az első ütem 131 MW lesz. Az Eurostat szerint az ország összes szélereje 73 MW. | https://www.energyglobal.com/wind/10092026/alcazarenergy-partners-achieves-financial-close-on-tipwind-farm/ |
| 1079 | Kakhhpp | kihagyva | A kahovkai vízerőmű a gáttal együtt 2023. június 6-án elpusztult. | https://en.wikipedia.org/wiki/Kakhovka_Dam |
| 3321 | West Offaly Production | kihagyva | Bezárt tőzegerőmű: 2020. december 11-én állt le végleg. | https://en.wikipedia.org/wiki/West_Offaly_Power_Station |
| 9681 | Rijeka | kihagyva | A környezetvédelmi engedély 2023 végén lejárt, a HEP megszüntette a blokk működését; az Eurostatnál a horvát olajos kapacitás 2024-ben 303 MW-ról 0-ra csökkent. | https://en.wikipedia.org/wiki/Rijeka_Thermal_Power_Station |
| 811 | Sostanj | javítva | A tétel a leállított 1–4. blokkot is összeadta. Az 5. (345 MW) és a 6. blokk (600 MW) maradt. | https://balkangreenenergynews.com/rs/glavni-blok-jedine-slovenacke-elektrane-na-ugalj-nece-raditi-do-jeseni/ |
| 20669 | Mochovce | javítva | A 4. blokk (471 MW) még próbaüzemben van: 2026. október 15-én kapcsolták először a hálózatra. Az üzembe helyezés után vissza kell venni. | https://www.world-nuclear-news.org/articles/mochovce-4-connected-to-the-grid |
| 4263 | Bnbm Gaskw Bib Gt | javítva | A forrás gépies neve helyett az erőmű ismert neve; más adat nem változik. | https://www.rwe.com/en/the-group/countries-and-locations/biblis-gas-turbine-power-plant |
| 8378 | Bnbm Gaskraftwerk Leipheim | javítva | A forrás gépies neve helyett az erőmű ismert neve; más adat nem változik. | https://www.zfk.de/energie/strom/netzstabilisierung-leag-gaskraftwerk-leipheim-geht-in-betrieb |
| 1362 | Taylor Lane Gt | javítva | A forrás gépies neve helyett az erőmű ismert neve; más adat nem változik. | https://www.gem.wiki/Taylor's_Lane_GT_power_station |
| 6200 | Castlelost Flexgen | javítva | A forrás gépies neve helyett az erőmű ismert neve; más adat nem változik. | https://www.gem.wiki/Castlelost_Flexgen_power_station |
| 410 | Dnipro | javítva | A 2024. márciusi és júniusi támadás óta mindkét gépház áll. Az Ukrhidroenerho szerint a gépeket újra kell gyártani, a helyreállítás legalább három év; 2026-ban a sajtó is állóként írja le, újraindulásról nem találtunk közlést. | https://www.ukrinform.net/rubric-economy/3844512-ukrhydroenergo-dnipro-hpp-will-need-years-to-resume-normal-operation.html |
| 59 | Bieudron | javítva | A Bieudron 1993 és 1998 között épült; a forrás 1934-es éve egy régebbi erőműé. | https://www.alpiq.com/energy/assets/hydropower/storage-power-plant-cleuson-dixence |
| 1132 | He Derdap Djerdap Iron Gate | javítva | A Vaskapu I. szerb gépháza. A forrás ugyanannak a dunai gátnak a román felét és a lejjebb fekvő Vaskapu II-t is átfolyósnak sorolja; a két fél most egyformán szerepel. A teljesítmény a forrásé, az üzemeltető a felújítás után 1140 MW-ot közöl. | https://www.eps.rs/lat/djerdap/vesti/Stranice/Zavr%C5%A1ena-revitalizacija-HE-%C4%90erdap-1.aspx |
| 51 | Harspranget | javítva | Az első gépegység 1951-ben indult; az 1919-es év a félbehagyott első építkezésé. A név az ékezetes alak. | https://powerplants.vattenfall.com/sv/harspranget/ |
| 111 | Alto Lindoso | javítva | Az EDP szerint az erőmű 1992 óta üzemel; a forrás 1922-es éve elírás vagy egy régebbi erőműé. | https://portugal.edp.com/en/alto-lindoso-hydro-power-plant |
| 424 | Jose Maria Oriol | javítva | A forrás gépies neve helyett az erőmű ismert neve (Alcántara); más adat nem változik. | https://www.iberdrola.com/about-us/power/hydroelectric-energy/hydroelectric-power-plant-alcantara |
| 20612 | Millbrook | javítva | A nyílt ciklusú gázturbina kész, de a hálózati csatlakozás késése miatt a Drax 2026. júliusi beszámolója szerint az üzembe helyezése csúszik. Újabb közlést 2026 decemberében nem találtunk. | https://www.drax.com/what-we-do/open-cycle-gas-turbines-ocgts/ |
| 22727 | Progress | javítva | A nyílt ciklusú gázturbina kész, de a hálózati csatlakozás késése miatt a Drax 2026. júliusi beszámolója szerint az üzembe helyezése csúszik. Újabb közlést 2026 decemberében nem találtunk. | https://www.drax.com/what-we-do/open-cycle-gas-turbines-ocgts/ |
| 4302 | Edmonton Ecopark | kihagyva | A 125 MW-ból 55 MW működik, a másik 70 MW még épül (2027-re tervezik); a működő rész a 100 MW-os határ alatt van. | https://www.gem.wiki/Edmonton_Ecopark_power_station |
| 20759 | Moneypoint | javítva | 2025 júniusa óta olajtüzelésű, piacon kívüli tartalék, 2029-ig. | https://www.rte.ie/news/2025/0620/1519429-moneypoint-co-clare |

## Szabállyal összevont kettős tételek

| Ország | Megmaradt | Beolvadt | MW |
|---|---|---|---|
| BG | Maritsa Iztok | Maritsa East | 1602 / 1602 |
| PL | Lodz | Lodz Bc | 215 / 215 |
| CH | Tavanasa | Tavanasa Kvr | 180 / 180 |
| DE | Altbach Deizisau | Altbach Chp | 756 / 783 |
| DE | Gud West | Wolfsburg West | 299 / 288 |
| AT | Kaprun Main Stage | Kaprun Haupstufe | 240 / 260 |
| IT | Lana | Lana Up Lana | 132 / 132 |

## Közeli tételek, amelyeket külön hagytunk

Azonos fajtájú erőművek egymás mellett. Többségük valóban külön egység; átnéztük őket, de nem mindegyikre van külön forrásunk.

| Ország | Egyik | Másik |
|---|---|---|
| DE | Burgerwindpark Reussenkoge (202 MW) | Burgerwindpark Reussenkoge (117 MW) |
| DE | Trianel Windpark Borkum (200 MW) | Trianel Windpark Borkum (202 MW) |
| NL | Eemscentrale (1800 MW) | Magnum Centrale (1410 MW) |
| NL | Eemscentrale (1800 MW) | Eem (131 MW) |
| AT | Illwerke Vkw Kopswerk (533 MW) | Illwerke Vkw Kopswerk (288 MW) |
| AT | Illwerke Vkw Rodundwerk (495 MW) | Illwerke Vkw Lunerseewerk (280 MW) |
| BG | Brikel (300 MW) | Aes Galabovo (670 MW) |
| DE | Heizkraftwerk Berlin-Mitte (444 MW) | Gud Sud (237 MW) |
| SE | Harsprånget (818 MW) | Porjus (417 MW) |
| DE | Hamborn (385 MW) | Ruhrort (318 MW) |
| ES | San Roque Refinery (988 MW) | Campo De Gibraltar (780 MW) |
| AT | Kaprun Limberg (480 MW) | Kaprun Limberg (740 MW) |
| RO | Brazi (1096 MW) | Brazi (110 MW) |
| DE | Iks (212 MW) | Ikw (121 MW) |
| FR | Combe Avrieux (123 MW) | Villarodin (364 MW) |
| FR | Mareges (146 MW) | Saint Pierre (122 MW) |
| CH | Bieudron (1260 MW) | Nendaz (392 MW) |
| ES | Cartagena Escombreras (1248 MW) | El Fangal (1199 MW) |
| ES | Cartagena Escombreras (1248 MW) | Escombreras Iberdrola (816 MW) |
| FR | Monteynard (366 MW) | Saint Pierre Cognet (101 MW) |
| ES | Conso (270 MW) | Portas Las (233 MW) |
| ES | Vila Ibiza (219 MW) | Vila Ibiza (104 MW) |
| FR | Vitry Arrighi (250 MW) | Vitry Sur Seine Cogeneration (125 MW) |
| IT | Marghera Levante (1546 MW) | Porto Marghera Refinery (114 MW) |
| RS | Djerdap I (1083 MW) | Porțile de Fier I (1166 MW) |
| CH | Le Chatelard (112 MW) | Chatelard Vallorcine (260 MW) |
| RO | Iberdrola Sacele Wind Farm (226 MW) | Targusor Zephir Wind Farm (179 MW) |
| IT | Nove (154 MW) | San Floriano (180 MW) |
| NO | Lang Sima (580 MW) | Sy Sima (720 MW) |
| DE | Leuna (303 MW) | Leuna Refinery (254 MW) |
| ES | Campo De Gibraltar (780 MW) | Bahia De Algeciras (821 MW) |
| SE | Hojum (170 MW) | Olidan (103 MW) |
| CH | Fionnay Mauvoisin (140 MW) | Fionnay Dixence (306 MW) |
| ES | Envitero Solar Farm (225 MW) | Emocion Solar Farm (149 MW) |
| ES | El Robledo Solar Farm (246 MW) | Chiprana Solar Farm (200 MW) |
| NL | Merwedekanaal (224 MW) | Lage Weide (248 MW) |
| FR | Fos Sur Mer Steel (195 MW) | Cycofos (428 MW) |
| FI | Porvoo (111 MW) | Porvoo Refinery (121 MW) |
| DE | Gud West (299 MW) | Gud Sud Wolfsburg (135 MW) |
| ES | Manzanares Solar Farm (106 MW) | Perseo Foton Solar Farm (148 MW) |
| GB | Whitelee Wind Farm (217 MW) | Whitelee Wind Farm (322 MW) |
| IT | Ferrera Erbognone Refinery (1006 MW) | Sannazzaro Refinery (260 MW) |
| ES | El Fangal (1199 MW) | Escombreras Iberdrola (816 MW) |
| AT | Linz Sud (172 MW) | Werk Linz (153 MW) |
| ES | Puerto Real Solar Farm (173 MW) | Puerto Real Solar Farm (133 MW) |
| AT | Linz Mitte (217 MW) | Werk Linz (153 MW) |
| IT | Rosignano (536 MW) | Roselectra (400 MW) |
| RO | Giurgiu Core Value Capital Solar Farm (136 MW) | Ratesti Solar Farm (153 MW) |
| IE | Microsoft Dublin Data Center (258 MW) | Grange Castle Echelon (120 MW) |
| IE | Microsoft Dublin Data Center (258 MW) | Microsoft Dublin Data Center (167 MW) |
| IE | Microsoft Dublin Data Center (258 MW) | Profile Park (100 MW) |
| ES | Naipes Solar Farm (125 MW) | Campo De Aranuelo Solar Farm (300 MW) |
| ES | Andella Wind Farm (150 MW) | Pinta Wind Farm (135 MW) |
| ES | Cerrado Cabrera Solar Farm (100 MW) | Hazas De Las Sesenta Solar Farm (100 MW) |
| RO | Palas (100 MW) | Palas (155 MW) |
| RO | Cwp Independenta Wind Farm (226 MW) | Monsson Serbotesti Wind Farm (150 MW) |
| IE | Grange Castle Echelon (120 MW) | Microsoft Dublin Data Center (167 MW) |
| IE | Microsoft Dublin Data Center (167 MW) | Profile Park (100 MW) |
| GB | Heysham B1 (1360 MW) | Heysham A1 (1250 MW) |
| EE | Eesti (770 MW) | Auvere (270 MW) |

## Lezártként kihagyott erőművek

A forrásfájl lezárási éve alapján. Ha ezek között működő erőmű van, a `plants-eu-fixes.json` `keep` művelete hozza vissza, forrással.

- **AT:** Duernrohr (802 MW, 2019); Gols Wind Farm (193 MW, 2021); Illwerke Vkw Vermuntwerk (303 MW, 2026); Mellach (246 MW, 2020); Parndorf Wind Farm (116 MW, 2023); Riedersbach (220 MW, 2016); St Andrae (192 MW, 2011); Voitsberg (330 MW, 2006); Zeltweg (137 MW, 2001).
- **BE:** Amercoeur (252 MW, 2009); Awirs (425 MW, 2013); Doel 3 (1056 MW, 2022); Farciennes (202 MW, 2010); Genk Langerlo (560 MW, 2016); Mol (255 MW, 2010); Monceau Sur Sambre (216 MW, 2006); Rodenhuize (133 MW, 2001); Rodenhuize (205 MW, 2023); Ruien (550 MW, 2013); Schelle (272 MW, 2000); Tihange 2 (1055 MW, 2023); Vilvoorde (105 MW, 2023).
- **BG:** Kozloduy 1 (440 MW, 2002); Kozloduy 2 (440 MW, 2002); Kozloduy 3 (440 MW, 2006); Kozloduy 4 (440 MW, 2006); Maritsa Iztok (690 MW, 2024); Svilosa (120 MW, 2004); Varna (1260 MW, 2015); Vidin Works (120 MW, 2024).
- **CH:** Chandoline (150 MW, 2013); Muehleberg 1 (390 MW, 2019).
- **CZ:** Detmarovice (800 MW, 2025); Vresova Tps (400 MW, 2020).
- **DE:** Afferde (119 MW, 2020); Aschaffenburg (300 MW, 2000); Bhkw Hastedt (105 MW, 2016); Biblis A (1225 MW, 2011); Biblis B (1300 MW, 2011); Brokdorf Kbr (1410 MW, 2021); Brunsbuettel (806 MW, 2011); Buschhaus (405 MW, 2020); Charlottenburg (110 MW, 2002); Charlottenburg (144 MW, 2021); Chemiepark Marl (204 MW, 2024); Chemnitz Nord (150 MW, 2024); De Arzberg Gmro (101 MW, 2003); Duisburg (247 MW, 2018); Emden Dampfturbine (433 MW, 2012); Emsland Kke (1336 MW, 2023); Ensdorf (430 MW, 2018); Farge (350 MW, 2024); Fra Nea (231 MW, 2026); Franken (412 MW, 2002); Frimmersdorf (562 MW, 2021); Gaskraftwerk Landesbergen Gasturbine (496 MW, 2013); Gasturbinenkraftwerk Thyrow (186 MW, 2016); Gersteinwerk (1388 MW, 2019); Gersteinwerk (665 MW, 2019); Grafenrheinfeld (1345 MW, 2015); Greifswald 1 (440 MW, 1990); Greifswald 2 (440 MW, 1990); Greifswald 3 (440 MW, 1990); Greifswald 4 (440 MW, 1990); Greifswald 5 (440 MW, 1989); Grohnde Kwg (1360 MW, 2021); Gt (185 MW, 2025); Gud Merkenich Rheinenergie (123 MW, 2026); Gundremmingen A (250 MW, 1977); Gundremmingen B (1344 MW, 2017); Gundremmingen C (1288 MW, 2021); Gustav Knepper (363 MW, 2014); Hafen (303 MW, 2021); Hagen Kabel (247 MW, 2025); Hastedt (119 MW, 2024); Heyden (875 MW, 2024); Ibbenburen (794 MW, 2021); Iph (419 MW, 2025); Irsching (415 MW, 2023); Isar 1 (912 MW, 2011); Isar 2 Kki 2 (1410 MW, 2023); Kiel (354 MW, 2019); Klingenberg (164 MW, 2017); Koepchenwerk (132 MW, 1994); Kruemmel (1402 MW, 2011); Kwh (110 MW, 2021); Kwm (690 MW, 2024); Lausward (450 MW, 2013); Leipzig Nord (225 MW, 2021); Lingen (268 MW, 1977); Lunen Ksbg (520 MW, 2018); Mainz (300 MW, 2000); Marbach (732 MW, 2023); Mitte (181 MW, 2024); Moorburg (1600 MW, 2021); Muelheim Kaerlich (1302 MW, 1988); Neckarwestheim 1 (840 MW, 2011); Neckarwestheim 2 Gkn 2 (1310 MW, 2023); Niederaichbach 1 (106 MW, 1974); Nord (119 MW, 2024); Nord (122 MW, 2024); Oberhavel (200 MW, 2007); Obrigheim (357 MW, 2005); Offleben (325 MW, 2001); Philippsburg 1 (926 MW, 2011); Philippsburg 2 (1468 MW, 2019); Salzgitter (354 MW, 2025); Schkopau (110 MW, 2026); Schwandorf (300 MW, 2003); Solvay Rb (111 MW, 2019); Stade (672 MW, 2003); Stade Dow (163 MW, 2014); Swd Kwf (102 MW, 2025); Swm Freimann (105 MW, 2015); Swm Nord (333 MW, 2024); Thtr 300 (308 MW, 1988); Unterweser (1410 MW, 2011); Veltheim (520 MW, 2015); Voerde (2234 MW, 2017); Wachtberg (128 MW, 2022); Walheim (136 MW, 2025); Walheim (244 MW, 2025); Walsum (1095 MW, 2026); Wd Ffw (123 MW, 2026); Wehrden (110 MW, 2001); Werdohl Elverlingsen (196 MW, 2015); Werdohl Elverlingsen (530 MW, 2018); West (277 MW, 2024); Westerholt (300 MW, 2005); Westfalen (763 MW, 2021); Wilhelmshaven (1581 MW, 2021); Wilhelmshaven On (788 MW, 2021); Wilmersdorf (276 MW, 2021); Wolfsburg North (140 MW, 2021); Wolfsburg North (140 MW, 2024); Wuergassen (670 MW, 1994); Wuppertal Elberfeld (100 MW, 2019).
- **DK:** Amager (424 MW, 2020); Asnaes (1319 MW, 2020); Avedore (263 MW, 2016); Esbjerg (407 MW, 2024); Fyns (597 MW, 2024); Orsted (338 MW, 2025); Ostkraft (108 MW, 2016); Overgaard Wind Farm (191 MW, 2021); Stigsnaes (409 MW, 2012); Studstrup (760 MW, 2024).
- **ES:** Abono (916 MW, 2026); Anllares (365 MW, 2018); As Pontes (1468 MW, 2024); Bahia De Algeciras (753 MW, 2007); Ca Tresorer (460 MW, 2025); Cercs (160 MW, 2011); Compostilla (1340 MW, 2020); Compostilla Gri (141 MW, 2012); Escucha (160 MW, 2012); Jose Cabrera 1 (150 MW, 2006); La Robla Fenosa (655 MW, 2020); Lada (563 MW, 2022); Litoral De Almeria (1159 MW, 2021); Los Barrios (589 MW, 2026); Meirama (580 MW, 2020); Narcea (595 MW, 2020); Pasajes (214 MW, 2012); Puente Nuevo (324 MW, 2020); Puertollano (590 MW, 2013); Puertollano Igcc (317 MW, 2016); Santa Maria De Garona (466 MW, 2017); Teruel (1102 MW, 2020); Torrelavega (123 MW, 2020); Vandellos 1 (500 MW, 1990); Velilla Del Rio Carrion (515 MW, 2020).
- **FI:** Hanasaari (228 MW, 2023); Inkoo (1000 MW, 2014); Kemi Bioproduct Mill (353 MW, 2023); Kristiina (242 MW, 2017); Kymijarvi (138 MW, 2019); Metsa Rauma (151 MW, 2006); Naantali Chp (366 MW, 2024); Salmisaari (177 MW, 2025); Suomenoja (170 MW, 2024); Tahkoluoto (225 MW, 2017); Vaskiluotos (162 MW, 2022).
- **FR:** Albi (250 MW, 2006); Blenod (1000 MW, 2014); Bouchain (250 MW, 2015); Bugey 1 (555 MW, 1994); Chinon A 2 (230 MW, 1985); Chinon A 3 (480 MW, 1990); Chooz A (320 MW, 1991); Fessenheim 1 (920 MW, 2020); Fessenheim 2 (920 MW, 2020); Hornaing (235 MW, 2013); La Maxe (500 MW, 2015); Le Havre (1480 MW, 2021); Loire Sur Rhone (250 MW, 2005); Lucy (266 MW, 2015); Phenix (142 MW, 2010); Provence (850 MW, 2021); Saint Laurent A 1 (500 MW, 1990); Saint Laurent A 2 (530 MW, 1992); Superphenix (1242 MW, 1998); Vaires (480 MW, 2005); Vitry (540 MW, 2015).
- **GB:** Aberthaw (1725 MW, 2020); Belfast West (240 MW, 2002); Berkeley 1 (166 MW, 1989); Berkeley 2 (166 MW, 1988); Blyth (1140 MW, 2000); Bradwell 1 (146 MW, 2002); Bradwell 2 (146 MW, 2002); Cockenzie (1304 MW, 2013); Coryton (800 MW, 2026); Cottam (2184 MW, 2019); Didcot (2172 MW, 2013); Dounreay Dfr (265 MW, 1994); Drakelow (1075 MW, 2003); Drax (4206 MW, 2023); Dungeness A1 (460 MW, 2006); Dungeness B1 (1230 MW, 2021); Eggborough (2132 MW, 2018); Ferrybridge (2132 MW, 2016); Fiddler Ferry (2132 MW, 2020); Glanford Brigg (199 MW, 2020); High Marnham (1000 MW, 2003); Hinkley Point A1 (267 MW, 2000); Hinkley Point A2 (267 MW, 2000); Hinkley Point B1 (1310 MW, 2022); Hunterston A1 (346 MW, 1990); Hunterston B1 (1288 MW, 2022); Ironbridge (1086 MW, 2011); Kemsley Paper Mill (101 MW, 2024); Kilroot (566 MW, 2023); Kincardine (760 MW, 2002); Kingsnorth (2172 MW, 2012); Longannet (2456 MW, 2016); Lynemouth (456 MW, 2015); Oldbury A1 (460 MW, 2012); Ratcliffe (2172 MW, 2024); Rugeley (1094 MW, 2016); Sizewell A1 (490 MW, 2006); Tilbury (978 MW, 2013); Trawsfynydd 1 (235 MW, 1991); Trawsfynydd 2 (235 MW, 1991); Uskmouth (360 MW, 2017); West Burton (2188 MW, 2023); Winfrith Sghwr (100 MW, 1990); Wylfa 1 (530 MW, 2015); Wylfa 2 (540 MW, 2012).
- **GR:** Agios Dimitrios (1595 MW, 2026); Amyntaio (600 MW, 2020); Florina Meliti (330 MW, 2025); Kardia (1250 MW, 2021); Megalopoli (850 MW, 2024); Ptolemaida (620 MW, 2026).
- **IE:** Moneypoint (915 MW, 2025); Tarbert (620 MW, 2023).
- **IT:** Andrea Palladio (976 MW, 2023); Brindisi Nord (1280 MW, 2020); Caorso (882 MW, 1990); Enel Genova (295 MW, 2017); Enrico Fermi (270 MW, 1990); Garigliano (160 MW, 1982); La Spezia (600 MW, 2021); Latina (160 MW, 1987); Monfalcone (336 MW, 2024); Pietro Vannucci (150 MW, 2019); Ponti Sul Mincio (400 MW, 2004); Porto Marghera Enel (140 MW, 2015); San Filippo Del Mela (960 MW, 2025); Santa Barbara (250 MW, 2004); Trapani (215 MW, 2024); Vado Ligure (980 MW, 2016).
- **LT:** Ignalina 1 (1300 MW, 2004); Ignalina 2 (1300 MW, 2009); Vilnius Third Cogeneration (360 MW, 2022).
- **MD:** Kuchurgan (1400 MW, 2024).
- **NL:** Amer (1301 MW, 2024); Bergen Op Zoom Ge (111 MW, 2020); Borssele (441 MW, 2015); Hemweg (685 MW, 2019); Kubbeweg Wind Farm (108 MW, 2022); Maxima (880 MW, 2023); Nijmegen (632 MW, 2015); Rijnmond (810 MW, 2026).
- **NO:** Hundhammerfjellet Nte Wind Farm (109 MW, 2013); Nyhamna Reserve (180 MW, 2020); Ranasfoss (179 MW, 2014).
- **PL:** Adamow (600 MW, 2017); Bialystok (175 MW, 2012); Bielsko Biala Ec (166 MW, 2015); Blachownia (165 MW, 2014); Dolna Odra (1792 MW, 2026); Halemba (200 MW, 2012); Konin (165 MW, 2022); Miechowice (110 MW, 2019); Ostroleka (681 MW, 2015); Patnow (1244 MW, 2024); Siechnice (132 MW, 2025); Siechnice (179 MW, 2025); Skawina (540 MW, 2020); Stalowa Wola (250 MW, 2021); Stalowa Wola (350 MW, 2021); Szczecin (141 MW, 2008); Tychy (105 MW, 2012); Zofiowka Mine (145 MW, 2022).
- **PT:** Alto Da Coutada Wind Farm (331 MW, 2013); Beiras Wind Farm (155 MW, 2013); Malhanito Wind Farm (124 MW, 2013); Pego (682 MW, 2021); Sines (1296 MW, 2021).
- **RO:** Arad (100 MW, 2015); Brasov (130 MW, 2015); Doicesti (400 MW, 2015); Giurgiu (150 MW, 2013); Govora (200 MW, 2026); Iasi (110 MW, 2025); Isalnita (630 MW, 2026); Mintia Deva (1285 MW, 2021); Oradea (100 MW, 2016); Romag Termo (340 MW, 2019); Suceava (100 MW, 2015); Suceava Cet (100 MW, 2015).
- **SE:** Aroskraft (150 MW, 2014); Barseback 1 (615 MW, 1999); Barseback 2 (615 MW, 2005); Oskarshamn 1 (492 MW, 2017); Oskarshamn 2 (661 MW, 2016); Ringhals 1 (910 MW, 2020); Ringhals 2 (963 MW, 2019); Vartaverket (141 MW, 2020).
- **SI:** Trbovlje (125 MW, 2018).
- **SK:** Bohunice 1 (440 MW, 2006); Bohunice 2 (440 MW, 2008); Bohunice A1 (143 MW, 1977); Kosice (121 MW, 2026); Novaky (472 MW, 2023); Vojany (660 MW, 2024).
- **UA:** Burshtyn (2366 MW, 2024); Chernihiv (220 MW, 2021); Chernobyl 1 (800 MW, 1996); Chernobyl 2 (1000 MW, 1991); Chernobyl 3 (1000 MW, 2000); Chernobyl 4 (1000 MW, 1986); Darnytska (160 MW, 2024); Dobrotvir (510 MW, 2024); Kalush (200 MW, 2024); Kramatorskaya (120 MW, 2024); Kryvorizka (2643 MW, 2024); Kurakhov (1532 MW, 2024); Ladyzhyn (1800 MW, 2024); Luganskaya (1420 MW, 2024); Myronivskyi (275 MW, 2024); Prydniprovska (1795 MW, 2024); Slavyansk (880 MW, 2024); Trypilska (1225 MW, 2024); Vuglegirska (1200 MW, 2024); Zaporizhia (1250 MW, 2024); Zmiivska (2270 MW, 2024).
