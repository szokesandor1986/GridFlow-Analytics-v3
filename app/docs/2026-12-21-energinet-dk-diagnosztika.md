# Energinet / DK1–DK2 — független adatforrás és célzott diagnosztika

2026-12-21. Alap: #22 draft PR, `a4a73aa437b5022be2212438339e349ca21317f9` (B11 és gen_fine diagnosztika). Külön ág: `development/v3-energinet-diagnosztika`. A forráskód és az ellenőrző teszt elkülönül a gyűjtő/publikáló pipeline-tól. Az engedélyezett két 72 órás ENTSO-E próba nem ír az éles data ágra, nem telepít, és nem használja a normál gyűjtőfutásokat.

## Tényleges forrásellenőrzés

**Forrás: Energinet (www.energidataservice.dk), CC BY 4.0.** Átalakítás: UTC-időrácsra rendezés; 1 órás MWh értékből átlag MW; közölt hálózati termelési kategóriák összegzése csak teljes kategórialefedettségnél; külön az önfogyasztás. A forrás nem hagyta jóvá a GridFlow becsléseit.

- Dataset: [GenerationProdTypeExchange](https://www.energidataservice.dk/tso-electricity/GenerationProdTypeExchange); tényleges [API-metaadat](https://api.energidataservice.dk/meta/dataset/GenerationProdTypeExchange) 200-as válasz, 149-es azonosító; rekordvégpont [API](https://api.energidataservice.dk/dataset/GenerationProdTypeExchange). Kulcs nélkül elérhető. [Feltételek](https://www.energidataservice.dk/terms-and-conditions), [API guide](https://www.energidataservice.dk/guides/api-guides).
- A metadata 1 órás felbontást, TimeUTC kezdő időbélyeget, a termelési mezőknél MWh egységet igazolt. Version: Initial / Preliminary / Final. A tüzelőanyag-allokáció és a verziók eltérő minősége miatt nem ENTSO-E PSR-egyenértékű.
- Metaadat kifejezett caution: jelenleg pontatlan éjszakai napenergia-termelés; DataHub 3.0 módszerváltás 2026-09-01-től; az Article 16.1b&c adataival nem pontosan egyeznek az értékek. Továbbá az Energi Data Service december 4-i, december 15-én aktualizált adatminőségi híre november 18-tól fogyasztási és termelési hibákat jelez. [Hírek](https://www.energidataservice.dk/news).
- `Biogas` az ENTSO-E-ben biomasszával együtt szerepel, `HydroPower` nem PSR-típusbontás; `SolarPowerSelfCon` becsült, hálózatba be nem táplált PV-termelés, ezért nem adható hozzá a hálózati PV-hez. `GrossCon` a forrás szerint veszteséget is magában foglal. A tüzelőanyag-típus nem igazolja az adott forgórész szinkron csatolását. Nem becslünk Energinet-adatból GWs értéket.
- Korlátozott API minták: 2 friss rekord HTTP 200; két korai időablakos kérés HTTP 429; a szolgáltatónak időt hagyva a későbbi 72 órás célzott lekérés 200. Nincs automatikus 429-újrapróbálás vagy korlátkerülés.

## Valós mintavétel eredménye

UTC ablak: 2026-12-18 17:00 (beleértve) – 2026-12-21 17:00 (kizárva), 72 óra. A 150 API rekord közül 144 tartozik az ablakba (6 időszéli, a dokumentált dán időparaméterezés miatt hozzáadott puffer). Mindkét zónában 72/72 egyedi és teljes közölt kategóriaórát kaptunk, mind Initial. A lefedettség nem igazolja a pontosságot.

| Zóna | Egyedi óra | Teljes kategóriaóra | Initial | Éjszaka pozitív SolarPower (22:00–04:00 UTC, 21 minta) |
| --- | ---: | ---: | ---: | ---: |
| DK1 | 72 | 72 | 72 | 21 |
| DK2 | 72 | 72 | 72 | 0 |

DK1, 2026-12-18 22:00 UTC (23:00 dán idő): SolarPower 13,244667 MWh egy órában, 13,244667 MW átlag. Ez a szolgáltató éjszakai PV-adathibájával egyezik; nem fizikai termelésként interpretáljuk. A november 1–4-i, ENTSO-E archívummal átfedő minta HTTP 429 miatt nem lett letöltve. Az átfedésre nincs igazolt számszerű összehasonlítás. Nyers válaszok nem kerültek a repóba.

## Az engedélyezett ENTSO-E célzott próba tényleges eredménye

[50881720976 – olvasási diagnosztika](https://github.com/szokesandor1986/GridFlow-Analytics-v3/actions/runs/50881720976), [157054763778 job](https://github.com/szokesandor1986/GridFlow-Analytics-v3/actions/runs/50881720976/job/157054763778): a meglévő konfigurált titokkal mindkét zóna lekérdezése megtörtént 2026-12-18 17:00 UTC – 2026-12-21 17:00 UTC (72 óra). A workflow sikeresen befejeződött, de **ez nem jelent sikeres adatlekérést**.

| Zóna | Válasz | Ok | Érvényes órák | Energinet órák |
| --- | --- | --- | ---: | ---: |
| DK_1 | nodata | NoMatchingDataError | 0/72 | 72/72 |
| DK_2 | nodata | NoMatchingDataError | 0/72 | 72/72 |

Ez igazolja, hogy a GridFlow a vizsgált ablakban nem kapott a lekérdezéshez illő finom termelési adatot; nem igazolja az upstream hiány okát vagy a teljes november-decemberi időszak állapotát. A data ág vonatkozó 2026-os `inv_gen` és `inertia` partícióiban ugyanerre az ablakra mindkét zónában 0/72 érvényes óra van; így nincs összehasonlítható órás ENTSO-E referencia. Az Energinet forrásminőségi aggályai miatt nem történik automatikus pótlás. A kizárólag státuszt és lefedettséget tartalmazó workflow artifact elkészült.

A #22-es teljes ellenőrző futás 50876756001 közben sikeresen lezárult.

## Beépített fejlesztés, miért

- `app/energinet.py`: önálló, kulcs nélküli, korlátozott 1–72 órás lekérő; a metadata szerződés ellenőrzése (felbontás, oszlop, egység), státusz és forrásfigyelmeztetés, DK1/DK2, UTC-rács (DST), null/0 elkülönítés, duplikált óra és ismeretlen revízió elutasítása, a közölt termelési kategóriák és szél+hálózati PV külön órás idősorai. Csak új diagnosztikai JSON-ba ír, nem a hist/ tárba. A jelentés mögötti két adatforrás eltérő definícióit a mezők nevei őrzik; csak közös időpontok különbségét számítja, nem tölti fel egyik forrás hiányát sem. A JSON tartalmazza a forrás URL-t, licencet, revíziókat, figyelmeztetést, rácsot és lefedettséget. `eligible_for_entsoe_fallback=false`, `eligible_for_inertia=false` a jelentésben mindenkor. Nincs automatizált forráscsere, éles kliensoldali API-hívás vagy felületmódosítás.
- `app/dk_probe.py`: a meglévő ENTSO-E `query_generation(nett=False)` hívás pontosan a két dán zónára; max 72 óra; kizárólag konfigurált ENTSOE_TOKEN-nel; csak biztonságos kivételosztályt és lefedettséget ír. A próba nem indítja a gyűjtőket és nem ír historikus partíciót.
- `app/tests/test_energinet.py` és suite: **34/34** offline ellenőrzés helyben sikeres, a két új modul Python fordítási ellenőrzése sikeres. A teljes meglévő suite-ot az új PR CI-je ellenőrzi. A #22 B11 teljes offline suite-ja az 50876756001 futásban sikeres.
- `.github/workflows/v3-dk-probe.yml`: egyszeri, kifejezetten ennek a fejlesztői ágnak a workflow-fájl hozzáadásához kötött (nincs cron és nincs Pages/data write). Meglévő repository secretet használ; contents:read; az Actions artifact csak a biztonságos összefoglaló, az órás referencia a runner temp mappájában marad. A workflow létrehozása nem garantálja az adatforrás sikerét; a válaszstátusz külön ellenőrzendő. További futtatás csak célzott, jóváhagyott próbához.

## Futtatás Codex / Claude Code számára

A fejlesztői ág checkoutja után, az app könyvtárban; külön ideiglenes mappa, az ENTSOE_TOKEN-t a tulajdonos meglévő környezetében kell konfigurálni, **nem chatbe másolni**:

```bash
cd app
D="$(mktemp -d)"
python dk_probe.py --start 2026-12-18T17:00:00Z --end 2026-12-21T17:00:00Z --output "$D/entsoe.json"
python energinet.py --start 2026-12-18T17:00:00Z --end 2026-12-21T17:00:00Z --output "$D/energinet.json" --entsoe-probe-json "$D/entsoe.json"
python -I tests/test_energinet.py
```

A publikált ENTSO-E archívummal csak olvasható összevetés: az `--entsoe-probe-json` helyett `--reference-root /izolalt/masolat/hist`. A forrásból letöltött és külön őrzött metaadat/rekord JSON-ok offline újrafeldolgozhatók a `--metadata-json`, `--records-json` párral; a jelentés ezt offline replay-ként jelzi. Minden új output fájl: nincs felülírás. A szolgáltató kérésgyakoriságát tartsd be; 429-nél állj meg.

## Következő munkacsomag

1. A dán ENTSO-E próba tényleges állapotának ellenőrzése. Hiány esetén az új okkód megkülönbözteti a választípust; nem következtetünk automatikusan arra, hogy egy hónapja nincs termelés.
2. Energinet hibajelzésének elhárítása után egy kicsi közös időablak ellenőrzése, kategóriák/egységek/fuel allocation/önfogyasztás/energia és teljesítmény, verziórevíziók auditja. A különbség nem feltétlen hiba, definíciókülönbség is lehet.
3. Csak ezután jelenjen meg opcionális, két nyelvű „Dán termelési forrás-összehasonlítás” az Elemzések/Rendszerstabilitás végén. A forráscímke, minőségi megkülönböztetés és nevező kötelező. Tehetetlenségi helyettesítés külön jóváhagyást és igazolt módszertani egyezést igényel. Amíg ez nem áll fenn, a CE/NORD hiányzó magzónák hiányzók maradnak.

A main, Pages, éles archívum és ütemezett gyűjtők változatlanok.
