#!/usr/bin/env python3
"""Kapcsolt termelés országonként (E20): az építő szabályai kis, kézzel írt JSON-stat válaszon, és a kész plants-chp.json ellenőrzése.
Futtatás: python tests/test_chp_eu.py   (hálózat nélkül)"""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import build_chp_eu as b                                                    # noqa: E402

n = bad = 0


def ok(c, m):
    global n, bad
    n += 1
    if not c:
        bad += 1
        print("  HIBA " + m)


def stat(dims, f):
    """Kis JSON-stat válasz: dims [(név, [értékek])], f(kulcs) -> szám vagy None (a None hiányzik a value részből, ahogy az Eurostatnál)."""
    import itertools
    val = {str(i): f(dict(zip([d[0] for d in dims], k))) for i, k in enumerate(itertools.product(*[d[1] for d in dims]))}
    return {"id": [d[0] for d in dims], "updated": "2026-01-01", "dimension": {d: {"category": {"index": {c: i for i, c in enumerate(v)}}} for d, v in dims}, "value": {k: v for k, v in val.items() if v is not None}}


print("[szabályok a mintán]")
GEO = ["EU27_2020", "EA20", "EL", "UK", "HU", "MT"] + ["A" + chr(65 + i) for i in range(20)]
CODES = [c for _, c, _, _ in b.TYPES]
ONE = {"EL": 100.0, "UK": 100.0, "HU": 100.0, "MT": None}


def chp(k):
    el = 2300.0 if k["geo"] == "EU27_2020" else ONE.get(k["geo"], 100.0)
    if el is None:
        return None
    if k["nrg_bal"] == "NTP":
        return el * 7.2 if k["unit"] == "TJ" and k["plants"] == "CHPU" and k["gen_tech"] == "TOTAL" and k["geo"] != "HU" else None
    if k["unit"] != "GWH":
        return None
    if k["gen_tech"] == "TOTAL":
        return el if k["plants"] == "CHPU" else None
    if k["plants"] == "CHPU" or k["gen_tech"] == "OTH":
        return None
    part = el / 5 * (0.75 if k["plants"] == "CHPU_HE" else 0.25)
    return part * (0.5 if k["geo"] == "UK" else 1)                          # az Egyesült Királyságnál a bontás fele hiányzik


A = stat([("plants", ["CHPU", "CHPU_HE", "CHPU_LE"]), ("gen_tech", ["TOTAL"] + CODES), ("nrg_bal", ["GEP_CHPM", "NTP"]), ("unit", ["GWH", "TJ"]), ("geo", GEO), ("time", ["2024"])], chp)
Z = stat([("geo", GEO), ("time", ["2024"])], lambda k: 23000.0 if k["geo"] == "EU27_2020" else 1000.0)
r = b.build(A, Z, 2024, "2026-01-02")
by = {x["c"]: x for x in r["rows"]}
ok("GR" in by and "GB" in by and "EL" not in by and "UK" not in by, "az Eurostat országkódja az oldaléra cserélődik")
ok("MT" not in by and all(len(x) == 2 for x in by) and r["eu"]["c"] == "EU", "a hiányzó ország kimarad (nem nulla), az euróövezet nem ország")
ok(by["HU"]["heat"] is None and by["GR"]["heat"] == 200.0, "a hiányzó hő null; a TJ átszámítása MWh-ra: 720 TJ = 200 GWh")
ok(by["GB"]["tech"] is None and by["GB"]["el"] == 100.0, "ha a gépfajták összege nem egyezik, a bontás kimarad, a végösszeg marad")
ok(by["HU"]["tech"]["bp"] == 20.0 and by["HU"]["tech"]["oth"] is None, "a nagy és a kis hatásfokú egységek összege; a hiányzó gépfajta null")
ok(r["year"] == 2024 and r["license"] == "CC BY 4.0", "adatév és licenc")
try:
    b.build(A, stat([("geo", GEO), ("time", ["2024"])], lambda k: None), 2024, "2026-01-02")
    ok(False, "hiányos válaszból nem készül fájl")
except SystemExit:
    ok(True, "hiányos válaszból nem készül fájl")

print("[a kész fájl]")
d = json.load(open(os.path.join(ROOT, "plants-chp.json"), encoding="utf-8"))
rows, eu, keys = d["rows"], d["eu"], [t[0] for t in d["types"]]
ok(d["schema"] == 1 and d["year"] >= 2024 and d["unit"] == "GWh" and "nrg_chp_cpfe" in d["source"] and d["updated"]["nrg_chp_cpfe"] and d["license"] == "CC BY 4.0", "forrás, adatév, licenc, frissítés")
ok(len(rows) >= 25 and len({x["c"] for x in rows}) == len(rows) and [x["el"] for x in rows] == sorted((x["el"] for x in rows), reverse=True), "országonként egy sor, nagyság szerint")
ok(abs(sum(x["el"] for x in rows) - eu["el"]) < 0.01 * eu["el"], "az országok összege az uniós érték")
ok(all(0 < x["el"] < x["all"] for x in rows), "a kapcsolt termelés az ország termelésének része")
ok(all(x["tech"] is None or (list(x["tech"]) == keys and abs(sum(v or 0 for v in x["tech"].values()) - x["el"]) <= 0.01 * x["el"]) for x in rows + [eu]), "a gépfajták összege a végösszeg")
ok(sum(1 for x in rows if x["tech"]) >= 20, "a legtöbb országnál van bontás")
ok(rows[0]["c"] == "DE" and any(x["c"] == "HU" for x in rows) and not any(x["c"] in ("GB", "CH", "EL") for x in rows), "Németország az első, Magyarország benne van; amiről nincs adat, az nem szerepel")
print("Összesen: %d zöld, %d bukott" % (n - bad, bad))
sys.exit(1 if bad else 0)
