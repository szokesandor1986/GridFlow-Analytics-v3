"""Órás átlag csak teljes órára: negyed- vagy félórás soron a hiányos óra hiányzik, nem a maradék átlaga."""
import numpy as np
import pandas as pd

HOUR_NS = 3_600_000_000_000


def _full_hours(t):
    """A rendezett, ismétlés nélküli időbélyegek (ns) teljes óráinak kezdete.

    A várt mintaszámot órakánt a szomszédos időbélyegek legkisebb lépésköze adja (60, 30 vagy 15 perc), ezért a
    felbontásváltás a soron belül nem gond.
    """
    d = np.diff(t)
    step = np.minimum(np.concatenate(([HOUR_NS], d)), np.concatenate((d, [HOUR_NS])))
    expected = np.rint(HOUR_NS / np.minimum(step, HOUR_NS))
    hours, start, count = np.unique(t // HOUR_NS, return_index=True, return_counts=True)
    return hours[count >= np.maximum.reduceat(expected, start)] * HOUR_NS


def full_hour_mean(obj):
    """Series vagy DataFrame (időzónás index) -> órás átlag UTC indexszel.

    DataFrame-nél oszloponként, a saját közölt értékei alapján dönt (egy válaszban az oszlopok felbontása eltérhet).
    Ismétlődő időbélyegnél az első érték számít.
    """
    s = obj.tz_convert("UTC")
    s = s[~s.index.duplicated()].sort_index()
    mean = s.resample("h").mean()
    if len(s) == 0:
        return mean
    hours = mean.index.as_unit("ns").asi8
    t = s.index.as_unit("ns").asi8
    valid = s.notna().to_numpy().reshape(len(t), -1)
    partial = np.zeros((len(hours), valid.shape[1]), dtype=bool)
    seen = {}                                             # az azonos hiánymintájú oszlopok közös eredménye
    for i in range(valid.shape[1]):
        key = valid[:, i].tobytes()
        if key not in seen:
            own = t[valid[:, i]]
            seen[key] = ~np.isin(hours, _full_hours(own)) if len(own) > 1 else None   # egy mintából nem derül ki a rács
        if seen[key] is not None:
            partial[:, i] = seen[key]
    return mean.mask(partial[:, 0] if isinstance(mean, pd.Series) else partial)
