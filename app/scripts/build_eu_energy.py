#!/usr/bin/env python3
"""EuroPhase – megtermelt villamos energia Európában, havonta, forrásonként (eu-energy.json) a kezdőlaphoz.

Bemenet: az eurostat_el.py kimenete (Eurostat nrg_cb_pem, nettó termelés, GWh). A letöltés külön lépés, hogy az adat dátuma látszódjon:
  python eurostat_el.py --out <fájl>
  python scripts/build_eu_energy.py <fájl>            # megírja az eu-energy.json fájlt
  python scripts/build_eu_energy.py <fájl> --check    # csak összeveti

Ami benne van: 2017-től minden hónap; az EU-27 összege és az országok. A nem kereskedelmi célra adott országok (Egyesült Királyság, Koszovó) kimaradnak.
Hiányzó hónap: null, sosem 0. Az „egyéb” (olaj, hulladék, geotermikus és a nem részletezett rész) nincs külön sorban: az összes és a többi különbsége.
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "eu-energy.json")
FIRST = "2017-01"                                                                # ettől teljes a források szerinti bontás
ROWS = [("total", "total"), ("nuclear", "nuclear"), ("wind", "wind"), ("solar", "solar"), ("hydro", "hydro"), ("gas", "gas"), ("coal", "coal"), ("bio", "combustible_ren")]


def build(raw):
    gen = raw["sets"]["gen"]
    periods = gen["periods"]
    start = periods.index(FIRST)
    end = max(i for i, v in enumerate(gen["data"]["EU27"]["total"]) if v is not None) + 1      # az EU-összeg utolsó hónapja
    skip, data = set(raw["noncommercial"]), {}
    for area in sorted(gen["data"], key=lambda a: (a != "EU27", a)):
        src = gen["data"][area]
        if area in skip or all(v is None for v in src["total"][start:end]):
            continue
        data[area] = {k: [None if v is None else round(v) for v in src.get(code, [None] * len(periods))[start:end]] for k, code in ROWS}      # ami hiányzik a közlésből, az null
    return {"source": "Eurostat", "dataset": gen["dataset"], "link": gen["link"], "unit": gen["unit"], "updated": gen["updated"][:10], "retrieved": raw["retrieved_utc"][:10],
            "eu27": raw["eu27"], "periods": periods[start:end], "data": data}


def dump(doc):
    head = ",\n".join("%s:%s" % (json.dumps(k), json.dumps(v, ensure_ascii=False, separators=(",", ":"))) for k, v in doc.items() if k != "data")
    rows = ",\n".join("%s:%s" % (json.dumps(k), json.dumps(v, separators=(",", ":"))) for k, v in doc["data"].items())
    return "{%s,\n\"data\":{\n%s}}\n" % (head, rows)


def main(argv):
    with open(argv[0], encoding="utf-8") as f:
        text = dump(build(json.load(f)))
    if "--check" in argv:
        with open(OUT, encoding="utf-8") as f:
            same = f.read() == text
        print("eu-energy.json: " + ("egyezik" if same else "ELTÉR"))
        return 0 if same else 1
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(text)
    doc = json.loads(text)
    print("eu-energy.json: %d KB, %s–%s, %d terület" % (len(text.encode()) // 1024, doc["periods"][0], doc["periods"][-1], len(doc["data"])))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
