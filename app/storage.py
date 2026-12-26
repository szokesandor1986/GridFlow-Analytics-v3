#!/usr/bin/env python3
"""Szivattyús tározók: termelés ÉS szivattyúzás külön (storage.json).

A többi fájlban (countries.json, history.json, hist/) a szivattyús tározó a „hydro” csoportban van, a termelés és a szivattyúzás
különbségeként. Azt a mezőt több ábra használja, ezért nem változik; ez a fájl attól független, külön lekérdezésből készül.

  gen   turbinaüzem: a hálózatba adott teljesítmény (MW, órás átlag, >= 0)
  pump  szivattyúzás: a hálózatból felvett teljesítmény (MW, órás átlag, >= 0) – pozitív szám, de FOGYASZTÁS

A zóna tárolóinak nettó betáplálása gen − pump, de csak akkor, ha mindkettő ismert. A hiányzó óra null, soha nem 0. Ha egy zóna csak az
egyik irányt közli, a másik végig null („nincs közölve”), nem 0.
Forrás: ENTSO-E Transparency Platform 16.1.B&C, B10 típus (Hydro Pumped Storage).
"""
import pandas as pd

from hourly import full_hour_mean

COLS = ("gen", "pump")
SOURCE = "ENTSO-E Transparency Platform, 16.1.B&C, B10 (szivattyús tározó)"
# Ahol van legalább 100 MW-os szivattyús tározó, és a zóna az ENTSO-E-nek közöl. Nagy-Britannia 2021 óta nem közöl ide; Luxemburg (Vianden) a DE_LU része.
STORAGE_ZONES = ("AT", "BA", "BE", "BG", "CH", "CZ", "DE_LU", "ES", "FR", "GR", "HR", "IE", "IT_NORD", "IT_CNOR", "IT_CSUD", "IT_SUD", "IT_CALA", "IT_SICI", "IT_SARD",
                 "LT", "NO", "PL", "PT", "RO", "RS", "SE", "SI", "SK", "UA")


def parse(xml_text):
    """Egy A75/B10 válasz -> DataFrame (UTC, a közölt felbontás), gen és pump oszloppal. Az irányt az idősor maga adja meg
    (outBiddingZone = szivattyúzás), ezért a csak szivattyúzást tartalmazó válasz sem téveszthető össze a termeléssel."""
    from entsoe.exceptions import NoMatchingDataError
    from entsoe.parsers import _extract_timeseries, _parse_generation_timeseries
    parts = {c: [] for c in COLS}
    for soup in _extract_timeseries(xml_text):
        s = _parse_generation_timeseries(soup)
        kind, metric = s.name if isinstance(s.name, tuple) else (None, s.name)
        if kind != "Hydro Pumped Storage":
            continue
        parts["pump" if metric == "Actual Consumption" else "gen"].append(s)
    got = {c: pd.concat(v).sort_index() for c, v in parts.items() if v}
    if not got:
        raise NoMatchingDataError
    out = pd.DataFrame({c: s[~s.index.duplicated()] for c, s in got.items()}).tz_convert("UTC")
    return out.reindex(columns=list(COLS)).astype("float64")


def query_pumped_storage(client, country_code, start, end):
    """EntsoePandasClient-metódus: a B10 típus mindkét iránya. Egy hónapnál hosszabb időszakot a könyvtár havi határa miatt darabolunk."""
    from entsoe.entsoe import EntsoeRawClient
    from entsoe.exceptions import NoMatchingDataError
    parts, s = [], start
    while s < end:
        e = min(s + pd.Timedelta(days=28), end)
        try:
            parts.append(parse(EntsoeRawClient.query_generation(client, country_code, start=s, end=e, psr_type="B10")))
        except NoMatchingDataError:
            pass
        s = e
    if not parts:
        raise NoMatchingDataError
    out = pd.concat(parts).sort_index()
    out = out[~out.index.duplicated()]
    return out[(out.index >= start) & (out.index < end)]


def attach():
    from entsoe import EntsoePandasClient
    EntsoePandasClient.query_pumped_storage = query_pumped_storage


def hourly(raw):
    """Órás átlag csak teljes órára. A közlésben a két irány mindig pozitív; negatív érték hibás közlés, ezért hiány, nem előjelváltás."""
    h = full_hour_mean(raw)
    h.columns = list(raw.columns)
    return h.where(h >= 0)


def combine(parts, idx):
    """Több tagzóna (Norvégia, Svédország) összege: egy óra csak akkor ismert, ha minden olyan tagzónáé ismert, amelyik az adott irányt közli."""
    out = pd.DataFrame(index=idx, columns=list(COLS), dtype="float64")
    for c in COLS:
        have = [p[c].reindex(idx) for p in parts if p[c].notna().any()]
        if have:
            out[c] = pd.concat(have, axis=1).sum(axis=1, min_count=len(have))
    return out


def to_list(s):
    return [None if pd.isna(v) else round(float(v), 1) for v in s]


def collect(client, batch, now=None, hours=168, zones=STORAGE_ZONES, groups=None, names=None):
    """A storage.json tartalma. Ha egy tagzóna lekérése hibázik, az ország összege kimarad: a részösszeg nem az ország értéke."""
    now = now or pd.Timestamp.now(tz="UTC")
    idx = pd.date_range((now - pd.Timedelta(hours=hours)).floor("h"), now.floor("h"), freq="h", inclusive="left")
    start, end = idx[0], idx[-1] + pd.Timedelta(hours=1)
    members = {z: list((groups or {}).get(z, [z])) for z in zones}
    for z in zones:
        for m in members[z]:
            batch.add(f"tározó {m}", lambda m=m: client.query_pumped_storage(m, start=start, end=end))
    out, none, failed = {}, [], []
    for z in zones:
        raws = [batch.get(f"tározó {m}") for m in members[z]]
        states = [batch.status(f"tározó {m}") for m in members[z]]
        got = [hourly(r) for r in raws if r is not None]
        if any(s in ("err", "skip") for s in states):
            failed.append(z)
            continue
        if not got:
            none.append(z)
            continue
        t = combine(got, idx)
        if t.isna().all().all():
            none.append(z)
            continue
        out[z] = {c: (to_list(t[c]) if t[c].notna().any() else None) for c in COLS}
    batch.close()
    return {
        "schema": 1, "generated_utc": now.strftime("%Y-%m-%dT%H:%M:%SZ"), "source": SOURCE, "unit": "MW", "demo": False,
        "sign": "gen: betáplálás, pump: felvétel; mindkettő pozitív. Nettó = gen − pump, csak ha mindkettő ismert. null = nincs adat, nem nulla.",
        "hourly_ts": [t.strftime("%Y-%m-%dT%H:%M:%SZ") for t in idx],
        "names": {z: (names or {}).get(z, z) for z in zones},
        "zones": out,                # {zóna: {"gen": [...] | None, "pump": [...] | None}}; None = a zóna ezt az irányt nem közli
        "no_data": none,             # a forrás válaszolt, de nincs közölt adata
        "failed": failed,            # a lekérés hibázott: nem tudjuk, van-e adat
        "errors": batch.errors + batch.notes(),
    }
