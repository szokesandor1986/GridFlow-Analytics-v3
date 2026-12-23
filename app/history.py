#!/usr/bin/env python3
"""Több éves, havi összesítésű adatsorok az "Európa és trendek" oldalhoz (history.json).

Ritkán fut (hetente, külön workflow), mert évekre visszamenőleg tölt le, de az eredménynek csak a havi
összesítését őrzi meg (kb. 100-200 KB). Inkrementális: a már lezárt éveket nem tölti le újra.

Havi összesítések (helyi, budapesti idő szerinti hónapok):
  - a magyar termelés típusonként (GWh), a nap-részarány, a nap csúcsteljesítménye,
  - fogyasztás: energia, csúcs, minimum; éves terhelési tartamgörbe,
  - maradék terhelés (fogyasztás - nap - szél): déli minimum, esti rámpa (99. percentilis, MW/h),
  - day-ahead ár: átlag, szórás, negatív órák, déli és esti átlagár,
  - nettó import határonként és összesen (GWh), az import a fogyasztás %-ában,
  - szomszédos és fő európai zónák: átlagár, negatív órák, korreláció a magyar árral, azonos árú órák aránya,
  - éves beépített teljesítmény típusonként.

Használat:
    export ENTSOE_TOKEN=...
    python history.py --out history.json [--from-year 2019] [--workers 8] [--budget 1500]
    python history.py --years 2026,2025 --base history.json --out part-0.json     # csak ezek az évek (párhuzamos futáshoz)
    python history.py --merge part-0.json part-1.json --base history.json --out history.json
    python history.py --plan 2 --base history.json                                 # a hiányzó évek 2 évenkénti csoportjai (JSON)
"""
import argparse
import json
import os
import sys
import time

import numpy as np
import pandas as pd

import collector as col
from collector import HOME, NEIGHBOURS, Batch, flatten_types, hourly_mean
from production_types import HYDRO, LEGACY_HYDRO, conflicts_of, normalize_hydro_aliases, mask_conflict_hours

BUD = "Europe/Budapest"
# A magyar ár összehasonlítása: a collector.EUROPE_ZONES zónái (ha egy zónára nincs adat, kimarad).
ZONES = list(col.EUROPE_CORE)
# Az északi és balti országok és az ír zóna országszinten (a collector.ZONE_GROUPS tagzónáit a kliens összevonja), meg Ukrajna: ezeknek a 12 havi
# térképmutatóhoz is kell havi ár. A lassú Balkán-zónák (ME, MK, AL, XK) szándékosan kimaradnak: az időkeretet és a lezárt éveket rontanák.
HIST_EXTRA = ["DK", "NO", "SE", "FI", "EE", "LV", "LT", "IE", "UA"]
ZONES += [z for z in HIST_EXTRA if z not in ZONES]
LDC_Q = list(range(100, -1, -5))        # terhelési tartamgörbe: 100%, 95% ... 0% kvantilis (csúcstól a minimumig)
SCHEMA = 1


def local_hours_in_month(period):
    s = period.start_time.tz_localize(BUD)
    e = (period + 1).start_time.tz_localize(BUD)
    return (e - s) / pd.Timedelta(hours=1)


def to_local(s):
    s = s.copy()
    s.index = s.index.tz_convert(BUD)
    return s


def group_series(by_type):
    """{ENTSO-E típus: órás Series} -> {csoport: Series}. Ismeretlen típus az "egyéb"-be kerül."""
    conflicts = tuple(sorted(set(conflicts_of(by_type.get(HYDRO))) | set(conflicts_of(by_type.get(LEGACY_HYDRO)))))
    if LEGACY_HYDRO in by_type:
        frame, found = normalize_hydro_aliases(pd.DataFrame(by_type))
        conflicts = tuple(sorted(set(conflicts) | set(found)))
        by_type = {k: frame[k] for k in frame.columns}
    res = {}
    for t, s in by_type.items():
        g = col.TYPE_TO_GROUP.get(t, "other")
        res[g] = res[g].add(s, fill_value=0) if g in res else s
    if "hydro" in res:
        res["hydro"] = mask_conflict_hours(res["hydro"], conflicts)
    return res


