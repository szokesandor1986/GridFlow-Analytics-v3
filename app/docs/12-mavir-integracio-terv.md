# 12 – MAVIR tárolóadat: integrációs terv (2026-12-16)

**Állapot: betervezve, nincs megépítve.** Nem készült gyűjtő, és semmilyen kód nem éri el a mavir.hu oldalt. A gyűjtő csak a MAVIR írásos engedélye után készül. A levelet a tulajdonos intézi.

## 1. Mit akarunk megmutatni

A MAVIR „VER aktuális adatok" oldalán van egy diagram: *a MAVIR által megfigyelhető tárolók energiaforgalmazása*. Az oldalon látott diagram a tárolók töltési és kisütési teljesítményét mutatja MW-ban, rövid (negyedóra körüli) időfelbontásban, egy beépített kapacitás-vonallal (kb. 930 MW). Az oldal szerint az adat tájékoztató jellegű. Ilyen idősor nincs a v3 jelenlegi adatfájljaiban: a [09-es forrásleltár](09-adatforras-leltar.md) szerint a v3 nem használ közvetlen MAVIR-forrást, a magyar adat az ENTSO-E-n át érkezik.

Értéke: a rendszerszintű akkumulátoros tárolók tényleges működése az árral, a nettó terheléssel és a napelemes termeléssel együtt. Ez a „Rendszerkép" és az „Energiapiac" fejezet természetes kiegészítése.

## 2. Miért vár engedélyre

- A mavir.hu `robots.txt` fájlja minden robotnak tilt minden oldalt (`User-Agent:*`, `Disallow: /`). Automatikus lekérés ezzel ütközne.
- A jogi nyilatkozat szerint az oldal tartalma szerzői jogvédett. Hírek és információk tájékoztató célú idézése a jogi kereteken belül lehet, minden más tartalom MAVIR-engedély nélkül nem másolható, nem mutatható be nyilvánosan, nem terjeszthető és nem használható üzleti célra.
- Az `app/AGENTS.md` szerint új forrás csak a licenc, a kvóta és az adatminőség ellenőrzése után kerülhet be, és a MAVIR a felsorolt, felülvizsgálandó licencű források között szerepel.

Következmény: nincs kaparó (scraper), nincs böngészőből kinyert adat, nincs tükör vagy másolat. Az engedély nélküli megoldás csak a MAVIR oldalára mutató link lehet (forrásmegjelölés, nem tartalom-másolás).

## 3. Amit az engedélykérésben érdemes tisztázni

A levél szövegét a tulajdonos írja. A válasz akkor elég a megépítéshez, ha ezekre ad egyértelmű választ:

1. Lekérhető-e az adat automatikusan, és ha igen, **milyen hivatalos csatornán** (API, ismételhető exportfájl, adatcsomag)? Ez jobb, mint az oldal HTML-jének feldolgozása.
2. Milyen gyakran szabad lekérni (percenként, negyedóránként, óránként)?
3. Szabad-e **nyilvánosan megjeleníteni** az adatot és a belőle számolt ábrákat, és archiválni a saját idősorunkban?
4. Szabad-e az adatot üzleti jellegű oldalon használni (a GridFlow Analytics a vállalkozási terv része)?
5. Milyen **forrásmegjelölést** várnak, és kell-e jelezni a „tájékoztató jellegű" minősítést?
6. Mi a pontos jelentése és előjel-konvenciója a töltési és kisütési értékeknek, és mely tárolók számítanak „megfigyelhetőnek" (nem minden tároló)?

## 4. Megvalósítási terv (csak az engedély után)

Illeszkedés a meglévő architektúrához: **a v2 gyűjt, a v3 olvas.** A v3-ba nem kerül külső adatgyűjtés.

1. **Gyűjtő a v2-ben**, külön munkafolyamat, a hivatalos csatornán át. Kapcsoló: egy tárhelyi változó (pl. `MAVIR_ENGEDELY`), nélküle a munkafolyamat nem kér le semmit. A lekérési gyakoriság legfeljebb az engedélyezett.
2. **Adatfájl** (pl. `storage-hu.json`): UTC időbélyeg, töltési MW, kisütési MW, beépített kapacitás MW, felbontás, forrás és lekérés ideje. Hiányzó érték `null`, soha nem nulla.
3. **Állapotjelentés:** a meglévő `status.json` új forrásként kapja (utolsó időbélyeg, késés), hogy a „friss/késik" jelzés ugyanúgy működjön, mint a többi adatnál.
4. **v3 megjelenítés:** nettó töltés/kisütés idősor a kapacitás-vonallal, az ár és a nettó terhelés mellett. Felirat: forrás MAVIR, tájékoztató jellegű, csak a MAVIR által megfigyelhető tárolók. Magyar és angol szöveggel (`gfi18n.js`).
5. **Adatminőségi szabályok:** nincs töltöttségi szint (a megtekintett diagramon nem szerepel), ezért nem számolunk belőle; negyedórás és óraátlag nem keveredik; a hiányzó negyedórák látszanak; óraátlag csak teljes négy negyedórából; az óraátállítási 23/25 órás napok kezelve.
6. **Tesztek:** egységteszt a feldolgozásra (hiányzó érték, előjel, DST), böngészős teszt a megjelenítésre mindkét nyelven, `status.json` késés-ellenőrzés.

## 5. Nyitott kérdések

- A MAVIR válaszától függ, hogy lesz-e hivatalos csatorna. Ha nincs, és csak az oldal látható, az engedély után is külön döntés, hogy megéri-e a törékeny megoldást.
- A kapacitás-vonal értéke és a „megfigyelhető" kör idővel változhat; az adatfájlnak ezt időbélyegesen kell tárolnia.
- Licencjegyzet kell a `rolunk.html` oldalra és a 09-es leltárba az engedély pontos szövegével.
