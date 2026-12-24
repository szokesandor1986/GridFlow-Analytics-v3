#!/usr/bin/env python3
"""Hálózati frekvencia a Mérnöki nézet (muszaki.html) frekvencia-szekcióihoz. Kimenet: frequency.json.

Forrás: Energy-Charts API (Fraunhofer ISE), GET /v2/frequency: a kontinentális európai szinkronterület
(RG Continental Europe) hálózati frekvenciája, 1 másodperces felbontásban. Kulcs nem kell.
Licenc: CC BY 4.0, forrásmegjelölés: energy-charts.info (az oldalon szerepel).

Tartalék út: ha az API egy napra nem ad adatot (hiba, leállás), ugyanaz a mérés a frekvenciadiagram napi fájljából
jön (www.energy-charts.info/charts/frequency/data/de/day_ÉÉÉÉ_HH_NN.json; 1 s, UTC). A szolgáltató szerint a
diagramok JSON-fájljai nem kereskedelmi és újságírói célra, forrásmegjelöléssel szabadon használhatók
(energy-charts.info/llms.txt). Szerverhiba után ebben a futásban az API-t már nem várjuk ki.

A nyers másodperces adatot nem tároljuk. Naponta (UTC-nap) összesítünk:
  átlag, minimum és maximum (időponttal), szórás, az 50 Hz körüli ±50 mHz és ±100 mHz sávon kívül töltött
  idő aránya, a legnagyobb frekvenciaváltozási sebesség (10 s-os átlagok különbségéből), és hisztogram (10 mHz-es
  sávok, -200..+200 mHz, a szélén túlcsorduló sávval). Az utolsó 24 órára percenkénti min/átlag/max sorozat készül.

Korlát: 2 kérés/perc (burst 4), a 429-es válasz Retry-After fejlécét tiszteletben tartjuk. Ezért egy futás
legfeljebb néhány napot kér le (a mai és a tegnapi nap mindig, a hiányzó régebbi napok a legújabbtól visszafelé),
és a hiányzó napok futásról futásra pótlódnak.

Futtatás:  python freq.py --out frequency.json
"""
import argparse
import json
import math
import os
import sys
import time
from datetime import date, datetime, timedelta, timezone

import numpy as np

BASE = "https://api.energy-charts.info"
ENDPOINTS = ("/v2/frequency", "/frequency")     # a v2 az elsődleges, a v1 tartalék
STATIC = "https://www.energy-charts.info/charts/frequency/data/de/day_{:%Y_%m_%d}.json"     # a diagram napi fájlja
STATIC_TIMEOUT = 60.0                           # a fájl kb. 2 MB
STATIC_TRIES, STATIC_PAUSE = 3, 25.0            # a mai fájlt kb. percenként felülírják, írás közben üres (kb. 20 s)
RETRY_DAYS = 7                                  # a nem elérhető napot ennyi naponta próbáljuk újra
MAX_FAILS = 3                                   # ennyi sikertelen futás után a hibás nap sem tartja fel a visszapótlást
MIN_REQUEST = 10.0                              # ennél kevesebb maradék időben (s) már nem indul új kérés
F0 = 50.0
EDGES = [round(F0 + k * 0.01, 2) for k in range(-20, 21)]       # 49,80 .. 50,20 Hz
HIST_LABELS = ["<-200"] + [f"{k * 10}..{(k + 1) * 10}" for k in range(-20, 20)] + [">+200"]   # mHz


class OutOfTime(Exception):
    """A futás időkerete letöltés közben fogyott el; ez nem a forrás hibája."""


class Http:
    """get(url, params, headers) -> kiértékelt JSON; hibára kivétel status_code és retry_after attribútummal."""

    def get(self, url, params=None, headers=None, timeout=120, deadline=None):
        import requests
        with requests.get(url, params=params, headers=headers, timeout=timeout, stream=True) as r:
            if r.status_code >= 400:
                err = RuntimeError(f"HTTP {r.status_code}")
                err.status_code = r.status_code
                try:
                    err.retry_after = int(r.headers.get("Retry-After", ""))
                except ValueError:
                    err.retry_after = None
                raise err
            # A timeout csak két adatcsomag közti várakozást korlátozza, a lassan csordogáló letöltést nem.
            body = bytearray()
            for chunk in r.iter_content(1 << 16):
                body += chunk
                if deadline is not None and time.monotonic() > deadline:
                    raise OutOfTime(f"a letöltés {len(body)} bájtnál elérte az időkeretet")
        return json.loads(bytes(body))


