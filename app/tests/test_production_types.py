"""Offline regression: B11 spelling/alias integrity and precise nodata reasons."""
import pathlib
import sys
import tempfile

import numpy as np
import pandas as pd

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import production_types as pt
import collector as col
import inertia as ine
import backfill as bf
import history as hist
import hist_store as hs

N = 0


def check(cond, msg):
    global N
    assert cond, msg
    N += 1
    print("OK:", msg)


def close(x, y):
    return abs(x - y) < 1e-8


A, B = pt.HYDRO, pt.LEGACY_HYDRO
idx = pd.date_range("2026-10-25 00:00", periods=5, freq="h", tz="UTC")
gas = "Fossil Gas"
reservoir = "Hydro Water Reservoir"
raw = pd.DataFrame({A: [1000, np.nan, 500, 300, np.nan],
                    B: [1000, 800, 700, np.nan, np.nan],
                    gas: [600] * 5, reservoir: [100] * 5,
                    "Solar": [100] * 5, "Wind Onshore": [0] * 5}, index=idx)
norm, bad = pt.normalize_hydro_aliases(raw)
check(list(norm.columns) == [A, gas, reservoir, "Solar", "Wind Onshore"], "canonical B11 only; other types untouched")
check(norm[A].tolist()[:2] == [1000, 800] and norm[A].iloc[3] == 300, "equal and complementary aliases contribute once")
check(pd.isna(norm[A].iloc[2]) and pd.isna(norm[A].iloc[4]) and bad == (str(idx[2]),), "disagreement is not zero; genuine missing stays missing")
check(raw[B].iloc[2] == 700 and A in raw.columns and B in raw.columns, "source frame unchanged")
again, bad2 = pt.normalize_hydro_aliases(norm)
check(again.equals(norm) and bad2 == bad, "normalization is idempotent and keeps conflict evidence")

# Both historical spellings independently produce the exact Table 1 estimate.
for name in (A, B):
    e, ig, info = ine.compute(pd.DataFrame({name: [1000.] * 5, gas: [600.] * 5}, index=idx))
    check(close(e["hydro"].iloc[0], 2.7 / 0.61) and ig["gen"].iloc[0] == 1600 and info["unknown"] == [], name)
e, ig, info = ine.compute(raw)
check(close(e["hydro"].iloc[0], 2.7 / .61 + .1 * 3.7 / .56) and ig["gen"].iloc[0] == 1800, "inertia and reported generation do not double count")
check(pd.isna(e["total"].iloc[2]) and pd.isna(ig["gen"].iloc[2]) and info["hydro_alias_conflict_hours"] == 1, "conflicting hour invalid even if 80% of types remain")
check(info["unknown"] == [] and info["valid_hours"] == 4, "no alias counted as extra reported type")
e_unknown, _, unknown = ine.compute(pd.DataFrame({gas: [600.], "Energy storage": [100.]}, index=idx[:1]))
check(unknown["unknown"] == ["Energy storage"] and close(e_unknown["total"].iloc[0], 4.2), "storage has no invented H/LF")

# Raw before hourly aggregation, complementary quarter-hour entries, distinct
# consumption column; a conflict in one sub-hour invalidates the inertia hour.
q = pd.date_range(idx[0], periods=8, freq="15min")
cols = pd.MultiIndex.from_tuples([(A, "Actual Aggregated"), (B, "Actual Aggregated"),
                                   (B, "Actual Consumption"), (gas, "Actual Aggregated"),
                                   (reservoir, "Actual Aggregated")])
fine = pd.DataFrame([[100, np.nan, 90, 600, 100], [np.nan, 200, 90, 600, 100],
                     [100, 100, 90, 600, 100], [np.nan, 200, 90, 600, 100],
                     [100, 300, 90, 600, 100], [100, np.nan, 90, 600, 100],
                     [np.nan, 200, 90, 600, 100], [100, 100, 90, 600, 100]], index=q, columns=cols)
fh = ine.fine_hourly(fine)
check(fh[A].iloc[0] == 150 and len(fh.columns) == 3, "coalesce before averaging; generation and consumption aren't mixed")
e2, _, inf2 = ine.compute(fh)
check(close(e2["hydro"].iloc[0], .15*2.7/.61 + .1*3.7/.56) and pd.isna(e2["total"].iloc[1]) and inf2["hydro_alias_conflict_hours"] == 1, "quarter-hour conflict invalidates only its hour")
g, _ = bf.gen_groups(fine)
gq, _ = bf.gen_groups(fine, quarter=True)
check(g["hydro"].iloc[0] == 250 and pd.isna(g["hydro"].iloc[1]) and g["gas"].iloc[1] == 600, "historical group: whole hydro group missing on conflict, other groups retained")
check(gq["hydro"].iloc[:4].tolist() == [200,300,200,300] and gq["hydro"].iloc[4:].isna().all(), "quarter-hour group conservatively masks conflicting UTC hour")