def f1(x, nd=1):
    return None if x is None or pd.isna(x) else round(float(x), nd)


def monthly_mean_energy_gwh(s, period):
    """A hónap energiája GWh-ban: az elérhető órák átlaga szorozva a hónap óraszámával (hiányzó órák nem nullák).
    A lefedettség 50% alatt nem számolunk."""
    n = local_hours_in_month(period)
    if len(s) < 0.5 * n:
        return None
    return float(s.mean()) * n / 1000.0


def process_year(year, raw, now):
    """Egy év nyers (órás) adatából havi rekordok. raw: load, gen(by_type), price{zone}, imp{code}, exp{code}."""
    months = {}
    load = raw.get("load")
    gen = raw.get("gen") or {}
    groups = group_series(gen) if gen else {}
    solar = groups.get("solar")
    wind = groups.get("wind")
    prices = raw.get("price") or {}
    hu_p = prices.get(HOME)

    resid = None
    if load is not None and solar is not None:
        resid = load.reindex(load.index) - solar.reindex(load.index)
        if wind is not None:
            resid = resid - wind.reindex(load.index).fillna(0)
        resid = resid.dropna()

    # a helyi hónapok listája, amelyekre van bármilyen adat
    srcs = [x for x in (load, hu_p, *groups.values()) if x is not None and len(x)]
    if not srcs:
        return months
    splits = {}
    keys = sorted({k for s in srcs for k in to_local(s).index.strftime("%Y-%m").unique()})
    cur = pd.Period(now.tz_convert(BUD).strftime("%Y-%m"), "M")
    for key in keys:
        per = pd.Period(key, "M")
        if per.year != year:
            continue
        rec = {"partial": bool(per >= cur)}

        def cut(s):
            if s is None or len(s) == 0:
                return None
            sp = splits.get(id(s))
            if sp is None:                      # egy sorozatot egyszer bontunk hónapokra
                ls = to_local(s)
                sp = {k: g for k, g in ls.groupby(ls.index.strftime("%Y-%m"))}
                splits[id(s)] = sp
            r = sp.get(key)
            return r if r is not None and len(r) else None

        # --- termelés
        gen_rec = {}
        for g, s in groups.items():
            r = cut(s)
            if r is not None:
                v = monthly_mean_energy_gwh(r, per)
                if v is not None:
                    gen_rec[g] = f1(v, 1)
        rec["gen"] = gen_rec
        rs = cut(solar)
        rec["solar_peak"] = f1(rs.max(), 0) if rs is not None else None

        # --- fogyasztás
        rl = cut(load)
        if rl is not None:
            rec["load_gwh"] = f1(monthly_mean_energy_gwh(rl, per), 1)
            rec["load_peak"], rec["load_min"], rec["load_avg"] = f1(rl.max(), 0), f1(rl.min(), 0), f1(rl.mean(), 0)
        else:
            rec["load_gwh"] = rec["load_peak"] = rec["load_min"] = rec["load_avg"] = None

        # --- maradék terhelés
        rr = cut(resid)
        if rr is not None and len(rr) > 48:
            h = rr.index.hour
            mid = rr[(h >= 9) & (h <= 16)]
            rec["res_min_mid"] = f1(mid.min(), 0) if len(mid) else None
            d = rr.diff()
            ok = d.index.to_series().diff() == pd.Timedelta(hours=1)           # csak a szomszédos órák különbsége
            eve = d[ok & (d.index.hour >= 15) & (d.index.hour <= 21) & (d > 0)]
            rec["ramp_p99"] = f1(np.percentile(eve, 99), 0) if len(eve) >= 20 else None
        else:
            rec["res_min_mid"] = rec["ramp_p99"] = None

        # --- ár
        rp = cut(hu_p)
        if rp is not None and len(rp) >= 24:
            h = rp.index.hour
            mid = rp[(h >= 10) & (h <= 15)]
            eve = rp[(h >= 18) & (h <= 21)]
            rec["price"] = {
                "avg": f1(rp.mean(), 1), "min": f1(rp.min(), 1), "max": f1(rp.max(), 1), "std": f1(rp.std(), 1),
                "neg_h": int((rp < 0).sum()),
                "mid": f1(mid.mean(), 1) if len(mid) else None, "eve": f1(eve.mean(), 1) if len(eve) else None,
                "n": int(len(rp)),
            }
        else:
            rec["price"] = None

        # --- import
        border, total, have = {}, 0.0, False
        for code in NEIGHBOURS:
            i_, e_ = cut(raw.get("imp", {}).get(code)), cut(raw.get("exp", {}).get(code))
            # A nettó áramlás a két irány különbsége: ha az egyik irány hiányzik (pl. a lekérdezése hibára futott), a határ
            # értéke ismeretlen – nem szabad a hiányzó irányt 0-nak venni, mert az a nettó importot meghamisítaná.
            if i_ is None or e_ is None:
                continue
            idx = i_.index.union(e_.index)
            net = i_.reindex(idx).fillna(0) - e_.reindex(idx).fillna(0)
            n = local_hours_in_month(per)
            if len(idx) < 0.5 * n:
                continue
            v = float(net.mean()) * n / 1000.0
            border[code] = f1(v, 1)
            total += v
            have = True
        rec["border"] = border
        # Országos nettó import csak mind a hét határ ismeretében számítható (AGENTS.md); különben nincs érték, nem részösszeg.
        rec["imp_gwh"] = f1(total, 1) if have and len(border) == len(NEIGHBOURS) else None
        rec["border_ok"] = True      # a határértékek mindkét irányból számolva készültek (a régebbi rekordokon ez a jelölés nincs)

        # --- zónák
        zrec = {}
        hp = cut(hu_p)
        for zone, zs in prices.items():
            rz = cut(zs)
            if rz is None or len(rz) < 24:
                continue
            z = {"avg": f1(rz.mean(), 1), "neg": int((rz < 0).sum())}
            if zone != HOME and hp is not None:
                j = pd.concat([rz, hp], axis=1, join="inner").dropna()
                if len(j) >= 200 and j.iloc[:, 0].std() > 0 and j.iloc[:, 1].std() > 0:
                    z["corr"] = f1(j.iloc[:, 0].corr(j.iloc[:, 1]), 3)
                    z["same"] = f1(100.0 * ((j.iloc[:, 0] - j.iloc[:, 1]).abs() < 0.01).mean(), 1)
            zrec[zone] = z
        rec["z"] = zrec
        months[key] = rec
    return months


