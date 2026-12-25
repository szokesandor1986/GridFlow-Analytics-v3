# 15. Szakaszfejléc-ábrák: a Rendszerkép képi nyelve az egész oldalon

Állapot: **piszkozat, a #9 PR-ban** (`development/v3-claude-rendszerkep`). A tulajdonos jelezte, hogy a cél az **egész oldal arculata** volt, nem csak az első szakasz alatti ábra, és hogy a korábbi ábráról hiányzott a transzformátor. Ez a dokumentum az ezt követő módosítást írja le.

## 1. Mi változott

- **Hét új szakaszfejléc-ábra** (`assets/gfhero.js`, `assets/gfhero.css`, globális `GFHero`). Mindegyik a szakasz címe alá kerül, ugyanabban a képi nyelvben, mint a Rendszerkép: cső = áramlás, vastagság = √MW, nyílhegy + előjel = irány, vékony szaggatott = nincs adat, mozgás csak szemléltet.
  | Szakasz | Ábra | Adat |
  |---|---|---|
  | Erőművek | 8 technológiai érem, MW, kihasználtság a beépítetthez képest, gyűjtősín, alállomás | `demo-engineer.json` (termelés, beépített) |
  | Piac | Magyarország csomópont + 7 szomszéd: zónaár, különbség a HU-hoz, fizikai nettó áramlás | `demo-data.json` (áraz), `GFSystem` |
  | Elemzések | 24 órás maradékterhelés-görbe (fogyasztás − nap − szél), mélypont, csúcs, negatív árú órák | `demo-engineer.json`, árak |
  | Adattár | forrás → fájl (kora, DEMO) → mely szakaszok használják; 7 fájl | a fájlok időbélyege |
  | Időjárás | 3 pár: szél 120 m → szélerőmű MW, besugárzás → napelem MW, hőmérséklet → fogyasztás | `demo-weather.json` |
  | Gáz | tároló töltöttsége, kitermelés/besajtolás, hazai vezetékrendszer be/ki, gázerőművek MW | `demo-gas.json` |
  | Módszertan | az 5 adatminőségi osztály vonalstílusa → „szám az oldalon”; példa: „1234 MW” példának jelölve | `GFQ` |
- **Transzformátor visszakerült** a Rendszerkép ábrába (két átfedő kör, „alállomás”, „120 kV és alatta / mérés nem közölt”), széles és keskeny elrendezésben is. Csak jelkép, mögötte nincs mért transzformátoradat. Ugyanez a jelkép az Erőművek fejlécén is szerepel.
- **Hálózat szakasz:** nem kapott fejléc-ábrát, mert már tartalmazza a régi „A rendszer összetevői” ábrát a transzformátorral. Ha a tulajdonos itt is egységes fejlécet szeretne, az külön döntés.
- **Szöveges megfelelő:** minden ábra `aria-label`-t, olvasási kulcsot és nyitható adattáblát („Adattábla és szöveges megfelelő”) kap; a számot a szöveg is hordozza, nem csak a szín vagy a vastagság.
- **Mozgás:** csak `prefers-reduced-motion: no-preference` mellett, a GFMotion kapcsoló leállítja, képernyőn kívül pihen (a 45 s utáni leállás 2026-12-25-én, tulajdonosi kérésre megszűnt).
- **Nyelv:** HU/EN, a nyelvváltás újrarajzol; EN-ben nincs magyar ékezetes szó.

## 2. Hibák, amiket a tesztelés talált

- A Gáz ábra keskeny elrendezéséből hiányzott a besajtolás csöve (csak szöveg volt) → pótolva, a közölt 0 GWh/nap „zero” állapotú, vékony cső.
- Az Elemzések órafeliratai a 23/25 órás napon ismétlődhettek → `GFHero.hourLabels`: csak az ismétlődő falióra kap UTC-eltolást.
- `tests/browser_gridflow.py`: a Hálózat modul lusta betöltésű (a képernyő közelébe érve tölt). Az új fejlécek megnyúlt oldalán 320 px-en a teszt a modul betöltése előtt várt, ezért a teszt most a látogatóhoz hasonlóan a modulhoz görget (`scroll_into_view_if_needed`). **Ez szándékos tesztmódosítás**, a viselkedés a felhasználó számára nem változott.
- Korábbi ábrafejlesztésben javítva: átfedő feliratok (erőművek, piac keskeny sorai, időjárás), levágott szöveg (adattár), a kiviteli (export) cső vastagsága (`GFSystem.strokeWidth` negatívra 0-t ad, ezért |nettó| kell), a módszertani példaszám nem látszhat valós adatnak.

