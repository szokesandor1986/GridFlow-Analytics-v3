#!/usr/bin/env python3
"""Több éves, havi összesítésű adatsorok az "Európa és trendek" oldalhoz (history.json).

Ritkán fut (hetente, külön workflow), mert évekre visszamenőleg tölt le, de az eredménynek csak a havi
összesítését őrzi meg (kb. 100-200 KB). Inkrementális: a már lezárt éveket nem tölti le újra.

Havi összesítések (helyi, budapesti idő szerinti hónapok):
  - a magyar termelés típusonként (GWh), a nap-részarány, a nap csúcsteljesítménye,
  - fogyasztás: energia, csúcs, minimum; éves terhelési tartamgörbe,
  - maradék terhelés (fogyasztás - nap - szél): déli minimum, esti rámpa (99. percentilis, MW/h),
  - day-ahead ár: átlag, szórás, negatív órák, déli és esti átlagár,
  - nettó fizikai import határonként és összesen (GWh),
  - szomszédos és fő európai zónák: átlagár, negatív órák, korreláció a magyar árral, azonos árú órák aránya,
  - éves beépített teljesítmény típusonként.

Adatmegőrzés (a data ágon tárolt érték értékes):
  - a lekérdezések havi (ár: negyedéves) darabokban futnak, egy hibás darab csak a saját hónapjait érinti;
  - ami az új futásban üres vagy kevesebb mintából áll, azt a korábbi érvényes rekordból vesszük át ("carried");
  - a nettó áramlás csak ott számolt, ahol mindkét irány ismert; a hiányzó irány nem nulla;
  - a lezárt év újra esedékes, ha termelése, fogyasztása, ára vagy egy akkor üzemelő határa hiányzik;
  - a hiányok a data ág órás archívumából (hist/) is pótolhatók, API-hívás nélkül (--repair-from).

Használat:
    export ENTSOE_TOKEN=...
    python history.py --out history.json [--from-year 2019] [--workers 8] [--budget 1500]
    python history.py --years 2026,2025 --base history.json --out part-0.json     # csak ezek az évek (párhuzamos futáshoz)
    python history.py --merge part-0.json part-1.json --base history.json --out history.json
    python history.py --plan 2 --base history.json                                 # a hiányzó évek 2 évenkénti csoportjai (JSON)
    python history.py --repair-from hist --base history.json --out history.json    # pótlás az órás archívumból, letöltés nélkül
"""
import argparse
import json
import os
import sys
import time

import numpy as np
import pandas as pd

import collector as col
import eur_only
from collector import HOME, NEIGHBOURS, Batch, flatten_types, hourly_mean
from production_types import HYDRO, LEGACY_HYDRO, CONFLICT_ATTR, conflicts_of, normalize_hydro_aliases, mask_conflict_hours
import hist_store as hs

BUD = "Europe/Budapest"
# A magyar ár összehasonlítása: a collector.EUROPE_ZONES zónái (ha egy zónára nincs adat, kimarad).
ZONES = list(col.EUROPE_CORE)
# Az északi és balti országok és az ír zóna országszinten (a collector.ZONE_GROUPS tagzónáit a GroupClient vonja össze), meg Ukrajna:
# ezeknek a 12 havi térképmutatóhoz is kell havi ár. A lassú Balkán-zónák (ME, MK, AL, XK) szándékosan kimaradnak: az időkeretet és
# a lezárt éveket rontanák.
HIST_EXTRA = ["DK", "NO", "SE", "FI", "EE", "LV", "LT", "IE", "UA"]
ZONES += [z for z in HIST_EXTRA if z not in ZONES]
LDC_Q = list(range(100, -1, -5))        # terhelési tartamgörbe: 100%, 95% ... 0% kvantilis (csúcstól a minimumig)
SCHEMA = 1

BORDER_SINCE = hs.BORDER_SINCE  # mely határ mióta üzemel (a magyar–szlovén 2022. június 30. óta)
BORDER_MIN_COV = 0.98           # lezárt hónap: az üzemben lévő órák ekkora részében kell mindkét irány
BORDER_MIN_COV_PARTIAL = 0.90   # folyó hónap: a közzététel késése miatt
EST_COV = 0.98                  # termelés, fogyasztás, ár: ez alatt a lefedettséget a rekord "cov" mezője jelzi
GAP_RECHECK_DAYS = 60           # ennyi naponta próbáljuk újra azt a hiányt, amelyre az ENTSO-E válaszolt, de nem adott adatot
FIRST_YEAR = 2019

