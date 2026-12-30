#!/usr/bin/env python3
"""Európai rácsos időjárás a kezdőlap mozgó térképéhez (szél, napsugárzás, hőmérséklet, csapadék, felhőzet). Kimenet: wxeu.json.

Forrás: Open-Meteo Forecast API, kulcs nélkül, ugyanaz, mint a magyar rácsé (wxgrid.py); az adat CC BY 4.0, az ingyenes API csak
NEM KERESKEDELMI célra használható. Ritkább rács (1,5° × 2,5°), háromóránkénti értékek: az elmúlt 24 óra és a következő 48 óra, UTC idővel.
Modellérték: a múltbeli óráké a modell legutóbbi elemzése, a jövőbelieké előrejelzés. Nem műszeres mérés.

A fájl alakja azonos a wxgrid.json-éval (GFField.parse olvassa): egész számokra skálázva, időlépésenként egy lista a rácspontokról,
északról délre, nyugatról keletre (index = sor * nx + oszlop); a hiányzó érték null.

Kímélet a forrással: az ingyenes keret percenként 600, naponta 10 000 lekérdezett pont. Egy futás 725 pont, részletekben, szünetekkel;
a workflow hatóránként futtatja.

Futtatás:  python wxeu.py --out wxeu.json
Ha bármelyik részlet nem érkezik meg, a meglévő wxeu.json változatlan marad (hiányos térkép nem kerül ki), és a futás nem áll meg."""
import argparse
import json
import os
import sys
import time
from datetime import datetime, timedelta, timezone

from wxgrid import API, Http, _iso, _q

VARS = {
    "temperature_2m": ("°C", 10),
    "wind_speed_10m": ("m/s", 10),
    "wind_direction_10m": ("°", 1),
    "precipitation": ("mm/óra", 10),
    "shortwave_radiation": ("W/m²", 1),
    "cloud_cover": ("%", 1),
}
LAT0, LAT1, DLAT = 70.0, 34.0, 1.5           # északról délre
LON0, LON1, DLON = -24.0, 46.0, 2.5          # nyugatról keletre; az óceán egy része is benne van, onnan jön az időjárás
NY = int(round((LAT0 - LAT1) / DLAT)) + 1
NX = int(round((LON1 - LON0) / DLON)) + 1
STEP, PAST, AHEAD = 3, 24, 48                # óra
BATCH, PAUSE = 145, 20                       # pont egy kérésben; másodperc két kérés között (percenként legfeljebb ~435 pont)


def grid_points():
    """[(lat, lon)] sorfolytonosan: index = sor * NX + oszlop."""
    return [(round(LAT0 - r * DLAT, 3), round(LON0 + c * DLON, 3)) for r in range(NY) for c in range(NX)]


def fetch(http, pts, sleep=time.sleep):
    """A pontok válaszai sorrendben. Egy részletet kétszer próbál; ha másodszor sem jön meg, kivételt dob."""
    items = []
    for k in range(0, len(pts), BATCH):
        part = pts[k:k + BATCH]
        params = {
            "latitude": ",".join(f"{p[0]:.2f}" for p in part), "longitude": ",".join(f"{p[1]:.2f}" for p in part),
            "hourly": ",".join(VARS), "past_days": 1, "forecast_days": 3,
            "timezone": "UTC", "timeformat": "unixtime", "wind_speed_unit": "ms",
        }
        if k:
            sleep(PAUSE)
        for attempt in (1, 2):
            try:
                js = http.get(API, params)
                if isinstance(js, dict) and js.get("error"):
                    raise RuntimeError(str(js.get("reason", "ismeretlen hiba")))
                got = js if isinstance(js, list) else [js]
                if len(got) != len(part):
                    raise RuntimeError(f"{len(part)} pontból {len(got)} válasz érkezett")
                break
            except Exception:  # noqa: BLE001 – egy átmeneti hiba vagy a perces korlát után még egy próba
                if attempt == 2:
                    raise
                sleep(61)
        items += got
    return items


def build(items, pts, now):
    """A háromóránkénti rács az aktuális háromórás lépéstől 24 órával vissza és 48 órával előre."""
    base = now.astimezone(timezone.utc).replace(minute=0, second=0, microsecond=0)
    base -= timedelta(hours=base.hour % STEP)
    ts = [_iso((base + timedelta(hours=h)).timestamp()) for h in range(-PAST, AHEAD + 1, STEP)]
    cols, bad = [], 0
    for it in items:
        h = it.get("hourly") or {}
        at = {_iso(t): i for i, t in enumerate(h.get("time") or [])}
        idx = [at.get(t) for t in ts]
        if any(i is None for i in idx):
            bad += 1
            cols.append(None)
        else:
            cols.append((h, idx))
    if bad > 0.1 * len(items):
        raise RuntimeError(f"a rácspontok több mint 10%-a hiányos ({bad} / {len(items)})")
    data = {}
    for k, (_u, sc) in VARS.items():
        data[k] = []
        for n in range(len(ts)):
            row = []
            for c in cols:
                arr = c[0].get(k) if c else None
                row.append(_q(arr[c[1][n]], sc) if arr is not None and c[1][n] < len(arr) else None)
            data[k].append(row)
        if all(v is None for row in data[k] for v in row):
            raise RuntimeError(f"nincs egyetlen érték sem: {k}")
    return {
        "schema": 1,
        "generated_utc": now.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "source": "Open-Meteo.com",
        "license": "CC BY 4.0 (nem kereskedelmi használat)",
        "demo": False,
        "grid": {"lat0": LAT0, "lon0": LON0, "dlat": DLAT, "dlon": DLON, "ny": NY, "nx": NX},
        "ts": ts,
        "vars": {k: {"unit": u, "scale": sc} for k, (u, sc) in VARS.items()},
        "data": data,
        "errors": [f"{bad} rácspont hiányos"] if bad else [],
    }


def collect(http, now=None, sleep=time.sleep):
    pts = grid_points()
    return build(fetch(http, pts, sleep), pts, now or datetime.now(timezone.utc))


def main(argv=None, http=None, now=None, sleep=time.sleep):
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="wxeu.json")
    a = ap.parse_args(argv)
    try:
        doc = collect(http or Http(), now, sleep)
    except Exception as e:      # noqa: BLE001 – a közzététel ne álljon meg
        print("Európai időjárás: hiba, a meglévő fájl marad:", e, file=sys.stderr)
        return 0
    tmp = a.out + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, a.out)
    print("wxeu.json: %d pont, %d időpont, %d bájt" % (NY * NX, len(doc["ts"]), os.path.getsize(a.out)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