class Throttle:
    """Legalább `gap` másodperc két kérés között (2 kérés/perc -> 31 s)."""

    def __init__(self, gap=31.0):
        self.gap, self.last = gap, 0.0

    def wait(self, deadline=None):
        """False, ha a várakozás után a határidőig már nem maradna idő egy kérésre (ekkor nem is vár)."""
        d = self.last + self.gap - time.monotonic()
        if deadline is not None and time.monotonic() + max(d, 0.0) > deadline - MIN_REQUEST:
            return False
        if d > 0:
            time.sleep(d)
        self.last = time.monotonic()
        return True


def parse_series(js):
    """Válasz -> (epoch másodpercek, Hz) numpy tömbök. Érti a v2 borítékot és a v1 oszlopos alakot.
    Hiányzó és hihetetlen (45..55 Hz-en kívüli) értékek kimaradnak."""
    t, f = [], []
    if isinstance(js.get("data"), list) and js["data"] and isinstance(js["data"][0], dict) and "timestamp" in js["data"][0]:
        ids = [s.get("id") for s in js.get("series") or []]
        pick = next((i for i in ids if i and "freq" in str(i).lower()), ids[0] if ids else None)
        for rec in js["data"]:
            vals = rec.get("values") or {}
            v = vals.get(pick) if pick in vals else (next(iter(vals.values()), None) if vals else None)
            if v is None:
                continue
            t.append(datetime.fromisoformat(str(rec["timestamp"]).replace("Z", "+00:00")).timestamp())
            f.append(float(v))
    elif "unix_seconds" in js:
        ts = js["unix_seconds"]
        arr = next((v for k, v in js.items() if k != "unix_seconds" and isinstance(v, list) and len(v) == len(ts)
                    and (not v or not isinstance(v[0], (dict, list)))), None)
        if arr is None:
            return np.array([]), np.array([])
        for a, b in zip(ts, arr):
            if b is not None:
                t.append(float(a))
                f.append(float(b))
    return clean_series(t, f)


def clean_series(t, f):
    """A hihetetlen értékek kihagyása és időrendbe rakás."""
    t, f = np.asarray(t, dtype=float), np.asarray(f, dtype=float)
    ok = np.isfinite(f) & (f > 45) & (f < 55)
    t, f = t[ok], f[ok]
    o = np.argsort(t, kind="stable")
    return t[o], f[o]


def parse_static(js, day):
    """A diagram napi fájlja (sorozatok listája) -> (epoch másodpercek, Hz). Csak a frekvencia sorozat, UTC időbélyeggel és
    a kért naphoz tartozó pontokkal fogadható el; bármi más szerkezet hiba, nem találgatunk."""
    series = next((s for s in js if isinstance(s, dict) and any(
        str(n.get("en", "")).startswith("Frequency") for n in s.get("name") or [] if isinstance(n, dict))), None
    ) if isinstance(js, list) else None
    if not series or series.get("timeZone") != "UTC" or series.get("xAxisFormat") != "unixTime":
        raise ValueError("ismeretlen szerkezetű napi fájl")
    ms, hz = series.get("xAxisValues") or [], series.get("data") or []
    if len(ms) != len(hz):
        raise ValueError("a napi fájlban eltérő hosszú az idő- és az értéksor")
    start = datetime.fromisoformat(day + "T00:00:00+00:00").timestamp()
    pairs = [(a / 1000.0, b) for a, b in zip(ms, hz) if b is not None and start <= a / 1000.0 < start + 86400]
    return clean_series([a for a, _ in pairs], [float(b) for _, b in pairs])


