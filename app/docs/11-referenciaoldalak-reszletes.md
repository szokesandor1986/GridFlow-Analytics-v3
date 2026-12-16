# Hét referenciaoldal részletes átnézése: ötletek a GridFlow-nak

Készült: 2026. december 15–16. éjszaka. Mind a hét oldal (holanap, holazenergia, holaszel, holatarolo, holaho, holadelej, holagaz) főoldalának szövegét szakaszról szakaszra átnéztem.

**Mit jelent ez a dokumentum, és mit nem.** A tartalmat letöltött (tárolt) másolatból olvastam ki; ez szerkezeti és tartalmi leltár: szakaszok, adatok, ábrák, kezelőszervek, magyarázó elemek, adatminőség-jelzés. A kinézetet és a mozgást nem ebben a körben néztem meg: azt a 08-as dokumentum rögzíti (2026. december 12., Chrome, képernyőképekkel). A mobilnézetről a szövegből semmit nem lehet megállapítani, ezért nem állítok róla. Kódot, szöveget, elrendezést, grafikát vagy animációt nem veszünk át, és az „ötlet" nem jelenti, hogy a forrás szabadon használható: az adatforrásokról a 09-es leltár dönt. A cél az AGENTS.md szerint nem másolat, hanem önálló, mérnöki mélységű elemzés.

## 1. Közös mintázatok a hét oldalon

| Mintázat | Mit csinálnak | A GridFlow-ban |
|---|---|---|
| Adattípus-címke minden blokknál | „mért", „számolt", „előrejelzés", „becsült", „közölt" | Megvan (minőségjelölők); érdemes a diagramok vonalstílusával egységesen tartani |
| „Hogyan olvasd?" doboz minden ábra alatt | rövid módszertan, küszöbök, korlátok | Részben megvan (magyarázó szövegek); egységes, lenyitható forma hiányzik |
| Frissesség-jelző | utolsó mért negyedóra, zöld/sárga pont, 4 órás elavulási szabály | Megvan (késés szétválasztva forrás és gyűjtés szerint); az elavult adat halványítása a szomszédoknál nincs |
| Felelősségkizárás | nem mérésre, elszámolásra, befektetésre | Megvan (Alapelvek, Korlátok) |
| Adatvédelem | nincs süti, nincs elemző | Megvan |
| Források licenccel | CC BY 4.0, ODbL | Megvan, de a 09-es leltár szerinti nyitott pontok (ODbL, Energy-Charts) rendezendők |
| Testvéroldalak, nyelvváltó (HU/EN/DE) | több energiahordozó, külön oldalon | Nálunk egy alkalmazás, HU és EN; a német nem cél |
| Naptár- és Atom-hírcsatorna, beágyazható kártya, fejlesztői végpontok | a legolcsóbb órák .ics-ben, Atom-hírcsatorna | Nincs; lásd a 3. részt |

## 2. Oldalanként