GEN_FIELDS = ("gen", "solar_peak", "res_min_mid", "ramp_p99")
LOAD_FIELDS = ("load_gwh", "load_peak", "load_min", "load_avg")


def local_hours_in_month(period):
    s = period.start_time.tz_localize(BUD)
    e = (period + 1).start_time.tz_localize(BUD)
    return (e - s) / pd.Timedelta(hours=1)


def month_bounds(period, now):
    """A hónap kezdete és vége (folyó hónapnál a vég a mostani, felfelé kerekített óra), budapesti időben."""
    s = period.start_time.tz_localize(BUD)
    e = (period + 1).start_time.tz_localize(BUD)
    if now is not None:
        e = min(e, pd.Timestamp(now).tz_convert("UTC").ceil("h").tz_convert(BUD))
    return s, e


def borders_in_service(period):
    """A hónapban (legalább részben) üzemelő magyar határösszeköttetések kódjai."""
    end = (period + 1).start_time.tz_localize(BUD)
    return [c for c in NEIGHBOURS if c not in BORDER_SINCE or BORDER_SINCE[c] < end]


def net_flow(imp, exp):
    """Nettó fizikai áramlás (+ = import): csak azokban az órákban, ahol MINDKÉT irány ismert. A hiányzó irány nem nulla."""
    if imp is None or exp is None:
        return None
    j = pd.concat([imp, exp], axis=1, join="inner").dropna()
    return (j.iloc[:, 0] - j.iloc[:, 1]) if len(j) else None


def common_end(series, start, end):
    """A folyó hónap közös adatvége: az az időpont, ameddig a sorozatok (fogyasztás, termelés, határok) együtt ismertek. Így a
    hónap energiái ugyanarra az időablakra vonatkoznak, és nem vetítünk előre még meg nem érkezett órákra. Amelyik sorozat
    72 óránál jobban lemaradt, az nem húzza vissza a többit (ő maga lesz hiányos)."""
    lasts = []
    for s in series:
        if s is not None:
            x = s[(s.index >= start) & (s.index < end)].dropna()
            if len(x):
                lasts.append(x.index.max())
    if not lasts:
        return end
    latest = max(lasts)
    usable = min(t for t in lasts if latest - t <= pd.Timedelta(hours=72))
    return min(end, (usable.tz_convert("UTC") + pd.Timedelta(hours=1)).tz_convert(BUD))


def border_energy(net, code, start, end, partial):
    """(GWh vagy None, lefedettség) a határ [start, end) ablakon belül üzemben lévő óráira."""
    if code in BORDER_SINCE:
        start = max(start, BORDER_SINCE[code])
    hours = (end - start) / pd.Timedelta(hours=1)
    if net is None or hours <= 0:
        return None, 0.0
    x = net[(net.index >= start) & (net.index < end)].dropna()
    cov = min(1.0, len(x) / hours)
    if cov < (BORDER_MIN_COV_PARTIAL if partial else BORDER_MIN_COV):
        return None, cov
    return float(x.mean()) * hours / 1000.0, cov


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


def monthly_mean_energy_gwh(s, period, hours=None):
    """A hónap energiája GWh-ban: az elérhető órák átlaga szorozva az óraszámmal (hiányzó órák nem nullák). A folyó hónapnál az
    eddig eltelt óraszámmal számolunk (nem vetítjük előre). A lefedettség 50% alatt nem számolunk."""
    n = local_hours_in_month(period) if hours is None else hours
    if n <= 0 or len(s) < 0.5 * n:
        return None
    return float(s.mean()) * n / 1000.0


