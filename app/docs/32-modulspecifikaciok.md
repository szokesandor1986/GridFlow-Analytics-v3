# 06–08: tudásbázis-terv és két modulspecifikáció (javaslat, jóváhagyásra vár)

Készült: 2026-12-25 éjjel. **Kód ezekhez nem készült**: a 06 felépítését előre egyeztetni kell, a 07–08 szakmai modelljét
a tulajdonosnak el kell fogadnia. Az alábbi számpéldák szemléltető névadatok, nem egy valós berendezés adatai.

## 06 – Moduláris tudásbázis: javasolt felépítés

- **Egy modul =** egy `assets/gf<modul>.js` fájl: tiszta számítási függvények (Node-teszttel), egy `mount(host)` nézet (HU/EN,
  `tr()`), a feltevések és források a modul alján. A 05-ös kalkulátor (`gfchp.js`) már így készült, mintának használható.
- **Elhelyezés most:** a meglévő fejezetekben lenyitható blokk. Menüt és navigációt nem kell átalakítani.
- **Később (legalább 4 modulnál):** „Tudásbázis” gyűjtőoldal modul-listával. Ez új menüpont, ezért külön döntés.
- **Betöltés:** a modul szkriptje és számítása csak a lenyitáskor induljon (a mostani oldalhossz és szkriptszám miatt).
- **Minőségi feltétel modulonként:** kézzel utánaszámolt teszteset, megadott érvényességi tartomány, „oktatási modell” jelölés.

**Döntés kell:** (1) marad-e a fejezeteken belüli elhelyezés; (2) a modulok sorrendje (javaslat: transzformátor, majd Petersen).

## 07 – Transzformátor (egyfázisú helyettesítő kép, háromfázisú névadatokkal)

**Példa névadatok:** Sn = 630 kVA, 20/0,4 kV, Dyn5, uk = 4 %, P0 = 600 W (üresjárási), Pk = 4600 W (rövidzárási, Sn-en).

**Modell**
- Indukció: `e = −N·dΦ/dt`; `U = 4,44·f·N·Φmax`; áttétel `a = N1/N2`, üresjárásban `U1/U2 ≈ a`.
- `uR = Pk/Sn = 0,73 %`; `uX = √(uk² − uR²) = 3,93 %`.
- Feszültségesés β = S/Sn terhelésnél: `Δu ≈ β(uR·cosφ + uX·sinφ) + β²(uX·cosφ − uR·sinφ)²/200` (%); induktív φ > 0.
- Hatásfok: `η = β·Sn·cosφ / (β·Sn·cosφ + P0 + β²·Pk)`; legnagyobb `β = √(P0/Pk)`-nál.

**Elfogadási tesztek (kézzel számolva)**

| Eset | Várt érték |
|---|---|
| β = 1, cosφ = 0,8 induktív | Δu = 2,98 % |
| β = 1, cosφ = 0,8 kapacitív | Δu = −1,71 % (feszültségemelkedés) |
| β = 1, cosφ = 1 | η = 99,18 % |
| legjobb terhelés | β = 0,361, η = 99,475 % |

**Nézet:** vasmag és két tekercs animált fluxussal; helyettesítő kapcsolás; fázorábra (U1, U2, I, Δu); csúszkák: terhelés,
cosφ, uk. **Nem része az első körnek:** telítés, bekapcsolási áramlökés, kapcsolási csoportok, fokozatkapcsoló.

**Jóváhagyandó:** névadatok (vagy egy szabvány szerinti veszteségosztály, például az (EU) 548/2014 rendelet értékei – beépítés
előtt a rendelet szövegéből ellenőrizendő), és hogy a tekercsmelegedés hatása kell-e.

## 08 – Petersen-tekercs (egyfázisú földzárlat középfeszültségű hálózaton)

**Modell (fémes, teljes földzárlat, szimmetrikus hálózat)**
- `Uf = Un/√3`; kapacitív zárlati áram `IC = 3·ω·C0·Uf` (C0: fázisonkénti földkapacitás).
- Tekercsáram `IL = Uf/(ω·L)`; teljes kompenzálás: `L = 1/(3·ω²·C0)`.
- Maradékáram `Ires = √(IW² + (IL − IC)²)`; `IW` a hatásos összetevő (feltevés: IC 4 %-a).
- Elhangolás `v = (IC − IL)/IC` (negatív: túlkompenzált).
- Az ép fázisok feszültsége a vonali értékre emelkedik (√3·Uf) szigetelt és kompenzált csillagpontnál is.

**Elfogadási tesztek:** Un = 20 kV, C0 = 10 µF, f = 50 Hz:

| Mennyiség | Várt érték |
|---|---|
| Uf | 11 547 V |
| IC | 108,8 A |
| L teljes kompenzáláshoz | 0,338 H |
| Ires rezonanciában | 4,35 A |
| Ires 10 % elhangolásnál | 11,7 A |

**Nézet:** hálózati séma (transzformátor csillagpontja, tekercs, három vezető földkapacitással), a zárlati áram útja
animálva, fázorábra, rezonanciagörbe `Ires(L)`; összehasonlítás szigetelt csillagponttal.
**Nem része az első körnek:** ívoltási határáram szabvány szerint, tranziens folyamat, aszimmetria, védelmi beállítások.

**Jóváhagyandó:** a példahálózat adatai, a hatásos összetevő aránya, és hogy legyen-e szabvány szerinti határérték
(ehhez a szabvány pontos hivatkozása kell).
