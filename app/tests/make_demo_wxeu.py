#!/usr/bin/env python3
"""Szintetikus (demó) európai rácsos időjárás: demo-wxeu.json. Nem valós mérés vagy előrejelzés; csak a kezdőlap térképének működését mutatja.
Két nyugatról keletre vonuló ciklon csapadéksávval, észak felé hűlő levegő, napi menetű sugárzás; az alakja a wxeu.py kimenetéé.
Futtatás:  python tests/make_demo_wxeu.py"""
import json
import math
import os
import sys
from datetime import datetime, timedelta, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, ".."))
sys.path.insert(0, HERE)
import wxeu  # noqa: E402
from make_demo_wxgrid import solar_elev  # noqa: E402

NOW = datetime(2026, 11, 23, 13, 20, tzinfo=timezone.utc)
LOWS = [(-14.0, 57.0, 0.42, 0.02, 15.0, 5.2), (14.0, 43.5, 0.24, 0.03, 9.0, 3.6)]      # hosszúság, szélesség, mozgás óránként, szélerő, sugár


def main():
    base = NOW.replace(minute=0) - timedelta(hours=NOW.hour % wxeu.STEP)
    ts = [base + timedelta(hours=h) for h in range(-wxeu.PAST, wxeu.AHEAD + 1, wxeu.STEP)]
    data = {k: [] for k in wxeu.VARS}
    for t in ts:
        i = (t - ts[0]).total_seconds() / 3600
        rows = {k: [] for k in wxeu.VARS}
        for lat, lon in wxeu.grid_points():
            u, v, rain, cloud = 4.5 + 2.0 * math.sin(lat * 0.35 + i * 0.04), 1.4 * math.sin(lon * 0.22 - i * 0.03), 0.0, 22 + 16 * math.sin(lat * 0.6 + lon * 0.25 + i * 0.05)
            for lon0, lat0, vx, vy, force, size in LOWS:
                dx, dy = (lon - lon0 - vx * i) * math.cos(math.radians(lat)), lat - lat0 - vy * i
                r = math.hypot(dx, dy) + 1e-6
                s = force * (r / size) * math.exp(1 - r / size)
                u, v = u - s * dy / r, v + s * dx / r
                front = math.exp(-((dx - 0.35 * size - 0.25 * dy) ** 2) / (0.09 * size * size)) * math.exp(-((dy + 0.2 * size) ** 2) / (1.6 * size * size))
                rain += 0.26 * force * front
                cloud += 78 * math.exp(-(r / (1.25 * size)) ** 2) + 40 * front
            speed, cloud = math.hypot(u, v), max(0.0, min(100.0, cloud))
            clear = 1050 * max(0.0, math.sin(math.radians(max(solar_elev(lat, lon, t), 0)))) ** 1.15
            temp = 13.5 - (lat - 40) * 0.72 - 0.16 * max(0.0, lon - 12) + 2.8 * math.sin(math.radians((t.hour + lon / 15 - 9) * 15)) * (1 - cloud / 160)
            for k, x in (("temperature_2m", temp), ("wind_speed_10m", speed), ("wind_direction_10m", (math.degrees(math.atan2(-u, -v)) + 360) % 360),
                         ("precipitation", max(0.0, rain - 0.15)), ("shortwave_radiation", clear * (1 - 0.76 * (cloud / 100) ** 2.2)), ("cloud_cover", cloud)):
                rows[k].append(round(x * wxeu.VARS[k][1]))
        for k in data:
            data[k].append(rows[k])
    doc = {
        "schema": 1, "generated_utc": NOW.strftime("%Y-%m-%dT%H:%M:%SZ"), "source": "DEMO – szintetikus adat, nem valós időjárás",
        "license": "CC BY 4.0 (nem kereskedelmi használat)", "demo": True,
        "grid": {"lat0": wxeu.LAT0, "lon0": wxeu.LON0, "dlat": wxeu.DLAT, "dlon": wxeu.DLON, "ny": wxeu.NY, "nx": wxeu.NX},
        "ts": [t.strftime("%Y-%m-%dT%H:%M:%SZ") for t in ts], "vars": {k: {"unit": u, "scale": s} for k, (u, s) in wxeu.VARS.items()}, "data": data, "errors": [],
    }
    out = os.path.join(HERE, "..", "demo-wxeu.json")
    with open(out, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    print("demo-wxeu.json:", os.path.getsize(out), "bájt")


if __name__ == "__main__":
    main()