def process_year(year, raw, now):
    """Egy év órás adatából havi rekordok. raw: load, price{zone} és vagy gen{ENTSO-E típus} + imp{code} + exp{code} (API),
    vagy groups{csoport} + net{határ} (órás archívum)."""
    months = {}
    load = raw.get("load")
    gen = raw.get("gen") or {}
    groups = raw["groups"] if "groups" in raw else (group_series(gen) if gen else {})
    nets = raw["net"] if "net" in raw else {c: net_flow(raw.get("imp", {}).get(c), raw.get("exp", {}).get(c)) for c in NEIGHBOURS}
    solar = groups.get("solar")
    wind = groups.get("wind")
    prices = raw.get("price") or {}
    hu_p = prices.get(HOME)

    resid = None
    if load is not None and solar is not None:
        resid = load - solar.reindex(load.index)
        if wind is not None:
            resid = resid - wind.reindex(load.index)          # hiányzó szél: az óra kimarad, nem 0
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
        if per.year != year or per > cur:
            continue
        start, end = month_bounds(per, now)
        need = borders_in_service(per)
        rec = {"partial": bool(per >= cur)}
        if rec["partial"]:
            # a folyó hónap energiái a közös adatvégig szólnak (nem a hónap végéig vetítve)
            end = common_end([load, *groups.values(), *[nets.get(c) for c in need]], start, end)
            rec["hours"] = int((end - start) / pd.Timedelta(hours=1))
            rec["through"] = end.tz_convert("UTC").strftime("%Y-%m-%dT%H:%MZ")
        hours = (end - start) / pd.Timedelta(hours=1)
        cov = {}

        def cut(s, clip=True):
            if s is None or len(s) == 0:
                return None
            sp = splits.get(id(s))
            if sp is None:                      # egy sorozatot egyszer bontunk hónapokra
                ls = to_local(s.dropna())
                sp = {k: g for k, g in ls.groupby(ls.index.strftime("%Y-%m"))}
                splits[id(s)] = sp
            r = sp.get(key)
            if r is not None and clip and rec["partial"]:
                r = r[r.index < end]
            return r if r is not None and len(r) else None

        def note(name, series):
            c = min(1.0, len(series) / hours) if hours > 0 else 0.0
            if c < EST_COV:
                cov[name] = round(min(cov.get(name, 1.0), c), 3)

        # --- termelés
        gen_rec = {}
        for g, s in groups.items():
            r = cut(s)
            if r is not None:
                v = monthly_mean_energy_gwh(r, per, hours)
                if v is not None:
                    gen_rec[g] = f1(v, 1)
                    note("gen", r)
        rec["gen"] = gen_rec
        rs = cut(solar)
        rec["solar_peak"] = f1(rs.max(), 0) if rs is not None else None

        # --- fogyasztás
        rl = cut(load)
        if rl is not None and len(rl) >= 0.5 * hours:
            rec["load_gwh"] = f1(monthly_mean_energy_gwh(rl, per, hours), 1)
            rec["load_peak"], rec["load_min"], rec["load_avg"] = f1(rl.max(), 0), f1(rl.min(), 0), f1(rl.mean(), 0)
            note("load", rl)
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
        rp = cut(hu_p, clip=False)              # a másnapi ár már közzétett: a folyó hónapban sem vágjuk le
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
            note("price", rp)
        else:
            rec["price"] = None

        # --- import: az országos érték csak az akkor üzemelő összes határ ismeretében számítható (AGENTS.md)
        border, total = {}, 0.0
        for code in need:
            v, c = border_energy(nets.get(code), code, start, end, rec["partial"])
            if v is None:
                continue
            border[code] = f1(v, 1)
            total += v
        rec["border"] = border
        rec["imp_gwh"] = f1(total, 1) if need and len(border) == len(need) else None
        rec["border_ok"] = True      # a határértékek mindkét irányból számolva készültek (a régebbi rekordokon ez a jelölés nincs)

        # --- zónák
        zrec = {}
        hp = cut(hu_p, clip=False)
        for zone, zs in prices.items():
            rz = cut(zs, clip=False)
            if rz is None or len(rz) < 24:
                continue
            z = {"avg": f1(rz.mean(), 1), "neg": int((rz < 0).sum())}
            if zone != HOME and hp is not None:
                j = pd.concat([rz, hp], axis=1, join="inner").dropna()
                if len(j) >= 200 and j.iloc[:, 0].std() > 0 and j.iloc[:, 1].std() > 0:
                    z["corr"] = f1(j.iloc[:, 0].corr(j.iloc[:, 1]), 3)
                    z["same"] = f1(100.0 * ((j.iloc[:, 0] - j.iloc[:, 1]).abs() < 0.01).mean(), 1)
            if zone in eur_only.NON_EUR and key <= eur_only.NON_EUR[zone][0][:7]:
                z["fx"] = eur_only.NON_EUR[zone][1]                # az ide érkező ár már eurós (átváltott)
            zrec[zone] = z
        rec["z"] = zrec
        if cov:
            rec["cov"] = cov
        months[key] = rec
    return months


def ldc_of(load):
    """Éves terhelési tartamgörbe: 21 érték, a csúcstól a minimumig (MW)."""
    if load is None or load.count() < 24 * 200:
        return None
    return [f1(np.percentile(load.dropna(), q), 0) for q in LDC_Q]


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
    out["months"] = dict(sorted((k, sanitize_month(k, r)) for k, r in hist["months"].items()))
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


