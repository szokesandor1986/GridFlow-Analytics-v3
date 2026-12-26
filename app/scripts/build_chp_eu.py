#!/usr/bin/env python3
"""EuroPhase – kapcsolt hő- és villamosenergia-termelés országonként (plants-chp.json), az Eurostat éves tábláiból (E20).

Források (CC BY 4.0, forrásmegjelöléssel):
  nrg_chp_cpfe  kapcsolt egységek: a hővel együtt termelt villamos energia (GEP_CHPM), a hő (NTP), gépfajtánként is
  nrg_ind_peh   az ország teljes bruttó villamosenergia-termelése (GEP), ehhez viszonyítjuk az arányt
Kézzel futtatandó, a közzététel nem tölti le. A gépfajták szerinti bontást az Eurostat csak a nagy és a kis hatásfokú egységekre külön közli,
ezért a kettő összege; ha az összeg több mint 1 %-kal eltér az ország közölt végösszegétől, a bontás kimarad (null), a végösszeg marad.
Nincs becslés: a hiányzó érték null, és nem nulla.

Futtatás (az app mappából):
  python3 scripts/build_chp_eu.py <év>                 # letölt és kiírja a plants-chp.json fájlt
  python3 scripts/build_chp_eu.py <év> --from <mappa>  # a mappában lévő chp.json és gen.json válaszból dolgozik
"""
import datetime, itertools, json, os, sys, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/"
EU = "EU27_2020"
TYPES = [("ccgt", "CCYCLE", "kombinált ciklus", "combined cycle"), ("eng", "INCOMB", "gázmotor", "gas engine"), ("bp", "STM_BTURB", "ellennyomású gőzturbina", "back-pressure steam turbine"),
         ("ext", "STM_CTURB", "gőzelvételes gőzturbina", "extraction steam turbine"), ("gt", "GTURB", "gázturbina", "gas turbine"), ("oth", "OTH", "egyéb", "other")]


def fetch(table, **q):
    parts = [("format", "JSON"), ("lang", "EN")] + [(k, x) for k, v in q.items() for x in (v if isinstance(v, (list, tuple)) else [v])]
    with urllib.request.urlopen(BASE + table + "?" + urllib.parse.urlencode(parts), timeout=90) as r:
        return json.load(r)


def table(d):
    """JSON-stat -> függvény: dimenzióértékek -> szám vagy None."""
    ids = d["id"]
    cats = [sorted(d["dimension"][i]["category"]["index"], key=d["dimension"][i]["category"]["index"].get) for i in ids]
    vals = {key: d["value"].get(str(n)) for n, key in enumerate(itertools.product(*cats))}
    fixed = {i: c[0] for i, c in zip(ids, cats) if len(c) == 1}
    return cats[ids.index("geo")], lambda **k: vals.get(tuple({**fixed, **k}.get(i) for i in ids))


def build(chp, gen, year, retrieved):
    geos, c = table(chp)
    _, g = table(gen)
    rows = []
    for geo in geos:
        if geo.startswith("EA") or (len(geo) != 2 and geo != EU):
            continue
        el = c(geo=geo, plants="CHPU", gen_tech="TOTAL", nrg_bal="GEP_CHPM", unit="GWH")
        heat = c(geo=geo, plants="CHPU", gen_tech="TOTAL", nrg_bal="NTP", unit="TJ")
        total = g(geo=geo)
        if el is None or not total:
            continue
        split = {}
        for key, code, _, _ in TYPES:
            v = [c(geo=geo, plants=p, gen_tech=code, nrg_bal="GEP_CHPM", unit="GWH") for p in ("CHPU_HE", "CHPU_LE")]
            split[key] = None if v == [None, None] else round(sum(x or 0 for x in v), 1)
        ok = el and abs(sum(x or 0 for x in split.values()) - el) <= 0.01 * el
        rows.append({"c": {"EL": "GR", "UK": "GB", EU: "EU"}.get(geo, geo), "el": round(el, 1), "all": round(total, 1), "heat": None if heat is None else round(heat / 3.6, 1), "tech": split if ok else None})
    eu = [r for r in rows if r["c"] == "EU"]
    if len(eu) != 1 or len(rows) < 20:
        raise SystemExit("HIBA: hiányos válasz (%d ország)" % len(rows))
    rows = sorted((r for r in rows if r["c"] != "EU"), key=lambda r: -r["el"])
    part = sum(r["el"] for r in rows)
    if abs(part - eu[0]["el"]) > 0.02 * eu[0]["el"]:
        raise SystemExit("HIBA: az országok összege (%.0f GWh) nem egyezik az uniós értékkel (%.0f GWh)" % (part, eu[0]["el"]))
    return {"schema": 1, "year": year, "unit": "GWh", "retrieved": retrieved, "source": "Eurostat nrg_chp_cpfe, nrg_ind_peh", "license": "CC BY 4.0", "updated": {"nrg_chp_cpfe": chp.get("updated"), "nrg_ind_peh": gen.get("updated")},
            "note": "el: hővel együtt termelt villamos energia (bruttó); all: az ország teljes bruttó villamosenergia-termelése; heat: a hozzá tartozó hő; tech: el gépfajtánként",
            "types": [[k, hu, en] for k, _, hu, en in TYPES], "eu": eu[0], "rows": rows}


def main():
    a = sys.argv[1:]
    if not a or not a[0].isdigit():
        raise SystemExit(__doc__)
    if "--from" in a:
        d = a[a.index("--from") + 1]
        chp, gen = (json.load(open(os.path.join(d, n), encoding="utf-8")) for n in ("chp.json", "gen.json"))
    else:
        chp = fetch("nrg_chp_cpfe", time=a[0], lev_efcy="ALL", nrg_bal=["GEP_CHPM", "NTP"], plants=["CHPU", "CHPU_HE", "CHPU_LE"])
        gen = fetch("nrg_ind_peh", time=a[0], siec="TOTAL", unit="GWH", operator="TOTAL", nrg_bal="GEP", plants="TOTAL")
    out = build(chp, gen, int(a[0]), datetime.date.today().isoformat())
    with open(os.path.join(ROOT, "plants-chp.json"), "w", encoding="utf-8") as f:
        f.write(json.dumps(out, ensure_ascii=False, indent=1) + "\n")
    print("plants-chp.json: %d ország, %d, EU: %.0f TWh, %.1f %%" % (len(out["rows"]), out["year"], out["eu"]["el"] / 1000, 100 * out["eu"]["el"] / out["eu"]["all"]))


if __name__ == "__main__":
    main()