def iso_utc(sec):
    return datetime.fromtimestamp(float(sec), tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def day_stats(t, f):
    n = len(f)
    if n == 0:
        return None
    dev = f - F0
    blocks = (t // 10).astype(np.int64)
    ub, inv = np.unique(blocks, return_inverse=True)
    bm = np.bincount(inv, weights=f) / np.bincount(inv)
    dfdt = 0.0
    if len(ub) > 1:
        adj = np.diff(ub) == 1
        d = np.abs(np.diff(bm))[adj] * 1000 / 10.0          # mHz/s
        dfdt = float(d.max()) if len(d) else 0.0
    hist = np.histogram(f, bins=[0.0] + EDGES + [100.0])[0]
    imin, imax = int(np.argmin(f)), int(np.argmax(f))
    return {
        "n": int(n), "cov": round(n / 86400.0, 3),
        "mean": round(float(f.mean()), 4), "std": round(float(f.std()) * 1000, 2),          # std mHz-ben
        "min": round(float(f[imin]), 3), "min_ts": iso_utc(t[imin]),
        "max": round(float(f[imax]), 3), "max_ts": iso_utc(t[imax]),
        "out50": round(float((np.abs(dev) > 0.05).mean()) * 100, 3),
        "out100": round(float((np.abs(dev) > 0.10).mean()) * 100, 3),
        "dfdt": round(dfdt, 2), "hist": [int(x) for x in hist],
    }


def minute_series(t, f, hours=24):
    if len(f) == 0:
        return None
    end = int(t.max() // 60) * 60
    t0 = end - (hours * 60 - 1) * 60
    m = (t >= t0)
    tt, ff = t[m], f[m]
    idx = ((tt - t0) // 60).astype(np.int64)
    n = hours * 60
    mn, mx, sm, ct = np.full(n, np.inf), np.full(n, -np.inf), np.zeros(n), np.zeros(n)
    np.minimum.at(mn, idx, ff)
    np.maximum.at(mx, idx, ff)
    np.add.at(sm, idx, ff)
    np.add.at(ct, idx, 1)
    ok = ct > 0
    out = lambda a, dec: [round(float(v), dec) if o else None for v, o in zip(a, ok)]    # noqa: E731
    return {"t0": iso_utc(t0), "step": 60, "min": out(mn, 3), "mean": out(np.where(ok, sm / np.maximum(ct, 1), 0), 4), "max": out(mx, 3)}


def fetch_static(http, day, deadline=None):
    """A nap a diagram napi fájljából: ((t, f), None) vagy (None, (ok, HTTP-kód))."""
    if deadline is not None and deadline - time.monotonic() < MIN_REQUEST:
        return None, ("elfogyott a futás időkerete", None)
    start = time.monotonic()
    for attempt in range(STATIC_TRIES):
        limits = {} if deadline is None else {"timeout": min(STATIC_TIMEOUT, deadline - time.monotonic()), "deadline": deadline}
        try:
            t, f = parse_static(http.get(STATIC.format(date.fromisoformat(day)), **limits), day)
            break
        except Exception as exc:  # noqa: BLE001
            print(f"  {day} napi fájl: {exc.__class__.__name__} {exc}", flush=True)
            torn = isinstance(exc, json.JSONDecodeError)          # üres vagy csonka: épp írják, érdemes újrakérni
            enough = deadline is None or deadline - time.monotonic() > STATIC_PAUSE + MIN_REQUEST
            if torn and enough and attempt + 1 < STATIC_TRIES:
                time.sleep(STATIC_PAUSE)
                continue
            return None, (f"{exc.__class__.__name__} {exc}", getattr(exc, "status_code", None))
    print(f"  {day} napi fájl: {len(f)} minta, {time.monotonic() - start:.0f} s", flush=True)
    return ((t, f), None) if len(f) else (None, ("üres napi fájl", 404))


def fetch_day(http, day, throttle, errors, why=None, deadline=None, state=None, notes=None):
    """Egy UTC-nap adata: (t, f) vagy None. 429-nél a Retry-After szerint vár. A why[nap] a sikertelenség oka:
    "missing", ha minden végpont 404-et vagy üres választ adott (a forrásnál nincs adat), "budget", ha a futás
    időkerete fogyott el (a naphoz ez nem róható fel), különben "error". Minden kérés azonnal a naplóba kerül.
    Ha az API nem ad adatot, a nap a diagram napi fájljából jön (fetch_static). A state futáson belül megjegyzi, hogy az
    API nem elérhető, így a következő napoknál nem várjuk ki újra."""
    params = {"start": f"{day}T00:00Z", "end": f"{day}T23:59:59Z"}
    state = {} if state is None else state
    last, absent, out_of_time = None, [], False
    if state.get("api_down"):
        last = state["api_down"]
    for ep in () if state.get("api_down") else ENDPOINTS:
        for attempt in range(3):
            if not throttle.wait(deadline):
                out_of_time = True
                break
            limits = {} if deadline is None else {"timeout": min(120.0, deadline - time.monotonic()), "deadline": deadline}
            start = time.monotonic()
            try:
                t, f = parse_series(http.get(BASE + ep, params=params, **limits))
                print(f"  {day} {ep}: {len(f)} minta, {time.monotonic() - start:.0f} s", flush=True)
                if len(f):
                    return t, f
                last = "üres válasz"
                absent.append(ep)
                break
            except Exception as exc:  # noqa: BLE001
                st = getattr(exc, "status_code", None)
                last = f"{exc.__class__.__name__} {exc}"
                ra = getattr(exc, "retry_after", None)
                print(f"  {day} {ep}: {last}" + (f", Retry-After {ra} s" if ra is not None else "")
                      + f", {time.monotonic() - start:.0f} s", flush=True)
                if isinstance(exc, OutOfTime):
                    out_of_time = True
                    break
                if st == 429:
                    pause = min(ra if ra is not None else 60, 150)
                    if deadline is not None and time.monotonic() + pause > deadline - MIN_REQUEST:
                        out_of_time = True
                        break
                    time.sleep(pause)
                    continue
                if st == 404:
                    absent.append(ep)
                if st in (400, 404, 422):
                    break                         # ez a végpont/paraméter nem jó, próbáljuk a következőt
                if st is None or st >= 500:       # a szolgáltatás vagy a kapcsolat hibás: nem várunk rá, jön a napi fájl
                    state["api_down"] = f"az API ebben a futásban nem érhető el ({f'HTTP {st}' if st else exc.__class__.__name__})"
                    break
                time.sleep(3)
        if out_of_time or state.get("api_down"):
            break
    result, static_failure = fetch_static(http, day, deadline)
    if result:
        if notes is not None:
            notes.append(f"frekvencia {day}: a diagram napi fájljából (API: {last or 'elfogyott a futás időkerete'})")
        return result
    tail = f"; napi fájl: {static_failure[0]}"
    if out_of_time:
        errors.append(f"frekvencia {day}: elfogyott a futás időkerete" + (f" (utolsó válasz: {last})" if last else "") + tail)
    else:
        errors.append(f"frekvencia {day}: {last}{tail}")
    if why is not None:
        absent_everywhere = len(absent) == len(ENDPOINTS) and static_failure[1] == 404
        why[day] = "budget" if out_of_time else "missing" if absent_everywhere else "error"
    return None


def merge_minute(new, old):
    """A részleges lekérés nem törölhet korábban megkapott percet, és nem tolhatja vissza a sorozat végét: a régi és az
    új pontok uniójának utolsó 24 órája marad, ugyanarra a percre az új érték számít."""
    if not new or not old or old.get("step") != new["step"]:
        return new or old
    step = new["step"]
    points = {}
    for m in (old, new):
        t0 = int(datetime.fromisoformat(m["t0"].replace("Z", "+00:00")).timestamp())
        for i, row in enumerate(zip(m["min"], m["mean"], m["max"])):
            if row[1] is not None:
                points[t0 + i * step] = row
    if not points:
        return new
    n = len(new["mean"])
    t0 = max(points) - (n - 1) * step
    rows = [points.get(t0 + i * step, (None, None, None)) for i in range(n)]
    return {"t0": iso_utc(t0), "step": step, "min": [r[0] for r in rows], "mean": [r[1] for r in rows], "max": [r[2] for r in rows]}


def deferred(entry, today):
    """A visszapótlásban most kihagyandó nap: a forrásnál hiányzik, vagy többször is hibázott; hetente újra megpróbáljuk.
    Enélkül egyetlen rossz nap (pl. 2026-09-24, HTTP 404) minden futást elvisz, és a mögötte lévő napok sosem kerülnek sorra."""
    if not entry or (entry.get("reason") != "missing" and entry.get("fails", 0) < MAX_FAILS):
        return False
    try:
        return (today - date.fromisoformat(entry["checked"])).days < RETRY_DAYS
    except (KeyError, ValueError):
        return False


def collect(http, existing=None, today=None, throttle=None, max_fetch=6, keep_days=400, budget=None):
    """budget: ennyi másodperc után nem indul új kérés, a futás a már megkapott adattal tér vissza."""
    deadline = None if budget is None else time.monotonic() + budget
    today = today or datetime.now(timezone.utc).date()
    throttle = throttle or Throttle()
    errors, notes = [], []
    daily = dict((existing or {}).get("daily") or {})
    minute = (existing or {}).get("minute")
    unavailable = dict((existing or {}).get("unavailable") or {})     # {nap: {"reason", "fails", "checked"}}
    todo = [today.isoformat(), (today - timedelta(days=1)).isoformat()]
    for k in range(2, keep_days):
        d = (today - timedelta(days=k)).isoformat()
        if d not in daily and len(todo) < max_fetch and not deferred(unavailable.get(d), today):
            todo.append(d)
    recent = []
    got = 0
    state = {}
    for d in todo:
        why = {}
        r = fetch_day(http, d, throttle, errors, why, deadline, state, notes)
        if r is None:
            if d not in todo[:2] and why.get(d) != "budget":      # a mai és a tegnapi napot mindig újra kérjük
                prev = unavailable.get(d) or {}
                unavailable[d] = {"reason": why.get(d, "error"), "fails": prev.get("fails", 0) + 1, "checked": today.isoformat()}
            continue
        unavailable.pop(d, None)
        got += 1
        st = day_stats(*r)
        if st and st["n"] >= (daily.get(d) or {}).get("n", 0):     # kevesebb mintás válasz nem írja felül a teljesebbet
            daily[d] = st
        if d in todo[:2]:
            recent.append(r)
    if recent:
        t = np.concatenate([x[0] for x in recent])
        f = np.concatenate([x[1] for x in recent])
        o = np.argsort(t, kind="stable")
        minute = merge_minute(minute_series(t[o], f[o]), minute)
    window = {(today - timedelta(days=k)).isoformat() for k in range(keep_days)}
    unavailable = {d: v for d, v in unavailable.items() if d in window and d not in daily}
    absent = sum(1 for v in unavailable.values() if v.get("reason") == "missing")
    missing = len(window - set(daily)) - absent
    if missing:
        notes.append(f"{missing} nap még hiányzik a visszamenőleges sorozatból, a következő futások pótolják")
    if absent:
        notes.append(f"{absent} napot a forrás nem ad (hetente újra megpróbáljuk)")
    keep = sorted(daily)[-keep_days:]
    stamp = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    if not got and existing and existing.get("generated_utc"):
        stamp = existing["generated_utc"]              # nem jött új adat: a fájl nem látszhat frissnek
    return {
        "schema": 1, "generated_utc": stamp,
        "source": "Energy-Charts (Fraunhofer ISE), RG Continental Europe", "license": "CC BY 4.0, energy-charts.info",
        "demo": False, "daily": {d: daily[d] for d in keep}, "minute": minute, "hist_labels": HIST_LABELS,
        "unavailable": dict(sorted(unavailable.items())), "errors": errors, "notes": notes,
    }, got


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", default="frequency.json")
    ap.add_argument("--max-fetch", type=int, default=6, help="legfeljebb ennyi nap kérése egy futásban")
    ap.add_argument("--budget", type=float, default=None,
                    help="másodperc; ezután nem indul új kérés, a megkapott adat kiíródik (a workflow lépéskorlátja alatt legyen)")
    args = ap.parse_args()
    existing = None
    if os.path.exists(args.out):
        try:
            with open(args.out, encoding="utf-8") as fh:
                existing = json.load(fh)
        except (OSError, ValueError):
            existing = None
    out, got = collect(Http(), existing, max_fetch=args.max_fetch, budget=args.budget)
    if not out["daily"]:
        for e in out["errors"]:
            print("  -", e)
        sys.exit("Nem érkezett frekvenciaadat; a frequency.json nem íródik felül.")
    with open(args.out, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
    print(f"Kész: {args.out} | napok: {len(out['daily'])} | most lekérve: {got} | hibák: {len(out['errors'])}")
    for e in out["errors"] + out["notes"]:
        print("  -", e)
    if not got:                         # a korábbi napok kiírva maradnak, de a lépés látszódjon hibásnak
        sys.exit("Ebben a futásban nem érkezett új frekvenciaadat.")


if __name__ == "__main__":
    main()