def sanitize_month(key, rec):
    """Közzétehető havi rekord. A nettó import csak az akkor üzemelő összes határ ismeretében érvényes (a régebbi rekordokban
    részösszeg is szerepelhetett), és csak a mindkét irányból számolt ("border_ok") határértékekből. A nem euróban közölt,
    korábban eltárolt zónaár nem kerülhet tovább (eur_only.py)."""
    if rec and rec.get("z"):
        rec = dict(rec, z={zone: dict(v) for zone, v in rec["z"].items()})
        eur_only.scrub_history({"months": {key: rec}})
    if not rec or rec.get("imp_gwh") is None:
        return rec
    border = rec.get("border") or {}
    if not rec.get("border_ok") or any(c not in border for c in borders_in_service(pd.Period(key, "M"))):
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


def _empty(v):
    return v is None or v == {} or v == []


def month_missing(key, rec):
    """A lezárt hónap alapadatai közül mi hiányzik: "gen", "load", "price", "border:XX"."""
    miss = []
    if _empty(rec.get("gen")):
        miss.append("gen")
    if rec.get("load_gwh") is None:
        miss.append("load")
    if rec.get("price") is None:
        miss.append("price")
    have = (rec.get("border") or {}) if rec.get("border_ok") else {}
    miss += [f"border:{c}" for c in borders_in_service(pd.Period(key, "M")) if c not in have]
    return miss


def keep_better(rec, old, key):
    """Az új rekord nem írhatja felül rosszabbal a korábbi érvényes adatot: ami az újban üres vagy kevesebb mintából áll, azt a
    régiből vesszük át, és a "carried" lista jelzi. Határértéket csak "border_ok" (mindkét irányból számolt) régi rekordból veszünk
    át. A folyó hónapból maradt rekordot lezárt hónapra (és a régi, teljes hónapra előre vetített folyó hónapot) nem vesszük át."""
    if not old:
        return rec
    if old.get("partial") and not (rec.get("partial") and "hours" in old):
        return rec
    carried = []
    ncov, ocov = rec.get("cov") or {}, old.get("cov") or {}

    def worse(name):
        return name in ncov and ncov[name] < ocov.get(name, 1.0)

    og, ng = old.get("gen") or {}, dict(rec.get("gen") or {})
    take = [g for g, v in og.items() if v is not None and (ng.get(g) is None or worse("gen"))]
    if take:
        ng.update({g: og[g] for g in take})
        rec["gen"] = ng
        carried.append("gen")
    for f in ("solar_peak", "res_min_mid", "ramp_p99"):
        if rec.get(f) is None and old.get(f) is not None:
            rec[f] = old[f]
            carried.append(f)
    if old.get("load_gwh") is not None and (rec.get("load_gwh") is None or worse("load")):
        for f in LOAD_FIELDS:
            rec[f] = old.get(f)
        carried += list(LOAD_FIELDS)
    op, np_ = old.get("price"), rec.get("price")
    if op and (not np_ or op.get("n", 0) > np_.get("n", 0)):
        rec["price"] = op
        carried.append("price")
    if old.get("border_ok"):
        ob, nb = old.get("border") or {}, dict(rec.get("border") or {})
        need = borders_in_service(pd.Period(key, "M"))
        lost = [c for c in need if c in ob and c not in nb]
        if lost:
            nb.update({c: ob[c] for c in lost})
            rec["border"] = nb
            if all(c in nb for c in need):
                same = all(nb[c] == ob.get(c) for c in need) and old.get("imp_gwh") is not None
                rec["imp_gwh"] = old["imp_gwh"] if same else f1(sum(nb[c] for c in need), 1)
                carried += ["border", "imp_gwh"]
            else:
                carried.append("border")
    if old.get("z"):
        z = dict(rec.get("z") or {})
        for zone, v in old["z"].items():
            if zone not in z:
                z[zone] = v
                carried.append("z." + zone)
        rec["z"] = z
    if carried:
        rec["carried"] = sorted(set(old.get("carried", []) + carried))
    return rec