def ldc_of(load):
    """Éves terhelési tartamgörbe: 21 érték, a csúcstól a minimumig (MW)."""
    if load is None or len(load) < 24 * 200:
        return None
    return [f1(np.percentile(load, q), 0) for q in LDC_Q]


def installed_by_year(df):
    out = {}
    if df is None:
        return out
    df, conflicts = normalize_hydro_aliases(df)
    for ts, row in df.dropna(how="all").iterrows():
        tmp = {}
        for c, v in row.items():
            name = c[0] if isinstance(c, tuple) else c
            if pd.notna(v):
                g = col.TYPE_TO_GROUP.get(name, "other")
                tmp[g] = tmp.get(g, 0.0) + float(v)
        if str(pd.to_datetime(ts, utc=True)) in conflicts:
            tmp.pop("hydro", None)
        out[str(ts.year)] = {k: round(v, 0) for k, v in tmp.items()}
    return out


def snapshot(hist, now, errors, missing=()):
    """A history.json teljes, érvényes alakja a jelenlegi állapotból (a végén és a köztes mentéseknél is ez készül)."""
    out = dict(hist)
    out["months"] = dict(sorted((k, sanitize_month(r)) for k, r in hist["months"].items()))
    out["annual"] = dict(sorted(hist["annual"].items()))
    out["years_done"] = out["years_complete"] = sorted(set(hist["years_done"]))   # csak az hiánytalanul letöltött év
    out["generated_utc"] = now.strftime("%Y-%m-%dT%H:%M:%SZ")
    out["source"] = "ENTSO-E Transparency Platform"
    out["demo"] = False
    out["zones"] = ZONES
    out["names"] = {z: col.EUROPE_ZONES.get(z, z) for z in ZONES}
    out["errors"] = list(errors)
    out["missing"] = list(missing)
    out["co2"] = {"factors": col.CO2_FACTORS, "source": col.CO2_SOURCE}
    return out


