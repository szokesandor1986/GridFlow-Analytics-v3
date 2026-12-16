# Referenciaoldalak: vizuális és interakciós elemzés

Készült: 2026. december 12. Mind a hét oldalt (holanap, holazenergia, holaszel, holatarolo, holaho, holadelej, holagaz) megnyitottam Chrome-ban, asztali méretben, és az első betöltést meg a görgetést néztem végig, képernyőképekkel. **Nem kattintottam végig minden csúszkát és lejátszógombot**, ezért a mozgásról csak azt állítom, amit láttam (például a szélcsíkok és a lépések váltása). Kódot, szöveget, elrendezést, grafikát vagy animációt nem vettünk át; az alábbiak mércék és ötletek, amelyeket a GridFlow saját arculatában, önállóan kell megvalósítani.

## Közös vizuális nyelv (amit érdemes tudatosan elkerülni)

Mind a hét oldal ugyanazt a sablont használja: majdnem fekete háttér, oldalanként egy hangsúlyszín (borostyán, kékeszöld, lila, narancsvörös, ciánkék és narancs, barna), nagy „HOL A …?” cím, kis kapszula-gombok, KPI-csempék, fejléc-sáv éjszakai tájképpel (naperőműpanelek, szélturbinák, villanyoszlopok, házak). Ha a GridFlow ehhez hasonlítana, utánzásnak hatna, ezért a saját melegszürke, Garamond-címes arculatunk marad, és nem veszünk át sem a neon-sötét témát, sem a fejléc-illusztrációt, sem a csempe-elrendezést.

## Mit láttam oldalanként, és mi a tanulság

