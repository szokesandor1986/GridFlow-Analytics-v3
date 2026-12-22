# Rendszerstabilitás – első fejlesztési csomag (2026-12-21)

Tulajdonosi kérés: tárgyilagosan és vizuálisan mutassuk be, mit jelent a változó
termelési összetétel a szinkronterület fizikai tehetetlenségére; ne minősítsük
a technológiákat. Az új kártya a már meglévő #forgotomeg fejezetben, az oldal
végén marad. Áthelyezni csak Sándor későbbi döntése alapján.

- Kiindulás: main `f72162dc176d69cf07ad1d46d2ce709005f6bece`.
- Fejlesztői ág: `development/v3-rendszerstabilitas`. Nem merge, nem telepítés.
- Nem módosított adatfájl, adatág, pipeline, v2, navigációs sorrend vagy meglévő erőművi animáció.

## Mit és miért?

1. Két dinamikusan kiválasztott óra: a közös, utolsó érvényes órával záruló
   90 napból teljes törzszóna-lefedettséggel, azonos közlő zónaszámmal,
   14 napon belül, szimmetrikus össztermelés-eltérés <=2% és a legnagyobb
   nap+szél részaránykülönbséggel (azonos különbségnél a kronológiailag első pár).
   Nincs hardkódolt példa, nincs nullával pótlás. A zónaszám azonossága nem
   garantál azonos zónaösszetételt; a termelés nem azonos a fogyasztással.
2. Négy összevethető mutató és közös skála, 1000/1500/3000 MW közös hipotetikus
   kiesés, központi becslés 0–2 s kezdeti érintője: df/dt = −(ΔP/1000)×50/(2E),
   E GWs, ΔP MW. Nem frekvenciaminimum, nem tényleges üzemzavar, nem
   dinamikus vagy hálózati üzembiztonsági előrejelzés. Az érzékenységi sáv a
   meglévő diagramokon változatlanul elérhető.
3. Technológiasemleges magyarázat: szinkrongép, GFL, GFM, szinkronkompenzátor.
   Megújuló részarány nem egyenlő összes inverteres termelés részaránya,
   H=0 modellezési feltételezés, nem technológiai ítélet. A becslés nem
   garantált alsó korlát (H/LF tipikus értékek).
4. Teljes érvényes szórásdiagram és Pearson-minta; a hozzáférhető táblázat
   mintavételezésének explicit jelzése. Pontos időablak, óraszám, demó jelzés.
5. Adatfrissesség: az utolsó érvényes óra végétől a megtekintésig eltelt napok,
   külön az archívum frissítési időpontja. A ragadós vezérlősáv statikus,
   hogy a kártya címe ne takaródjon ki ugráskor. A kiesési vezérlő a példánál
   is elérhető, azonos URL-állapottal.

## Tényleges ellenőrző minta (read-only, nem új adat)

A data ref 2026-os CE órás partíciói, blobazonosítók:
- hist/h/CE/2026/inertia.json: 0cabe0b8a037f7c989dcbe3cc9bf8e15fea6fc42
- hist/h/CE/2026/inv_gen.json: 4a297c7223a4ef185832637d7c623f0d61bbe407
- hist/h/CE/2026/ce_zones.json: 9d2888b733a9628b73a9878571676cacdb5d08d

2026-08-06 08:00 UTC – 2026-11-04 07:00 UTC, 2138/2160 érvényes óra,
r = −0.766716668 (teljes minta). Kiválasztott két óra:

| UTC | Termelés MW | Nap+szél MW | E GWs | Zónaszám | RoCoF 3000 MW Hz/s |
|---|---:|---:|---:|---:|---:|
| 2026-09-14 18:00 | 282747 | 18737 | 1568.29 | 29 | 0.047822787877 |
| 2026-09-19 10:00 | 282325 | 173002 | 635.54 | 29 | 0.118009881361 |

A különbség 0,14936% össztermelés, 6,63→61,28% nap+szél részarány.
A B/A kezdeti RoCoF arány 2,46765. A pár szemléltető szélsőpár, nem
véletlen minta és nem oksági bizonyíték. Az energia becsült, nem mért.

## Elsődleges források

- ENTSO-E, Inertia and Rate of Change of Frequency, v17, 2020-12-16,
  5.2.3.1, Table 1: https://eepublicdownloads.entsoe.eu/clean-documents/SOC%20documents/Inertia%20and%20RoCoF_v17_clean.pdf
- ENTSO-E Transparency Platform, tényleges termelés típusonként:
  https://transparency.entsoe.eu/ (16.1.B&C).
- Fingrid, Nordic kinetic energy, dataset 260, rendszerüzemeltetői becslés:
  https://data.fingrid.fi/en/datasets/260 (meglévő validációs modul).
