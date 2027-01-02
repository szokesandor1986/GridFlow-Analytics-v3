"""A főoldal Európa-térképének hálózati rétege (E64): az átviteli hálózat vezetékei feszültségszintenként -> assets/gfeugrid.js

Használat (app/ könyvtárból):  python scripts/build_europe_grid.py
Forrás:   data-src/entsoe-grid.json, az ENTSO-E „Interconnected Network of ENTSO-E 2024” térképének rajzából kiolvasva (scripts/extract_entsoe_pdf.py).
          Nem hivatalos adatállomány: a vonalvezetés a térkép rajzának pontosságát követi.
Kimenet:  a gfeumap.js vetületében, tizedképpontos relatív útvonalak; a kimenet a tárban van, a közzététel nem futtatja. shapely kell hozzá.
Az egyenáramú összeköttetések nem ebből jönnek, hanem a gfhvdc.js listájából."""
import json
import math
import os
import re
import sys

from shapely.geometry import LineString
from shapely.ops import linemerge

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
OUT = os.path.join(ROOT, "assets", "gfeugrid.js")
TOL = 0.12                                   # egyszerűsítés a térkép egységében (kb. 0,9 km)
X_MAX, Y_MIN, Y_MAX = 900, 60, 760           # ezen kívül a térkép már elhalványul
ORDER = ("750", "500", "380–400", "300–330", "220", "132–150")      # a jelmagyarázat sorrendje


def outside(lon, lat):
    """Afrika, a Közel-Kelet és a Kanári-szigetek: a főoldal térképén nincs alattuk szárazföld."""
    return lon < -12 or (lon < -1 and lat < 35.95) or (-1 <= lon < 11.7 and lat < 37.6) or (11.7 <= lon < 22 and lat < 35) or (lon > 34.9 and lat < 36) or (lon > 36.6 and lat < 37.1) or lat < 34.4


def projection():
    """A gfeumap.js proj sora: a területtartó azimutális vetület középpontja, léptéke és eltolása."""
    with open(os.path.join(ROOT, "assets", "gfeumap.js"), encoding="utf-8") as f:
        lat0, lon0, scale, dx, dy = json.loads(re.search(r'"proj":\s*(\[[^\]]+\])', f.read()).group(1))
    a, b = math.radians(lat0), math.radians(lon0)

    def to(lon, lat):
        p, d = math.radians(lat), math.radians(lon) - b
        k = math.sqrt(2 / (1 + math.sin(a) * math.sin(p) + math.cos(a) * math.cos(p) * math.cos(d)))
        return scale * k * math.cos(p) * math.sin(d) + dx, -scale * k * (math.cos(a) * math.sin(p) - math.sin(a) * math.cos(p) * math.cos(d)) + dy
    return to


def path(line):
    pts = [(round(x * 10), round(y * 10)) for x, y in line.coords]
    step = ["%d %d" % (b[0] - a[0], b[1] - a[1]) for a, b in zip(pts, pts[1:]) if a != b]
    return "M%d %dl%s" % (*pts[0], " ".join(step).replace(" -", "-")) if step else ""


def build():
    with open(os.path.join(ROOT, "data-src", "entsoe-grid.json"), encoding="utf-8") as f:
        raw = json.load(f)
    to, groups = projection(), {}
    for line in raw["lines"]:
        part = []
        for lon, lat in line["p"] + [(None, None)]:
            xy = None if lon is None or outside(lon, lat) else to(lon, lat)
            if xy and xy[0] <= X_MAX and Y_MIN <= xy[1] <= Y_MAX:
                part.append(xy)
                continue
            if len(part) > 1:
                groups.setdefault((line["k"], line["v"]), []).append(LineString(part))
            part = []
    out = []
    for (k, v), lines in sorted(groups.items(), key=lambda x: ORDER.index(x[0][1])):
        merged = linemerge(lines) if len(lines) > 1 else lines[0]
        parts = list(merged.geoms) if hasattr(merged, "geoms") else [merged]
        out.append({"k": k, "v": v, "d": "".join(path(p.simplify(TOL)) for p in parts)})
    return out


def main():
    levels = build()
    text = ("/* EuroPhase – az európai átviteli hálózat a főoldal térképéhez. A scripts/build_europe_grid.py írja, kézzel ne szerkeszd.\n"
            "   Forrás: ENTSO-E, Interconnected Network of ENTSO-E 2024; a vonalvezetés a térkép rajzából kiolvasott, nem hivatalos adatállomány.\n"
            "   levels: feszültségszint (k: osztály, v: kV), útvonal tizedképpontban (scale(.1)), a gfeumap.js vetületében. */\n"
            "(function(root){var D=" + json.dumps({"levels": levels}, ensure_ascii=False, separators=(",", ":"))
            + ";if(typeof module===\"object\"&&module.exports)module.exports=D;else root.GFEuGrid=D;})(typeof self!==\"undefined\"?self:this);\n")
    if "--check" in sys.argv:
        with open(OUT, encoding="utf-8") as f:
            sys.exit(0 if f.read() == text else "A gfeugrid.js nem egyezik a forrásból épített változattal: futtasd a scripts/build_europe_grid.py programot.")
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(text)
    print("assets/gfeugrid.js: %d KB; %s" % (len(text.encode()) // 1024, ", ".join("%s kV: %d vonal" % (x["v"], x["d"].count("M")) for x in levels)))


if __name__ == "__main__":
    main()
