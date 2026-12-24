#!/usr/bin/env python3
"""Day-ahead árak csak euróban.

Az ENTSO-E néhány zónában nem euróban közli (közölte) az árat, a program viszont mindenhol €/MWh-t ír ki. Átváltási
árfolyamforrásunk nincs, ezért a nem euróban közölt ár nálunk hiányzó adat:
  - új lekérésnél a collector.GroupClient a közölt pénznem alapján dobja el (euro_series),
  - a már eltárolt értékeket ez a modul veszi ki a history.json-ból és a hist/ árfájlokból (a közzététel előtt is).
A history.json-ban a pénznemtől független adat (negatív árú órák száma, a teljes hónap korrelációja) megmarad.

Futtatás:  python eur_only.py --history history.json --hist hist
"""
import argparse
import glob
import json
import os
from datetime import date, datetime, timedelta, timezone

import pandas as pd

# Zóna: (az utolsó nem eurós nap, pénznem) az eltárolt adatra. A tárolt sorokból megállapítva: a zóna és a magyar ár
# aránya a váltás napján ugrik (RO 2021-06-17/18: 4,8-szoros -> 1,0; PL 2019-11; BG 2022-01). Ukrajna a javításig
# végig hrivnyában szerepelt. A javítás utáni lekéréseket a közölt pénznem szűri, nem ez a táblázat.
NON_EUR = {
    "UA": ("2026-12-31", "UAH"),
    "PL": ("2019-11-19", "PLN"),
    "RO": ("2021-06-17", "RON"),
    "BG": ("2022-01-31", "BGN"),
}


def euro_series(frame):
    """(Price, Currency) táblából az eurós árak sorozata és az eldobott pénznemek. Ismeretlen pénznemű ár sem euró."""
    price, currency = frame["Price"], frame["Currency"]
    bad = price.notna() & (currency.astype("string").str.upper() != "EUR").fillna(True)
    dropped = sorted({str(c) for c in currency[bad].fillna("ismeretlen")})
    return pd.to_numeric(price[~bad]), dropped


def scrub_history(history):
    """A history.json havi zónaáraiból eltávolítja a nem eurós átlagot (és az „azonos ár” arányt). Visszatér: [(zóna, hónap)]."""
    removed = []
    for key, month in (history.get("months") or {}).items():
        zones = month.get("z") or {}
        for zone, (until, _) in NON_EUR.items():
            rec = zones.get(zone)
            if rec is None or key > until[:7]:
                continue
            fields = ["avg", "same"] + (["corr"] if key == until[:7] else [])     # a váltás hónapja kevert pénznemű
            if any(rec.get(f) is not None for f in fields):
                removed.append((zone, key))
            for f in fields:
                rec.pop(f, None)
            if not rec:
                del zones[zone]
    return removed


def _bucket_start(key):
    """A hist/ összesített kulcsainak első napja: '2021', '2021-06', '2021-W24', '2021-06-17'."""
    if len(key) == 4:
        return date(int(key), 1, 1)
    if "W" in key:
        return date.fromisocalendar(int(key[:4]), int(key.split("W")[1]), 1)
    if len(key) == 7:
        return date(int(key[:4]), int(key[5:]), 1)
    return date.fromisoformat(key[:10])


def _blank(series, bad):
    for name, values in series.items():
        if isinstance(values, dict):
            _blank(values, bad)
        elif isinstance(values, list):
            for i in bad:
                if i < len(values):
                    values[i] = None


