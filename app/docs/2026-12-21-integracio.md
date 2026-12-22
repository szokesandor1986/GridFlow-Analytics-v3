# Integrációs ág – 2026-12-21

Ág: `development/v3-integracio-2026-12-21`, alap: `main` f72162d. Nem élesített; a `main`, a Pages és az adatág változatlan.

## Tartalom (ütközés nélkül összefésülve)
- #25 + #26 (`v3-hu-szabalyozas`, c81139b): nettóterhelés-felbontás és szabályozási adatbizonyíték.
- #22 (`v3-inertia-adatminoseg`, a4a73aa): B11 (pondage/poundage) normalizálás.
- #21 (`v3-rendszerstabilitas`, 6dbbffe): frekvenciatámogatási kártya, a lezáratlan `@media` blokk javításával és `tests/test_css_braces.py` őrteszttel.
- #24 (`v3-mavir-adatkapcsolat`, 39491ec): offline MAVIR-prototípus (engedélyfüggő, nincs adatkapcsolat).

Kimaradt: #23 (dán diagnosztika és a tokent használó egyszeri workflow), `v3-source-port` (9e8e48e, külön döntés).

## Ellenőrzés
- Offline csomag: 91 tesztfájl zöld.
- #25/#26 blokkok valós HU órás archívummal (csak olvasás), 1440 px HU sötét és 390 px EN világos: nincs oldalhiba és vízszintes túlcsordulás, képernyőkép megnézve.
- A teljes böngészős csomag: a PR CI-futása.

## `balancing.py` / 12.3.E áttekintés (kód alapján, nyers XML nélkül)
- `bids()` irányonként összeadja az összes `mrid` idősort `min_count=1` mellett: ha egy termékidősor hiányzik, a részösszeg teljes értéknek látszik.
- A terméktípus (standard/specifikus, helyi/központi) a feldolgozott táblában nem marad meg.
- Az entsoe-py `_parse_aggregated_bids_timeseries` a pontokat sorrendben illeszti az időrácsra (`zip`), a `position` mezőt nem olvassa, és csak az első `Period` blokkot dolgozza fel. Ha a közlés kihagy pozíciót vagy több periódust tartalmaz, az értékek elcsúszhatnak vagy elveszhetnek.
- Hogy a magyar közlésben ez előfordul-e, csak nyers válaszon igazolható (tokenes lekérés, tulajdonosi jóváhagyással). Kód nem változott.

## Nyitott
- A GFReg alapnézete (2026. december) nem ad mediánt, mert nincs közölt aktivált adat.
- A B11 javítás a meglévő archívumot nem számolja újra.
- MAVIR-levél elküldése nincs igazolva.
