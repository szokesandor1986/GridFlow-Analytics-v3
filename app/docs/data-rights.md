# Adatjogosultságok / Data reuse rights — 2026-12-31

Ez a fejlesztési csomag különválasztja a **lefedettséget** és az **újrafelhasználási jogot**. Nem kapcsol be új adatgyűjtést, nem töröl archívumot, nem módosítja az éles rendszert vagy a data ágat, és nem jelenti azt, hogy az eddig közzétett állományok ellenőrzése megtörtént.

## Források és hatály

* [ENTSO-E Transparency Platform feltételek](https://transparencyplatform.zendesk.com/hc/en-us/articles/40921911218961-Legal-Terms-and-Conditions), [szabadon felhasználható tételek listája](https://transparencyplatform.zendesk.com/hc/en-us/article_attachments/40921869379729), a nyilvántartás alapja a 2023-10-18-i lista. Nem minden nyilvánosan megtekinthető adat tartozik ide. Kizárás: Moldova, Türkiye; Ukrajna és BritNed meghatározott tételei; IFA, Nemo Link. A pontos tétel és szolgáltató azonosítása szükséges.
* [Fingrid legal terms](https://www.fingrid.fi/en/legal-terms/) és [Open Data](https://data.fingrid.fi/en/about): a közvetlen Fingrid Open Data adatsorok újrafelhasználhatók [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) szerint, az egyes adatlap és az aktuális feltételek ellenőrzésével. Forrás, konkrét adatlap, licenc, módosítások jelzése, eredeti megjegyzések megőrzése. Nem ruházható át automatikusan a TP-n át kapott másolatokra. A 260 csak az északi szinkronterületre vonatkozó referenciaként szerepel, nem Finnország saját forgó tömegeként.
* Nord Pool és EPEX SPOT: árak, külön tisztázandó területi, felhasználási és továbbadási jogok. HUPX és JAO külön feltételei ellenőrzendők. Visszaigazolás, kézbesítés vagy ügyiratszám **nem** engedély. A nyilvános fájlban nincs privát levelezés vagy személyes adat.
* Az explicit jogosultságok listája szándékosan üres: csak pontos forrás, szolgáltató, zóna, adatkategória, adatsor/határ, időbeli hatály, művelet és ellenőrzött licenc alapján bővíthető; az audit bizalmas igazolása nem kerül a nyilvános repóba.

## Állapot és használat

`app/docs/data-rights.json`: 61 ország/zóna, 29 kategória, hét konkrét Fingrid adatlap; kapcsolattartói jelölések csak tájékoztatók. Több ország/zóna ugyanahhoz az adatgazdához tartozhat. A listázott státusz **feltételes**, a review/pending/excluded nem engedély. A border cella nem állítja, hogy minden összekötő engedélyezett. 

Az UI a `python app/scripts/data_rights.py --export` paranccsal előállított nyilvános kötött állományt olvassa. Nincsen új hálózati adatgyűjtés. `--check` az export egyezését ellenőrzi. Az eredetigazolást kezelő program kizárólag helyi ellenőrző, nem hitelesíti magát a bemeneti állítást. Ismeretlen vagy hiányzó jogoknál tiltó eredmény.

Példa audit (nem éles kapu, nem töröl és nem közöl):
`python app/scripts/data_rights.py --bundle /path/to/release --manifest /private/lineage.json`

A manifest `artifacts` objektumában relatív fájlnévhez tartozik `sha256`, `derived` (bool), `inputs` lista. Input: `source`, `zone`, `category`, `provider` (kanonikus nagybetűs azonosító), `provider_verified`, `evidence_ref`, szükség szerint `dataset_id`, `series`, `other_zone`, `list_item`, `api_conditions_verified`; közzétételnél `attribution: {source, material_url, license_url, changes, notices_preserved}`. A manifest és bizonyíték jóváhagyott, nem nyilvános helyen tartandó. A fájlnévminták nem teljes adatleltár; a hiányzó vagy nem ismert fájlokra külön ellenőrzést kell végezni. A SHA-256 csak a fájl azonosságát, nem eredetét igazolja. A forrás és változások megjelölését a közzétett felületen és letöltésben is ténylegesen ellenőrizni kell.

## Következő, közzététel előtti kötelező munka

1. A teljes jelenlegi éles és demo adatleltár, JSON/CSV, historikus, diagramok és számított értékek visszavezetése a tényleges forrásra, zónára, időszakra és szolgáltatóra. Minden származtatott adatsor valamennyi bemenete vizsgálandó.
2. Meglévő nyilvános repó/data ág, nyers fájlok, archívum, korábbi verziók, CDN és letöltések ellenőrzése. Egy UI elrejtése nem akadályozza a közvetlen hozzáférést. A megőrzéshez vagy publikálás felfüggesztéséhez külön döntés kell; a jelen csomag nem ír át és nem töröl.
3. Licencenként jóváhagyott, helyes forrásmegjelölés minden diagramon, elemzésben, CSV-ben és letölthető fájlban, továbbá az adatgazdák válaszai szerinti szűkítés.
4. Adatgyűjtés és release workflow valódi, fail-closed kapuja teljes lefedettségű és hiteles manifesttel; pilot és regressziós ellenőrzés; az adatvédelmet, hozzáférést és jogokat a projektgazda és szükség szerint jogi szakember hagyja jóvá. Csak ezután engedhető éles adatközlés. 