def sanitize_month(rec):
    """A nettó import csak teljes (hét határos) lefedettséggel érvényes: a régebbi rekordokban részösszeg is szerepelhetett
    (2020: 2, 2023–24: 4 határ), ezt itt töröljük. A határonkénti értékek maradnak, azok külön-külön érvényesek."""
    if rec and rec.get("imp_gwh") is not None and len(rec.get("border") or {}) < len(NEIGHBOURS):
        rec = dict(rec)
        rec["imp_gwh"] = None
    return rec


def stamp_zones(annual, zones):
    """Az évek annual-rekordjára ráírja, mely zónákkal töltöttük le (ahol még nincs jelölés): így egy későbbi zónabővítés után
    pontosan az látszik, melyik lezárt évből hiányzik az új zóna, akkor is, ha a history.json zones-listája közben már bővült."""
    out = {k: dict(v) for k, v in (annual or {}).items()}
    if zones:
        for a in out.values():
            a.setdefault("zones", list(zones))
    return out


def todo_stale(existing, now, from_year=2019, years=None):
    """A zónabővítés miatt újra letöltendő, egyébként lezárt évek (nem lezártnak jelöljük őket, amíg az új zónák meg nem érkeznek)."""
    existing = existing or {}
    done = set(existing.get("years_complete", []))
    ann = stamp_zones(existing.get("annual"), existing.get("zones"))
    out = set()
    for y in (list(years) if years else range(from_year, now.tz_convert(BUD).year + 1)):
        had = (ann.get(str(y)) or {}).get("zones") or existing.get("zones")
        if y in done and had and set(ZONES) - set(had):
            out.add(y)
    return out


GEN_FIELDS = ("gen", "solar_peak", "res_min_mid", "ramp_p99")
LOAD_FIELDS = ("load_gwh", "load_peak", "load_min", "load_avg", "res_min_mid", "ramp_p99")


def _empty(v):
    return v is None or v == {} or v == []


def carry_over(rec, old, failed_keys, year):
    """Ha egy lekérdezés ebben a futásban nem sikerült, a hónap korábbi, jó értékét megtartjuk, nem írjuk felül üres/hiányos adattal.
    (Egy hibás ENTSO-E hívás – pl. 599 – különben az egész év havi termelési adatát kitörölné.) A pótolt mezőket a rekord "carried" listája jelzi."""
    if not old:
        return rec
    carried = []
    def fill(names):
        for f in names:
            if _empty(rec.get(f)) and not _empty(old.get(f)):
                rec[f] = old[f]; carried.append(f)
    if f"termelés {year}" in failed_keys:
        fill(GEN_FIELDS)
    if f"fogyasztás {year}" in failed_keys:
        fill(LOAD_FIELDS)
    if f"ár {HOME} {year}" in failed_keys:
        fill(("price",))
    if any(k.startswith(("import ", "export ")) and k.endswith(f" {year}") for k in failed_keys):
        ob, nb = old.get("border") or {}, rec.get("border") or {}
        if old.get("border_ok") and len(ob) > len(nb):
            rec["border"], rec["imp_gwh"] = ob, old.get("imp_gwh"); carried += ["border", "imp_gwh"]
    zf = [k.split()[1] for k in failed_keys if k.startswith("ár ") and k.endswith(f" {year}") and k.split()[1] != HOME]
    if zf and old.get("z"):
        z = dict(rec.get("z") or {})
        for zone in zf:
            if zone not in z and zone in old["z"]:
                z[zone] = old["z"][zone]; carried.append("z." + zone)
        rec["z"] = z
    if carried:
        rec["carried"] = sorted(set(rec.get("carried", []) + carried))
    return rec


