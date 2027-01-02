# ENTSOG–GIE System Capacity Map 2026: beolvasás, ellenőrzés, felhasználhatóság

Készült: 2027-01-01 (E71). A beolvasó: `scripts/import_entsog_capacity.py`, a tesztje: `tests/test_entsog_capacity.py`.

## 1. A forrás

| | |
|---|---|
| Oldal | [entsog.eu/maps](https://www.entsog.eu/maps) |
| Térkép (PDF) | [ENTSOG_GIE_SYSCAP_2026](https://www.entsog.eu/sites/default/files/2026-01/ENTSOG_GIE_SYSCAP_2026_1600x1200_FULL_016_FLAT.pdf), egy lap, 1600 × 1200 mm |
| Táblázat (Excel) | [System Capacity Map 2026 - Capacities.xlsx](https://www.entsog.eu/sites/default/files/2026-03/System%20Capacity%20Map%202026%20-%20Capacities.xlsx), SHA-256 `c89ea03d9f2d613849784400cb92fb9046b7c1f8b1d7f655f09da350919260fa` |
| Referenciaidő | 2026. január 1. |
| Mennyiség | műszaki fizikai kapacitás, GWh/nap. **Nem** áramlás, nem lekötés és nem szabad kapacitás. |

## 2. Felhasználási feltétel: nyilvánosan nem használható engedély nélkül

Az [ENTSOG honlapjának feltételei](https://www.entsog.eu/privacy-policy-and-terms-use) szerint (2027-01-01-i olvasat):

- 4.1.: a tartalom letölthető, tárolható és felhasználható;
- 4.2.: előzetes, kifejezett **írásos hozzájárulás nélkül nem** adható tovább, nem tehető közzé más weboldalon, és nem készíthető belőle származtatott mű;
- 4.4.: a forrást meg kell jelölni; 4.6.: az adat nem változtatható meg; 4.7.: automatikus kinyerés nem engedett.

A PDF szövege szerint a térkép tájékoztató jellegű, és nem kereskedelmi célú felhasználásra szánt információ. A tár nyilvános, ezért a tiltás a tárra is vonatkozik.

| Művelet | Most | Mi kell hozzá |
|---|---|---|
| Egyszeri letöltés, helyi feldolgozás, teszt | igen (a tulajdonos engedélyével) | – |
| Megjelenítés az oldalon | **nem** | az ENTSOG és a GIE írásos hozzájárulása |
| A feldolgozott adat (JSON) közzététele | **nem** | ugyanaz, külön megnevezve |
| A nyers Excel vagy PDF továbbadása | **nem** | ugyanaz; enélkül csak hivatkozás |
| Képmentés, videó a rétegről | **nem** | ugyanaz, külön megnevezve |

**Ami ebből következik:** a letöltött fájl és minden belőle készült állomány az `app/local/` könyvtárba kerül, amelyet a tár kizár. A hálózati nézet kapacitásrétege csak akkor jelenik meg, ha ez az
állomány helyben megvan; az előnézetre és az éles oldalra nem jut ki. A regressziós teszt a várt értékeknek csak az ujjlenyomatát tartalmazza.

**Más út ugyanehhez az adathoz:** az [ENTSOG Transparency Platform](https://transparency.entsog.eu/) saját feltételei a forrásjelöléssel történő felhasználást engedik ([29](29-adatforras-matrix.md)), és ott a „Firm Technical”
kapacitás pontonként, irányonként, naponta elérhető. Ehhez a gyűjtő bővítése kell, ami tulajdonosi jóváhagyásra vár.

### Kérőlevél tervezete (info@entsog.eu, másolatban a GIE)

> Subject: Permission to reuse the System Capacity Map 2026 capacities on a public website
>
> We run a public, free-to-read European energy data website. We would like to show the technical physical capacities from the ENTSOG–GIE System Capacity Map 2026 (workbook "Capacities", reference date 1 January 2026)
> as a layer of our own interactive map, unaltered and marked "Source: ENTSOG and/or its members, System Capacity Map 2026", with a link to your page and a note that the figures are indicative and non-contractual.
> Under Article 4.2 of your Terms of Use we ask for your written consent to: (1) display the values on our website; (2) publish the processed data file the page loads; (3) let readers save an image or short video of the map.
> Please tell us if other conditions apply, or if the Transparency Platform is the preferred source for this purpose.

## 3. A tábla szerkezete és a beolvasás szabályai

A fejléc a 12. sorban van; 383 sor, 15 oszlop. Négy szakasz, összesen **192** számérték. A számérték nem azonos a létesítmények számával.

| Szakasz | Sorok | Számérték |
|---|---|---|
| Határkeresztező pont | 16–271 | 140 |
| Kiegyenlítési zónán belüli pont | 273–280 | 4 |
| EU-n kívüli import | 282–317 | 17 |
| LNG-belépési pont | 319–383 | 31 |

- **Üres kapacitás: null.** Sem az előző sorból, sem az ellenirányból nem töltjük. Egyetlen ilyen irány van (267. sor). A közölt 0 nulla maradna; a táblában nincs ilyen.
- **Összevont kapacitáscella:** egy közös érték több üzemeltetőpárra (30 irány). Az érték egyszer számít, minden üzemeltetőpár megmarad; a további sorok megmondják, melyik sor értékén osztoznak. Ilyen a 375–376. és a 380–381. sor is.
- **Azonos sorszám, több pontnév:** külön pont, tizedes azonosítóval (például 58.1 és 58.2). Nyolc sorszám érintett.
- **Képlettel írt sorszám** (22 cella): az Excelben tárolt eredmény.
- **Kisebb érték szabálya (lesser rule):** csak az azonos pont azonos irányának eltérő értékeire. Az Excelben ilyen ellentmondás nincs, mert az ENTSOG már alkalmazta; a szabályt a teszt kitalált adaton ellenőrzi. Az ellenirány mindig külön érték.
- **Virtuális pont (V):** 19, külön jelölve; a térképen nem kap saját helyet. Amelyik megjegyzésében fizikai pontot nevez meg, azzal a határ összegében nem adódik össze.
- **Beolvadt pont és közös felső határ:** az Emden (NPT) beolvadt az Emden (EPT1)-be; Emden, Mazara és Gela több pontjára együttes felső határ vonatkozik. Ezt a beolvasott pont is hordozza.
- **Országkód:** a megjelenítéshez egységes (UK → GB), a nyers sorban a forrás írásmódja marad. A forrás ugyanahhoz az országhoz több zónanevet is használ; a jelentés felsorolja.

Kimenet: `gas-capacity-2026.json` (a sorok, ahogy a forrásban állnak), `gas-interconnections.json` (pontonként és irányonként), `gas-capacity-report.md` (ellenőrzési jelentés).

## 4. Összevetés a PDF-fel

A 192 értékből 189 a térképen is ugyanennyi (egy tizedesre kerekítve). Eltér vagy hiányzik: 264. sor (Uzshorod – Velké Kapušany: a PDF nagyobb értéket ír), 323. sor (Fos: a PDF nagyobb értéket ír),
293. sor (Emden NPT: a PDF-en nincs, mert beolvadt). A PDF 2025 decemberében készült, az Excel 2026 márciusi; az Excel értékét használjuk.

A PDF-en van, az Excelben nincs: a vezetékek nyomvonala és átmérőosztálya, a tárolók típusa, a kereskedelmi pontok, az országok téli és nyári mérlege. A nyomvonal a PDF-ből nem vehető át (ugyanaz a jogi korlát, és a
térkép maga is tájékoztató jellegűnek nevezi); a hálózati nézet vezetékei ezért az OpenStreetMapből jönnek.

## 5. Magyar kapcsolatok

Hat pont, tizenegy irány: Mosonmagyaróvár (47), Balassagyarmat (50), Drávaszerdahely (57), Kiskundorozsma (58, két külön pont), Csanádpalota (59), VIP Bereg (82, virtuális). A teszt mindet a tulajdonos által
az eredeti fájlból kiolvasott értékhez méri, sorszámmal együtt. VIP Bereg magyar–ukrán irányához a tábla nem ad kapacitást.
