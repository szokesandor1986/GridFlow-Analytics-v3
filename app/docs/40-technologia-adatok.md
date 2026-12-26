# 40. Technológiai adatok és az Erőművek oldal felépítése (E13)

Ez a fájl a `technologia.html` „jellemző értékeinek” levezetése. A számok az `assets/gftech.js` `nums` mezőjében vannak; a `tests/test_gftech.js` ellenőrzi, hogy
a kiírt érték itt is szerepel, és hogy a példagép számai a végigvezetett animációk képleteivel is kijönnek. A lapon minden szám „jellemző érték”, nem mérés.

## Források

| Jel | Forrás | Mit jelent | Honnan olvastuk (2026. december 26.) |
|---|---|---|---|
| DEA | Dán Energiaügynökség és Energinet: Technology Data, a 2020-as oszlop | új, ma megépíthető egység műszaki adata | a katalógus munkafüzetei, a PyPSA/technology-data tárolóban őrzött példány |
| EIA | U.S. EIA, EIA-860 adatlap, 2025-ös adatév | az üzemelő amerikai egységek üzemeltetői önbevallása | PUDL-adatbázis (Catalyst Cooperative, CC BY 4.0), generátorszintű tábla |
| EX | az oldal végigvezetett animációjának példagépe | közölt feltevésekből számolt érték | `assets/gftour*.js` |

Az indítási időnél azért az amerikai adat szerepel, mert egységenkénti, nyilvános európai kimutatást nem találtunk. A lapon ezt a megjegyzés mondja ki.

## Levezetés technológiánként

| Technológia | Kiírt érték | Honnan |
|---|---|---|
| Atomerőmű | 505 MW bruttó | EX: 1485 MW hőteljesítmény × 34 % |
| | 34 % bruttó hatásfok | EX: a példagép feltevése (VVER-440) |
| | > 12 óra | EIA: hideg állapotból teljes terhelésig 96 blokkból 95 „12 óra fölött” jelölésű |
| Kombinált ciklusú gázerőmű | 100–500 MW | DEA: egy blokk jellemző mérete |
| | 59 % | DEA: nettó hatásfok névleges terhelésen (éves átlagban 56 %) |
| | 1–2,5 óra | DEA: meleg indítás 1 óra, hideg 2,5 óra. Az EIA szerint 1941 amerikai egységből 1571 indul 1–12 óra alatt, ez összhangban van vele |
| Átfolyós vízerőmű | 8,7 MW | EX: ρ·g·Q·H·η = 1000 · 9,81 · 110 m³/s · 9 m · 0,9 |
| | 90 % | EX: a turbina és a generátor együtt |
| | ≤ 10 perc | EIA: 3981 hagyományos vízerőművi gépből 2785 (70 %) ennyi idő alatt teljes terhelésű |
| Szárazföldi szélerőmű | 4,2 MW, 130 m rotor | DEA: jellemző új szárazföldi turbina |
| | 42 % | EX: a példagép teljesítménytényezője; az elméleti határ (Betz) 16/27 = 59,3 % |
| | 3 m/s | EX: indulási szélsebesség |
| Naperőmű | 40 MW | DEA: nagy, földre telepített naperőmű mérete |
| | 20,5 % | DEA: a modul hatásfoka |
| | 20 W/m² | EX: ennyi besugárzás alatt a példagép invertere nem táplál be |
| Akkumulátoros tároló | 20 MW, 41 MWh | EX: 22 konténeres példagép |
| | 91 % | DEA: lítiumion, oda-vissza, a váltakozó áramú oldalon |
| | 0,08 mp | DEA: üresjáratból teljes kisütésig |
| Alállomás | 40 MVA, 120 / 20 kV | EX: a példa-transzformátor |
| | 99,5 % | EX: 40 MVA · 0,95 = 38 MW átvitelnél 0,025 MW üresjárási és 0,15 MW terhelési veszteség |

## Melyik erőmű tartozik a rajzhoz

- A típus a `plants-eu.json` típuskódja. A rajz mindig egy típusra vonatkozik; ahol a típus tágabb a rajznál (minden atomerőmű, bármilyen reaktorral), azt a térkép alcíme kimondja.
- Magyar gázerőmű csak akkor „kombinált ciklusú”, ha a neve vagy a felsorolt gépei ezt igazolják. Ez ma Gönyű, Csepel és Kispest; a többi „egyéb gáztüzelésű”.
- Rajz nélküli típusok (tározós és szivattyús vízerőmű, tengeri szél, szén, olaj, biomassza és más): a térképen és a szűrőben megvannak, a katalógus kimondja, hogy rajzuk még nincs. Ezek az E16 csomagra várnak.

## Mennyit termel most

Az érték az ENTSO-E közölt, forrásonkénti termelése abból az órából, amelyről a legtöbb ország adott adatot (`GFEuropa.model`). Szélnél a szárazföldi és a tengeri együtt,
víznél az átfolyós és a tározós együtt, gáznál minden gáztüzelésű egység szerepel, mert az országonkénti adat ennél nem részletesebb; a lap ezt kiírja.
Amelyik ország nem közölt forrásonkénti adatot, az a „nincs friss adat” felsorolásban van, nem nullával a diagramon. Tárolóra ma nincs országonkénti gyűjtés (E05 után lehet).

## Mi hova került az Erőművek oldalon

| Korábban | Most |
|---|---|
| Magyarország térképe, erőműlista, típuskártyák | `eromuvek.html`, Magyarország erőművei, „Térkép és lista” fül |
| „Működés közben” rajz a kijelölt erőműhöz | ugyanott, „Működés közben” fül; a lista „Működési séma” gombja ide visz |
| Termelés típusonként és egységenként (lenyíló) | ugyanott, „Termelési adatok” fül |
| Kapcsolt hő- és villamosenergia-termelés | ugyanott, „Hő és villamos energia együtt” fül |
| Műszaki rajzok: sémarajz, végigvezetett sémarajz, 3D animáció | `technologia.html?t=…`, „Végigvezetve” szakasz; a régi `#engHead` és `#engHost` hivatkozás is oda visz |
| – | új: Európa erőműtérképe szűrővel és kereséssel, kameraút, technológiai katalógus |