def year_holes(existing, years=None):
    """Azok a "lezárt" jelölésű évek, amelyek egy lezárt hónapjából a termelés vagy a fogyasztás hiányzik. Egy korábbi futás üres
    adatot írhatott a jó helyére (2020 termelése így tűnt el 2026-12-23-án), a lezárt jelölés viszont megmaradt, így az évet
    senki sem töltötte volna le újra. Az ilyen év újra esedékes; ha az ENTSO-E tartósan nem ad adatot, minden futás újra próbálja."""
    out = set()
    done = set((existing or {}).get("years_complete", []))
    for k, m in ((existing or {}).get("months") or {}).items():
        y = int(k[:4])
        if y in done and (not years or y in years) and not m.get("partial") and (_empty(m.get("gen")) or m.get("load_gwh") is None):
            out.add(y)
    return out


def years_todo(existing, now, from_year=2019, years=None):
    """Mely éveket kell (újra) letölteni: ami nincs hiánytalanul meg, és mindig a folyó év.
    A "years_done" régi kulcsot nem vesszük figyelembe, mert az korábban hiányos évet is lezártnak jelölhetett.
    Lezárt évet is újra kell, ha a zónalistát azóta bővítettük (az évhez tartozó "zones" jelölésből hiányzik egy zóna)."""
    this_year = now.tz_convert(BUD).year
    existing = existing or {}
    done = set(existing.get("years_complete", []))
    ann = stamp_zones(existing.get("annual"), existing.get("zones"))
    def stale(y):
        had = (ann.get(str(y)) or {}).get("zones") or existing.get("zones")
        return bool(had) and bool(set(ZONES) - set(had))
    pool = list(years) if years else range(from_year, this_year + 1)
    holes = year_holes(existing, years)
    return sorted({y for y in pool if y not in done or y == this_year or stale(y) or y in holes}, reverse=True)


def plan_groups(existing, now, per_group=2, from_year=2019):
    """A munka szétosztása párhuzamos futásokra: ["2026,2025", "2024,2023", ...] (csak a hiányzó évek)."""
    todo = years_todo(existing, now, from_year)
    this_year = now.tz_convert(BUD).year
    # A folyó év (mindig esedékes, és a legtöbb hibás ENTSO-E hívást adja) külön gépen fut, hogy ne vigye el egy régi év időkeretét.
    first = [y for y in todo if y == this_year]
    rest = [y for y in todo if y != this_year]
    return [",".join(str(y) for y in first)] * bool(first) + [",".join(str(y) for y in rest[i:i + per_group]) for i in range(0, len(rest), per_group)]


