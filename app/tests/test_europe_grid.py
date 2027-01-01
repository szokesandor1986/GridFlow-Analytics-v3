#!/usr/bin/env python3
"""A kezdőlap hálózati rétege (assets/gfeugrid.js): egyezik a forrásból épített változattal, minden feszültségszint megvan, és a vezetékek a térkép területén, a helyükön vannak."""
import json
import math
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import build_europe_grid as bg  # noqa: E402

bad = 0


def check(cond, what):
    global bad
    print(("  ok   " if cond else "  HIBA ") + what)
    bad += not cond


r = subprocess.run([sys.executable, str(ROOT / "scripts" / "build_europe_grid.py"), "--check"], capture_output=True, text=True)
check(r.returncode == 0, "a gfeugrid.js a forrás rajzából épített változat " + r.stderr.strip())
text = (ROOT / "assets" / "gfeugrid.js").read_text(encoding="utf-8")
levels = json.loads(re.search(r"var D=(\{.*?\});if", text, re.S).group(1))["levels"]
check({x["k"] for x in levels} == {"750", "400", "330", "220", "110"}, "öt szint: %s" % ", ".join(x["v"] for x in levels))
count = {x["v"]: x["d"].count("M") for x in levels}
check(count["380–400"] > 1500 and count["220"] > 2500 and count["300–330"] > 400, "a vonalak száma szintenként: %s" % count)
points, seg = [], {}
for x in levels:
    for part in x["d"].split("M")[1:]:
        v = [int(q) / 10 for q in re.findall(r"-?\d+", part)]
        line = [(v[0], v[1])]
        for i in range(2, len(v), 2):
            line.append((line[-1][0] + v[i], line[-1][1] + v[i + 1]))
        points += line
        seg.setdefault(x["k"], []).extend(zip(line, line[1:]))
check(all(0 <= a <= bg.X_MAX + .2 and bg.Y_MIN - .2 <= b <= bg.Y_MAX + .2 for a, b in points), "minden pont a térkép kivágásán belül van (%d pont)" % len(points))
to = bg.projection()


def away(k, lon, lat):
    """A k szint legközelebbi vezetékének távolsága a helytől, a térkép egységében (egy egység kb. 7 km)."""
    x, y = to(lon, lat)
    best = 1e9
    for (a, b), (c, d) in seg[k]:
        q = (c - a) ** 2 + (d - b) ** 2
        u = max(0, min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / q)) if q else 0
        best = min(best, math.hypot(x - a - u * (c - a), y - b - u * (d - b)))
    return best


city = {n: round(away("400", *at), 1) for n, at in {"Budapest": (19.04, 47.5), "Párizs": (2.35, 48.85), "Madrid": (-3.7, 40.4), "Róma": (12.5, 41.9)}.items()}
check(max(city.values()) < 8, "400 kV-os vezeték van a nagyvárosok közelében: %s" % city)
check(away("330", 24.1, 56.95) < 5 < away("400", 24.1, 56.95), "Rigánál 330 kV-os hálózat van, nem 400-as")
check("nem hivatalos" in text and "ENTSO-E" in text and len(text) < 200_000, "a forrás és a korlát a fájlban is olvasható; %d KB" % (len(text.encode()) // 1024))
print("MINDEN OK" if not bad else "%d HIBA" % bad)
sys.exit(1 if bad else 0)
