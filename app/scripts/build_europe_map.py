"""A főoldal Európa-térképének alapja (E09): egyszerűsített alakok, feliratpontok és határátkelők -> assets/gfeumap.js

Használat (app/ könyvtárból):  python scripts/build_europe_map.py
Forrás:   europe-geo.json (Natural Earth, közkincs). A kimenet a tárban van, a közzététel nem futtatja; shapely kell hozzá.
Alakok:   ahol az ENTSO-E árzónákra bontja az országot (NO, SE, DK, IT), ott árzónánként; tizedképpontos, relatív útvonalak.
Felirat:  a legnagyobb rész belsejébe írható legnagyobb kör középpontja és sugara (ennyi hely van a számnak).
Határok:  országpáronként egy rövid szakasz, amely ott keresztezi a határt, ahol a két ország közti egyenes; tengeri kapcsolatnál a két
          part legközelebbi pontjai között halad. Az áramlás pontjai ezen futnak."""
import json
import math
import os
import re
import sys

from shapely.geometry import LineString, MultiPolygon, Point, Polygon
from shapely.ops import nearest_points, polylabel, unary_union

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
sys.path.insert(0, ROOT)
import collector  # noqa: E402

OUT = os.path.join(ROOT, "assets", "gfeumap.js")
SPLIT = ("NO", "SE", "DK", "IT")
CONTEXT = ("RU", "BY", "TR", "IS", "MT")          # csak háttér: nincs róluk adatunk
SKIP = ("AZ", "AM", "GE")                         # a térkép kivágásán kívül
TOL, MIN_AREA, HALF = 0.35, 1.2, 13.0
PROJ = (55.1485, 13.9083, 857.9, 492.4336, 382.9486)   # területtartó vetület: középpont (szélesség, hosszúság), lépték, eltolás
# A Krím az Ukrajnához tartozó, nemzetközileg elismert határ szerint (ENSZ-közgyűlés 68/262.); a Natural Earth alapkészlete a tényleges ellenőrzést rajzolja
CRIMEA = [(32.2, 45.2), (33.5, 46.12), (34.45, 46.12), (34.9, 45.95), (35.35, 45.4), (36.62, 45.47), (36.62, 44.2), (32.2, 44.2)]


def flat(lon, lat):
    f0, l0, k, x0, y0 = PROJ
    f, d, f0 = math.radians(lat), math.radians(lon - l0), math.radians(f0)
    q = k * math.sqrt(2 / (1 + math.sin(f0) * math.sin(f) + math.cos(f0) * math.cos(f) * math.cos(d)))
    return x0 + q * math.cos(f) * math.sin(d), y0 - q * (math.cos(f0) * math.sin(f) - math.sin(f0) * math.cos(f) * math.cos(d))


def with_crimea(zones):
    """Az európai alakok (zóna -> sokszögek) úgy, hogy a Krím Ukrajnáé; a közös határvonal eltűnik belőle."""
    box = Polygon([flat(*p) for p in CRIMEA])
    ua = unary_union(zones["UA"] + [p.intersection(box) for p in zones["RU"]]).buffer(0.25, join_style=2).buffer(-0.25, join_style=2)
    ru = unary_union(zones["RU"]).difference(box)
    return {**zones, "UA": sorted(getattr(ua, "geoms", [ua]), key=lambda p: -p.area), "RU": sorted(getattr(ru, "geoms", [ru]), key=lambda p: -p.area)}


def polygons(d):
    out = []
    for part in re.split(r"(?=M)", d):
        n = [float(x) for x in re.findall(r"-?\d+\.?\d*", part)]
        ring = list(zip(n[::2], n[1::2]))
        if len(ring) >= 4:
            p = Polygon(ring).buffer(0)
            out += list(p.geoms) if isinstance(p, MultiPolygon) else [p]
    return sorted((p for p in out if not p.is_empty), key=lambda p: -p.area)


def path(polys):
    out = ""
    for i, p in enumerate(polys):
        if i and p.area <= MIN_AREA:
            continue
        pts = [(round(x * 10), round(y * 10)) for x, y in p.simplify(TOL).exterior.coords[:-1]]
        out += "M%d %dl" % pts[0]
        step = ["%d %d" % (b[0] - a[0], b[1] - a[1]) for a, b in zip(pts, pts[1:]) if a != b]
        out += " ".join(step).replace(" -", "-") + "z"
    return out


