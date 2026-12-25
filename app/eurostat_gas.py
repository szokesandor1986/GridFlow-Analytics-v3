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

# Éves gázmérleg: ebben van fogyasztónkénti bontás (a havi táblában nincs). Az éves táblában a készletváltozás
# pozitív értéke KItárolás (a haviban fordítva: ott a betárolás pozitív), ezért itt "stock_draw" a neve.
ANNUAL = "nrg_cb_gas"
ANNUAL_URL = ("https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/" + ANNUAL +
              "?format=JSON&lang=en&geo=HU&unit=TJ_GCV&siec=G3000&sinceTimePeriod=2019")
ANNUAL_LINK = "https://ec.europa.eu/eurostat/databrowser/view/" + ANNUAL + "/default/table"
SOURCES = {"production": ("IPRD",), "other": ("TOS",), "imports": ("IMP",), "exports": ("EXP",), "stock_draw": ("STK_CHG",)}
SECTORS = {
    "households": ("FC_OTH_HH_E",),
    "power": ("TI_EHG_MAPE_E", "TI_EHG_MAPCHP_E", "TI_EHG_APE_E", "TI_EHG_APCHP_E"),   # erőművek (villamos és kapcsolt)
    "heat": ("TI_EHG_MAPH_E", "TI_EHG_APH_E"),                                          # csak hőt adó fűtőművek
    "industry": ("FC_IND_E",),
    "feedstock": ("FC_NE",),                                                            # vegyipari alapanyag
    "services": ("FC_OTH_CP_E",),
    "hydrogen": ("TI_HYDP_E",),
    "energy": ("NRG_E",),                                                               # az energiaipar saját felhasználása
    "losses": ("TRANSL_DL",),
    "agriculture": ("FC_OTH_AF_E", "FC_OTH_FISH_E"),
    "transport": ("FC_TRA_E",),
}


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


def parse_annual(doc):
    """Éves JSON-stat -> évek listája fogyasztónként (GWh). Csak az az év marad, amelyre van összes és háztartási adat."""
    ids, size, dim = doc["id"], doc["size"], doc["dimension"]
    stride, step = {}, 1
    for name, n in reversed(list(zip(ids, size))):
        stride[name] = step
        step *= n
    for name, n in zip(ids, size):
        if name not in ("nrg_bal", "time") and n != 1:
            raise ValueError("váratlan dimenzió: %s=%d" % (name, n))
    bal = dim["nrg_bal"]["category"]["index"]
    values = doc.get("value", {})
    years = []
    for year, t_i in sorted(dim["time"]["category"]["index"].items()):
        def total_of(codes):
            # ha a csoport bármelyik tétele hiányzik, a csoport hiányzik (nem részösszeg, és nem 0)
            raw = [values.get(str(bal[c] * stride["nrg_bal"] + t_i * stride["time"])) if c in bal else None for c in codes]
            return None if any(v is None for v in raw) else round(sum(raw) / 3.6, 1)
        row = {"y": year, "total": total_of(("IC_OBS",)),
               "sources": {k: total_of(c) for k, c in SOURCES.items()},
               "sectors": {k: total_of(c) for k, c in SECTORS.items()}}
        if row["total"] is not None and row["sectors"]["households"] is not None:
            years.append(row)
    return years


def build_annual(doc):
    return {"dataset": ANNUAL, "link": ANNUAL_LINK, "updated": doc.get("updated"), "years": parse_annual(doc)}


def build(doc, now=None):
    months, notes = parse(doc)
    now = now or dt.datetime.now(dt.timezone.utc)
    return {"source": "Eurostat", "dataset": DATASET, "geo": "HU", "unit": "GWh (GCV)", "link": LINK,
            "updated": doc.get("updated"), "retrieved_utc": now.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "months": months, "notes": notes}


def annual_block(fetch_annual, path):
    """A friss éves adat; ha most nem jön (vagy nem kértük), a fájlban már tárolt blokk marad."""
    if fetch_annual is not None:
        try:
            block = build_annual(fetch_annual())
            if block["years"]:
                return block
            print("Figyelmeztetés: az éves gázmérleg üres, a tárolt példány marad.")
        except Exception as err:  # noqa: BLE001
            print("Figyelmeztetés: az éves gázmérleg most nem érhető el (%s), a tárolt példány marad." % type(err).__name__)
    try:
        with open(path, encoding="utf-8") as fh:
            return json.load(fh).get("annual")
    except (OSError, ValueError, AttributeError):
        return None


def main(argv=None, fetcher=fetch, annual_fetcher=None):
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
    if annual_fetcher is None and fetcher is fetch:   # a tesztek saját lekérőt adnak: azoknál nincs hálózati hívás
        annual_fetcher = lambda: fetch(ANNUAL_URL)
    annual = annual_block(annual_fetcher, args.out)
    if annual:
        out["annual"] = annual
        print("Eurostat %s: évek: %s" % (ANNUAL, ", ".join(y["y"] for y in annual["years"])))
    if args.dry_run:
        for note in out["notes"][:10]:
            print("  -", note)
        return 0
    with open(args.out, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
