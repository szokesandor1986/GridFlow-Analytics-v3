# Rendszerkép: egyetlen műszaki ábra a magyar villamosenergia-rendszerről

Állapot: külön ágon (`development/v3-claude-rendszerkep`), draft PR-ként. A `main` ághoz nem nyúl, adatfájlt nem ír, a gyűjtők és a workflow-k érintetlenek.

## 1. Mit old meg

A #most oldalon eddig a „rendszerkép” egy térkép és egy KPI-sor volt: dashboard, nem ábra. Mobilon a térkép kicsi volt, a szakasz kb. 8200 px magas. Az új **Rendszerkép** egyetlen SVG-ábra, amely egy óra helyzetét mutatja:

- termelés technológiánként (8 csoport) → átviteli hálózat → fogyasztás;
- a hét határon az import és az export, a nettó érték külön csővel;
- day-ahead ár (HU), hálózati frekvencia, tárolás (a névleges adat, mert a töltés és a kisütés nem mért);
- az óra, a frissesség és az állapotjelzők (DEMO, archív óra, hiányzó adat).

A szám minden helyen a már tesztelt `GFSystem.model()`-ből jön, az ár a `GFDay.hourlyPrice()`-ból. Új adatmező, új előjel-konvenció és új adatdefiníció nincs.

## 2. Vizuális audit (referenciaoldalak)

A referenciák csak ihletet adtak. Szöveget, kódot, elrendezést, grafikát vagy animációt nem vettünk át.

Ténylegesen megnézve, élő böngészőben, 1440 px-en: **holadelej**, **holazenergia**. A többi öt oldalt (holanap, holaszel, holatarolo, holaho, holagaz) a docs/08 és docs/11 korábbi, részletes átnézése fedi. A 390 és 320 px-es élő nézet **nem készült el**: a böngészőbővítmény ablakmérete nem változtatható (a `resize_window` sikert jelzett, de az `innerWidth` 1910 maradt). A mobilról szóló megállapítások ezért a korábbi audit és a saját, Playwrightos 390/320 px-es vizsgálatunk eredményei.

| Szempont | Mit láttunk | Mit vettünk át elvként | Mit nem veszünk át |
|---|---|---|---|
| Hierarchia | holadelej: egy nagy „fő kép” (az ország kontúrja, a határokon nyilak és MW-dobozok), alatta kártyák. holazenergia: három kártya, alatta teljes képernyős napjelenet idővonallal | Egy fő kép, a kártyák csak kiegészítik | Az ország kontúrja és a térkép-metafora: nálunk az áramlás sémája a fő kép, nem a földrajz |
| Tipográfia | holadelej: monospace felület. holazenergia: nagy számok, kis címkék | Nagy szám és kis mértékegység, a mértékegység mindig a szám mellett | A monospace felület (nálunk a GridFlow betűcsaládja marad) |
| Térköz | Sűrű, kártyás | Hosszú vízszintes sávok helyett függőleges ritmus, kevés elem | A túl sűrű kártyakészlet |
| Szín | Sötét téma, fénylő akcentusok (holazenergia) | Technológiánként állandó szín, az import és az export külön szín **és** külön jel | A fénylő (glow) hatás, a színnel egyedül jelzett állapot |
| Animáció | Folyamatos mozgás, fénylő részecskék | Az áramlás irányát és nagyságát jelző szaggatott vonal | A folyamatos, megállíthatatlan mozgás, a villogás, a forgás |
| Mobil | Az idővonal és a jelenet mobilon is használható, de kis szöveggel | Egy fő kép, az idő kiválasztása külön sorban, a részletek táblázatban | A kis szöveg: nálunk legalább 11 px a tényleges betűméret |

Következtetés: a Rendszerkép *folyamatábra*, nem térkép és nem dashboard. A mozgás szemléltet, az információt a szám, az előjel és a felirat hordozza.

## 3. Hogyan olvasható az ábra

- **Cső vastagsága** a teljesítménnyel nő, de nem lineárisan (`GFSystem.strokeWidth`: legfeljebb 16 px, a MW négyzetgyökével). Mellette mindig ott a szám és a mértékegység (MW).
- **Cső iránya**: nyílhegy. Az importcső és az exportcső külön útvonal, ezért a szaggatott mozgás is a valódi irányba fut.
- **Mozgás sebessége** négy szint (nincs / < 400 MW / < 1500 MW / ≥ 1500 MW). A szint szöveggel nem szerepel, a szám igen.
- **Előjel**: fizikai nettó áramlás, **+ import (▲ be), − export (▼ ki)**. Az előjel és a nyíl mindig a feliratban is megjelenik, a szín nem az egyetlen jel.
- **Három állapot** minden csőnél: *van adat* (vastag, mozog), *0 MW közölt* (vékony, álló, „0 MW” felirat), *nincs adat* (szaggatott vékony vonal, „nincs adat” felirat). A hiányzó adat soha nem látszik nullának.
- **Ellátás-sáv** a fogyasztási blokkban: technológiánként a közölt termelés, a nettó import, és külön a nem közölt, számított maradék. Csak akkor számol maradékot, ha a nemzeti mérleg teljes (8/8 termelési csoport és 7/7 határ). Ha nem teljes, a felirat „nincs adat”. A maradék nem mért veszteség.
- **Nettó felirat**: ha nincs meg mind a hét határ, a felirat kiírja, hány határ alapján számolt (például „5/7 határ”), tehát nem ad ki hamis teljes mérleget.
- **Ár**: day-ahead óránkénti átlag, amely csak akkor számol, ha mind a négy negyedóra megvan (különben „nincs adat”). A negatív ár előjellel és szöveggel („negatív ár”) jelenik meg, a 0,00 €/MWh külön szöveggel („nulla ár”) és nem keveredik a hiányzóval.