| Oldal | Amit láttam | Mi működik jól | Mit kerüljünk |
|---|---|---|---|
| holanap | Magyarország-térkép, a háttérben elmosódott „felhőfoltok", rajta borostyánszínű körök (a kör mérete a teljesítmény); „Nézd meg: a legnagyobbat / ahol a legfelhősebb" gyorsgombok; napi görbe „most" vonallal. | A gyorsgombok kérdésekre vezetnek, nem csak szűrnek; az elmosódott háttér a mennyiség területi eloszlását mutatja anélkül, hogy a jelek elvesznének. | Kicsi, halvány szürke szöveg sötét háttéren (nehezen olvasható). |
| holaszel | Kék színátmenetes szélsebesség-térkép, rajta rövid, mozgó fehér csíkok (láttam, ahogy két képkocka között elmozdulnak); gyűrű–korong jelölés a parkokon; oldalán vízszintes rangsor-oszlopok. | A mozgó csíkok a szél valódi irányát mutatják, és az irány a szöveges magyarázatban is szerepel („nyugat-északnyugati"); a kattintásra megjelenő becslés magyarázata a térkép alatt van. | A „mennyi ez valójában" jellegű hasonlatok helyett a mérnöki közönségnek pontos mértékegység kell. |
| holatarolo | Töltés–kisütés tükrözött területdiagram, mellette ár vonallal; lila hangsúly. Görgetésnél a diagramok helye egy ideig üres, majd betöltődik. | A tükrözött diagram (felül kisütés, alul töltés) azonnal érthető: az előjel a térbeli irányt is mutatja. | Az ár a jobb oldali második tengelyen van (kettős tengely): ezt mi nem csináljuk. Az üres kép betöltésig rossz élmény. |
| holazenergia | Három fénylő kártya vonalrajzzal (turbina, napelemsorok perspektívában, akkumulátor), pásztázó csíkokkal; lejjebb egy teljes képernyős jelenet: csillagos ég, perspektivikus rács, a nap íve mentén mozgó pont, a csatlakozási pont gyűrűje töltődik, alul időtengelyes sáv „most" kurzorral és lépésváltó (1/4 … 4/4) szövegdobozzal. | Egy valós nap végigkövethető egy jelenetben: a kurzor mozog az idővonalon, a jelenet és a diagram együtt változik; a szöveg mindig azt magyarázza, ami éppen látszik. | A lépésváltáskor a régi és az új szöveg egy ideig egymásra csúszik (olvashatatlan); a nagy, díszes jelenet sok helyet és erőforrást visz. |
| holaho | Átmetszett ház illusztráció: a külső és a belső hőmérséklet csúszkáját húzva a ház izzása, a kéményfüst és a hővonalak változnak, mellette nagy kW-érték és költség; táblázatos szigetelés-kapcsolók; települési buborékos térkép szürke „nem közölt" jelöléssel. | Egyetlen illusztráció, amely közvetlenül a csúszkák értékét mutatja; a szám és a kép együtt mozog. | A rajz hangulatilag lakossági, nem műszaki. |
| holadelej | Magyarország kontúrja ragyogó határral, országonként importnyilak és exportnyilak és MW-dobozok, Paks fénylő jellel, egy műszeróra a nettó egyenlegről; KPI-sor 15 perces változásjelzéssel; hazai / külföldi arányt mutató sáv; óránkénti színes cellasor („mikor érdemes"); a Duna vízgyűjtőjén csapadékot és folyókat mutató térkép. | A KPI-csempéken az érték mellett a 15 perces változás is látszik; a hazai–behozatal arány egyetlen sávon olvasható. | A ragyogó (neon) szegélyek díszítenek, adatot nem hordoznak; a sűrű, kis betűs feliratok nehezen olvashatók. |
| holagaz | Barna téma, kondenzált nagybetűs címek; gáznapi csúszka a tetején; vezetéktérkép; Sankey-diagram mozgó „molekula" pontokkal; henger alakú tárolómérő rétegekkel (mobilgáz, párnagáz, stratégiai készlet); öt tároló keresztmetszete lencse alakú rétegekkel; hőmérséklet–fogyasztás pontdiagram trendvonallal és hőmérő-csúszkával („mi lenne, ha holnap …"). | A keresztmetszet és a mérőhenger a rejtett (föld alatti) dolgot teszi láthatóvá; a csúszkás „mi lenne, ha" azonnal megmutatja az összefüggést; az idő egysége (gáznap) kimondott. | A Sankey-ben a mozgó pontok jelentése nincs kimondva (nem derült ki, hogy mennyiséget jeleznek-e); a szöveg sűrű. |

## Mi tanulható, és hogyan valósítaná meg a GridFlow önállóan

1. **Mozgás, amely mért adatot követ.** A holaszel szélcsíkjai és a holadelej nyilai azért jók, mert az irányt és a nagyságot valódi adat adja. Nálunk megvan az Open-Meteo szélrács (`wxgrid.py`), ebből a mi térképünkön, a mi színeinkkel készülhetne szélmező-réteg, ugyanazzal az „irány és sebesség mért vagy előrejelzett" jelöléssel, amit már használunk.
2. **Egy valós nap egy jelenetben (holazenergia).** Az erőművi sémáink mellé tehető egy időtengelyes sáv „most" kurzorral, amely egy valós nap mért termelését játssza le a sémán. Fontos: a lépésváltás ne csússzon egymásra, és csökkentett mozgásnál álljon.
3. **Csúszkával vezérelt metszet (holaho, holagaz).** A „mi lenne, ha" akkor erős, ha egy rajz és egy szám együtt mozog. A GridFlow-ban a villamos fogyasztás és a hőmérséklet kapcsolata már számolható (ENTSO-E fogyasztás, OVF/Open-Meteo hőmérséklet); a hőmérő-csúszkás nézet erre épülhet. A gáztárolóhoz csak az AGSI adata (töltöttség, kapacitás) használható; a párnagáz és a stratégiai készlet számai más (nem ellenőrzött licencű) forrásból valók, ezeket nem vennénk át.
4. **Tükrözött területdiagram (holatarolo).** Az előjeles mennyiségekre (import/export, töltés/kisütés) a Rendszerképen és a Sankey-n kívül is jó forma; az ár nem külön tengelyen, hanem külön, alatta lévő diagramon.
5. **Kérdéssel induló gyorsgombok (holanap).** „Mutasd a legnagyobbat / a legtöbbet termelőt / az utolsót" a térképeinken: pár soros munka, nagy haszon a tájékozódásban.
6. **KPI-kártyákon a rövid távú változás (holadelej).** Az érték mellett „változás 15 perc alatt", mért adatból; hiányzó adatnál „nincs adat".
7. **Az eltérések, amelyeket kerülünk:** kettős tengely, egymásra csúszó szövegváltás, betöltésig üres diagramhely, halvány apró szöveg, a mozgás puszta díszítésként (nem adat).

## Javasolt sorrend (kicsitől a nagyig)

1. Gyorsgombok a térképeken (kérdésként megfogalmazva).
2. 15 perces változás a KPI-kártyákon.
3. Mért = folytonos, számított vagy előrejelzett = szaggatott: egységesen, a jelmagyarázatban is.
4. Szélmező-réteg az Időjárás térképén.
5. Hőmérséklet–fogyasztás „mi lenne, ha" nézet.
6. Valós napot lejátszó sáv az erőművi sémákhoz.

Mindegyik csak azután indulhat, hogy a használt adatforrás státusza a 09-adatforras-leltar.md szerint rendben van; a fenti hat közül mindegyik a már használt, rendezett vagy általad rendezettnek mondott forrásokra épül (Open-Meteo, ENTSO-E, OVF).
