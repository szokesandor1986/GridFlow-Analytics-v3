#!/usr/bin/env python3
"""Részletes Európa-térkép a nagyítható térképekhez (E72): Natural Earth 1:10 000 000 -> assets/gfeumap10.js

Használat (app/ könyvtárból):  python scripts/build_europe_map10.py <könyvtár az ne_10m_admin_0_countries.geojson és ne_10m_lakes.geojson fájllal>
Forrás:   Natural Earth 5.x (közkincs), https://github.com/nvkelso/natural-earth-vector/tree/master/geojson. A kimenet a tárban van; shapely 2.1+ kell hozzá.
Vetület:  ugyanaz a területtartó vetület és képpontrendszer, mint a gfeumap.js-é; itt ötvenedképpontos útvonalak (scale(.02)).
Határok:  a szomszédok közös határa az egyszerűsítés után is ugyanaz a vonal (coverage_simplify).
Zónák:    az árzónákra bontott országokban (NO, SE, DK, IT) a belső zónahatár a gfeumap.js-é, a part és az államhatár a részletes."""
import json
import math
import os
import re
import sys

import numpy as np
import shapely
from shapely.geometry import MultiPolygon, Polygon, box, shape
from shapely.ops import polylabel

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import build_europe_map as B  # noqa: E402

OUT = os.path.join(ROOT, "assets", "gfeumap10.js")
PROJ = [55.1485, 13.9083, 857.9, 492.4336, 382.9486]
VIEW = box(80, 100, 980, 820)                           # a térképek legnagyobb kivágata, a képpontrendszerben
TOL, MIN_AREA, MIN_LAKE, UNIT_KM, GRID = 0.13, 0.25, 4, 6371 / 857.9, 50      # GRID: ennyi lépés egy térképegység
OURS = ["GB", "UA", "CH", "SE", "ES", "SK", "SI", "RS", "RO", "PT", "PL", "NO", "NL", "ME", "MD", "MK", "DE", "LU", "LT", "LV", "XK", "IT", "IE", "HU", "GR", "FR", "FI", "EE", "DK", "CZ", "CY", "HR", "BG", "BA", "BE", "AT", "AL"]
ADD = {"AX": "FI"}                                       # Åland Finnország része


def project(x, y):
    a, c, d = np.radians(y), math.radians(PROJ[0]), np.radians(x - PROJ[1])
    k = np.sqrt(2 / (1 + math.sin(c) * np.sin(a) + math.cos(c) * np.cos(a) * np.cos(d)))
    return PROJ[2] * k * np.cos(a) * np.sin(d) + PROJ[3], -PROJ[2] * k * (math.cos(c) * np.sin(a) - math.sin(c) * np.cos(a) * np.cos(d)) + PROJ[4]


def flat(geom):
    """Vetítés és kivágás. A messze fekvő rész (tengerentúl, Szibéria) előbb kimarad, mert a vetületben torzulna."""
    near = polys(geom.intersection(box(-45, 18, 75, 85)))
    return shapely.make_valid(shapely.transform(MultiPolygon(near), lambda q: np.column_stack(project(q[:, 0], q[:, 1])))).intersection(VIEW) if near else None


def polys(g):
    return [p for p in (g.geoms if hasattr(g, "geoms") else [g]) if isinstance(p, Polygon) and not p.is_empty] if not hasattr(g, "geoms") else [q for p in g.geoms for q in polys(p)]


def path(g, least=MIN_AREA):
    out = ""
    for i, p in enumerate(sorted(polys(g), key=lambda p: -p.area)):
        if i and p.area < least:
            continue
        for r, ring in enumerate([p.exterior, *p.interiors]):
            if r and Polygon(ring).area < least:
                continue
            pts = [(round(x * GRID), round(y * GRID)) for x, y in ring.coords[:-1]]
            pts = [q for q, prev in zip(pts, pts[-1:] + pts[:-1]) if q != prev]
            if len(pts) < 3:
                continue
            out += "M%d %dl" % pts[0] + " ".join("%d %d" % (b[0] - a[0], b[1] - a[1]) for a, b in zip(pts, pts[1:])).replace(" -", "-") + "z"
    return out


