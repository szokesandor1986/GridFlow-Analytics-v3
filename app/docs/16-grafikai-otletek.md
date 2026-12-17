# 16 – Grafikai ötletek a referenciaoldalakról (2026-12-16/17)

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
ezt a v2 `outlook.py` készítené, ami még nincs a v2 `main` ágán.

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