## 4. Idő, visszajátszás, mozgás

- Az óra felirata budapesti idő szerint (`11:00–12:00`). A 25 órás napon az ismétlődő falióra UTC-eltolást kap (`02:00–03:00 (GMT+2)` és `(GMT+1)`), a 23 órás napon a hiányzó óra egyszerűen nincs.
- Kezdőállapot: a `GFSystem.pickIdx` által kiválasztott legutóbbi teljes óra. Újabb, még hiányos óra külön jelzést kap („Újabb, még hiányos óra”), az archív óra is („Archív óra (visszajátszás)”).
- Vezérlők: csúszka (legfeljebb az utolsó 48 óra), előző/következő óra, „Legutóbbi teljes óra”, „Visszajátszás” (900 ms/óra, a végén megáll, szünetelhető), „Mozgás szüneteltetése”.
- A nyelvváltás ugyanazon az órán marad, a csúszka értéke és a dátum is megmarad.
- Az óraváltás helyben frissít (a csövek nem indulnak újra, a vastagság `.7 s` alatt vált), ezért nyugodt.
- Mozgás csak a `prefers-reduced-motion: no-preference` mellett van, statikus CSS-ben, így a GFMotion kapcsoló is leállítja. 45 s tétlenség után a mozgás megáll („rest”), és megáll akkor is, ha az ábra nincs a képernyőn (IntersectionObserver). Végtelen videóhatás nincs. A visszajátszás a felhasználó kérésére diszkrét óralépés, ezért csökkentett mozgás mellett is működik.

## 5. Hozzáférhetőség és nyelv

- Az SVG `aria-label`-je a cím és a leírás; minden sornak és csomópontnak `<title>`-je van.
- A teljes szöveges megfelelő egy nyitható **adattáblában** (≥ 20 sor): technológiák, határok, ár, frekvencia, tárolás, állapot.
- Minden szöveg HU/EN (`GFI18n`), a tesztben angolul nincs magyar ékezetes szó.
- Fókusz: a vezérlők fókuszgyűrűje ≥ 2 px, a csúszka a nyílbillentyűkre lép, `aria-valuetext`-tel.
- Kontraszt: a HTML- és az SVG-szövegek legalább 4,5:1 arányúak mind a két témában, HU és EN nyelven is. A halvány SVG-feliratok színe emiatt sötétebb a téma `--muted` színénél.
- Mobil: fő kép, az átméretezett viewBox 1:1 betűmérettel (legalább 11 px), vízszintes túlcsordulás nélkül 390 és 320 px-en; a határok a kép alatt egy listában, a részletek az adattáblában.

## 6. Változáslista

Új fájlok:

- `app/assets/gfrendszer.js`: a modul (`GFRendszer`), tiszta függvények (Node-ban tesztelhetők) és az SVG-rajz.
- `app/assets/gfrendszer.css`: stílus (`rz-` előtag), a mozgás csak `no-preference` alatt.
- `app/tests/test_gfrendszer.js`: 54 ellenőrzés (Node).
- `app/tests/browser_gfrendszer.py`: böngészős teszt (Playwright).
- `app/docs/14-rendszerkep.md`: ez a fájl.

Módosított fájlok:

- `app/index.html`: a CSS és a JS betöltése.
- `app/assets/gfnow.js`: egy `<section id="rzHost">` a #most oldal tetejére (a fejléc és a frekvencia után), és a `GFRendszer.mount(...)` hívása. A korábbi KPI-sor, térkép és részletek érintetlenül lejjebb maradnak.
- `app/scripts/run_tests.sh`: `node tests/test_gfrendszer.js`.
- `.github/workflows/v3-review-tests.yml`: a böngészős mátrixba a `gfrendszer` bekerült.
- `app/tests/browser_gridflow.py`: **egy régi állítás módosult szándékosan.** Korábban azt ellenőrizte, hogy a térkép (`#nowMap`) az első 800 px-en belül van 1440 px-en. Az új fő kép a térkép fölé kerül, ezért az állítás most azt nézi, hogy a Rendszerkép kezdődik az első 800 px-en belül, és a térkép utána jön.
- `app/AGENTS.md`: a modul rövid leírása.

