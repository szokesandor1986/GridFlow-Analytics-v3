# 43 – Az elemzőtérképek módszertana

A főoldal és a Földgáz oldal térképei (`gfatlas.js` motor) ezek szerint számolnak. A felületen ugyanez áll rövidebben; eltérés esetén a kód és a tesztje a mérvadó.

## Közös szabályok

- **Hiány:** ahol nincs közölt érték, a terület csíkozott, a szám helyén „nincs adat” áll. A valódi nulla 0. Hiányból nem lesz nulla.
- **Skála:** egy réteg skálája a teljes betöltött adatsorhoz igazodik, ezért lejátszás közben ugyanaz a szín ugyanazt az értéket jelenti.
- **Egy évvel korábban:** ugyanaz a naptári nap egy évvel előbb; február 29-hez február 28.
- **Lefedettség:** a panel alján látszik, hány ország közölt adatot az adott napra.

## Gáztárolók (GIE AGSI+)

| Réteg | Mező | Jelleg |
|---|---|---|
| Töltöttség, % | `full` | közölt |
| Tárolt energia, TWh | `gis` | közölt |
| Munkagáz-kapacitás, TWh | `wgv` | közölt |
| Nettó mozgás, GWh/nap | `inj − wdr`; ahol nincs, a `gis` napi változása × 1000 | közölt, illetve számított |
| Eltérés egy évhez képest, százalékpont | `full` most − `full` egy éve | számított |

- **Az EU-27 értéke a GIE közölt összesítése**, nem az itt látható országok átlaga. Országok töltöttségét sehol nem átlagoljuk.
- **A nettó mozgás előjele:** pozitív = betárolás (nő a készlet), negatív = kitárolás (csökken). A Földgáz oldal más részei a kitárolást külön számként, előjel nélkül írják.
- **Be- és kitárolást** a gyűjtőnk most csak az EU-ra és Magyarországra tárol. A többi országnál a készlet napi változása áll, „számított” jelöléssel.
- **Átsorolás:** a forrás időnként egy nap alatt átsorol tárolókat (például Ukrajna, 2022. április 16.). A munkagáz-kapacitás 3 %-ánál és 100 GWh-nál is nagyobb egynapos, számított ugrást nem mutatjuk mozgásként: „nincs adat”.
- **A nettó réteg skálája** a napi értékek 99,5 százalékát fogja át; ami kívül esik, a szélső színt kapja (≤, ≥), a szám pontos marad.

## LNG (GIE ALSI)

- **LNG a hálózatba** (`send`): a terminálok napi betáplálása a gázhálózatba. **Nem azonos a hajón érkező mennyiséggel**: azt nem gyűjtjük, a panel ezt kiírja.
- **Terminálok kihasználtsága** = `send / dtrs` (közölt legnagyobb teljesítmény), számított. **LNG a tartályokban** = `inv`, és a `dtmi` arányában.
- **Utolsó közölt nap** (`last_day`): a gyűjtött fájl ez után az előző értéket ismétli. Az ismételt sor nem számít új mérésnek; a hasonlítás az utolsó közölt nap egy évvel korábbi párjával készül.

## Tárolók és terminálok helye

`gfgassites.js`, a `build_gas_sites.py` állítja elő az OpenStreetMapből (ODbL 1.0), az Overture Maps 2026-12-16.0 kiadásán át (`fetch_overture_gas.py`, egyszeri letöltés). A koordináta mindig a név szerint megtalált térképi elemé; kézzel beírt hely nincs.

- **Szerepel:** 23 LNG-terminál és 95 tároló. Az üzemi állapotukat a forrás nem közli, ezt a súgó kiírja.
- **Kimaradt, mert nincs név szerinti elemük.** LNG: Cartagena, Huelva, Revithoussa, Klaipėda, Inkoo, Wilhelmshaven, Mukran, Alexandroupolis, OLT Toscana, Piombino, Ravenna. Tároló: Hajdúszoboszló, Szőreg-1, Dolní Dunajovice, Tvrdonice, Lobodice, Kiel-Rönne, Jemgum, Nüttermoor, Huntorf, Bernburg, Fronhofen, Loenhout, Tersanne, Étrez, Lussagnet, Izaute, Cornegliano, Bilche-Volytsko-Uherske, Bilciurești, Urziceni, Sărmășel, Târgu Mureș, Banatski Dvor.
- Az országos adatuk ettől megvan; csak a pont hiányzik a térképről.

## Szél- és napenergia

- **Termelés:** ENTSO-E, óránként, árzónákból összegezve. **Beépített teljesítmény:** Eurostat `nrg_inf_epc`, országonként a legfrissebb év; Magyarországnál az ENTSO-E értéke.
- **Kihasználtság** = termelés / beépített teljesítmény, számított. 100 % fölött a két szám is látszik, mert olyankor a kettő köre vagy éve eltér.
- **Időjárás** csak az Open-Meteo modell rácsából, külön rétegen. A termelésből szelet, szélirányt vagy besugárzást nem számolunk.