## 3. Tesztnapló (demo adaton)

| Teszt | Eredmény |
|---|---|
| `node tests/test_gfhero.js` | 63 ellenőrzés OK (zónaár négy negyedórából, hiányzó ≠ 0, kihasználtság, maradékterhelés, kacsagörbe-tények, 23/25 órás nap, fájlkor, gáz, időjárás, HU/EN ékezetmentesség, adat nélküli ábrák). Mutációs próba: ha a hiányzó ár vagy a hiányzó szél 0-vá válna, a teszt elbukik |
| `bash scripts/run_tests.sh` | kilépési kód 0 (a gfhero bekötve) |
| `tests/browser_gfhero.py` | OK: 1440/390/320 × sötét/világos, 1440 mozgás nélkül, GitHub Pages útvonal. Ellenőrzi: mind a 7 ábra, nincs oldal- és ábra-túlcsordulás, legkisebb betű ≥ 11 px, kontraszt ≥ 4,5:1 (HU és EN), HU→EN→HU, adattábla, hiányzó ≠ nulla (Ukrajna), zero és gap csőállapot, transzformátor-jelkép, mozgás be/ki és a GFMotion kapcsoló, konzol |
| `tests/browser_gfrendszer.py`, `browser_gridflow.py`, `browser_gfblock.py`, `browser_gfiso.py`, `browser_gfsolarday.py` | OK |
| `tests/lang_audit.py` (EN, 1440/390/320) | 395 találat mindhárom szélességen, megegyezik a módosítás előtti alapvonallal; a fejlécekből 0; a 404-es konzolüzenetek (5) a commitolt állapotban is megvannak |

## 4. Korlátok (őszintén)

- **Valós adattal nem futott**, csak a demo (szintetikus) adattal. Valós módban a gáz- és időjárásfájl hiánya esetén az ábra „nincs adat”-ot mutat, ezt szintetikusan teszteltük.
- A képernyőképek Playwright-Chromiumból vannak, a tulajdonos saját Chrome-jában még nem néztük meg.
- **Mobilon hosszabb az oldal:** a hét fejléc kb. 5600 px-et ad hozzá 390 px-en. A kulcsszöveg és a címkék rövidíthetők, ha a tulajdonos kéri.
- A kihasználtság nem rendelkezésre állás; az időjárás–termelés párok nem okozatiságot jelentenek; a gázerőművek gázfelhasználása nincs mérve; a Módszertan példaszáma nem adat.
- A fejléc-ábrák nem váltják ki a szakaszok meglévő tartalmát, azok változatlanok.

## 5. A Gáz ábra átalakítása (2026-12-25, tulajdonosi kérésre)

- Fent egy teljes év az Eurostat éves gázmérlegéből (`nrg_cb_gas`, a `gazmerleg.json` `annual` blokkja, `eurostat_gas.py`):
  nettó behozatal, hazai termelés, tároló, és minden fogyasztó; a szalag vastagsága a mennyiség. Az „egyéb” és a
  „statisztikai eltérés” számított maradék. A hiányzó tétel nem nulla.
- Az erőműveknél a gázfelhasználás a fő szám; a mostani villamos teljesítmény és a legutóbbi havi adat mellette.
- Alatta a legfrissebb napi tároló- és határponti adat. Az éves és a napi rész két külön időszak, ezt a felirat jelzi.
- Ha nincs éves adat, a korábbi ábra jelenik meg.
- Minden fejléc-ábra menthető: képként (PNG) vagy animált SVG-ként, címmel, adatdátumokkal és forrással (`GFHero.exportSvg`).
- A tározó a föld alatti tároló sematikus, nem méretarányos metszete (kútfejek, kompresszorállomás, rétegek, záróréteg, porózus kőzet): a gázréteg a közölt töltöttséget követi. A gázcsövek sárga acélvezetékként jelennek meg; közölt 0 áramlásnál nincs futó jelzés, hiányzó adatnál szaggatott vonal. A határpontoknál csak lezárt gáznap látszik (`GF.closedGasDays`).