def collect_history(client, now=None, from_year=2019, existing=None, budget_s=1500, workers=8, on_progress=None, years=None):
    now = now or pd.Timestamp.now(tz="UTC")
    existing = existing or {}
    hist = {
        "schema": SCHEMA, "months": dict(existing.get("months", {})), "annual": stamp_zones(existing.get("annual"), existing.get("zones")),
        "years_done": [y for y in existing.get("years_complete", []) if y not in todo_stale(existing, now, from_year, years) and y not in year_holes(existing, years)],
    }
    this_year = now.tz_convert(BUD).year
    # A lezárt évet február 1-ig még újra letöltjük (utólagos adatjavítások); a folyó évet mindig.
    todo = years_todo(existing, now, from_year, years)      # a legfrissebb év az első: ha az időkeret kifogy, az régebbi marad ki
    now_bud = now.tz_convert(BUD)

    B = Batch(budget_s, workers=workers)
    rng, ykeys = {}, {}
    for y in todo:
        s = pd.Timestamp(f"{y}-01-01", tz=BUD)
        # FONTOS: s és e azonos időzónában legyen, különben az entsoe-py truncate-je
        # "Both dates must have the same UTC offset" ValueError-t dob (a folyó évnél ez minden árlekérdezést elrontott).
        e = min(pd.Timestamp(f"{y + 1}-01-01", tz=BUD), now_bud.ceil("h"))
        rng[y] = (s, e)
        ykeys[y] = []

        def add(key, fn, y=y):
            ykeys[y].append(key)
            B.add(key, fn)
        add(f"fogyasztás {y}", lambda s=s, e=e: client.query_load(HOME, start=s, end=e))
        add(f"termelés {y}", lambda s=s, e=e: client.query_generation(HOME, start=s, end=e, nett=True))
        for z in ZONES:
            add(f"ár {z} {y}", lambda z=z, s=s, e=e: client.query_day_ahead_prices(z, start=s, end=e))
        for code in NEIGHBOURS:
            add(f"import {code} {y}", lambda code=code, s=s, e=e: client.query_crossborder_flows(code, HOME, start=s, end=e))
            add(f"export {code} {y}", lambda code=code, s=s, e=e: client.query_crossborder_flows(HOME, code, start=s, end=e))
    first = pd.Timestamp(f"{min(todo)}-01-01", tz=BUD) if todo else None
    if todo:
        B.add("beépített teljesítmény", lambda: client.query_installed_generation_capacity(HOME, start=first, end=now_bud))

    problems = []
    for y in todo:
        L = B.get(f"fogyasztás {y}")
        G = B.get(f"termelés {y}")
        raw = {
            "load": hourly_mean(L.iloc[:, 0] if isinstance(L, pd.DataFrame) else L) if L is not None else None,
            "gen": flatten_types(G) if G is not None else None,
            "price": {}, "imp": {}, "exp": {},
        }
        for z in ZONES:
            p = B.get(f"ár {z} {y}")
            if p is not None:
                raw["price"][z] = hourly_mean(p)
        for code in NEIGHBOURS:
            for tag, store in (("import", "imp"), ("export", "exp")):
                f = B.get(f"{tag} {code} {y}")
                if f is not None:
                    raw[store][code] = hourly_mean(f)
        if raw["load"] is None and not raw["gen"]:
            problems.append(f"{y}: sem a fogyasztás, sem a termelés nem érkezett meg; az év kimarad")
            continue
        recs = process_year(y, raw, now)
        failed = {k for k in ykeys[y] if B.status(k) in ("err", "skip")}
        for k, r in recs.items():
            hist["months"][k] = carry_over(r, (existing.get("months") or {}).get(k), failed, y) if failed else r
        ldc = ldc_of(raw["load"])
        a = hist["annual"].setdefault(str(y), {})
        a["zones"] = list(ZONES)
        if ldc:
            a["ldc"] = ldc
            a["ldc_partial"] = y >= this_year
        # lezárt: az év véget ért, már február van ÉS minden lekérdezése lefutott (adat vagy "nincs adat"); különben
        # a következő futás újra próbálja – így nem marad észrevétlen lyuk.
        stat = {k: B.status(k) for k in ykeys[y]}
        bad = sorted(k for k, v in stat.items() if v in ("err", "skip"))
        full = now_bud >= pd.Timestamp(f"{y + 1}-02-01", tz=BUD)
        if bad:
            problems.append(f"{y}: hiányos ({len(bad)} lekérdezés nem futott le) – a következő futás újra próbálja")
        elif full and y not in hist["years_done"]:
            hist["years_done"].append(y)
        print(f"  {y}: kész | " + ", ".join(f"{n} {sum(1 for v in stat.values() if v == n)}" for n in ("ok", "nodata", "err", "skip")), flush=True)
        if on_progress:      # köztes mentés: egy megszakadt futás se veszítse el a már feldolgozott éveket
            on_progress(snapshot(hist, now, problems + ["köztes mentés: a futás még tart"]))
    inst = installed_by_year(B.get("beépített teljesítmény")) if todo else {}
    for y, v in inst.items():
        if int(y) in todo:
            hist["annual"].setdefault(y, {})["inst"] = v
    B.close()
    if B.dur:
        print("  leglassabb lekérdezések (s): " + "; ".join(f"{k} {d}" for d, k in B.slowest()), flush=True)

    out = snapshot(hist, now, problems + B.errors + B.notes(), B.missing)
    if years:
        out["part_years"] = todo
    return out