flat = col.flatten_types(fine)
group = col.group_sum(flat, fh.index)
oldgroup = hist.group_series(flat)
check(group["hydro"] == [250.0, None] and "other" not in group and oldgroup["hydro"].iloc[0] == 250 and pd.isna(oldgroup["hydro"].iloc[1]), "current and long-term generation use same alias mapping")
direct = col.group_sum({A: raw[A], B: raw[B], reservoir: raw[reservoir]}, idx)
check(direct["hydro"][:3] == [1100., 900., None], "direct group_sum alias handling")
caps = pd.DataFrame({A: [2000., 2100.], B:[2000., 2000.], gas:[3000.,3000.]},
                    index=pd.date_range("2025-01-01", periods=2, freq="YS", tz="UTC"))
cap = hist.installed_by_year(caps)
check(cap["2025"]["hydro"] == 2000 and "hydro" not in cap["2026"] and cap["2026"]["gas"] == 3000, "installed capacity equal alias once; conflicting aggregate omitted")

# Distinct zones are summed, unlike duplicate labels of one aggregate.
class TwoZones:
    def query_generation(self, z):
        return pd.DataFrame({A if z == "DK_1" else B: [100 if z == "DK_1" else 200] * len(idx)}, index=idx)
combined = col.GroupClient(TwoZones()).query_generation("DK")
check(list(combined.columns) == [A] and combined[A].eq(300).all(), "country group normalizes per zone BEFORE adding DK1 + DK2")

class ConflictZones:
    def query_generation(self, z):
        if z == "DK_1":
            return pd.DataFrame({A: [100]*5, B: [100, 200, 100, 100, 100]}, index=idx)
        return pd.DataFrame({B: [200]*5, gas: [300]*5}, index=idx)
combined_bad = col.GroupClient(ConflictZones()).query_generation("DK")
check(combined_bad[A].iloc[0] == 300 and pd.isna(combined_bad[A].iloc[1]) and combined_bad[gas].iloc[1] == 300, "a conflict in one zone isn't silently replaced by the other zone")
_, _, badinfo = ine.compute(combined_bad)
check(badinfo["hydro_alias_conflict_hours"] == 1, "zone aggregation preserves conflict metadata")

# Existing archived values are deliberately not deleted by the normal update
# path. Historical correction requires a separately reviewed rebuild.
with tempfile.TemporaryDirectory() as root:
    clean = pd.DataFrame({A: [1000.]*5, gas: [600.]*5}, index=idx)
    ine.store(root, "DK_1", clean)
    ine.store(root, "DK_1", raw)
    archived = hs.load_partition(root, "DK_1", 2026, "inertia")
    check(pd.notna(archived.loc[idx[2], "total"]), "ordinary refresh preserves previous archived values; no destructive migration")
    check(close(archived.loc[idx[0], "total"], round(e["total"].iloc[0], 2)), "valid new estimate updates archive")

# Preserve the legacy counter and avoid leaking URLs/secrets in diagnostic
# labels. Exact exception names simulate entsoe-py without external requests.
NoMatch = type("NoMatchingDataError", (Exception,), {})
BadParam = type("InvalidBusinessParameterError", (Exception,), {})
BadPsr = type("InvalidPSRTypeError", (Exception,), {})
def boom(cls):
    def f():
        raise cls("securityToken=THIS_MUST_NOT_BE_LOGGED")
    return f
batch = col.Batch(30, workers=1, tries=1)
cases = {"missing": (boom(NoMatch), "NoMatchingDataError"),
         "badparam": (boom(BadParam), "InvalidBusinessParameterError"),
         "badpsr": (boom(BadPsr), "InvalidPSRTypeError"),
         "empty": (lambda: pd.DataFrame(), "empty_response"),
         "none": (lambda: None, "none_response")}
for key, (fn, reason) in cases.items():
    batch.add(key, fn)
for key, (_, reason) in cases.items():
    check(batch.get(key) is None and batch.status(key) == "nodata" and batch.no_data_reason(key) == reason, "nodata reason: " + reason)
batch.close()
check(not batch.errors and not batch.msgs and "THIS_MUST_NOT_BE_LOGGED" not in str(batch.no_data_reasons), "No raw token or exception body in diagnostic")

class MissingDanish:
    def query_generation(self, zone, **kwargs):
        if zone == "DK_1":
            raise NoMatch("private")
        return pd.DataFrame()
s = idx[0].tz_convert("Europe/Budapest")
with tempfile.TemporaryDirectory() as root:
    results, _ = bf.collect(MissingDanish(), ["DK_1","DK_2"], [("fixture", s, s+pd.Timedelta(hours=2))], s, root, workers=1, budget_s=30)
    check([r["gen_fine_nodata_reason"] for r in results] == ["NoMatchingDataError", "empty_response"] and all(r["files"] == 0 and r["nodata"] == 1 for r in results), "DK1/DK2 report differentiates causes, no fake data files")
    check(not list(pathlib.Path(root).rglob("*.json")), "missing Danish values do not create an archive")

print(f"ALL OK: {N}")