- ENTSO-E, Grid forming capability of power park modules, 2025-10-03
  (műszaki javaslat, nem állítás hatályos jogi kötelezettségről):
  https://eepublicdownloads.entsoe.eu/clean-documents/Publications/SOC/20251104_GRID_FORMING_CAPABILITY_OF_POWER_PARK_MODULES.pdf

## Tesztek és nyitott tételek

- Node: test_gfinertia.js (új esetek, minden zöld); a valódi CE partíciók
  90 napos szeletét ugyanazzal a módosított függvénnyel futtattuk le,
  reprodukálta a fenti értékeket. Helyi korábbi demó-archívum 2160/2160 órája
  szintén adott megfelelő párt. JS szintaxis ellenőrizve.
- A meglévő browser_gridflow.py ellenőrzi a HU/EN feliratokat, két kártyát,
  teljes szóráspontszámot, közös kiesési vezérlőket és a túlcsordulást;
  screenshotokat készít. A helyi Chromium wrapper telepítve van, a bináris
  hiányzik (/opt/codex/browsers/chromium); a böngészős vizuális ellenőrzés
  CI-ben szükséges, még nincs minősítve. Csak demóadatot használ.
- CE utolsó érvényes óra 2026-11-04, a 2026-12-21-i friss archívum ellenére.
  DK_1 törzszóna partíciója ugyanakkor megállt; a többi 19 törzszóna
  2026-12-20/21-ig elérhető. NORD esetén DK_2 is elmaradt. Okot még nem
  bizonyítottunk, nem szabad hiányzó zónával számolni vagy elrejteni a hibát.
  Első következő lépés: forrás- és csatornadiagnosztika olvasással, majd
  külön jóváhagyott javítás, ha adatgyűjtő módosítás kell.
- Következő vizuális csomag: új saját sematikus ábra a fizikai rotorenergia,
  GFL/FFR, GFM és szinkronkompenzátor működéséről; összehasonlítható szabályozási
  reakciók csak egyértelműen jelölt demonstrációs modellben, tükrözve energia-
  és teljesítménykorlátokat. Új ábrák; meglévő erőművi animációkat megőrizzük.
- Csak sikeres CI és tulajdonosi vizuális elfogadás után beszéljünk áthelyezésről
  vagy main merge-ről. Az éles verziót ez a fejlesztői ág nem módosítja.


## Második csomag – 2026-12-21 (interaktív frekvenciatámogatás)