def year_holes(existing, years=None, now=None):
    """Azok a "lezárt" jelölésű évek, amelyek egy lezárt hónapjából alapadat hiányzik (termelés, fogyasztás, ár vagy egy akkor
    üzemelő határ). Egy korábbi futás üres adatot írhatott a jó helyére (2020 termelése így tűnt el), a lezárt jelölés viszont
    megmaradt. Kivétel az a hiány, amelyre az ENTSO-E egy sikeres futásban sem adott adatot (annual[év]["gaps"]): azt csak
    GAP_RECHECK_DAYS naponta próbáljuk újra."""
    out = set()
    existing = existing or {}
    done = set(existing.get("years_complete", []))
    for k, m in (existing.get("months") or {}).items():
        y = int(k[:4])
        if y not in done or (years and y not in years) or m.get("partial"):
            continue
        ann = (existing.get("annual") or {}).get(str(y)) or {}
        known = set(ann.get("gaps", []))
        if now is not None and ann.get("gaps_checked"):
            if now - pd.Timestamp(ann["gaps_checked"], tz="UTC") > pd.Timedelta(days=GAP_RECHECK_DAYS):
                known = set()
        if any(f"{what}@{k}" not in known for what in month_missing(k, m)):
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
    holes = year_holes(existing, years, now)
    return sorted({y for y in pool if y not in done or y == this_year or stale(y) or y in holes}, reverse=True)


def plan_groups(existing, now, per_group=2, from_year=2019):
    """A munka szétosztása párhuzamos futásokra: ["2026,2025", "2024,2023", ...] (csak a hiányzó évek)."""
    todo = years_todo(existing, now, from_year)
    this_year = now.tz_convert(BUD).year
    # A folyó év (mindig esedékes, és a legtöbb hibás ENTSO-E hívást adja) külön gépen fut, hogy ne vigye el egy régi év időkeretét.
    first = [y for y in todo if y == this_year]
    rest = [y for y in todo if y != this_year]
    return [",".join(str(y) for y in first)] * bool(first) + [",".join(str(y) for y in rest[i:i + per_group]) for i in range(0, len(rest), per_group)]


def chunks(start, end, months=1):
    """[start, end) darabolása UTC szerinti `months` hónapos lépésekben: havinál pontosan az entsoe-py saját blokkjai, így a
    kérések száma nem nő, csak egy hibás blokk nem viszi el a többit. A határok budapesti időzónában térnek vissza, mert az
    entsoe-py a kezdetnél és a végnél azonos időzónát vár."""
    out, s, e = [], start.tz_convert("UTC"), end.tz_convert("UTC")
    while s < e:
        nxt = min(s + pd.DateOffset(months=months), e)
        out.append((s.tz_convert(BUD), nxt.tz_convert(BUD)))
        s = nxt
    return out


def concat_parts(parts):
    out = pd.concat(parts)
    return out[~out.index.duplicated(keep="last")].sort_index()


def concat_gen(parts):
    """A havi termelési táblák típusonkénti órás sorai egybefűzve (a víz-ütközés jelölése megmarad)."""
    by, conflicts = {}, set()
    for part in parts:
        for name, s in flatten_types(part).items():
            conflicts.update(conflicts_of(s))
            by.setdefault(name, []).append(s)
    out = {name: concat_parts(v) for name, v in by.items()}
    if conflicts and HYDRO in out:
        out[HYDRO].attrs[CONFLICT_ATTR] = tuple(sorted(conflicts))
    return out


