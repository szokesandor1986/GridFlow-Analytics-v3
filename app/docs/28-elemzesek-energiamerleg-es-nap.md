# 28. Elemzések: „Energiamérleg és nap" (03. csomag, második lépés)

**Cél.** Két kérdés egy oldalon: *honnan jön és hová megy a magyar villamos energia egy 12 hónapos időszakban*, és *hogyan függ össze a naperőművi termelés a negatív árú órák számával*.

**Hol van.** `adatelemzesek/energiamerleg-es-nap.html` (előállítja: `scripts/build_adatelemzesek.py`; a böngészőben futó rész: `scripts/adatelemzesek_merleg.js`), előnézeti kártyája az `elemzesek.html` hubon (negatív árú órák havonta). A Sankey-rajzolót a Rendszerkép is használó `assets/gfsankey.js` adja; a `mount(host, m, o)` új, nem kötelező `o` paramétere (egység, tizedesek, feliratok) és a `m.txt` (csomópont-feliratok) teszi kétnyelvűvé és GWh-ssá. A Sankey CSS-e a `rendszerkep.html`-ből a `assets/gf.css`-be költözött.

**Energiamérleg (Sankey, GWh).** Források: a nyolc jelentett termelési csoport és a határonkénti nettó import; felhasználás: a hazai fogyasztás és a határonkénti nettó export. A „mérlegkülönbség" a fogyasztás − termelés − nettó import számított értéke; nem mért veszteség.

**Mikor számít egy hónap a mérlegbe.** Mind a nyolc termelési csoport, a fogyasztás, mind a hét határ nettó áramlása és az országos nettó import megvan, és a mérleg a fogyasztás 10 %-ánál jobban nem tér el. Az oldal az utolsó 12 egymást követő, ilyen hónapot mutatja; ha ez nem a legutóbbi 12 lezárt hónap, megjegyzés szól róla. Ha nincs ilyen időszak, a mérleg helyén érthető üzenet áll (a szórásdiagram megmarad). Hiányzó adat nem nulla.

**Miért kell ez a szűrő (adatminőségi lelet).** A `history.json` 2024 második fele és 2026 hónapjaiban az országos nettó import hamis volt: 2024-ben csak 4 határ szerepelt, 2026-ban az SK határ egyik iránya hiányzott (ENTSO-E 599-es hiba), és a hiányzó irányt a számítás nullának vette. A javítás a `history.py`-ban: a határ csak mindkét irányú adattal, az `imp_gwh` csak mind a hét határral készül, a mentés (`snapshot`) érvényteleníti a régi részösszegeket, a hibás lekérdezés előtti jó adat (carry-over) csak a `border_ok` jelölésű rekordról öröklődik. Az oldal a javítástól függetlenül is kiszűri az ilyen hónapokat. A javított adat a következő „Hosszú távú adatok" futás után kerül az adatágba.

**Szórásdiagram.** Havi jelentett napelemes termelés (GWh) és a negatív day-ahead árú órák száma, 2020-tól (ahol mindkettő ismert); a legutóbbi év pontjai kiemelve, a három legtöbb negatív órás hónap felirattal. A Pearson-korreláció együttmozgás, nem okozat. A jelentett napelemes termelés nem tartalmazza a háztartási méretű rendszereket.

**Ismert korlátok.** 2020 termelési adata (`gen`) 2026-12-23-án tűnt el (a pre-#44 kódú, időkerettel lefutó futás üreset írt, az év lezártnak jelölve maradt); a `history.year_holes` ezt már felismeri és újra letölti az ilyen évet; az előnézeti kártya összefoglaló mondata dinamikus számot tartalmaz, ezért (a többi előnézethez hasonlóan) csak magyarul jelenik meg. A telefonos Sankey (440 px alatt) 2026-12-24 óta nagyobb betűvel, kétsoros felirattal és kitöltött szalagokkal rajzolódik; 390 px-en kb. 14, 320 px-en kb. 11 px a betű.

**Tesztek.** `tests/test_history.py` (`test_border_import_needs_both_directions_and_all_borders`), `tests/test_pages.py` (`test_adatelemzesek`, `test_elemzesek_page`, `test_merleg_hianyos_hatar`), `tests/test_gfsankey.js` változatlanul zöld; a demóadat (`tests/make_demo.py`) mostantól mind a hét határral készül.
