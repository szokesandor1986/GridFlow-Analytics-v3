# Átadás — tehetetlenség, B11 és DK1/DK2 adatminőség (2026-12-21)

## Kiindulás és hatáskör

- v3 önálló forrás, `main` alap: `f72162dc176d69cf07ad1d46d2ce709005f6bece`.
- Külön ág: `development/v3-inertia-adatminoseg`. A vizuális rendszerstabilitás fejlesztése (draft PR #21) külön marad. Az ellenőrzésének 50868732891 futása sikeres.
- A main, Pages, éles konfiguráció és adatág változatlan. Sem tokenes adatgyűjtés, sem tömeges historikus újralekérés nem történt.

## 1. Ellenőrzött hiba: folyami vízerőmű / PSR B11

Az ENTSO-E Manual of Procedures (8. fejezet) a `Hydro Run-of-river and pondage` nevet használja; a régi feldolgozó `Hydro Run-of-river and poundage` névre várt. Az update 50731713553 (job 156546921975) naplóiban a jelenlegi név ismeretlen típusként jelent meg. Ezzel az érintett közölt vízerőmű-termelés kimaradhatott a becsült kinetikus energiából, illetve az egyéb termeléshez kerülhetett. Az archívum tényleges eltérésének nagysága és az érintett órák száma nincs megállapítva; a régi finom típusbontású nyers válaszokat nem tároljuk.

Az új `production_types.py` közös normalizáló:
- Mindkét megnevezést ugyanarra a kanonikus B11 kategóriára képezi.
- Az azonos vagy kiegészítő időpontértékeket egyszer veszi figyelembe, nyers felbontáson, időátlagolás előtt.
- Külön kezeli a termelési és fogyasztási oszlopokat. Ha ugyanazon aggregátum két neve ugyanazon időpontban eltérő számot ad, egyik sem tekinthető hitelesnek. Az érintett UTC óra tehetetlenségi becslése és inv_gen értéke hiányzó lesz, és az érintett hidrocsoport is hiányzó a termelési összesítésben; a többi csoport megmarad. Országcsoportnál a zónák normalizálása az összegzés előtt történik.
- A meglévő ENTSO-E H/LF paramétereket nem módosítja. Példa: 1000 MW B11 termelés, H=2,7 s, LF=0,61 -> E = H·P/LF = 4,426 GWs becsült kinetikus energia. Ez nem mérés, nem a teljes szinkronterület tehetetlensége, és nem garantált alsó korlát.
- Az `Energy storage` ismeretlen marad a tehetetlenségmodellben; nem rendelünk hozzá kitalált H/LF értéket.
- Alkalmazás: inertia.py, collector.py, history.py, backfill.py. A napi, történeti, beépített teljesítmény és tehetetlenségi útvonalakon egységes a B11 kezelés.

**Meglévő archívum:** a szokásos `save_partition(replace=False)` frissítés nem törli a régi érvényesnek tárolt értéket, ha egy új válasz hiányos vagy konfliktusos. Ezt szándékosan nem változtattuk meg. Egyetlen frissítés nem igazolja a teljes korábbi archívum helyreállítását. A historikus helyreállítást külön, izolált tárban, ellenőrzött nyers adatokból kell megtervezni; az eredeti archívum változatlan.

## 2. DK1/DK2 — nem nulla, hanem adatlyuk

A 2026-12-21-én olvasott éles manifest/partíciók szerint a DK_1 és DK_2 legutóbbi tehetetlenségi órája 2026-11-04 07:00 UTC. CE ugyanekkor állt meg, NORD utolsó adatai november 2-án; HU és DE_LU december 21-ig rendelkezésre álltak. A 50731713553 frissítési futásban DK_1 és DK_2 egy-egy gen_fine lekérése: 0 ok / 1 nincs adat / 0 hiba / 0 kihagyva. Ennek pontos upstream oka a régi naplóból NEM állapítható meg. Emiatt nem szabad a dán adatokat nullának, a CE/NORD stagnálást pedig fizikai folyamatnak tekinteni.

A Batch a korábbi nodata besorolást és számlálókat megtartva megkülönbözteti: NoMatchingDataError, InvalidBusinessParameterError, InvalidPSRTypeError, empty_response, none_response. Csak biztonságos gépi kód kerül a naplóba (nyers hibaüzenet vagy URL nem). A backfill jelentése gen_fine_status, gen_fine_nodata_reason, gen_fine_valid_hours mezőket ad. A szintaktikailag sikeres, de 0 érvényes órás válasz külön üzenetet kap. Nincs automatikus forrásváltás.

## 3. Teszt

- `python -I app/tests/test_production_types.py`: 31/31 sikeres, pandas 2.2.3, Python 3.12.16; hálózat nélküli, mesterséges tesztadatok.
- `python -m compileall -q app`: a helyileg letöltött/modosított Python-fájlokra sikeres.
- `test_collector_errors.py`: 6 ellenőrzés sikeres, utána a helyi entsoe-py hiánya miatt megállt. A teljes meglévő tesztcsomag GitHub Actionsben ellenőrizendő. Nem változtatunk a meglévő tesztkövetelményeken.
- A `test_inertia.py` meglévő H/LF ellenőrzések ugyanazokat az értékeket vizsgálják a kanonikus név alatt; az új teszt mindkét névre, a különféle részleges/ütköző mintákra, országösszegzésre, archívum megőrzésére és hiányzó dán válaszokra ad regressziót. Suite regisztrálva.

## 4. Következő munkacsomag (Codex / Claude Code)

1. Ellenőrizd a PR nem telepítő tesztjeit. Először javítsd, ha valódi regresszió van. 
2. A tulajdonos jóváhagyása után, konfigurált ENTSOE_TOKEN-nel, izolált ideiglenes mappában végezz egy kicsi, friss DK_1/DK_2 lekérdezést (nem a data ágon, nem a repó hist mappájában):

   ```bash
   cd app
   TEST_ROOT="$(mktemp -d)"
   python backfill.py --root "$TEST_ROOT" --zones DK_1,DK_2 --update-days 3 --workers 1 --budget 1800
   ```

   A futási naplóban az okkódot és az érvényes órák számát ellenőrizd. Ha újra hiányzik, válaszkód és forrásoldali elérhetőség célzott diagnosztikája. Az API-token ne kerüljön a naplóba. Ez a próba az aktuális elérhetőséget ellenőrzi, nem a novemberi teljes hiányt javítja.
3. Tartalék forrásjelölt: Energinet Energi Data Service `GenerationProdTypeExchange`, termelés tüzelőanyag és dán ajánlati zóna szerint. A közzétett adatkatalógus órás, különböző felülvizsgálati állapotú adatokat ír le (Initial/Preliminary/Final), a tüzelőanyag szerinti allokáció részben becslés. Az API mintát innen nem sikerült elérni; tényleges mezők, lefedettség, revízióválasztás, mértékegység, pumpatárolás, zónák és B11-egyezés ellenőrzése nélkül NE integráld. A CC BY 4.0 feltételek szerint jelöld a forrást és az átalakítást; az adatsor jelenleg nincs bekötve.
4. Izolált helyreállítás terve: kis, engedélyezett időablak az eredeti hiány körül, majd a nyers típusbontás és a régi/új E, inv_gen, generation, lefedettség összehasonlítása. A hiányzó magzóna nem váltható nullára. CE és NORD újraszámolása csak ellenőrzött tagzóna-adatokból. Eredeti partíciók mentése, audit (mintaszám/UTC órák, változások, forrásjelölés). A régi konfliktusos órák és téves típusösszegek kezelése külön döntés; ne törölj éles adatot. Publikálás csak tulajdonosi jóváhagyással.

## Források

- ENTSO-E Manual of Procedures, 8. fejezet: https://www.entsoe.eu/Documents/MC%20documents/Transparency%20Platform/MOP/00_ENTSO-E%20Manual%20of%20Procedures_V2R1.pdf#page=20
- ENTSO-E, Inertia and RoCoF, 5.2.3.1, 1. táblázat (meglévő inertia.py módszertani hivatkozás).
- Dán katalógus: https://data.europa.eu/data/datasets/energidataservice_149_generationprodtypeexchange?locale=hu
- Energi Data Service felhasználási feltételek: https://energidataservice.dk/terms-and-conditions
- Mintavételi végpont (elérhetőség nincs igazolva): https://api.energidataservice.dk/dataset/GenerationProdTypeExchange?limit=2
- Megfigyelt frissítési futás: https://github.com/szokesandor1986/GridFlow-Analytics-v3/actions/runs/50731713553/job/156546921975
- Külön vizuális PR: https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/21
