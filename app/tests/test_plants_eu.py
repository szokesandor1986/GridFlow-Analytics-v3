#!/usr/bin/env python3
"""Európai erőműlista (E04): az építő szabályai egy kis, valódi mintán (tests/fixtures/ppm-minta.csv, a powerplantmatching rögzített változatából),
a kézi javítólista épsége, és a kész plants-eu.json ellenőrzése a koncepció 6.2 fejezetének minden ismert hibájára.
Futtatás: python tests/test_plants_eu.py   (hálózat nélkül)"""
import json, os, sys
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import build_plants_eu as b                                                  # noqa: E402

n = bad = 0


def ok(c, m):
    global n, bad
    n += 1
    if not c:
        bad += 1
        print("  HIBA " + m)


raw = b.load(os.path.join(ROOT, "tests", "fixtures", "ppm-minta.csv"))
print("[szabályok a mintán]")
rows, used, stat, twins = b.build(raw, [])
by = {r["name"]: r for r in rows}
ok(all(r["country"] != "HU" for r in rows) and stat["magyar (a plants3.json az irányadó)"] == 2, "Magyarország kimarad (Mátra, Oroszlány)")
ok("Bouchain" in by and by["Bouchain"]["type"] == "ccgt" and stat["lezárt"] == 2, "a lezárt szénblokk kiesik, a gázblokk marad")
ok(stat["jövőbeli"] == 1, "a jövőbeli tétel kimarad")
ok("Andasol" not in by and stat["csak a JRC tárolóleltárában szerepel"] == 1, "ami csak a JRC tárolóleltárából ismert, kimarad")
d = by.get("Dukovany")
ok(d and d["units"] == 4 and d["mw"] == 2000 and d["year"] == 1985 and "Dukovany 1" not in by, "négy blokk egy erőmű, a blokkszám megmarad, a teljesítmény összeadódik")
ok(sum(r["name"].startswith("Lodz") for r in rows) == 1 and by["Lodz"]["mw"] == 215, "azonos helyű és nevű kettős tétel egyszer, összeadás nélkül")
ok(by["Psw Goldisthal Pss"]["year"] is None, "vízerőműnél az 1970-es év a hiány jele: null lesz")
ok(by["Rance Tidal Rance Tidal"]["year"] == 1966, "a valódi év megmarad")
ok(by["Iberdrola Cogealac Wind Farm"]["lat"] is None and stat["ismeretlen helyű"] == 5, "az ország középpontjára tett szélparkoknak nincs helye")
ok(by["Windpark Albatros"]["units"] == 16 and 110 < by["Windpark Albatros"]["mw"] < 120, "a toronyként felsorolt német szélpark egy tétel, a tornyok számával")
ok(all(r["mw"] >= 100 for r in rows), "100 MW alatti tétel nincs")

print("[kézi javítás]")
FX = json.load(open(os.path.join(ROOT, "plants-eu-fixes.json"), encoding="utf-8"))["fixes"]
ids = {r["ppm"] for r in raw}
mine = [f for f in FX if f["id"] in ids and f.get("into", f["id"]) in ids]
rows, used, stat, twins = b.build(raw, mine)
by = {r["name"]: r for r in rows}
ok(len(used) == len(mine) >= 12, "minden mintára eső javítás lefut (%d)" % len(used))
ok(by["Opole"]["mw"] == 3340, "a tévesen lezártnak jelölt, működő erőmű visszakerül")
ok(sum("Entracque" in r["name"] for r in rows) == 1 and sum("Vianden" in r["name"] for r in rows) == 1 and by["Vianden"]["with"] == "DE", "Entracque és Vianden egyszer; Viandennél a másik ország is ott van")
ok(by["La Rance"]["type"] == "tidal" and by["Huntorf"]["type"] == "caes", "La Rance árapály, Huntorf sűrített levegős")
ok("Vejo" not in by and "Falciu Wind Farm" not in by, "az összesítő tétel nem erőmű")


def dies(fix):
    try:
        b.build(raw, [fix])
    except SystemExit:
        return True
    return False


ok(dies({"id": "501", "name": "Opole", "do": "keep", "why": "", "source": "x"}), "indoklás nélküli javítás hibát ad")
ok(dies({"id": "501", "name": "Opole", "do": "keep", "why": "x"}), "forrás nélküli javítás hibát ad")
ok(dies({"id": "999999999", "name": "Nincs", "do": "drop", "why": "x", "source": "x"}), "nem létező tételre hivatkozó javítás hibát ad")
ok(dies({"id": "403", "name": "Más erőmű", "do": "drop", "why": "x", "source": "x"}), "elcsúszott azonosító (más név) hibát ad")
ok(all(f.get("why") and f.get("source") and f["do"] in ("merge", "set", "keep", "drop", "add") for f in FX), "minden javításnak van indoklása és forrása")
ok(len({(f["id"], f["do"]) for f in FX}) == len(FX), "nincs kétszer ugyanaz a javítás")

