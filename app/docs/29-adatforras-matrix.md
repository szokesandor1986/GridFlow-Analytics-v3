# 04/A – Adatforrások felkutatása és auditja: forrásmátrix

Készült: 2026. december 24. A [09-es leltár](09-adatforras-leltar.md) (2026-12-12) kiegészítése: ahol ma nem ellenőriztem
újra, azt „leltár” jelöli. **Ez tájékoztató audit, nem jogi vélemény.** Adatgyűjtő folyamatot nem módosítottam.

**Jelölés:** ✅ megengedett a megadott feltétellel · ⚠️ feltételes, korlátozott vagy bizonytalan, döntés kell ·
⛔ szerződés vagy írásos engedély nélkül nem közölhető · ❔ nem sikerült ellenőrizni.

## 1. Ami döntést vagy javítást igényel

1. **JAO** ⚠️ Az [általános feltételek](https://www.jao.eu/terms-conditions) a tartalom (a származtatott adat is) terjesztését
   csak írásos engedéllyel vagy „legitim felhasználásként” (oktatási, kutatási, belső cél) engedik, a botos gyűjtést
   pedig tiltják. Az oldal automatikusan gyűjt és megjelenít JAO-adatot a Publication Toolból (az API saját
   dokumentációját nem tudtam megnyitni, az adhat ettől eltérő szabályt). A leltár szerinti engedélykérő levélre nem jött
   válasz. Javaslat: újabb írásos kérés (contact@jao.eu), vagy a kockázat tudatos vállalása.
2. **ENTSOG – hiányos forrásjelölés.** A [TP feltételei](https://www.entsog.eu/sites/default/files/2026-11/LAG0689-26_ENTSOG%20TP%20Privacy%20%20TC%20of%20Use_final.pdf)
   (Rev. 3, 2026-11-10) a forrást a lekérés dátumával kérik: `ENTSOG TP [DD-MM-YYYY] https://transparency.entsog.eu/`. A Földgáz oldal
   kártyáinak és képexportjának forrássorában nincs dátum (a lap tetején csak az összeállítás ideje látszik). Kis javítás.
3. **Frekvencia – van tartalék út.** Az Energy-Charts API ma napközben HTTP 503-at adott, a diagram mögötti napi fájl
   (`https://www.energy-charts.info/charts/frequency/data/de/day_ÉÉÉÉ_HH_NN.json`) viszont 15:22 UTC-kor frissült. Egy
   mérőhely adata (Zinkmattenstraße; a frekvencia a szinkronterületen közös), kb. 2 MB/nap. Bekötés előtt igazolni
   kell az időlépést, az időzónát és azt, hogy egyezik-e az API sorával.
4. **ENTSO-E – az oldal fő adatai nincsenek a szabad listán** ⚠️ A day-ahead ár, a mért fogyasztás, a termelés, a
   nap- és szélelőrejelzés, a beépített kapacitás és az erőművi kiesés újraközléséhez az elsődleges adattulajdonos
   előzetes hozzájárulása kell (2. pont). Az oldal mindet megjeleníti, a történeti tárat pedig letölthetővé is teszi.
5. **MEKH, FGSZ** ⚠️ Az adat jó és részletes, de nyilvános újraközlésre nincs egyértelmű engedély. Írásos kérdés kell.

## 2. ENTSO-E: az oldal adatai a szabad listához mérve

Forrás: [List of Data available for free re-use](https://transparencyplatform.zendesk.com/hc/en-us/article_attachments/40921869379729),
utolsó módosítás 2023-10-18, mind az 5 oldal elolvasva (2026-12-24). A listán szereplő adat **CC BY 4.0** alatt szabadon
másolható, terjeszthető és átdolgozható, forrásjelöléssel és a változtatás jelzésével. A listán nem szereplőhöz az
elsődleges adattulajdonos (TSO, tőzsde) hozzájárulása kell.

| Amit az oldal gyűjt | Rendelet cikke | A listán? |
|---|---|---|
| day-ahead ár | 12.1.d | **nincs** |
| mért összes fogyasztás | 6.1.a | **nincs** |
| termelés típusonként és blokkonként | 16.1.a–c | **nincs** |
| termelési, valamint nap- és szélelőrejelzés | 14.1.c–d | **nincs** |
| beépített kapacitás (típus és egység) | 14.1.a–b | **nincs** |
| erőművi (termelőegység-) kiesés | 15.1 | **nincs** |
| éves tartaléktöbblet-előrejelzés | 8.1 | **nincs** |
| fogyasztás-előrejelzés (nap, hét, hónap, év) | 6.1.b–e | rajta (1–4. tétel) |
| fizikai határáramlás | 12.1.g | rajta (18.) |
| átviteli kapacitás (NTC) | 11.1 | rajta (8., 10.) |
| hálózati elemek kiesése | 10.1.a–b | rajta (6–7.) |
| tartalék, aktivált energia, kiegyenlítő árak | 17.1.b–f, j | rajta (22–26.) |
| eltérési ár és mennyiség, egyenleg | 17.1.g–i, 12.3.a | rajta (27–29., 31.) |
| menetrend szerinti kereskedelmi csere | 12.1.f | **bizonytalan:** a 2023-as táblázatban nem találtam, pedig a súgóoldal verziótörténete szerint 2019-ben bekerült |

Kivételek: a moldovai és a török adat egyáltalán nem tartozik a licenc alá, az ukrán adatból a 24., 26., 29., 30. és
32–35. tétel sem (a fizikai áramlás igen).

**Mit jelent ez.** A magyar fogyasztási és termelési adatnál a MAVIR az adattulajdonos; a tulajdonos közlése szerint a
MAVIR engedélyezte a publikálást, ennek írásos példányát meg kell őrizni, és tisztázni, hogy az ENTSO-E-n át vett adatra
is szól-e. Az árnál (tőzsdék) és a többi ország adatánál (azok rendszerirányítói) ilyen engedélyről nem tudunk.
Lehetőségek: engedélykérés; a listán kívüli tételeknél a nyers idősor letöltésének felfüggesztése; vagy a kockázat
tudatos vállalása. Ez tulajdonosi döntés, az oldalon semmit nem változtattam.

## 3. Mit adnak, és hogyan érhető el

| Forrás | Adat | Felbontás | Historikum | Hozzáférés | Automatizálható |
|---|---|---|---|---|---|
| **MAVIR** | PV (ipari, SCTE, HMKE, becsült összes), mért kitáplálás, terhelés, tárolás, szabályozás | 15 perc / óra | ❔ | a grafikon „Export” menüje (XLSX) | nincs dokumentált API |
| **MEKH** | villamosenergia-, földgáz-, szén-, olaj- és primerenergia-mérleg; hő, megújuló; árak | havi, féléves, éves | havi 2016– (vill. mérleg 2022–), ár 2012– | [XLSX-fájlok](https://www.mekh.hu/evkozi-adatok), [lekérdező](https://stattab.mekh.hu/) | XLSX igen; API-t nem láttam |
| **FGSZ** | kapacitás, gázminőség, nominálás, fizikai áramlás pontonként, megszakítás, karbantartás | gáznap; havi | ❔ (dátumszűrős) | [webes lekérdező](https://ipnew.rbp.eu/Fgsz.Tso.Data.Web/#main) | ❔ (API-t nem láttam) |
| **KSH** | energia- és villamosenergia-mérleg, behozatal, végső felhasználás, megújulók | éves | 1990/2000–2025 | [STADAT-táblák](https://www.ksh.hu/stadat?lang=hu&theme=ene) stabil címen | táblaletöltés |
| **HUPX** | day-ahead és napon belüli ár; REMIT-közlemények | 15 perc | ❔ | labs.hupx.hu; díjas adatcsomag; IIP (kulccsal) | szerződéssel |
| **CEEGEX** | napon belüli és másnapi gázár, index | gázóra, nap | ❔ | fizetős SFTP / olvasó API | előfizetéssel |
| **Eurostat** | energiastatisztika és árak az EU-ra | havi, féléves, éves | adatkészletenként | REST API (JSON-stat, SDMX), naponta kétszer frissül | igen |
| **ENTSO-E** | fogyasztás, termelés, ár, határáramlás, kapacitás, kiesés, kiegyenlítés | 15 perc / óra | tárunkban 2019– | REST API tokennel | igen (használjuk) |
| **ENTSOG** | gázáramlás és kapacitás határpontokon | napi | ❔ | API kulcs nélkül | igen (használjuk) |
| **GIE AGSI+ / ALSI** | gáztárolók, LNG | napi | ❔ | API kulccsal (leltár) | igen (használjuk) |
| **HungaroMet** | automata állomások: hőmérséklet, csapadék stb. | 10 perc, óra, nap, hó | ❔ (historical/recent/now mappák) | [fájlok](https://odp.met.hu/climate/observations_hungary/), API nincs | igen (fájlletöltés) |
| **OVF** | aszály- és talajnedvesség-mutatók | 3 óra | ❔ | nyilvános lekérés (leltár) | igen (használjuk) |
| **Open-Meteo** | időjárás-előrejelzés és múlt | óra | ❔ | REST API (múlt: Historical Weather API) | igen (használjuk) |
| **ERA5** | reanalízis (hőmérséklet, szél, sugárzás) | óra, 0,25° | 1940–, kb. 5 nap késés | [CDS](https://cds.climate.copernicus.eu/datasets/reanalysis-era5-single-levels) (fiók; a kulcsigényt ma nem erősítettem meg) | igen |
| **Energy-Charts** | frekvencia, beépített teljesítmény, termelés | mp – hó | ❔ | REST API; napi JSON-fájlok | igen (használjuk) |
| **JAO** | Core flow-based: CNEC RAM/Fmax, PTDF | óra | ❔ | Publication Tool | igen, de a feltételek tiltják a botot |
| **MNB** | napi középárfolyam | nap | ❔ | [SOAP-szolgáltatás](https://www.mnb.hu/arfolyamok.asmx) | igen (használjuk) |
| **Erőmű- és távhőjelentések** | éves termelés, hőértékesítés | éves | változó | PDF-jelentések; MEKH éves hőstatisztika | nem (kézi) |

## 4. Jog és érték

| Forrás | Újraközlés | Kötelező jelölés / feltétel | Új elemzés, amit lehetővé tesz |
|---|---|---|---|
| **MAVIR** | ⚠️ a [jogi nyilatkozat](https://mavir.hu/web/mavir/jogi-nyilatkozat) nem nyíltadat-licenc; a tulajdonos közlése szerint sablonválasz engedélyezte ([jegyzet](2026-12-21-mavir-adatkapcsolat.md)) | „Forrás: MAVIR Zrt.”; a válasz másolatát meg kell őrizni | HMKE-napelem szerepe, nettó terhelés, tartalékok |
| **MEKH** | ⚠️ a [jogi nyilatkozat](https://www.mekh.hu/jogi-nyilatkozat) forrásjelölést ír elő, de a nyilvános közzétételt írásos engedélyhez köti | forrás: MEKH | havi energiamérleg, gázfogyasztás, távhő, lakossági és ipari árak (04/B, 05) |
| **FGSZ** | ⚠️ újrafelhasználási engedély nincs; a [jogi tudnivalók](https://fgsz.hu/jogi-tudnivalok) csak felelősségkizárás | – | teljes hazai gázmérleg, gázminőség (04/B) |
| **KSH** | ✅ [CC BY 4.0](https://www.ksh.hu/copyright) (egyedi kérésre leválogatott adat: CC BY-NC) | „Forrás: KSH” | 1990 óta tartó trendek, importfüggőség |
| **HUPX** | ⛔ [a honlap tartalmának továbbadása írásos hozzájárulás nélkül tilos](https://hupx.hu/terms-and-conditions-use-hupx-ltds-website); a REMIT-felület saját feltételét ❔ nem néztem | szerződés | – (az árat az ENTSO-E-ből vesszük) |
| **CEEGEX** | ⛔ [írásos hozzájárulás kell](https://ceegex.hu/hu/rolunk/jogi-nyilatkozat); ingyen csak belső számításra | szerződés | gáz–áram árrés (spark spread) |
| **Eurostat** | ✅ forrásjelöléssel; nem EU/EFTA-országra és harmadik féltől származó adatra [csak nem kereskedelmi](https://ec.europa.eu/eurostat/web/main/help/copyright-notice) | forrás, adatkészlet-azonosító, lekérés dátuma | nemzetközi összehasonlítás |
| **ENTSO-E** | ✅ a listán lévő adat (CC BY 4.0); ⚠️ a listán kívüli (ár, fogyasztás, termelés stb.): 2. pont | „ENTSO-E Transparency Platform”, a változtatás jelzése | (használjuk) |
| **ENTSOG** | ✅ letöltés, tárolás, felhasználás jóhiszeműen; automatikus letöltés csak API-n, mértékkel | `ENTSOG TP [dátum] https://transparency.entsog.eu/` | minden határpont, kapacitáskihasználás |
| **ENTSOG–GIE System Capacity Map 2026** (PDF, Excel) | ❌ a honlap feltételei (4.2.) írásos hozzájárulás nélkül tiltják a közzétételt és a származtatott művet; helyben feldolgozható ([42](42-entsog-kapacitasterkep.md)) | „ENTSOG and/or its members”, a szakasz címe | európai gázhálózat-nézet kapacitásrétege |
| **OpenStreetMap az Overture Maps kiadásából** (gáztárolók, LNG-terminálok, szállítóvezetékek) | ✅ ODbL 1.0; a származtatott adatbázis is ODbL | „© OpenStreetMap-közreműködők”, hivatkozással | telephelyek a gáztérképen ([43](43-terkepek-modszertana.md)), vezetéknyomvonalak |
| **GIE** | ✅ (leltár) | „GIE AGSI/ALSI” | (használjuk) |
| **HungaroMet** | ✅ [feltételekkel](https://odp.met.hu/ODP_altalanos_felhasznalasi_feltetelek.pdf): az adat nem módosítható; átlag, összeg, grafikon jelöléssel megengedett | „Adatbázis: Meteorológiai Adattár, HungaroMet Nonprofit Zrt.” és a feldolgozás jelzése | mért sugárzás és szél a PV- és széltermelés mellé, mért fűtési foknapok |
| **OVF** | ✅ a Módszertanban rögzített feltételekkel (leltár) | OVF-jelölés, módosítás nélkül | (használjuk) |
| **Open-Meteo** | ✅ CC BY 4.0, az ingyenes API csak nem kereskedelmi célra (leltár) | link az Open-Meteóra | (használjuk) |
| **ERA5** | ✅ CC BY | C3S/ECMWF megjelölése, módosítás jelzése | sokéves átlagok, időjárás-anomáliák |
| **Energy-Charts** | ✅ [nem kereskedelmi és újságírói célra](https://energy-charts.info/llms.txt); a tőzsdei ár nem adható tovább | „Energy-Charts / Fraunhofer ISE” | frekvencia tartalék útja |
| **JAO** | ⚠️ lásd 1/1. | a forrás megjelölése | (használjuk) |
| **MNB** | ✅ [változatlan tartalommal, forrásjelöléssel](https://www.mnb.hu/a-jegybank/informaciok-a-jegybankrol/gyakorlati-tudnivalok/jogi-nyilatkozat) | forrás: MNB | forintban kifejezett árak |
| **Erőmű- és távhőjelentések** | ❔ cégenként eltér | – | kapcsolt hőtermelés (05) |

## 5. Javasolt sorrend

**Engedély nélkül indítható, kis munka:** (1) ENTSOG-forrásjelölés dátummal; (2) frekvencia tartalék útja az Energy-Charts
napi fájljából, az időbélyeg igazolása után; (3) KSH és Eurostat bekötése (a 04/B gázmérleg alapja); (4) HungaroMet mért
adatok; (5) ERA5 sokéves átlagok.

**Előbb írásos válasz kell:** MEKH, FGSZ, JAO. **Döntés kell:** az ENTSO-E listán kívüli adatai (2. pont).
**Szerződés nélkül ne:** HUPX-ár, CEEGEX.

## 6. Amit nem ellenőriztem

- Az ENTSO-E Terms of Use szövege a listán kívüli adatokra (csak a listát olvastam el); a ❔-sel jelölt
  historikum-mélységek.
- Az Energy-Charts API dokumentációja (503); a napi fájlok időlépése és időzónája.
- A HUPX IIP (REMIT) külön feltétele; a CEEGEX és HUPX díjtételei.
- A GIE, Open-Meteo, OVF feltételei ma nem lettek újra megnyitva (leltár, 2026-12-12).
- Az erőmű-üzemeltetők és távhőszolgáltatók saját felhasználási feltételei.
- A koncepcióban említett „csatolt dokumentum” hivatkozáslistája nem érkezett meg.