def crossing(a, b, la, lb):
    """A határt keresztező rövid szakasz a-ból b-be: [x1, y1, x2, y2]."""
    line = LineString([la, lb])
    near = a.buffer(1.2).intersection(b.buffer(1.2))
    if not near.is_empty:                                       # szárazföldi határ: az egyeneshez legközelebbi pontja
        parts = list(near.geoms) if hasattr(near, "geoms") else [near]
        main = max(parts, key=lambda g: g.area)
        on = line.intersection(main)
        mid = on.centroid if not on.is_empty else nearest_points(main, line)[0]
        half = min(HALF, 0.36 * line.length)
    else:                                                       # tengeri kapcsolat: parttól partig, két oldalt kicsit a szárazföldre nyúlva
        p, q = nearest_points(a, b)
        mid, half = Point((p.x + q.x) / 2, (p.y + q.y) / 2), p.distance(q) / 2 + 5
        line = LineString([p, q])
    (x1, y1), (x2, y2) = line.coords[0], line.coords[-1]
    k = half / math.hypot(x2 - x1, y2 - y1)
    dx, dy = (x2 - x1) * k, (y2 - y1) * k
    return [round(v, 1) for v in (mid.x - dx, mid.y - dy, mid.x + dx, mid.y + dy)]


def main():
    geo = json.load(open(os.path.join(ROOT, "europe-geo.json"), encoding="utf-8"))
    parent = {s: ("IT" if s.startswith("IT_") else p) for s, p in geo["subParent"].items()}
    shapes, labels, ctx, whole = {}, {}, {}, {}
    for z, polys in with_crimea({z: polygons(d) for z, d in geo["zones"].items()}).items():
        if z in SKIP:
            continue
        whole[z] = unary_union([p for i, p in enumerate(polys) if i == 0 or p.area > MIN_AREA])
        if z in CONTEXT:
            ctx[z] = path(polys)
            continue
        for s, ps in ([(s, polygons(geo["sub"][s])) for s in geo["sub"] if parent[s] == z] if z in SPLIT else [(z, polys)]):
            shapes[s] = path(ps)
            c = polylabel(ps[0], 0.2)
            labels[s] = [round(c.x, 1), round(c.y, 1), round(ps[0].exterior.distance(c), 1)]
    at = {z: max(list(g.geoms) if hasattr(g, "geoms") else [g], key=lambda p: p.area) for z, g in whole.items()}
    at = {z: polylabel(p, 0.5) for z, p in at.items()}
    links = {}
    for a, b in collector.EUROPE_PAIRS:
        a2, b2 = ("IT" if v == "IT_NORD" else v for v in (a, b))
        if a2 in whole and b2 in whole:
            links["%s-%s" % (a, b)] = crossing(whole[a2], whole[b2], at[a2], at[b2])
    data = {"shapes": shapes, "outline": {z: path(polygons(geo["zones"][z])) for z in SPLIT}, "ctx": ctx, "labels": labels, "parent": {s: p for s, p in parent.items() if s in shapes}, "links": links,
            "proj": list(PROJ)}
    text = ("/* EuroPhase – a főoldal Európa-térképének alapja. A scripts/build_europe_map.py írja, kézzel ne szerkeszd.\n"
            "   Forrás: Natural Earth (közkincs). shapes, ctx: útvonalak tizedképpontban (scale(.1)); outline: a zónákra bontott országok egyben; labels: [x, y, szabad sugár];\n"
            "   links: a határt keresztező szakasz [x1, y1, x2, y2]; proj: a területtartó vetület középpontja, léptéke és eltolása. */\n"
            "(function(root){var D=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";if(typeof module===\"object\"&&module.exports)module.exports=D;root.GFEuMap=D;})"
            "(typeof window!==\"undefined\"?window:globalThis);\n")
    with open(OUT, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(text)
    print("assets/gfeumap.js: %d KB, %d zóna, %d határ" % (len(text) // 1024, len(shapes), len(links)))


if __name__ == "__main__":
    main()