def collect_history(client, now=None, from_year=2019, existing=None, budget_s=1500, workers=8, on_progress=None, years=None):
    now = now or pd.Timestamp.now(tz="UTC")
    existing = existing or {}
    stale = todo_stale(existing, now, from_year, years)
    holes = year_holes(existing, years, now)
    hist = {
        "schema": SCHEMA, "months": dict(existing.get("months", {})), "annual": stamp_zones(existing.get("annual"), existing.get("zones")),
        "years_done": [y for y in existing.get("years_complete", []) if y not in stale and y not in holes],
    }
    this_year = now.tz_convert(BUD).year
    # A lezárt évet február 1-ig még újra letöltjük (utólagos adatjavítások); a folyó évet mindig.
    todo = years_todo(existing, now, from_year, years)      # a legfrissebb év az első: ha az időkeret kifogy, az régebbi marad ki
    now_bud = now.tz_convert(BUD)

    B = Batch(budget_s, workers=workers)
    rng, req = {}, {}
    for y in todo:
        s = pd.Timestamp(f"{y}-01-01", tz=BUD)
        # FONTOS: s és e azonos időzónában legyen, különben az entsoe-py truncate-je
        # "Both dates must have the same UTC offset" ValueError-t dob (a folyó évnél ez minden árlekérdezést elrontott).
        e = min(pd.Timestamp(f"{y + 1}-01-01", tz=BUD), now_bud.ceil("h"))
        rng[y] = (s, e)

        def add(name, fn, months=1, y=y, s=s, e=e):
            # havi darabok: egy hibás kérés csak a saját hónapját viszi el (korábban az egész évet)
            for i, (cs, ce) in enumerate(chunks(s, e, months)):
                key = f"{name} {y} #{i + 1}"
                req.setdefault((y, name), []).append(key)
                B.add(key, lambda fn=fn, cs=cs, ce=ce: fn(cs, ce))

        add("fogyasztás", lambda a, b: client.query_load(HOME, start=a, end=b))
        add("termelés", lambda a, b: client.query_generation(HOME, start=a, end=b, nett=True))
        # az árlekérdezés nincs havi blokkokra bontva az entsoe-py-ban: a hosszabb darab kevesebb kérés
        add(f"ár {HOME}", lambda a, b: client.query_day_ahead_prices(HOME, start=a, end=b), months=3)
        for code in NEIGHBOURS:
            add(f"import {code}", lambda a, b, code=code: client.query_crossborder_flows(code, HOME, start=a, end=b))
            add(f"export {code}", lambda a, b, code=code: client.query_crossborder_flows(HOME, code, start=a, end=b))
        for z in ZONES:
            if z != HOME:
                add(f"ár {z}", lambda a, b, z=z: client.query_day_ahead_prices(z, start=a, end=b), months=6)
    first = pd.Timestamp(f"{min(todo)}-01-01", tz=BUD) if todo else None
    if todo:
        B.add("beépített teljesítmény", lambda: client.query_installed_generation_capacity(HOME, start=first, end=now_bud))

    def gather(y, name):
        """A sorozat sikeres darabjai (vagy None); a hibát, a kihagyást és a teljes hiányt feljegyzi."""
        keys = req.get((y, name), [])
        states = [B.status(k) for k in keys]
        errs = [k for k, st in zip(keys, states) if st == "err"]
        if errs:
            msg = B.msgs.get(errs[0])
            B.errors.append(f"{name} {y}: {B.futs[errs[0]].result()[0][4:]}" + (f" ({msg})" if msg else "")
                            + f" – {len(errs)}/{len(keys)} részkérés")
        B.skipped += states.count("skip")
        got = [B.futs[k].result()[1] for k, st in zip(keys, states) if st == "ok"]
        if not got and keys and all(st == "nodata" for st in states):
            B.missing.append(f"{name} {y}")
        return got or None

    def hourly(y, name):
        got = gather(y, name)
        return hourly_mean(concat_parts(got)) if got else None

    problems = []
    for y in todo:
        L = gather(y, "fogyasztás")
        G = gather(y, "termelés")
        if L:
            L = concat_parts(L)
        raw = {
            "load": hourly_mean(L.iloc[:, 0] if isinstance(L, pd.DataFrame) else L) if L is not None else None,
            "gen": concat_gen(G) if G else None,
            "price": {}, "imp": {}, "exp": {},
        }
        for z in ZONES:
            p = hourly(y, f"ár {z}")
            if p is not None:
                raw["price"][z] = p
        for code in NEIGHBOURS:
            for tag, store in (("import", "imp"), ("export", "exp")):
                f = hourly(y, f"{tag} {code}")
                if f is not None:
                    raw[store][code] = f
        stat = {k: B.status(k) for (yy, _), keys in req.items() if yy == y for k in keys}
        bad = sorted(k for k, v in stat.items() if v in ("err", "skip"))
        if raw["load"] is None and not raw["gen"] and raw["price"].get(HOME) is None:
            problems.append(f"{y}: sem a fogyasztás, sem a termelés, sem az ár nem érkezett meg; az év kimarad")
            continue
        for k, r in process_year(y, raw, now).items():
            hist["months"][k] = keep_better(r, (existing.get("months") or {}).get(k), k)
        ldc = ldc_of(raw["load"])
        a = hist["annual"].setdefault(str(y), {})
        a["zones"] = list(ZONES)
        if ldc:
            a["ldc"] = ldc
            a["ldc_partial"] = y >= this_year
        # lezárt: az év véget ért, már február van ÉS minden lekérdezése lefutott (adat vagy "nincs adat"); különben
        # a következő futás újra próbálja – így nem marad észrevétlen lyuk.
        full = now_bud >= pd.Timestamp(f"{y + 1}-02-01", tz=BUD)
        if bad:
            problems.append(f"{y}: hiányos ({len(bad)} lekérdezés nem futott le) – a következő futás újra próbálja")
        else:
            a["gaps"] = sorted(f"{what}@{k}" for k, r in hist["months"].items() if k.startswith(f"{y}-") and not r.get("partial")
                               for what in month_missing(k, r))
            a["gaps_checked"] = now.strftime("%Y-%m-%d")
            if full and y not in hist["years_done"]:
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
                old = hist["months"].get(k)
                got += 1
                # a részfutás óta mentett, frissebb folyó hónapot és a jobb lefedettségű adatot nem írjuk vissza rosszabbra
                if old and old.get("partial") and r.get("partial") and old.get("through", "") > r.get("through", ""):
                    continue
                hist["months"][k] = keep_better(dict(r), old, k)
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


