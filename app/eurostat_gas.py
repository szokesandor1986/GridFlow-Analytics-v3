#!/usr/bin/env python3
"""Havi magyar földgázmérleg az Eurostat nrg_cb_gasm adatkészletéből a Földgáz oldalhoz. Kimenet: gazmerleg.json.

Az Eurostat adatai forrásmegjelöléssel szabadon felhasználhatók; kulcs nem kell. Az értékek terajoule-ban
(felső fűtőérték, GCV) jönnek, a kimenet GWh. Hiányzó érték null marad (nem 0), semmit nem becslünk.

    python eurostat_gas.py --out gazmerleg.json     # lekérés és mentés
    python eurostat_gas.py --dry-run                # csak kiírja, mit kapott
"""
import argparse
import datetime as dt
import json
import sys
import time
import urllib.request

DATASET = "nrg_cb_gasm"
URL = ("https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/" + DATASET +
       "?format=JSON&lang=en&geo=HU&unit=TJ_GCV&siec=G3000&sinceTimePeriod=2019-01")
LINK = "https://ec.europa.eu/eurostat/databrowser/view/" + DATASET + "/default/table"
FIELDS = {"IPRD": "prod", "TOS": "other", "IMP": "imp", "EXP": "exp", "STK_CHG_MG": "stock", "IC_CAL_MG": "cons",
          "IC_OBS": "cons_obs", "TI_EHG_MAP": "power", "DL": "losses", "STATDIFF": "statdiff"}
MAIN = ("prod", "imp", "exp", "stock", "cons")


def fetch(url=URL, tries=3):
    req = urllib.request.Request(url, headers={"User-Agent": "EuroPhase-data-collector", "Accept": "application/json"})
    for i in range(tries):
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                return json.load(resp)
        except Exception:  # noqa: BLE001
            if i == tries - 1:
                raise
            time.sleep(5 * (i + 1))


def parse(doc):
    """JSON-stat 2.0 -> (hónapok listája, figyelmeztetések). A tárolói változás pozitív értéke betárolás."""
    ids, size, dim = doc["id"], doc["size"], doc["dimension"]
    stride, step = {}, 1
    for name, n in reversed(list(zip(ids, size))):
        stride[name] = step
        step *= n
    for name, n in zip(ids, size):
        if name not in ("nrg_bal", "time") and n != 1:
            raise ValueError("váratlan dimenzió: %s=%d" % (name, n))
    bal = dim["nrg_bal"]["category"]["index"]
    times = dim["time"]["category"]["index"]
    values, status = doc.get("value", {}), doc.get("status", {})
    months, notes = [], []
    for month, t_i in sorted(times.items()):
        row, provisional = {"t": month}, False
        for code, key in FIELDS.items():
            raw = None
            if code in bal:
                pos = str(bal[code] * stride["nrg_bal"] + t_i * stride["time"])
                raw = values.get(pos)
                provisional = provisional or (key in MAIN and status.get(pos) == "p")
            row[key] = None if raw is None else round(raw / 3.6, 1)   # 1 GWh = 3,6 TJ
        if all(row[k] is None for k in MAIN):
            continue
        row["provisional"] = provisional
        if all(row[k] is not None for k in MAIN):
            # csak ellenőrzés: az egyéb forrás (nagyon kicsi tétel) hiánya itt nem változtat a közölt számokon
            calc = row["prod"] + (row["other"] or 0) + row["imp"] - row["exp"] - row["stock"]
            if abs(calc - row["cons"]) > max(30.0, 0.01 * abs(row["cons"])):
                notes.append("%s: a tételekből számolt felhasználás (%.0f GWh) eltér a közölttől (%.0f GWh)" % (month, calc, row["cons"]))
        months.append(row)
    return months, notes


def build(doc, now=None):
    months, notes = parse(doc)
    now = now or dt.datetime.now(dt.timezone.utc)
    return {"source": "Eurostat", "dataset": DATASET, "geo": "HU", "unit": "GWh (GCV)", "link": LINK,
            "updated": doc.get("updated"), "retrieved_utc": now.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "months": months, "notes": notes}


def main(argv=None, fetcher=fetch):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", default="gazmerleg.json")
    ap.add_argument("--dry-run", action="store_true", help="nem ír fájlt")
    args = ap.parse_args(argv)
    out = build(fetcher())
    if not out["months"]:
        sys.exit("Az Eurostat válaszában nincs havi adat; a %s nem íródik felül." % args.out)
    last = out["months"][-1]
    print("Eurostat %s: %d hónap, utolsó: %s (felhasználás: %s GWh)%s" % (
        DATASET, len(out["months"]), last["t"], last["cons"], ", figyelmeztetés: %d" % len(out["notes"]) if out["notes"] else ""))
    if args.dry_run:
        for note in out["notes"][:10]:
            print("  -", note)
        return 0
    with open(args.out, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