### holanap (napelemes termelés)
- **Szakaszok:** Most (negyedórás halmozott diagram tegnap éjféltől holnap éjfélig, az erőművek, a háztetők és az üzemi önfogyasztás külön; „terv" szaggatott vonal); Hol süt (sugárzástérkép, felhők, nap–éjszaka határ, OSM-es parkok kapacitás szerinti körrel); Ma és holnap (óránkénti színsáv: megújuló részarány; HUPX-ár rárajzolva; legolcsóbb órák, .ics); Holnap (MAVIR-előrejelzés); A robbanás (éves beépített teljesítmény); A kacsa (nyári hétköznapok maradék terhelése 2020–2026 között); A déli ár (negyedórás HUPX-ár, negatív órák, az időátlagos és a termeléssel súlyozott („capture") éves ár összevetése); A szomszédok (egy főre jutó napelemes teljesítmény, éves napelemes részarány); Hogyan lesz a fényből villamos energia (kattintható magyarázó ábra, részben élő adatból); Az én tetőm (számológép: kWp, dőlés, tájolás, éves hozam PVGIS-ből, szaldó vagy bruttó elszámolás, akkumulátor, pályázat); Napló (napi archívum, rekordok, hogyan talált a MAVIR-előrejelzés); Források.
- **Adat:** MAVIR (erőművek, előrejelzés), Energy-Charts, Open-Meteo, HUPX, Ember, OSM, Lechner. A háztetői termelés becslés, és ezt kimondják.
- **Ötlet nekünk (mind saját történeti tárból, új forrás nélkül):**
  - Többéves **kacsagörbe**: a maradék terhelés (fogyasztás mínusz nap és szél) nyári hétköznapi napi alakja évenként egymásra rajzolva, a déli „has" mélyülésével. Nálunk a maradék terhelés és az esti rámpa megvan; az évek egymásra vetítése új és olcsó. Fontos kimondani: az ENTSO-E-ben a kis háztetői termelés nem látszik, tehát a „has" a valóságosnál sekélyebb lehet.
  - **Napelemes „capture" ár**: a termeléssel súlyozott day-ahead ár és az időátlagos ár évenként. Ez a napelemes kannibalizáció mérnöki mutatója; a day-ahead ár és az ENTSO-E napelemes termelés együtt megvan. SZÁMÍTOTT jelölés, a képlet a Módszertanban.
  - **Negatív ár naptár**: nap–óra rács, ahol a negatív árú órák látszanak. A negatív órák száma megvan; a rács új nézet.
  - **Rekordok**: legnagyobb napelemes termelés, legalacsonyabb fogyasztás, legalacsonyabb ár; a tárból számolható.
  - **Előrejelzési pontosság napló**: a napi átlagos abszolút eltérés (MW) a fogyasztás-, nap- és szélelőrejelzésre. A tény–előrejelzés ábráink megvannak; a napi összesítés és a hosszú távú napló új.
- **Nem vesszük át:** a háztető-számológép és a tarifák (lakossági, nem a mi célközönségünk, és tarifaadat-karbantartást kíván); a felhőeltolódás díszítő rétege.