def merge_parts(base, parts, now=None):
    """Párhuzamos futások részeredményeinek összefésülése a meglévő history.json-ra.
    A részek csak a saját éveiket (part_years) írják felül; ami hiányzik, az a régi értékén marad."""
    now = now or pd.Timestamp.now(tz="UTC")
    hist = {
        "schema": SCHEMA, "months": dict(base.get("months", {})),
        "annual": stamp_zones(base.get("annual"), base.get("zones")),
        "years_done": [y for y in base.get("years_complete", [])],
    }
    errors, missing, notes = [], [], []
    for n, part in enumerate(parts, 1):
        ys = {int(y) for y in part.get("part_years", [])}
        got = 0
        for k, r in part.get("months", {}).items():
            if int(k[:4]) in ys:
                hist["months"][k] = r
                got += 1
        for y, a in part.get("annual", {}).items():
            if int(y) in ys:
                hist["annual"].setdefault(y, {}).update(a)
        for y in part.get("years_complete", []):
            if y in ys and y not in hist["years_done"]:
                hist["years_done"].append(y)
        errors += part.get("errors", [])
        missing += part.get("missing", [])
        notes.append(f"rész {n}: évek {sorted(ys, reverse=True)}, {got} havi rekord")
    return snapshot(hist, now, errors, missing), notes


def read_json(path):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--out", default="history.json")
    p.add_argument("--base", help="a meglévő history.json (alapértelmezés: --out)")
    p.add_argument("--from-year", type=int, default=2019)
    p.add_argument("--years", help="csak ezek az évek, vesszővel elválasztva (pl. 2026,2025)")
    p.add_argument("--plan", type=int, metavar="N", help="kiírja a hiányzó éveket N évesre osztott csoportokban (JSON), nem tölt le semmit")
    p.add_argument("--merge", nargs="+", metavar="PART.json", help="részeredmények összefésülése a --base fájlra, nem tölt le semmit")
    p.add_argument("--workers", type=int, default=8)
    p.add_argument("--budget", type=int, default=1500, help="időkeret másodpercben")
    args = p.parse_args()
    base = read_json(args.base or args.out)

    if args.plan:
        print(json.dumps(plan_groups(base, pd.Timestamp.now(tz="UTC"), args.plan, args.from_year)))
        return
    if args.merge:
        parts = [read_json(f) for f in args.merge]
        parts = [x for x in parts if x.get("months")]
        if not parts:
            sys.exit("Egyetlen részeredmény sem érkezett; a history.json változatlan marad.")
        out, notes = merge_parts(base, parts)
        col.write_json(args.out, out)
        print(f"Összefésülve: {len(parts)} rész | hónapok: {len(out['months'])} | hiánytalan évek: {out['years_complete']}")
        for n in notes + out["errors"]:
            print("  -", n)
        return

    token = os.environ.get("ENTSOE_TOKEN", "").strip()
    if not token:
        sys.exit("Hiányzik az ENTSOE_TOKEN környezeti változó.")
    from entsoe import EntsoePandasClient

    client = EntsoePandasClient(api_key=token, retry_count=2, retry_delay=5, timeout=90)
    years = [int(x) for x in args.years.replace(" ", "").split(",") if x] if args.years else None
    t0 = time.monotonic()
    hist = collect_history(client, from_year=args.from_year, existing=base, budget_s=args.budget, workers=args.workers,
                           on_progress=lambda h: col.write_json(args.out, {**h, **({"part_years": years} if years else {})}), years=years)
    if not hist["months"]:
        sys.exit("Nem készült egyetlen havi rekord sem; a history.json nem íródik felül.")
    col.write_json(args.out, hist)
    print(f"Kész: {args.out} | hónapok: {len(hist['months'])} | hiánytalan évek: {hist['years_complete']} | "
          f"hibák: {len(hist['errors'])} | {time.monotonic() - t0:.0f} s")
    for e in hist["errors"]:
        print("  -", e)


if __name__ == "__main__":
    main()
