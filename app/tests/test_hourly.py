"""Órás átlag (hourly.full_hour_mean): negyed- és félórás soron csak teljes órát ad, felbontásváltásnál is.
Futtatás:  python -I tests/test_hourly.py"""
import pathlib
import sys

import numpy as np
import pandas as pd

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from hourly import full_hour_mean  # noqa: E402

CHECKS = 0


def check(c, m):
    global CHECKS
    CHECKS += 1
    assert c, m


def series(pairs, tz="UTC"):
    return pd.Series([v for _, v in pairs], index=pd.DatetimeIndex([pd.Timestamp(t, tz=tz) for t, _ in pairs]), dtype="float64")


q = lambda h, m: f"2026-12-23 {h:02d}:{m:02d}"  # noqa: E731
full = [(q(10, m), v) for m, v in ((0, 10), (15, 20), (30, 30), (45, 40))]
part = [(q(11, 0), 100), (q(11, 15), 100)]                                  # a legfrissebb, még hiányos óra
gap = [(q(12, 0), 5), (q(12, 30), 5), (q(12, 45), 5)]
out = full_hour_mean(series(full + gap))
check(out.iloc[0] == 25 and np.isnan(out[pd.Timestamp(q(12, 0), tz="UTC")]), "teljes óra átlaga; hiányos óra hiányzik")
out = full_hour_mean(series(full + part))
check(out.iloc[0] == 25 and np.isnan(out.iloc[1]), "a folyó, még hiányos óra nem átlag")
nanq = full[:3] + [(q(10, 45), np.nan)]
check(np.isnan(full_hour_mean(series(nanq)).iloc[0]), "üres negyedóra hiány, nem a maradék átlaga")
hourly = [(q(h, 0), 7) for h in range(3)]
check(list(full_hour_mean(series(hourly))) == [7, 7, 7], "órás sor változatlan")
mixed = [(q(8, 0), 1), (q(9, 0), 2)] + full + [(q(11, m), 3) for m in (0, 15, 30, 45)]
out = full_hour_mean(series(mixed))
check(out[pd.Timestamp(q(8, 0), tz="UTC")] == 1 and out.iloc[-1] == 3 and out[pd.Timestamp(q(10, 0), tz="UTC")] == 25, "órásról negyedórásra váltás")
half = [(q(10, 0), 2), (q(10, 30), 4), (q(11, 0), 6)]
out = full_hour_mean(series(half))
check(out.iloc[0] == 3 and np.isnan(out.iloc[1]), "félórás sor: két minta kell")
check(full_hour_mean(series([(q(10, 0), 1)])).iloc[0] == 1, "egyetlen minta: nincs ismert rács, megmarad")
local = series([(t, v) for t, v in full], tz="Europe/Budapest")
check(str(full_hour_mean(local).index.tz) == "UTC", "UTC index")
dup = series(full + [(q(10, 0), 999)])
check(full_hour_mean(dup).iloc[0] == 25, "ismételt időbélyeg nem ad második mintát")
df = pd.DataFrame({"a": series(full + part), "b": series(full + part) * 2})
out = full_hour_mean(df)
check(list(out.columns) == ["a", "b"] and out["b"].iloc[0] == 50 and np.isnan(out["b"].iloc[1]), "táblázat oszloponként")
# egy válaszban órás és negyedórás oszlop: az órás nem veszhet el a közös index üres sorai miatt
wide = pd.concat({"quarter": series(full), "hour": series([(q(9, 0), 5), (q(10, 0), 6), (q(11, 0), 7)])}, axis=1)
out = full_hour_mean(wide)
check(list(out["hour"].dropna()) == [5, 6, 7] and out["quarter"].dropna().tolist() == [25], "eltérő felbontású oszlopok")

print(f"test_hourly: {CHECKS} ellenőrzés OK")