### holazenergia (összefoglaló oldal)
- **Szakaszok:** három belépőkártya (szél, nap, tároló); egy valós nap (2026. április 23.) négy lépésben: csak nap, nap és akkumulátor, nap és szél, külön és együtt; „hogyan számoltuk" blokkok; frissességjelző pont.
- **Tanulság:** a közös csatlakozási pont mint szűk keresztmetszet, és a nyíltan kimondott ellenpélda („külön és együtt"). Az akkumulátor „nem varázsszer" kitétel jó mérnöki hang.
- **Ötlet nekünk:** egy **„Egy valós nap" elemzés** a mi adatainkból: egy kiválasztott napon a fogyasztás, a nap és szél, az ár és a határkeresztező áramlás egyszerre, lépésenként magyarázva. Az Időgép és a napi elemzés erre már alapot ad. Hibrid üzem modellezése nem cél (feltevésekre épülne, amelyeket nem tudunk mérésekkel alátámasztani).

### holaszel (szélerőművek)
- **Szakaszok:** élő állapot (48 óra, kihasználtság a 325 MW beépítettségre, részarány a hálózati terhelésben); szélsebességtérkép 100 m-en, áramvonalakkal, 31 park gyűrű–korong jelöléssel (a park MW-ja a mért országos összeg szétosztása: becslés); régiós és parkrangsor; nyolclépéses turbinamagyarázat; tegnap–ma–holnap idővonal (mért folytonos, modell szaggatott); teljesítménygörbe (óránkénti mért termelés a modellezett szélsebességgel szemben, interkvartilis sáv, gyártói görbe, csúszka); termelési mix; havi kihasználtsági tényező szélre és napra; **Dunkelflaute hőtérképek** (óra × hónap, 2020–2025); **tartamgörbe** (2025 mind a 35 040 negyedórája sorba rendezve, és a kimondott félreértés: a kihasználtsági tényező nem „üzemidő"); 15 év beépített teljesítmény és szabályozási idővonal; a 2026-os pályázat csomópontonként; szomszédos országok szele; „Mennyi lenne, ha…" számológép; „Miért északnyugaton" (szélfolyosó, magassághatás); léptékhelyes torony–rotor összehasonlítás.
- **Ötlet nekünk:**
  - **Dunkelflaute hőtérkép** a nap és szél együttes részarányából (óra × hónap, évenként); ENTSO-E történeti tárból számolható. Mérnöki szempontból a legjobb tétel: a rendszer méretezési kérdéséhez (ellátás szél és nap nélkül) közvetlenül kapcsolódik, és kapcsolható a forgó tömeg és az SNSP szakaszhoz. A kimondott korlát: a kis napelemes termelés hiányzik az adatból.
  - **Termelési tartamgörbe** szélre és napra (a bevezetett terhelési tartamgörbe testvére), és a kihasználtsági tényező ≠ üzemidő magyarázat.
  - **Teljesítménygörbe a flottára**: óránkénti ENTSO-E széltermelés a beépített teljesítményre vetítve, a szélsebességgel szemben (Open-Meteo 100 m); a mi „Időjárás és energia" szakaszunk sávmediánokkal már hasonlót csinál; a hiányzó rész a gyártói görbe összevetése, amihez típusadat kell, tehát nem vesszük át.
  - **Határokon átnyúló szélösszevetés** (szomszédok mért széltermelése): ENTSO-E-ből adott, ha a zónák jelentenek.
- **Nem vesszük át:** a „mennyi lenne, ha" turbinaszám- és magasságszámoló (becslésre épülő, nehezen ellenőrizhető), a parkonkénti MW-becslés (az országos összeg szétosztása nem mérés), a szabályozási idővonal és a pályázati eredmények (jogi és politikai tartalom, nem a mi területünk).

### holatarolo (akkumulátoros tárolók)
- **Szakaszok:** a legutóbbi teljes nap (kisütés felül, töltés alul, a napelemes termelés a háttérben); mennyit számítanak (az esti csúcs kisütése a fogyasztás százalékában, a déli töltés a napelemes termelés százalékában); 30 napos átlagprofil az ár rárajzolásával és „körbefordulási hatásfok" (kb. 86 %); nap–negyedóra hőtérkép; magyarázó, animált ábra egy 5 MW / 10 MWh-s referenciatárolóról (transzformátor, inverter, konténer, LFP-cella, áramerősségek feszültségszintenként); napi arbitrázs-lejátszás (töltöttség, egyenleg); teljesítmény–energia rács; havi aktivitás és becsült bevétel; rekordok; a nevesített projektek térképe (MWh buborék, MW belső korong); életciklus-lábnyom két feltevéssel, „mi igaz az aggodalomból" és „mit hagy ki a számítás" párban; otthoni tárolók.
- **Adat:** MAVIR mért negyedórás tárolóadat (1–2 napos késéssel). Ez nálunk **nincs bekötve**; az ENTSO-E nem közöl magyar akkumulátoros töltést és kisütést, és a mi jelenlegi állásunk az, hogy nincs ellenőrzött, nyilvános és használható pillanatnyi tárolóadatunk (a térképen csak az OSM névleges teljesítménye). A MAVIR-adat használati feltételeit a 09-es leltár nem tartalmazza.
- **Ötlet nekünk:**
  - Ha a MAVIR-adat feltételei engedik: **tükrözött töltés–kisütés diagram** és a „mennyit számít a tároló az esti csúcsban" mutató. Előbb a feltételeket kell kideríteni (a forráslistára felveendő; döntés kell).
  - **„Mi igaz, és mit hagy ki a számítás" párosítás** a CO₂-intenzitás módszertanában: a termelés-alapú intenzitás nem tartalmazza az importot; ezt már kimondjuk, a párosított forma olvashatóbb.
  - A **teljesítmény és az energia együtt adja az időtartamot** magyarázat: a BESS-nézetünk mellé kerülhet egy MW × MWh rács, amely a mi „teljesítmény ≠ energia" alapelvünket mutatja be.

### holaho (lakossági fűtés és energiahatékonyság)
- **Szakaszok:** a két legrosszabb energetikai osztály aránya településenként (KSH 2022-es népszámlálás, tanúsítványok, JustReno-modell); hőveszteség-számoló egy modellházra; településtérkép; fűtési idény (fokosnap); PM2.5 (állampolgári szenzorok, CAMS); jövedelem és fatüzelés; négy ház éves költsége; 2011–2022 változás; Eurostat-összevetés; EPBD- és NÉT-idővonal; források.
- **Ítélet:** tematikailag **kívül esik** a villamosenergia-rendszeren. A GridFlow Analytics célja a magyar villamosenergia-rendszer mérnöki elemzése; fűtési, tüzelőanyag- és szegénységi témát nem veszünk fel.
- **Ami átvehető mintának:** a „modellezett vs. megszámlált" különbség kimondása minden ábrán; a fokosnap mint egyszerű, jól definiált hőmérsékleti mutató. A villamosenergia-fogyasztás és a hőmérséklet kapcsolata (a mi Aszály és talaj / Időjárás szakaszunk sávmediánjai) fokosnappal is bemutatható, ha igény van rá.

### holadelej (villamosenergia-rendszer és Paks)
- **Szakaszok:** frekvencia a fejlécben; térkép (nyilak, Paks, öt csempe 30 perces változással); Mibe kerül (spot ár, óránkénti importköltség, éjféltől halmozott költség a kivitel bevételével csökkentve, napon belüli ár, hasonlatok); Mikor használj villamos energiát (kiskereskedelmi jellegű ár Ft/kWh, a legolcsóbb és legdrágább órák); eső a vízgyűjtőn (7 napos csapadék-előrejelzés a Duna vízgyűjtőjére, időzítés, nem mennyiség); **Paks közelről** (miért korlátozott: szívószivattyúk magassága és a kivezetés hőmérsékletkorlátja 500 m-rel lejjebb; élő mérők: vízállás, teljesítmény, vízhőmérséklet a 30 °C-os korláthoz képest, vízhozam; hűtővízigény teljes terhelésen és leállásnál; folyókeresztmetszet; hűtővízút; vízállás mért/előrejelzett/három nappal korábbi előrejelzés; 2026-os leállás és újraindulás idővonala; hőcsóva-diagram a Paks és Dombori közötti hőmérséklet-különbséggel); kő a Dunába (küszöb: kiépítettség, becsült vízszintemelkedés, számított „küszöb nélküli" vonal); terv és tény (24 órás MAVIR-terv és tény, negyedórák számlálója, GWh eltérés, kimondott előrejelzési hiba); honnan jön a villamos energia (24 órás halmozott diagram).
- **Ötlet nekünk:**
  - **Paks hűtővíz-fejezet valós mérésekkel**: ez a nyitott #160 tételünk. Az OVF a használatot (az `aszaly` forrásnál rögzítettek szerint) engedélyezte; a Duna vízállását, vízhőmérsékletét és vízhozamát a gyűjtés külön lépésben kell megírni. A holadelej-féle három mérő (vízállás, vízhőmérséklet a 30 °C-os korláthoz képest, vízhozam) és a hűtővízigény teljes terhelésen kiváló mérnöki tartalom. **Jogilag előbb a forrás pontos feltételét kell megerősíteni.**
  - **Importköltség-becslés**: óránkénti nettó import × magyar day-ahead ár, és az éjféltől halmozott érték. Becslés és SZÁMÍTOTT jelölés kell: a tényleges elszámolás nem ez, az árak zónaárak. A mérnöki értéke korlátozott; a hasonlatok (háztartás, kanna) nálunk szándékosan nincsenek (a „kitalált/állítgatós elemek" rendrakásakor kivettük).
  - **30 perces / 15 perces változás a KPI-kártyákon** (a 08-ban már szerepel).
  - **Terv és tény összesítő**: a napi eltérésszámláló negyedórákban és a GWh-eltérés; nálunk az előrejelzési hiba óránként látszik, az összesítő új.
- **Nem vesszük át:** a kiskereskedelmi jellegű Ft/kWh ár (becsült tarifaképletre épülne), az eső-időzítés animáció (modell, kevés mérnöki érték), a küszöb-hatásbecslés (a forrásadatot és a modellt nem tudjuk ellenőrizni).

### holagaz (földgáz)
- **Szakaszok:** a gáznap (06:00–06:00) mint zárt, ellenőrizhető rekord; térkép a fizikai áramlásokkal a valós vezetéknyomvonalon; mérleg (a tárolóba táplált gáz nem fogyasztás); tárolók (töltöttség mint „hány napra elég"); belülről (öt föld alatti tároló, kattintható); hideg (hőmérséklet–fogyasztás pontdiagram, illesztett leíró görbe, 1991–2020 éghajlati normál, hőmérő-csúszka); bányatelkek; számla (gázmérő-szimulátor); átváltás (1 MWh lépésenként: energia–számlázási energia–normál köbméter); források.
- **Ötlet nekünk:**
  - **Gáznap mint egység**: a Földgáz szakaszunk már napi, ENTSOG fizikai áramlásra és AGSI töltöttségre épül; a „gáznap" (06:00–06:00 helyi idő) kimondása és a zárt nap jelzése pontosít.
  - **„Hány napra elég" mutató** a tárolók töltöttségéből és a napi kitermelésből: számított, és csak az AGSI + ENTSOG adatból; a fogyasztásra nem épülhet (a belföldi gázfogyasztást nem mérjük).
  - **Egységváltás magyarázat**: egy kiemelt példa (MWh → m³ → energia a számlán). A pontos magyar elszámolási szabályok (FGSZ) egyelőre nincsenek a forrásaink között; csak akkor, ha a forrás ellenőrzött.
  - **Villamos analóg**: a hőmérséklet–fogyasztás pontdiagram és a csúszkás „mi lenne, ha" a villamos fogyasztásra (ENTSO-E napi fogyasztás és az Open-Meteo/OVF hőmérséklet); a 08-ban 5. helyen áll.
- **Nem vesszük át:** a bányatelek-térkép (SZTFH, nem a villamosenergia-rendszerhez tartozik), a mérőszimulátor.

## 3. Összesített javaslat

Három szempont dönt: (1) van-e hozzá már gyűjtött, rendezett adatunk; (2) mérnöki értéke van-e; (3) nem igényel-e új jogi döntést.

| Sorrend | Tétel | Forrás | Új forrás/jog? | Munka |
|---|---|---|---|---|
| 1 | **Dunkelflaute hőtérkép** (nap + szél részaránya, óra × hónap) | ENTSO-E történeti tár | nem | közepes |
| 2 | **Többéves kacsagörbe** (maradék terhelés, nyári hétköznap) | ENTSO-E történeti tár | nem | kicsi |
| 3 | **Napelemes „capture" ár** és **negatív ár naptár** | day-ahead ár + ENTSO-E nap | nem | közepes |
| 4 | **Tartamgörbe nap- és széltermelésre** | ENTSO-E történeti tár | nem | kicsi |
| 5 | **Rekordok** és **előrejelzési pontosság napló** | tár, előrejelzés | nem | kicsi |
| 6 | **Egységes „Hogyan olvasd?" doboz** minden ábra alatt | meglévő szövegek | nem | kicsi |
| 7 | **Paks hűtővíz-fejezet** (vízállás, vízhőmérséklet, vízhozam) | OVF (engedély szerint) | **igen: feltétel megerősítése, új gyűjtő** | nagy |
| 8 | **Tükrözött tárolódiagram** | MAVIR | **igen: feltétel és gyűjtés** | nagy |
| 9 | **Importköltség-becslés** | ENTSO-E + ár | nem | kicsi (de kevés érték) |

A 08-as dokumentum hat elemes sorrendjéből a gyorsgombok, a 15 perces változás és a mért/számított jelölés egységesítése továbbra is érvényes és olcsó; a szélmező-réteg és a hőmérséklet–fogyasztás nézet a fenti 1–5 után jön.

## 4. Amit szándékosan nem teszünk
- Nem vesszük át a „Hol a …?" sablont, a nagybetűs, dőlt hangsúlyos címeket, a neon-sötét témát és az éjszakai tájképes fejlécet (a 08 szerint).
- Nem vezetünk be lakossági számológépet, tarifa- vagy pályázati tartalmat, és nem foglalkozunk fűtéssel.
- Nem becsülünk park- vagy blokkszintű teljesítményt országos összegből, és nem találunk ki adatot: ahol nincs közölt érték, „nincs adat" áll, nem nulla.
- Hasonlatokat (háztartás, kanna) nem használunk; a mérnöki közönségnek pontos mértékegység kell: teljesítmény W-ban, energia Wh-ban.

## 5. Nyitott kérdések (a tulajdonos döntése)
1. A MAVIR nyilvános adatainak (tároló, előrejelzés) újrafelhasználási feltételei: engedélyezik-e a megjelenítést, és milyen forrásjelöléssel?
2. A Paks hűtővíz-fejezet indulhat-e a meglévő OVF-engedély alapján (írásos engedély szövege a 09-ben).
3. Az 1–5. tételekből induljon-e egy első csomag (javaslat: 1 és 2, mert új forrás nélkül, kicsi–közepes munka).
