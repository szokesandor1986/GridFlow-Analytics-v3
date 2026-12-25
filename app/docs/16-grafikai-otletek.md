# 16 – Grafikai ötletek a referenciaoldalakról (2026-12-16/17)

> **Érvényesség (2026-12-25):** az itt leírt nyitóoldal és menüsorrend a mostani, egyoldalas felületé (`main`). Az új oldal szerkezete: [34-europai-koncepcio.md](34-europai-koncepcio.md), 3. fejezet.

A tulajdonos kérésére végignézett oldalak: holanap.hu, holazenergia.hu, holaszel.hu, holatarolo.hu, holaho.hu, holadelej.hu, holagaz.hu.
Csak megoldási mintákat vettünk át; kód, rajz, szöveg és adat nem került át.

## Beépítve (`assets/gfpulse.js`, `assets/gfpulse.css`)

| Ötlet | Honnan | Nálunk |
|---|---|---|
| A nap egy mondatban | holazenergia | a számkártyák alatt: behozatal aránya, legnagyobb hazai forrás, az ár helye a napon belül |
| Ellátási sáv | holazenergia, holadelej | termelés csoportonként és nettó behozatal egy sávon |
| Változás az előző órához | holadelej | fogyasztás, termelés, nettó áramlás kártyáján |
| „Mikor olcsó az áram?” órarács | holanap, holadelej | a térkép alatt, ma és holnap, a 3 legolcsóbb és legdrágább órával |
| Árnaptár | holanap (negatív árak naptára) | a Piac és határok fejezetben, napi átlagárral |
| Éjszakai égbolt | holanap, holaszel | a fejléc rajzán, ha a közölt órában alig van naptermelés |

Adatszabályok: hiányzó adat nem nulla; behozatali arány csak mind a hét határ adatával; napi átlag és órarács csak teljes órákból; változás
csak pontosan egy órával korábbi, azonos lefedettségű adatból. A day-ahead ár nem lakossági tarifa, ezt a felület kiírja.

## Későbbre (adat vagy mérlegelés kell)

- Szélsebesség–termelés pontfelhő és tartóssági görbe (holaszel): a `hist/` és `wx/` tárból számolható.
- Tárolók töltése és kisütése napon belül (holatarolo): nincs hozzá saját mért adatsorunk.
- Gáztárolók: hány napra elég (holagaz): a fogyasztási átlag módszerét előbb egyeztetni kell.
- Fűtési foknap (holaho): a `weather.json` hőmérsékletéből számolható.
- Paks és a Duna vízállása (holadelej): a mostani adatforrásaink között a vízállás nem szerepel az oldalon.
- Behozatal forintértéke (holadelej): a fizikai áramlás nem kereskedelmi menetrend, ezért félrevezető lenne „fizetett összegként” mutatni.

## Elrendezés (tulajdonosi döntés, 2026-12-16)

A nyitóoldal és a menü a v2 elrendezését követi. A részletes rendszerállapot, az összetevők és a napi lefolyás a Figyelő alatti
„További elemzések” blokkban van. Az „Előretekintés és tartalékok” blokk (`assets/gfoutlook.js`) csak akkor látszik, ha van `outlook.json`;
ezt a v2 `outlook.py` készíti (vázlat-PR a v2 repóban, még nincs a v2 `main` ágán, és valós ENTSO-E hívással nem futott).

## Animált jelenet: „Egy nap mozgásban” (`assets/gfscene.js`, 2026-12-17)

A tulajdonos a referenciaoldalak animált grafikáit kérte. Megnéztük, milyen mozgásokat használnak (forgó turbinák, füst, világító ablakok,
vezetéken futó energia, napszak-lejátszás, lüktető frekvenciajel); a jelenet, a rajzok és a kód saját készítés.

- Az utolsó 24 közölt óra lejátszása; órát a csúszkával is lehet választani, a lejátszás megállítható, képernyőn kívül megáll.
- A számok a `GFSystem.model()`-ből és a `GFDay.hourlyPrice()`-ból jönnek. A forgás, a füst, a panelek fénye, az ablakok és a pontok
  sűrűsége ezekhez igazodik (nem méretarányos). A nap helye számított, a felhő díszítés. Hiányzó adatnál az elem áll.