print("[plants-eu.json]")
D = json.load(open(os.path.join(ROOT, "plants-eu.json"), encoding="utf-8"))
P = D["plants"]
size = os.path.getsize(os.path.join(ROOT, "plants-eu.json"))
ok(D["source"]["commit"] == b.SOURCE["commit"] and D["source"]["sha256"] == b.SOURCE["sha256"] and D["source"]["license"] == "CC BY 4.0", "a bemenet változata rögzítve")
ok(D["fixes"] == len(FX), "a kész fájl a mostani javítólistával készült (%d / %d)" % (D["fixes"], len(FX)))
ok(1500 < len(P) < 2200 and size < 260_000, "erőművek: %d, méret: %d kB" % (len(P), size // 1024))
ok(len({p["id"] for p in P}) == len(P), "az azonosítók egyediek")
ok(set(D["types"]) == set(b.TYPES) and all(p["t"] in D["types"] for p in P), "minden típus ismert, kétnyelvű névvel")
ok(all(len(t["hu"]) > 3 and len(t["en"]) > 3 and t["group"] for t in D["types"].values()), "típusnév magyarul és angolul")
ok(all(p["mw"] >= 100 and p["c"] in b.ISO.values() and p["c"] != "HU" and p["n"] for p in P), "teljesítmény, ország, név rendben; Magyarország nincs benne")
ok(all((p["lat"] is None) == (p["lon"] is None) and (p["lat"] is None or 27 < p["lat"] < 72 and -25 < p["lon"] < 41) for p in P), "a hely Európán belül van (a Kanári-szigetekkel együtt), vagy null")
ok(all(p["y"] is None or 1880 <= p["y"] <= D["as_of"] for p in P), "az év értelmes, vagy null")
ok(all(p["src"].split(":")[0] in ("ppm", "fix") for p in P), "minden tételnek van forrásazonosítója")
ok(all(p.get("s") in (None, "reserve", "starting", "offline") for p in P), "ismert állapotok")
top = {c: max((p for p in P if p["c"] == c), key=lambda p: p["mw"])["mw"] for c in {p["c"] for p in P}}
ok(max(top.values()) <= 6000, "nincs 6000 MW feletti „erőmű” (a legnagyobb a zaporizzsjai)")
names = Counter((p["c"], p["n"], p["t"], p["mw"], p["lat"], p["lon"]) for p in P)
ok(max(names.values()) == 1, "nincs teljesen azonos tétel: %s" % [k for k, v in names.items() if v > 1][:3])
get = {p["n"]: p for p in P}
ok(get["Neurath"]["mw"] == 2120 and get["Prunéřov II"]["mw"] == 750, "a bezárt blokkok teljesítménye nincs benne")
ok(get["Eesti"]["t"] == "oil_shale" and get["Kosovo A és B"]["mw"] == 1288, "a hiányzó észt és koszovói erőművek benne vannak")
ok(get["Dogger Bank"]["s"] == "starting" and "Inch Cape Wind Farm" not in get and "Hordavind Wind Farm" not in get, "ami csak részben üzemel, jelölve van; ami még nem termel, nincs benne")
ok(not [p["n"] for p in P if "Oblast" in p["n"]], "megyei összesítő nincs erőműként")
txt = open(os.path.join(ROOT, "docs", "36-europai-eromulista.md"), encoding="utf-8").read()
ok("%d erőmű 100 MW-tól" % len(P) in txt and all(f["source"] in txt for f in FX), "a jelentés a mostani listáról szól, minden javítás forrása benne van")

ok(9000 < sum(p["mw"] for p in P if p["c"] == "DE" and p["t"] == "wind_off") < 14000, "a német tengeri szélparkok benne vannak")

try:
    b.apply_fixes([dict(ppm="1", parts=["1", "2"], name="Alfa", mw=900)], [dict(id="2", name="Alfa", do="drop", why="x", source="y")])
    ok(False, "blokk törlése összevont tételből")
except SystemExit:
    ok(True, "összevont atomerőmű egy blokkja nem törölheti az egész erőművet")
ok(get["Mochovce"]["mw"] == 1471 and get["Mochovce"]["units"] == 3 and get["Moneypoint"]["s"] == "reserve", "Mochovce próbaüzemi blokk nélkül; Moneypoint tartalék")

# ---- összevetés az Eurostat kapacitásával (kitalált számok)
def plant(c, t, mw, y=2000, **k):
    return dict(c=c, t=t, mw=mw, y=y, **k)


CAP = {"periods": ["2023", "2024"], "data": {"AA": {"nuclear": [1000, 1000], "wind": [900, 5000], "combustible": [3000, None], "hydro": [400, 400]}, "BB": {"hydro": [4000, 4000], "solar": [10, 100]}}}
got = {(r[0], r[1]): r[2:] for r in b.differences(
    [plant("AA", "nuclear", 900), plant("AA", "wind_on", 300), plant("AA", "wind_off", 700, y=2025), plant("AA", "ccgt", 2000), plant("AA", "bio", 900), plant("AA", "ccgt", 400, y=None),
     plant("AA", "ccgt", 5000, s="starting"), plant("BB", "phs", 1500), plant("BB", "solar", 120, y=None), plant("CC", "nuclear", 440)], CAP)}
ok(got[("AA", "Atom")] == (.9, 1.0, "2024", "kevesebb a hivatalosnál"), "atom: 10 % eltérés lefelé is jelzés")
ok(got[("AA", "Szél")] == (.3, 5.0, "2024", ""), "szél: a később indult park nem számít; a kevesebb természetes")
ok(got[("AA", "Tüzelőanyag")] == (3.3, 3.0, "2023", "több a hivatalosnál"), "az utolsó közölt év számít; az ismeretlen indulási év benne van, a még induló erőmű nincs")
ok(got[("AA", "Víz")] == (0, .4, "2024", ""), "kis hiányra nincs jelzés")
ok(got[("BB", "Víz")][3] == "a fele sincs meg" and got[("BB", "Nap")][3] == "", "nagy hiány jelzése; 50 MW alatti többlet nem jelzés")
ok(got[("CC", "Atom")] == (.44, None, None, "nincs Eurostat-adat"), "ország Eurostat-adat nélkül")

print("%d ellenőrzés, %d hiba" % (n, bad))
sys.exit(1 if bad else 0)
