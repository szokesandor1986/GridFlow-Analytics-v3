#!/usr/bin/env python3
"""A látványterv (docs/latvanyterv/) mintaadata: egy valódi nap a tárolt adatokból. Nem gyűjt, csak olvas.

    git archive origin/data | tar -x -C <mappa>        # a data ág másolata
    python scripts/build_latvanyterv.py <mappa> <plants-eu.json>

Kimenet: docs/latvanyterv/adat.js (számok) és terkep.js (egyszerűsített országhatárok). Ami a tárolóban nincs meg, az null:
a terv ugyanúgy „nincs adat” jelölést mutat rá, ahogy az éles oldal fogja.
"""
import json
import math
import os
import re
import sys

import pandas as pd
from shapely.geometry import MultiPolygon, Polygon

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import hist_store as hs  # noqa: E402

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
OUT = os.path.join(ROOT, "docs", "latvanyterv")
DAY = pd.date_range("2026-12-24", periods=24, freq="h", tz="Europe/Budapest").tz_convert("UTC")
FULL = ("AT", "CZ", "DE_LU", "HR", "HU", "RO", "RS", "SI", "SK")   # óránkénti részletes termelés van a tárolóban
FUELS = ("nuclear", "hydro", "wind", "solar", "bio", "gas", "coal", "other")
# A europe-geo.json vetülete (területtartó azimutális, 55° é. sz., 14° k. h.) az ismert vetületű országhatárokra illesztve.
LAT0, LON0, SCALE, OX, OY = 55.1485, 13.9083, 857.9, 492.4336, 382.9486


def project(lat, lon):
    a, o, c, d = (math.radians(v) for v in (lat, lon, LAT0, LON0))
    k = math.sqrt(2 / (1 + math.sin(c) * math.sin(a) + math.cos(c) * math.cos(a) * math.cos(o - d)))
    x, y = k * math.cos(a) * math.sin(o - d), -k * (math.cos(c) * math.sin(a) - math.sin(c) * math.cos(a) * math.cos(o - d))
    return round(SCALE * x + OX, 1), round(SCALE * y + OY, 1)


def day(root, zone, cat, col=None):
    """24 óra értéke; hiányzó óra null, hiányzó sorozat None."""
    df = hs.load_partition(root, zone, 2026, cat)
    if df is None:
        return None
    df = df.reindex(DAY)
    pick = lambda c: [None if pd.isna(v) else round(float(v), 1) for v in df[c]]
    if col:
        return pick(col) if col in df and df[col].notna().any() else None
    return {c: pick(c) for c in df.columns if df[c].notna().any()}


def simplify(d, tol=0.35, min_area=1.2):
    polys = []
    for part in re.split(r"(?=M)", d):
        n = [float(x) for x in re.findall(r"-?\d+\.?\d*", part)]
        ring = list(zip(n[::2], n[1::2]))
        if len(ring) >= 4:
            p = Polygon(ring).buffer(0)
            polys += list(p.geoms) if isinstance(p, MultiPolygon) else [p]
    polys = sorted((p for p in polys if not p.is_empty), key=lambda p: -p.area)
    keep = [p for i, p in enumerate(polys) if i == 0 or p.area > min_area]
    out = ""
    for p in keep:
        q = p.simplify(tol)
        out += "M" + "L".join("%g,%g" % (round(x, 1), round(y, 1)) for x, y in q.exterior.coords[:-1]) + "Z"
    return out


def main(data, plants_path):
    root = os.path.join(data, "hist")
    hist = json.load(open(os.path.join(data, "history.json"), encoding="utf-8"))
    geo = json.load(open(os.path.join(ROOT, "europe-geo.json"), encoding="utf-8"))
    plants = json.load(open(plants_path, encoding="utf-8"))
    zones = {}
    for z in sorted(os.listdir(os.path.join(root, "h"))):
        gen, inv = day(root, z, "inv_gen", "gen"), day(root, z, "inv_gen", "inv")
        if gen is None or z in ("CE", "NORD"):
            continue
        row = {"gen": gen, "inv": inv}
        if z in FULL:
            mix = day(root, z, "generation")
            row.update(mix={f: mix[f] for f in FUELS if f in mix}, load=day(root, z, "load", "load"),
                       price=day(root, z, "price_da", "price"), co2=day(root, z, "co2", "intensity"))
        zones[z] = row
    month = hist["months"]["2026-12"]
    out = {
        "day": "2026-12-24", "hours": 24,
        "source": "ENTSO-E Transparency Platform; az EuroPhase tárolt órás adatai",
        "names": {**hist["names"], "UA": "Ukrajna", "IT": "Olaszország", "MK": "Észak-Macedónia", "ME": "Montenegró", "BA": "Bosznia-Hercegovina",
                  "AL": "Albánia", "XK": "Koszovó", "MD": "Moldova", "NO": "Norvégia", "SE": "Svédország", "DK": "Dánia", "IE": "Írország", "GB": "Egyesült Királyság"},
        "price_month": {"label": "2026. december 1–23. átlaga", "zones": {z: v["avg"] for z, v in month["z"].items()}},
        "flows_hu": day(root, "HU", "flow_physical"),
        "zones": zones,
        "plants_source": plants["attribution"],
        "plants": [],
    }
    for p in plants["plants"]:
        if p["lat"] is None:
            continue
        x, y = project(p["lat"], p["lon"])
        out["plants"].append([x, y, round(p["mw"]), plants["types"][p["t"]]["group"], p["c"], p["n"]] + ([p["s"]] if p.get("s") else []))
    group = {"nuclear": "nuclear", "gas": "gas", "coal": "coal", "lignite": "coal", "solar": "solar", "wind": "wind", "hydro": "hydro", "bio": "bio"}
    for p in json.load(open(os.path.join(ROOT, "plants3.json"), encoding="utf-8"))["plants"]:
        if p.get("mw") and p["mw"] >= 100 and p.get("lat"):
            x, y = project(p["lat"], p["lon"])
            out["plants"].append([x, y, round(p["mw"]), group.get(p["fuel"], "other"), "HU", p["name"]])
    os.makedirs(OUT, exist_ok=True)
    dump = lambda o: json.dumps(o, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(OUT, "adat.js"), "w", encoding="utf-8") as fh:
        fh.write("/* Valódi, rögzített minta egy napról; készíti: scripts/build_latvanyterv.py */\nwindow.TERV=" + dump(out) + ";\n")
    shapes = {}
    for k, d in geo["zones"].items():
        subs = [s for s, par in geo["subParent"].items() if par == k and s[:2] in ("NO", "SE", "DK")]
        for s in subs:
            shapes[s] = simplify(geo["sub"][s])
        if not subs and k not in ("AZ", "AM", "GE"):
            shapes[k] = simplify(d)
    with open(os.path.join(OUT, "terkep.js"), "w", encoding="utf-8") as fh:
        fh.write("window.TERV_MAP=" + dump({"shapes": shapes, "labels": geo["labels"]}) + ";\n")
    for f in ("adat.js", "terkep.js"):
        print(f, os.path.getsize(os.path.join(OUT, f)))
    print(len(zones), "zóna,", len(out["plants"]), "erőmű")


if __name__ == "__main__":
    main(*sys.argv[1:3])