- A „Mozgás” kapcsoló és a `prefers-reduced-motion` esetén álló kép, lejátszás nélkül.
- A fejléc frekvenciavonalán lüktető pont és végigfutó fénycsík (csak engedélyezett mozgásnál).

## Ha az ENTSO-E nem ad adatot (`scripts/fill_gaps.py`)

2026-12-17 04:22-kor az ENTSO-E időtúllépést és 527/599-es hibát adott; a v2 gyűjtő a sikeres részekből írt új `engineer.json`-t, így a
fogyasztás és a termelés eltűnt mindkét oldalról. A v3 építése azóta a teljesen hiányzó adatsorokat az előző közzétett fájlból, majd a
történeti tárból pótolja, időbélyeg szerint, és a felület kiírja, melyik óráról van szó. A v2 gyűjtőjében a hiba még megvan.

## Előretekintés és tartalékok: új grafika (2026-12-17)

A blokk korábban saját, egyszínű vonalrajzokat használt (a fel/le irány csak szaggatásban különbözött, nem volt egérfelirat, „most” jelölő, jelmagyarázat).
Átírtuk a közös diagramkönyvtárra (`GFChart`), így kapott egérfeliratot, billentyűs léptetést, kapcsolható jelmagyarázatot és táblázatnézetet.

| Ábra | Mit mutat | Miért így |
|---|---|---|
| Termékválasztó csempék (FCR, aFRR, mFRR) | az utolsó közölt óra mennyisége és ára irányonként | a három termék egy közös, nagy ábrapárt választ, nem három szűk kártyát |
| Lekötött mennyiség | tükrözött oszlop: a fel irány a nulla fölött, a le irány alatta | az irány a helyzetből is kiolvasható, nem csak a színből; a tengelyen abszolút érték, mert a negatív előjel csak a rajz eszköze |
| Átlagár | vonal irányonként | külön ábra, mert a mennyiség és az ár nem kerülhet egy tengelyre |
| Fogyasztás-előrejelzés | a közölt legkisebb és legnagyobb érték közti sáv, heti/havi/éves | a tengely nem nulláról indul (kimondva az ábra alatt), így a sáv alakja látszik |
| Másnapi termelés | vonal „most” jelölővel | |
| Rendszer egyensúlya | tükrözött negyedórás oszlop, hiányos negyedóra a feliratban (`n/maxN`) | a közöletlen negyedóra hézag, nem nulla |

Szabályok: a fel/le színpár a közös palettából való (`--c2` narancs, `--c1` kék), a `dataviz` validátoron sötét és világos felületen is megfelelt
(színtévesztéses ΔE ≥ 24, kontraszt ≥ 3:1), és szöveg + helyzet is jelöli. Szimmetrikus termék (az FCR gyakran az) egy semleges sorozat. Ha egy modul csak
a korábbi lekérésből maradt (`held` a fájlban), sárga sáv jelzi a mikori adat; ami nem érkezett, azt a blokk kiírja. A `gfchart.js` három új, elhagyható
opciót kapott (`marks`: függőleges jelölő, `yfmt`: tengelyfelirat-formátum, `noTotal`: nincs összesen sor a tükrözött oszlopnál), a meglévő ábrák nem változnak.

Ellenőrzés: `node tests/test_gfoutlook.js` (30 ellenőrzés: rács, hiány ≠ 0, helyi idő és 23/25 órás nap, „most” helye, szimmetrikus termék, egyensúly előjele, megőrzött modul),
`tests/browser_gfoutlook.py` (demó és szándékosan hiányos fájl; 1440/390/320 × sötét/világos; HU/EN; egérfelirat, billentyű, termék- és időszakváltás, túlcsordulás, oldalhiba).
Valós `outlook.json`-nal nem néztük meg: a v2 gyűjtő még nem futott éles ENTSO-E adattal.