def scrub_price_file(obj, zone):
    """Egy price_da.json tartalma: a nem eurós időszak minden statisztikája hiány lesz (nem nulla ár). Visszatér: érintett darab."""
    until = date.fromisoformat(NON_EUR[zone][0])
    series = obj.get("series") or {}
    if "keys" in obj:                                            # d/w/m/y: a kevert vödör (a váltás előtt indul) is kiesik
        bad = [i for i, k in enumerate(obj["keys"]) if _bucket_start(str(k)) <= until]
        for i in bad:
            if isinstance(obj.get("h"), list) and i < len(obj["h"]):
                obj["h"][i] = 0
    else:                                                        # órás/negyedórás partíció: t0 + i * step
        t0, step = int(obj["t0"]), int(obj["step"])
        end = datetime(until.year, until.month, until.day, tzinfo=timezone.utc) + timedelta(days=1)
        count = max(0, -(-(int(end.timestamp()) - t0) // step))
        first = next(iter(series.values()), [])
        length = len(first) if isinstance(first, list) else 0
        bad = list(range(min(count, length)))
    hit = 0
    first = next(iter(series.values()), None)
    probe = first.get("avg", []) if isinstance(first, dict) else first or []
    hit = sum(1 for i in bad if i < len(probe) and probe[i] is not None)
    if hit:
        _blank(series, bad)
    return hit


def scrub_hist(root):
    """A hist/ tár nem eurós zónáinak árfájljai. Visszatér: {fájl: eltávolított értékek száma}."""
    changed = {}
    for zone in NON_EUR:
        for path in glob.glob(os.path.join(root, "*", zone, "**", "price_da.json"), recursive=True):
            with open(path, encoding="utf-8") as fh:
                obj = json.load(fh)
            hit = scrub_price_file(obj, zone)
            if hit:
                _write(path, obj)
                changed[path] = hit
    if changed:
        _update_manifest(root, changed)
    return changed


def _update_manifest(root, changed):
    """A manifest ne állítson lefedettséget eltávolított árra, és a módosult fájlok hash-e (gyorsítótár-kulcs) is frissüljön."""
    import aggregate                      # itt töltjük be: a gyűjtő is importálja ezt a modult
    import hist_store as hs
    path = os.path.join(root, "manifest.json")
    man = hs.read_json(path)
    if not man:
        return
    files, zones = man.get("files") or {}, set()
    for p in changed:
        rel = os.path.relpath(p, root).replace(os.sep, "/")
        zones.add(rel.split("/")[1])
        if rel in files:
            files[rel] = hs.file_hash(p)
    now = pd.Timestamp(man.get("generated_utc") or datetime.now(timezone.utc))
    for zone in zones:
        cats = ((man.get("zones") or {}).get(zone) or {}).get("cats") or {}
        cat = cats.get("price_da")
        df = hs.load_all(root, zone, "price_da")
        if cat is None or df is None:
            continue
        valid = df.dropna(how="all")
        if valid.empty:                   # egyetlen eurós ár sincs: a zónának nincs ársora
            del cats["price_da"]
            continue
        years = [y for y in cat.get("years", []) if ((valid.index >= hs.year_bounds(y)[0]) & (valid.index < hs.year_bounds(y)[1])).any()]
        cat["years"] = years
        cat["cov"] = {str(y): aggregate.coverage(df, y, now) for y in years}
        cat["first"], cat["last"] = int(valid.index[0].timestamp()), int(valid.index[-1].timestamp())
        if "q_years" in cat:
            cat["q_years"] = [y for y in cat["q_years"] if y in years]
    _write(path, man)


def _write(path, obj):
    with open(path + ".tmp", "w", encoding="utf-8") as fh:
        json.dump(obj, fh, ensure_ascii=False, separators=(",", ":"))
    os.replace(path + ".tmp", path)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--history", help="history.json (helyben módosul)")
    ap.add_argument("--hist", help="a hist/ tár gyökere (helyben módosul)")
    a = ap.parse_args()
    if a.history and os.path.exists(a.history):
        with open(a.history, encoding="utf-8") as fh:
            history = json.load(fh)
        removed = scrub_history(history)
        if removed:
            _write(a.history, history)
        print(f"history.json: {len(removed)} nem eurós zóna-hónap ár eltávolítva")
    if a.hist and os.path.isdir(a.hist):
        changed = scrub_hist(a.hist)
        print(f"hist/: {sum(changed.values())} nem eurós árérték eltávolítva {len(changed)} fájlból")


if __name__ == "__main__":
    main()