Érintetlen: `main`, a V2, az adatfájlok és a gyűjtők, az adatgyűjtő workflow-k, a „részleges fordítás” felirat, a titkok és a kulcsok.

## 7. Tesztnapló

Minden eredmény helyi futásból van (demo adat, `tests/serve_demo.py`), a végső kód állapotán.

| Teszt | Eredmény |
|---|---|
| `node tests/test_gfrendszer.js` | 54 ellenőrzés OK. Mutációs próba: a „hiányzó ár → 0” és a „hiányzó termelés → 0 szelet” hiba is elbukik a teszten |
| `bash scripts/run_tests.sh` (teljes offline csomag) | kilépési kód 0 |
| `tests/browser_gfrendszer.py` | OK: 1440, 390, 320 px × sötét/világos (mozgással), 1440 px sötét mozgás nélkül, és a GitHub Pages projektútvonal (`/GridFlow-Analytics-v3/`) |
| `tests/browser_gridflow.py` | OK: 1440/390/320 × sötét/világos (a módosított térképpozíció-állítással) |
| `tests/browser_gfblock.py`, `browser_gfiso.py`, `browser_gfsolarday.py` | OK |
| `tests/lang_audit.py` (EN, 1440/390/320) | 395 ékezetes jelölt mindhárom szélességen, ugyanannyi, mint a ChatGPT nyelvi PR-ja (#7) után. A Rendszerkép **0** találatot ad hozzá, nincs oldal-túlcsordulás, nincs JS-hiba |

A böngészős teszt konkrétan ezt ellenőrzi:

- **Kompozíció**: széles 1200 px-es vászon (≥ 1000 px), keskenyen a konténer szélessége; nincs oldal-túlcsordulás; a legkisebb betű ≥ 11 px.
- **Óra**: csúszka, előző/következő, „Legutóbbi teljes óra”, a visszajátszás lép és szünetel.
- **HU → EN → HU**: az óra, a dátum és a csúszka értéke változatlan; EN-ben nincs magyar ékezetes szó.
- **Mozgás**: a csöveken mozgással van animáció, csökkentett mozgásnál nincs; a szünet gomb megállítja (ezt a teszt egy valódi hibán találta meg, lásd lent).
- **Hiányzó adat ≠ nulla**: Ukrajna nem közöl a demóban, a csomópontja szaggatott, „nincs adat”, nem „0 MW”.
- **Szintetikus napok** (3 napos, 48 visszajátszott óra): minden óra felirata egyedi; az őszi (25 órás) napon mindkét eltolás előfordul; negatív ár, 0 ár és hiányzó ár külön szöveggel; hiányzó termelés „nincs adat”, a közölt 0 MW „0 MW”; a közölt 0 MW határ „zero” állapotú cső, nem hiány; a nettó export −710 MW.
- **Kontraszt, fókusz, linkek, konzol**: 4,5:1 minden mérésre, a fókuszgyűrű látszik, a #most belső `#` linkjeinek célja létezik, nincs JS-hiba és nincs hiányzó modul.

A tesztek által talált és javított hibák:

- A „Mozgás szüneteltetése” gomb eleinte nem állította meg a csöveket (CSS-specificitás). A szabály most `.rz.rz-rest .rz-pipe[data-s="on"] .rz-pr`.
- A halvány SVG-feliratok kontrasztja 4,48:1 volt, javítva.
- Korábbi, képernyőképes átnézésből: a nettó felirat átfedte a határ-jelmagyarázatot; a nettó vonal egyirányú volt (az import mozgása fordítva futott volna); szűk szélességen a technológiák nevei és a határsávok ütköztek.

## 8. Korlátok (őszintén)

- **Valós adattal nem futott.** A tesztek demo (szintetikus) és kézzel összeállított szintetikus adaton mentek. A bevezetés után valós adaton is meg kell nézni, különösen a hiányzó határokat.
- **A képernyőképek Playwright-Chromiumból vannak**, a felhasználó saját Chrome-jában az új ábrát még nem néztük meg (nincs telepítve).
- **Referenciaoldalak 390/320 px-en nem voltak élőben megnézve** (lásd 2. szakasz).
- A kontrasztmérés a szöveges elemekre vonatkozik. A csövek és a nyílhegyek nem szöveg, de az információt a szám és az előjel is hordozza, ezért nem kizárólagos jelek; a 3:1-es nem szöveges kontraszt külön nincs mérve.
- A korábbi KPI-sor és térkép a Rendszerkép alatt marad, ezért részben ismétlődik az információ. A kiváltásukról a tulajdonos dönt.
- A nemzeti mérleg maradéka számított, nem mért veszteség. A tárolás töltése/kisütése nem mért, ezért csak a névleges adat látszik.
- A „részleges fordítás” felirat marad; az eltávolítása a tulajdonos döntése.