# ------------------------------------------------------------------ pótlás az órás archívumból (hist/)
def hist_year_raw(root, year):
    """Egy év órás magyar adata (és az alapzónák ára) a hist/ tárból, process_year bemenetként; None, ha nincs."""
    def frame(zone, cat):
        return hs.load_partition(root, zone, year, cat)
    g, l, f = frame(HOME, "generation"), frame(HOME, "load"), frame(HOME, "flow_physical")
    raw = {"load": None, "groups": {}, "price": {}, "net": {}}
    if l is not None and "load" in l:
        raw["load"] = l["load"].dropna()
    if g is not None:
        raw["groups"] = {c: g[c].dropna() for c in g.columns if g[c].notna().any()}
    if f is not None:
        raw["net"] = {c: f[c].dropna() for c in f.columns if c in NEIGHBOURS and f[c].notna().any()}
    converted = os.path.exists(os.path.join(root, eur_only.MARKER))      # a közzététel példánya már eurós
    for zone in hs.ZONES_BASE:
        p = frame(zone, "price_da")
        if p is not None and "price" in p and p["price"].notna().any():
            series = p["price"].dropna()
            if not converted:
                series = eur_only.convert_series(series, zone)
            if not series.empty:
                raw["price"][zone] = series
    if raw["load"] is None and not raw["groups"] and not raw["price"]:
        return None
    return raw


def apply_hist(old, new, key):
    """Az órás archívumból számolt havi rekordot (new) a meglévőre (old) illeszti. Visszaadja (rekord, változott mezők).
    Meglévő érvényes értéket nem cserél le; kivétel a "border_ok" nélküli (bizonyítottan hibázó) régi határérték és a régi,
    teljes hónapra előre vetített folyó hónap."""
    partial = new.get("partial")
    floor = BORDER_MIN_COV_PARTIAL if partial else EST_COV
    good = lambda name: (new.get("cov") or {}).get(name, 1.0) >= floor
    newer = partial and old is not None and new.get("through", "") > old.get("through", "")
    if old is None or (old.get("partial") and (not partial or newer)):
        if old is not None and (not good("gen") or not good("load") or not new.get("gen")):
            return old, []
        rec = dict(new)
        if old is not None:
            # a régi (előre vetített) energiákat a tényadat váltja; az ár- és zónaadat közül a több mintára épülő marad
            op, np_ = old.get("price"), rec.get("price")
            old_price = bool(op) and (not np_ or op.get("n", 0) >= np_.get("n", 0))
            if old_price:
                rec["price"] = op
            a, b = old.get("z") or {}, rec.get("z") or {}
            rec["z"] = {**b, **a} if old_price else {**a, **b}
            if old.get("border") and not old.get("border_ok"):
                rec["border_legacy"] = {**(old.get("border_legacy") or {}), **old["border"]}
        rec["src_hist"] = ["gen", "load", "border"] + ([] if old is not None and rec.get("price") == old.get("price") else ["price"])
        return rec, ["new"]
    rec, changed = dict(old), []
    if new.get("gen") and good("gen"):
        have = {g: v for g, v in (old.get("gen") or {}).items() if v is not None}
        if set(new["gen"]) - set(have):
            rec["gen"] = {**new["gen"], **have}
            changed.append("gen")
    for f in ("solar_peak", "res_min_mid", "ramp_p99"):
        if rec.get(f) is None and new.get(f) is not None and good("gen"):
            rec[f] = new[f]
            changed.append(f)
    if old.get("load_gwh") is None and new.get("load_gwh") is not None and good("load"):
        for f in LOAD_FIELDS:
            rec[f] = new.get(f)
        changed.append("load")
    np_, op = new.get("price"), old.get("price")
    if np_ and good("price") and (not op or np_.get("n", 0) > op.get("n", 0)):
        rec["price"] = np_
        changed.append("price")
    z = dict(old.get("z") or {})
    added = [zone for zone in (new.get("z") or {}) if zone not in z]
    if added:
        z.update({zone: new["z"][zone] for zone in added})
        rec["z"] = z
        changed.append("z")

    need = borders_in_service(pd.Period(key, "M"))
    nb, ob = new.get("border") or {}, old.get("border") or {}
    # a már ellenőrzött (mindkét irányból számolt) érték marad; az archívum csak a hiányzót és a nem ellenőrzöttet pótolja
    merged = {c: ob[c] for c in need if old.get("border_ok") and c in ob}
    merged.update({c: nb[c] for c in need if c not in merged and c in nb})
    imp = None
    if need and all(c in merged for c in need):
        same = old.get("border_ok") and merged == {c: ob.get(c) for c in need} and old.get("imp_gwh") is not None
        imp = old["imp_gwh"] if same else f1(sum(merged[c] for c in need), 1)
    if merged != ob or imp != old.get("imp_gwh") or not old.get("border_ok"):
        legacy = {} if old.get("border_ok") else {c: v for c, v in ob.items() if merged.get(c) != v}
        if legacy:
            rec["border_legacy"] = {**(old.get("border_legacy") or {}), **legacy}
        rec["border"], rec["imp_gwh"], rec["border_ok"] = merged, imp, True
        if merged != ob or imp != old.get("imp_gwh"):
            changed.append("border")
    if changed:
        rec["src_hist"] = sorted(set(old.get("src_hist", []) + changed))
    return rec, changed


