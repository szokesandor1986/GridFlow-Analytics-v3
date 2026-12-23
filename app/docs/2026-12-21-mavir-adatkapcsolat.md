# MAVIR-adatkapcsolat: magyar VER, rendszerstabilitás (2026-12-21)

## Döntés és cél
Tulajdonosi irány: Magyarország az elsődleges, összehasonlításként Continental Europe / ENTSO-E. Dánia nem elsődleges ország. A feladat a PV- és szélerőművi integráció, a szabályozhatóság és a forgó rendszer tehetetlenségének tárgyilagos bemutatása, nem a technológiák minősítése. A MAVIR-adatkapcsolat első lépése engedélyfüggő és offline; nincs letöltő, rendszeres adatgyűjtés vagy éles integráció.

Kiindulás: main, `f72162dc176d69cf07ad1d46d2ce709005f6bece`. Az előkészítés független a dán referencia-PR-től. A meglévő ENTSO-E historikus adatok, `balancing.py`, tehetetlenség-számítás, gyűjtők és UI érintetlenek.

## Ellenőrzött források és jogi státusz
- [MAVIR jogi nyilatkozat](https://mavir.hu/web/mavir/jogi-nyilatkozat): a közölt információk jogszabályi keretek közötti használata és tájékoztatási célú idézése lehetséges. Ez nem igazolja önmagában a rendszeres automatikus lekérést, a tartós nyilvános történeti adattárat vagy az összes adat változatlan újraközlését. Nem azonosítottunk egyértelmű nyíltadat-licencet vagy automatikus hozzáférési szerződést ezekhez az adatsorokhoz.
- [Aktuális VER adatok](https://www.mavir.hu/web/mavir/aktualis-ver-adatok): ipari PV, SCTE PV, HMKE PV, teljes becsült PV-termelés, mért hálózati kitáplálás, tárolói energiaáram és eltérő termelési összetétel-közlések, szabályozási adatok. A 2026. október 1. előtti és utáni szabályozási közlések elkülönítendők; MARI/PICASSO után nem feltételezhető automatikusan változatlan jelentés.
- [VER összes PV becsült ténytermelés](https://www.mavir.hu/web/mavir/pv-szumma-becsult-teny-termeles)
- [VER összes PV mért hálózati kitáplálás](https://www.mavir.hu/web/mavir/pv-szumma-mert-halozati-kitaplalas)
- [HMKE PV-termelés](https://www.mavir.hu/web/mavir/hmke-pv-termeles)
- [(EU) 2023/2413, RED III, 20a. cikk](https://eur-lex.europa.eu/eli/dir/2023/2413/oj): meghatározott megújulóenergia-információk hozzáférhetősége; nem általános újraközlési licenc.

Ellenőrzés napja: 2026-12-21. Engedély állapota: `permission_pending`. Nyers exportot nem kértünk le; a valódi fájlformátum, oszlopok, időbélyeg-jelentés, intervallum, mérési határ, licenc és hozzáférési gyakoriság nem igazolt. A MAVIR állásfoglalása szükséges a tervezett felhasználáshoz. Nem jogi szakvélemény.

## Mit építettünk és miért?
- `mavir_source.py`: öt PV-forrás azonosítása és egy szűk offline CSV-feldolgozó prototípus. A CSV-ben szereplő oszlopokat, intervallumot, időzónát, kezdő/záró időbélyeget, elválasztót, tizedesjelet és MW/MWh jelentést explicit meg kell adni. Ez GridFlow belső bemeneti szerződés, nem egy ellenőrzött MAVIR-exportformátum.
- Legfeljebb 72 órás, teljes UTC intervallumrács; hiányzó adat null, tényleges nulla 0. Duplikáció, hibás periódus, nemvéges szám, szabálytalan időbélyeg és feloldatlan DST-hiba nem fogadható el. A MWh→MW konverzió csak deklarált intervallumenergiára vonatkozik. A PV-prototípus negatív értéket elutasít; ha a forrás előjeles nettó áramlást közöl, e szerződést külön kell felülvizsgálni.
- A becsült teljes termelés és mért kitáplálás csak azonos UTC-intervallumon, páronként hasonlítható össze. Különbségük nem bizonyított önfogyasztás vagy veszteség; a mérési határ és becslési módszer ellenőrzése előtt nincs mérlegszámítás.
- Minden eredmény `publish_allowed=False`, `source_contract_verified=False`, `eligible_for_inertia=False`. Nincs hálózati függőség, fájlírás, ütemezés, publikáció, historikus import, vagy bypass-opció. A tartalékokhoz csak rezsimhatár-jelölő van; nincs tartalékimport.
- `tests/test_mavir_source.py`: 7 szintetikus teszteset, helyben `python -I tests/test_mavir_source.py` 7/7 OK; `py_compile` OK. A manifesthez hozzáadva. A teljes repository CI külön ellenőrzendő.

## Következő munkacsomag (Codex / Claude Code)
1. Tulajdonos tisztázza írásban MAVIR-ral a felhasználás feltételeit és az elfogadott elérési módot. Külön nyers adat és származtatott mutató publikálása, forrásjelölés, kvóta, tárolás.
2. Csak ezt követően, jóváhagyott hozzáféréssel, kis (legfeljebb 72 órás) HU mintán ellenőrizd a tényleges exportot: fájlformátum, egység, időzóna, DST, időszak eleje/vége, felülírt becslések, mérési határ, natív felbontás. Ne fejlessz ki találgatáson alapuló URL/API-paramétereket.
3. Ellenőrizd az ENTSO-E HU adatokkal összehasonlítható metszetet és lefedettséget. Ne add össze automatikusan az ipari/SCTE/HMKE és teljes PV sorokat. Ne keverd a termelést az inverterkapcsolt termeléssel vagy a nettó kitáplálással.
4. Szabályozáshoz: ajánlott, lekötött, rendelkezésre álló és aktivált MW külön fogalom. A MARI/PICASSO előtti és utáni forrássémákat külön vizsgáld. A meglévő ENTSO-E `balancing.py` megtartandó.
5. HU-nézet a rendszerstabilitási rész végén: becsült PV vs kitáplálás, nettó terhelés/rámparáta, meglévő becsült szinkron kinetikus energia és külön szabályozási adatok. Az inverteres termelési részarány nem maga a rendszertehetetlenség; a szélgépek mechanikai forgórészének hálózati kapcsolása és inverteres vezérlése számít. A magyar termelési mixből nem következik önálló magyar frekvenciaválasz a CE szinkronterületen. A fizikai tehetetlenség (GWs) és szabályozási tartalék (MW) külön tengely és külön jelölés. Saját grafikonok, HU/EN; hiányzó adatok láthatók. Indikatív becslést nem jelölünk mérésnek.
6. Egyelőre nincs main merge, éles publikálás, adatág-írás, tömeges historikus letöltés. A további adatgyűjtési és publikációs döntést dokumentálni kell.

## Javasolt levél a MAVIR-nak (nem elküldött)
Címzett: info@mavir.hu (a MAVIR honlapján megadott elérhetőség)
Tárgy: Nyilvános VER-adatok felhasználása – GridFlow Analytics

Tisztelt MAVIR ZRt.!

A GridFlow Analytics (https://szokesandor1986.github.io/GridFlow-Analytics-v3/) független villamosenergia-rendszeri szakmai és ismeretterjesztő projekt. A magyar villamosenergia-rendszer és az európai szinkronterület működését saját diagramokon, forrásmegjelöléssel, tárgyilagosan szeretném bemutatni.

Elsősorban az aktuális VER-adatok közül az ipari, SCTE és HMKE PV-termelés, a teljes becsült PV-ténytermelés, a mért hálózati kitáplálás, a terhelés, valamint a szabályozási tartalékok és aktiválások adatsorait szeretném feldolgozni. Kérem tájékoztatásukat arról, hogy engedélyezett-e:
- az adatok rendszeres, automatizált, kíméletes lekérése (jóváhagyott végpont, natív felbontás, lekérési gyakoriság és kvóta);
- történeti tárolása és saját számításokhoz felhasználása;
- az adatsorok és/vagy származtatott eredményeik nyilvános megjelenítése saját grafikonokon, továbbá – ha megengedett – a nyilvános GitHub-adattárban;
- milyen licenc, forrásmegjelölési mód vagy egyéb korlátozás vonatkozik erre.

Ha a nyers adatok nyilvános tárolása nem lehetséges, kérem jelezzék, hogy saját származtatott mutatók és vizualizációk közölhetők-e, és milyen hozzáférési módot javasolnak. Nem kívánom a MAVIR kész grafikonjait, arculati elemeit újraközölni. Kérem szíves írásos tájékoztatásukat vagy az illetékes kapcsolattartó megjelölését.

Köszönettel:
Szőke Sándor
GridFlow Analytics

## Frissítés (2026-12-23): engedély és az export tényleges módja
- **Engedély.** A tulajdonos közlése szerint a MAVIR sablonválaszban engedélyezte az adatok publikálását forrásmegjelöléssel (más oldalak is használják), és hasonlóan a MEKH stb. adatokra. A tulajdonos utasítása: a MAVIR-adatot használni kell; ha a MAVIR-nak kifogása van, jelezni fog. A levél szövege és a pontos megjelölési forma még nincs a repóban; addig a megjelölés: „Forrás: MAVIR Zrt. (mavir.hu), tájékoztató jellegű adatok". Az eredeti ellenőrzési státusz (`permission_pending`) a kódban ennek rögzítéséig marad; az oldalon az adatok tájékoztató jellegét a MAVIR is kiírja („Felhívjuk figyelmét, hogy az adatok tájékoztató jellegűek.").
- **Hogyan érhető el az adat (ellenőrizve a böngészőben).** A „VER összes PV – Becsült tény termelés" oldal egy beágyazott interaktív grafikon (iframe), négy sorral: VER összes PV, ipari naperőművek nettó kereskedelmi, HMKE PV, SCTE ipari PV (MW). Van „Export" menü: kezdő és vég időpont, időfelbontás (alapértelmezés 15 perc, vagy óra), fájlformátum XLSX vagy XLS. Dokumentált nyilvános API vagy közvetlen fájl-URL nincs; az oldalt a WebFetch a robots-szabály miatt nem olvassa, a munkakörnyezet shelljéből a mavir.hu nem érhető el.
- **Mi hiányzik még.** Egy valódi exportfájl (legfeljebb 72 óra, XLSX), mert az időzóna (helyi idő vagy UTC), az intervallum eleje/vége, az oszlopnevek és a mértékegység csak ebből igazolható. Automatikus lekérés nem épült: az interaktív oldal kaparása nem a MAVIR által megadott hozzáférési mód.