def split(whole, parts):
    """Az ország részletes alakja a durva zónák szerint felosztva: mindenhol a legközelebbi zónáé."""
    left, out = whole, {}
    for z, p in parts.items():
        out[z] = whole.intersection(p)
    for reach in (0.3, 0.8, 2, 5, 12, 40):
        for z, p in parts.items():
            left = whole.difference(shapely.union_all(list(out.values())))
            if left.is_empty:
                return out
            out[z] = shapely.union_all([out[z], left.intersection(p.buffer(reach))])
    return out


def main():
    src = sys.argv[1]
    feats = json.load(open(os.path.join(src, "ne_10m_admin_0_countries.geojson"), encoding="utf-8"))["features"]
    land = {}
    for f in feats:
        z = f["properties"]["ISO_A2_EH"]
        z = f["properties"]["ADM0_A3"] if z == "-99" else ADD.get(z, z)
        g = flat(shape(f["geometry"]))
        if g is not None and not g.is_empty:
            land.setdefault(z, []).append(g)
    # A Krím az Ukrajnához tartozó, nemzetközileg elismert határ szerint (ENSZ-közgyűlés 68/262.); a Natural Earth alapkészlete a tényleges ellenőrzést rajzolja
    kr = flat(Polygon([(32.2, 45.2), (33.5, 46.12), (34.45, 46.12), (34.9, 45.95), (35.35, 45.4), (36.62, 45.47), (36.62, 44.2), (32.2, 44.2)]))
    moved = [g.intersection(kr) for g in land["RU"]]
    land["RU"], land["UA"] = [g.difference(kr) for g in land["RU"]], land["UA"] + moved
    keys = sorted(land)
    thin = shapely.coverage_simplify(np.array([shapely.union_all(land[z]) for z in keys], dtype=object), TOL)
    land = {z: shapely.make_valid(g) for z, g in zip(keys, thin)}
    geo = json.load(open(os.path.join(ROOT, "europe-geo.json"), encoding="utf-8"))
    coarse = {s: shapely.union_all(B.polygons(d)) for s, d in geo["sub"].items()}
    parent = {s: ("IT" if s.startswith("IT_") else p) for s, p in geo["subParent"].items()}
    shapes, labels, ctx = {}, {}, {}
    for z in keys:
        if z not in OURS:
            ctx[z] = path(land[z], 2.5)
            continue
        kids = {s: coarse[s] for s in parent if parent[s] == z}
        for s, g in ({z: land[z]} if not kids else {z: land[z], **split(land[z], kids)}).items():
            shapes[s] = path(g)
            big = max(polys(g), key=lambda p: p.area)
            c = polylabel(big, 0.1)
            labels[s] = [round(c.x, 1), round(c.y, 1), round(big.exterior.distance(c), 1), round(g.area * UNIT_KM ** 2)]
    lakes = ""
    for f in json.load(open(os.path.join(src, "ne_10m_lakes.geojson"), encoding="utf-8"))["features"]:
        g = flat(shape(f["geometry"]))
        if g is not None and g.area > MIN_LAKE:
            lakes += path(g.simplify(TOL), MIN_LAKE)
    data = {"shapes": shapes, "ctx": ctx, "lakes": lakes, "labels": labels, "scale": 1 / GRID, "km": round(UNIT_KM, 4)}
    text = ("/* EuroPhase – részletes Európa-térkép a nagyítható térképekhez. A scripts/build_europe_map10.py írja, kézzel ne szerkeszd.\n"
            "   Forrás: Natural Earth 1:10 000 000 (közkincs). shapes, ctx, lakes: útvonalak ötvenedképpontban (scale(.02)), a gfeumap.js vetületében;\n"
            "   labels: [x, y, szabad sugár, terület km²]; km: egy térképegység kilométerben. */\n"
            "(function(root){var D=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";if(typeof module===\"object\"&&module.exports)module.exports=D;root.GFEuMap10=D;})"
            "(typeof window!==\"undefined\"?window:globalThis);\n")
    with open(OUT, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(text)
    print("assets/gfeumap10.js: %d KB, %d alak, %d háttérország; pontok: %d" % (len(text) // 1024, len(shapes), len(ctx), len(re.findall(r"-?\d+[ -]", text)) // 2))
    for z in ("HU", "DE", "FR", "IT", "NO"):
        print(z, labels[z])


if __name__ == "__main__":
    main()