Az első csomag 50773835857-es GitHub Actions futása 18/18 sikeres jobbal lezárult
(main alap: f72162dc, PR #21 head: 96a9b4a). A tényleges artifactból
a 1440 sötét HU és 320 világos EN összehasonlítókártyát vizuálisan is megnéztük.
A mobil grafikon feliratai kicsik voltak, ezért keskeny képernyőn kisebb viewBox,
nagyobb effektív feliratméret és külön Hz felirat került mindkét új grafikonra.

### Új kártya – a Forgó tömeg szekción belül, a történeti pár után
- Négy saját kapcsolási SVG: szinkrongenerátor, GFL inverter, GFM inverter
  (tároló mint példa), szinkronkompenzátor. Nem konkrét erőmű rajzai, az
  eredeti erőművi animációk érintetlenek. A kapcsolási ábrák akkor is elérhetők,
  ha nincs érvényes sorozat. Nem azonosítják a PV/széltermelést automatikusan
  az összes inverteres termelővel, vagy az összes IBR-t GFL-lel.
- Egy közös, hipotetikus gyors támogatási válasz. Az alap a történeti pár B
  órájának becsült E-je (pár hiányában a legutóbbi érvényes óra).
  A kiesés az előző vezérlővel közös (1000/1500/3000 MW). Válasz maximuma
  0–100% (25%-os lépések), késleltetés 0,1–0,5 s, felépülés 0,5 s.
  Ez szándékosan választott demonstrációs paraméter, nem technológiára
  jellemző reakcióidő, nem valós vagy lekötött tartalék.
- Kézi 0–2 s csúszka, elindítható és megállítható 4 s lejátszás, csak ha
  a rendszer és GridFlow mozgásbeállítása engedi. Nincs automatikus mozgás.
  A lejátszás közben a két görbe markere, a pillanatnyi MW hiány/pótlás
  és a frekvencia, energia, df/dt együtt változik. A kézi állapot HU/EN váltáskor megmarad.

### Számítás (tiszta GFInertia.supportAt)
P(t) = Pmax × min(max(t−delay,0)/ramp,1).
A = max(t−delay,0), R = min(A,ramp).
I(t) = Pmax × (R²/(2×ramp) + max(A−ramp,0)) MWs.
Freki = 50 − 50 × (ΔP × t − I(t))/(2000 × E), E GWs, ΔP MW.
Beadott energia = I/3600 MWh. Maradék hiány ΔP−P(t).
Ez a kezdőpont körüli lineáris energiaegyensúly-modell, nem stabilitási
határszámítás és nem frekvenciaminimum. Nem tartalmaz terheléscsillapítást,
FCR-t, térbeli vagy feszültség-/szögdinamikát, eszközáramkorlátot és
tárolói energiakimerülést. 2 s-on túl nincs érték.

Példa az előző történeti CE B órán: E = 635,54 GWs, ΔP = 3000 MW,
feltételezett Pmax = 1500 MW, késleltetés 0,2 s, ramp 0,5 s. 2 s-nál
pótlás nélkül 49,763980 Hz, pótlással 49,855438 Hz, 1500 MW maradék hiány,
0,645833 MWh beadott energia. A kis energiamennyiség a rövid 2 s
demonstráció miatt van, nem tároló-méretezési ajánlás.

### Ellenőrzések
- 9 új egységteszt: késleltetés, integrál, ramp végpont, teljes/nulla
  pótlás, hiány és érvénytelen bemenet, számpélda. Helyben Node zöld.
- Browser regression bővítve: 4 SVG, HU/EN, teljes/nulla pótlás,
  kézi idő/reakciókésleltetés, reduced motion és asztali play/pause,
  320/390/1440 túlcsordulás, új CI screenshotok. A második csomag
  böngészős eredménye a következő PR-futásban ellenőrzendő.
- Nincs új adatforrás vagy adatági/gyűjtő módosítás; a DK1 elmaradás oka
  továbbra is nyitott. A szakasz egyelőre az oldal végén marad.


## Adatminőségi diagnosztika – 2026-12-21, csak olvasás

A data ág 2026-12-21 11:24:39 UTC manifestje (ae291b4be28b295bea90a0e89ec6bf3c452762f9)
és az órás partíciók megerősítik: CE és DK_1 utolsó érvényes E órája
2026-11-04 07:00 UTC, DK_2 ugyanakkor állt meg, NORD utolsó pontja 2026-11-02
(a többi törzszóna óránként külön ellenőrizhető). HU és DE_LU utolsó
archív pontja 2026-12-21 10:00 UTC. Az új coreFreshness a manifest
zónánkénti utolsó adatpontját listázza, ha legalább 24 órával elmaradt
vagy időpontja nem ismert. Ez nem igazol forráshibát és nem tesz érvényessé részösszeget.

Az update run 50731713553 jobja 156546921975 szerint (2026-12-21 UTC):
- 05:05:08: DK_1 utolsó 14 nap: ok 0, nincs adat 1, hiba 0, kihagyva 0, fájl 0.
- 05:06:06: DK_2 ugyanígy. Nem downstream render/aggregálási hiba: a gen_fine
  kérés nem szolgáltatott feldolgozható értéket. Collector.NO_DATA azonban
  NoMatchingDataError mellett InvalidBusinessParameterError és InvalidPSRTypeError
  esetet is egyformán nodata-ként jelöl, üres válasz esetén is. Így API-hibakód
  üzemi naplóból nem állapítható meg. Ne változtassuk a core feltételeket!
- Több zóna, például HU és DE_LU, a „Hydro Run-of-river and pondage” típust
  ismeretlenként naplózza. Az inertia.TYPES jelenleg „Hydro Run-of-river and
  poundage” kulcsot tartalmaz; compute() ezért a helyes pondage elnevezést
  az E-ből kihagyja, de a teljes közölt termelésbe beleszámolja. Az ENTSO-E
  Manual of Procedures v2r1 8. fejezete a pondage írásmódot használja:
  https://www.entsoe.eu/Documents/MC%20documents/Transparency%20Platform/MOP/00_ENTSO-E%20Manual%20of%20Procedures_V2R1.pdf
  Az ENTSO-E inertia jelentés Table 1 H=2,7 s, LF=0,61. A két alias egységesítése
  indokolt, duplikált oszlop esetén külön kezeléssel, és a collector.GROUPS
  típusmegfeleltetését is ellenőrizni kell. Az Energy storage ismeretlen
  elnevezéshez nem szabad önkényes H/LF értéket rendelni.
- A történeti CE példa becslései emiatt előzetesek: az érintett órák vagy
  torzítás nagysága a származtatott adatokból nem bizonyítható. A valós
  összehasonlítókártya külön figyelmeztetést kap; demóban nem jelenik meg.
- Következő, tulajdonossal egyeztetett adatjavítási csomag: névnormalizálás
  és offline regresszió, specifikus DK diagnosztika (nincs adat / hibás
  paraméter külön naplózva), Energinet Energi Data Service forrás szemantikai,
  klaszter-/licenc és időbontás auditja, szükség esetén célzott javított
  visszatöltés elkülönített tesztarchívumba. A nyers finom típusbontású
  termelés nincs megőrizve a származtatott archívumban, ezért nem szabad
  az órás E-ket becsléssel utólag kozmetikázni. Nincs adatági írás vagy
  gyűjtési lekérés e csomagban.
