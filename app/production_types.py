"""ENTSO-E PSR production-type aliases. Only known spelling variants are merged.

Run-of-river with pondage (B11): official current spelling and the historical
"poundage" spelling refer to the same aggregate, not two plant groups.
Conflicting observations of that same aggregate are missing, never summed.
"""
import pandas as pd

HYDRO = "Hydro Run-of-river and pondage"
LEGACY_HYDRO = "Hydro Run-of-river and poundage"
CONFLICT_ATTR = "hydro_alias_conflicts_utc"


def canonical_type(name):
    return HYDRO if name == LEGACY_HYDRO else name


def utc_hours(values):
    if not len(values):
        return pd.DatetimeIndex([], tz="UTC")
    return pd.DatetimeIndex(pd.to_datetime(list(values), utc=True)).floor("h").unique()


def conflicts_of(obj):
    """UTC timestamps of unresolved generation alias conflicts, as immutable strings."""
    return tuple(obj.attrs.get(CONFLICT_ATTR, ()) or ()) if obj is not None else ()


def _key(column):
    if isinstance(column, tuple):
        return (canonical_type(column[0]), *column[1:])
    return canonical_type(column)


def normalize_hydro_aliases(frame):
    """Return a frame with one B11 column per full column key, plus conflict timestamps.

    Coalesce complementary and equal observations of the two names BEFORE
    time aggregation. A different non-null value at the same timestamp is
    ambiguous. Do not mix consumption with generation, or different column
    dimensions. Existing conflict metadata is retained through normalization.
    Non-B11 columns are untouched; callers may choose how to flag the affected
    hour in derived data. No mutation of source frame.
    """
    if frame is None:
        return None, ()
    keys = [_key(c) for c in frame.columns]
    hydro_positions = [i for i, k in enumerate(keys) if (k[0] if isinstance(k, tuple) else k) == HYDRO]
    inherited = set(conflicts_of(frame))
    if not hydro_positions:
        return frame, tuple(sorted(inherited))
    # A canonical single column is already normalized. Avoid copying all data.
    groups = {}
    for i in hydro_positions:
        groups.setdefault(keys[i], []).append(i)
    if all(len(p) == 1 and keys[p[0]] == frame.columns[p[0]] for p in groups.values()):
        return frame, tuple(sorted(inherited))
    columns, series, done = [], [], set()
    for i, (orig, key) in enumerate(zip(frame.columns, keys)):
        if i not in hydro_positions:
            columns.append(orig)
            series.append(frame.iloc[:, i])
            continue
        if key in done:
            continue
        done.add(key)
        positions = groups[key]
        block = frame.iloc[:, positions]
        # All entries describe the SAME aggregate, so non-null equal or
        # complementary values are used once. Any disagreement is missing.
        # Compare exactly; an arbitrary rounding tolerance would hide a conflict.
        combined = block.bfill(axis=1).iloc[:, 0].copy()
        different = block.notna().any(axis=1) & block.ne(combined, axis=0).where(block.notna(), False).any(axis=1)
        combined = combined.mask(different)
        kind = str(key[-1]) if isinstance(key, tuple) else ""
        if "consumption" not in kind.lower():
            inherited.update(pd.DatetimeIndex(pd.to_datetime(frame.index[different], utc=True)).astype(str))
        columns.append(key)
        series.append(combined)
    result = pd.concat(series, axis=1)
    if isinstance(frame.columns, pd.MultiIndex):
        result.columns = pd.MultiIndex.from_tuples(columns, names=frame.columns.names)
    else:
        result.columns = pd.Index(columns, name=frame.columns.name)
    result.attrs = dict(frame.attrs)
    result.attrs[CONFLICT_ATTR] = tuple(sorted(inherited))
    return result, result.attrs[CONFLICT_ATTR]


def mask_conflict_hours(series, times):
    """Remove only affected UTC hours, including quarter-hour values within them."""
    if not len(times):
        return series
    index = pd.DatetimeIndex(pd.to_datetime(series.index, utc=True)).floor("h")
    return series.mask(index.isin(utc_hours(times)))