def overlay_from_hist(existing, root, now=None):
    """A history.json lyukas vagy nem ellenőrzött mezőit a data ág órás archívumából (hist/, ENTSO-E) pótolja, API-hívás nélkül.
    Az eredmény adatideje (generated_utc) nem változik; a pótlásról a "repair" mező tájékoztat. Visszaadja (history, változások)."""
    now = now or pd.Timestamp.now(tz="UTC")
    months = dict(existing.get("months") or {})
    changes = {}
    for y in range(FIRST_YEAR, now.tz_convert(BUD).year + 1):
        raw = hist_year_raw(root, y)
        if raw is None:
            continue
        for k, new in process_year(y, raw, now).items():
            rec, changed = apply_hist(months.get(k), new, k)
            months[k] = rec
            if changed:
                changes[k] = changed
    out = dict(existing)
    out["months"] = dict(sorted((k, sanitize_month(k, r)) for k, r in months.items()))
    open_years = year_holes(out, now=now)
    done = sorted(y for y in out.get("years_complete", []) if y not in open_years)
    out["years_complete"] = out["years_done"] = done
    manifest = hs.read_json(os.path.join(root, "manifest.json")) or {}
    out["repair"] = {
        "source": "ENTSO-E órás archívum (hist/)", "archive_generated_utc": manifest.get("generated_utc"),
        "repaired_utc": now.strftime("%Y-%m-%dT%H:%M:%SZ"), "months_changed": len(changes),
    }
    return out, changes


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
    p.add_argument("--repair-from", metavar="HIST", help="pótlás az órás archívum mappájából a --base fájlra, nem tölt le semmit")
    p.add_argument("--workers", type=int, default=8)
    p.add_argument("--budget", type=int, default=1500, help="időkeret másodpercben")
    p.add_argument("--per-minute", type=int, default=80, help="ENTSO-E kérés/perc ennél a folyamatnál (a tokené 400, több gép osztozik)")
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
    if args.repair_from:
        if not base.get("months"):
            sys.exit("Nincs olvasható history.json; a pótlás kimarad.")
        out, changes = overlay_from_hist(base, args.repair_from)
        col.write_json(args.out, out)
        fields = {}
        for ch in changes.values():
            for f in ch:
                fields[f] = fields.get(f, 0) + 1
        print(f"Pótlás az órás archívumból: {len(changes)} hónap változott | mezőnként: {fields} | hiánytalan évek: {out['years_complete']}")
        return

    token = os.environ.get("ENTSOE_TOKEN", "").strip()
    if not token:
        sys.exit("Hiányzik az ENTSOE_TOKEN környezeti változó.")
    from entsoe import EntsoePandasClient

    # GroupClient: a DK/NO/SE/IE országkódok tagzónái, a UA kódváltozatai, percenkénti korlát és leállás tartós hiba esetén
    client = col.GroupClient(EntsoePandasClient(api_key=token, retry_count=2, retry_delay=5, timeout=90),
                             per_minute=args.per_minute, fail_limit=60)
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
