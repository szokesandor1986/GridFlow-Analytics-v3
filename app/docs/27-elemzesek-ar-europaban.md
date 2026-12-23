# 27. Elemzések: „Árak Európában" (03. csomag, első lépés)

**Cél.** A 03. csomag elve: nem újabb diagramok tömege, hanem valódi szakmai megállapítás. Az új elemzés egy kérdésre felel: *mennyivel drágább vagy olcsóbb a villamos energia nálunk, mint a környező és a távolabbi európai zónákban?*

**Hol van.** `adatelemzesek/arak-europaban.html` (a `scripts/build_adatelemzesek.py` állítja elő; a böngészőben futó rész a `scripts/adatelemzesek_ar_eu.js`), kártyája az `elemzesek.html` hubon.

**Adat.** Csak a `history.json` lezárt hónapjai: `months[k].z[zóna] = {avg, neg, same}` és a magyar ár. Új adatgyűjtés nincs.

**Ábrák és megállapítások.**
- Rangsor (HTML-sávok, mobilon is olvasható): az utolsó 12 lezárt hónap átlagos day-ahead ára zónánként; a magyar sor külön kiemelve.
- Hőtérkép (`GFChart.heat`, eltérő előjelű skála): havi magyar felár zónánként az utolsó 24 hónapban; a legnagyobb és a legkisebb érték kerettel jelölve; a hiányzó adat üres cella, nem nulla.
- Szórásdiagram (`GFChart.scatter`): az óránkénti árak havi Pearson-korrelációjának 12 hónapos átlaga (a magyar árral) és az átlagos magyar felár; a pontok felirata a zóna kódja. (Az azonos árú órák aránya csak a szövegben szerepel: a valós adatban a szomszédos zónákra is csak 10–15 %, ezért nem alkalmas az „együttmozgás" fő mutatójának.) A `GFChart.scatter` új, opcionális `pointText` beállítást kapott (ütközéskezelő pontfelirat), és a pontok `hl`/`color` mezőjét is figyeli. Az ábra saját korrelációs együtthatót nem számol.
- Második hőtérkép: a negatív árú órák száma havonta és zónánként (24 hónap), a magyar zónával együtt, az összesített óraszám szerint rendezve.
- Szöveges megállapítások az adatból számolva, a mért/számított jelzéssel, időszakkal és az adatok állásával.

**Szabályok.** Egy zóna csak akkor szerepel, ha a 12 hónapból legalább 9-ben ismert az ára; legalább négy zóna kell az összevetéshez. A gyűjtés újabb zónáinak (DK, NO, SE, IE, UA) hiányos 2025–2026-os ára miatt ezek addig nem látszanak, amíg az adat nem pótlódik. Az átlagár nem fogyasztással súlyozott, és nem a végső fogyasztói ár. Minden szöveg HU/EN (`T(hu, en)`), nyelvváltáskor az oldal újrarajzolódik.

**Tesztek.** `tests/test_pages.py` (`test_elemzesek_page`, `test_adatelemzesek`): ábraszám, magyar sor kiemelése, pontfeliratok, hőtérkép-cellák, nincs üres állapot, nincs túlcsordulás 390 px-en, nincs JS-hiba, érthető üzenet `history.json` nélkül.

**Következő lépések a 03. csomagban.** A termelési adat (`gen`) javítása után (lásd a history-adat megőrzés PR-t) a napenergia–negatív ár szórásdiagram és az energiamérleg-áramlási (Sankey) nézet a lezárt évekre.
