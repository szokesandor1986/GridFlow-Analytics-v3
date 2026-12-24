#!/usr/bin/env python3
"""Árak euróban: a más pénznemben közölt árat az MNB hivatalos árfolyamán váltjuk át.

Az ENTSO-E néhány zónában nem euróban közli (közölte) az árat, a program viszont mindenhol €/MWh-t ír ki.
  - Az élő lekérésnél a collector.GroupClient a közölt pénznem alapján vált át (to_eur).
  - A hist/ tár az árat a közölt pénznemben tárolja (GroupClient(native=True), native_series); az átváltás a közzététel
    letöltött példányán (convert_hist) és a havi pótlásnál, a memóriában történik.
  - A magyar eltérési és aktivált szabályozási energia árát (imb_price, bal_price) az ENTSO-E 2026. szeptember 30-ig
    forintban közölte (a platform táblázata HUF/MWh), a tárban ez maradt; a váltás a közzététel példányán történik.
  - Árfolyam: az adott napig utoljára közzétett MNB-középárfolyam (legfeljebb MAX_AGE_DAYS napos), keresztárfolyamként
    (deviza/HUF osztva EUR/HUF-fal). A BGN rögzített váltószámon. Árfolyam nélkül az ár hiányzó adat, nem becsüljük.

Futtatás:  python eur_only.py --history history.json --hist hist
"""
import argparse
import glob
import json
import os
import re
import threading
from datetime import date, datetime, timedelta, timezone
from html import unescape

import numpy as np
import pandas as pd

# Zóna: (az utolsó nem eurós nap, pénznem) az eltárolt adatra. A tárolt sorokból megállapítva: a zóna és a magyar ár
# aránya a váltás napján ugrik (RO 2021-06-17/18: 4,8-szoros -> 1,0; PL 2019-11; BG 2022-01). Ukrajna máig hrivnyában közöl.
NON_EUR = {
    "UA": ("9999-12-31", "UAH"),
    "PL": ("2019-11-19", "PLN"),
    "RO": ("2021-06-17", "RON"),
    "BG": ("2022-01-31", "BGN"),
}
FIXED = {"BGN": 1.95583}                       # 1 EUR = 1,95583 BGN (rögzített árfolyam)
HUF_ZONE, HUF_CATS = "HU", ("imb_price", "bal_price")
EURO_FROM = pd.Timestamp("2026-10-01", tz="Europe/Budapest")     # ettől az órától euróban közlik (budapesti idő)
MNB_URL = "http://www.mnb.hu/arfolyamok.asmx"
MNB_CURRENCIES = ("EUR", "UAH", "PLN", "RON")
RATE_FROM = date(2015, 12, 1)                  # a kiegyenlítő árak 2016-tól vannak a tárban
MAX_AGE_DAYS = 10
MARKER = "fx.json"                             # a hist/ példány már átváltott (ismételt futás nem vált még egyszer)


def parse_mnb(text):
    """A GetExchangeRates SOAP-válasza -> {pénznem: pd.Series(nap -> forint egy egységért)}."""
    body = unescape(text)
    out = {}
    for day, rates in re.findall(r'<Day date="(\d{4}-\d\d-\d\d)">(.*?)</Day>', body, re.S):
        for unit, cur, value in re.findall(r'<Rate unit="(\d+)" curr="([A-Z]{3})">([\d,.\s]+)</Rate>', rates):
            out.setdefault(cur, {})[pd.Timestamp(day)] = float(value.replace(",", ".").replace(" ", "")) / int(unit)
    return {c: pd.Series(v).sort_index() for c, v in out.items()}


def fetch_mnb(start, end):
    if os.environ.get("GF_FX_OFFLINE"):                    # a tesztfuttató állítja be: a tesztek nem érnek hálózathoz
        raise OSError("GF_FX_OFFLINE")
    import requests
    envelope = ('<?xml version="1.0" encoding="utf-8"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/">'
                '<s:Body><GetExchangeRates xmlns="http://www.mnb.hu/webservices/"><startDate>%s</startDate><endDate>%s</endDate>'
                '<currencyNames>%s</currencyNames></GetExchangeRates></s:Body></s:Envelope>') % (start, end, ",".join(MNB_CURRENCIES))
    headers = {"Content-Type": "text/xml; charset=utf-8",
               "SOAPAction": '"http://www.mnb.hu/webservices/MNBArfolyamServiceSoap/GetExchangeRates"'}
    reply = requests.post(MNB_URL, data=envelope.encode("utf-8"), headers=headers, timeout=60)
    reply.raise_for_status()
    return parse_mnb(reply.text)


class Rates:
    """Egy futás árfolyamai; az MNB-t legfeljebb egyszer kérdezzük (hiba esetén sem próbáljuk újra zónánként)."""

    def __init__(self, fetch=None):
        self._fetch, self._table, self._lock = fetch or fetch_mnb, None, threading.Lock()

    def table(self):
        with self._lock:
            if self._table is None:
                try:
                    self._table = self._fetch(RATE_FROM, datetime.now(timezone.utc).date() + timedelta(days=1))
                except Exception as exc:  # noqa: BLE001  (árfolyam nélkül az ár hiányzó adat marad)
                    print(f"FIGYELEM: az MNB-árfolyam nem érhető el ({exc.__class__.__name__}); a nem eurós árak kimaradnak.", flush=True)
                    self._table = {}
            return self._table

    def factors(self, index, currency):
        """Az idősor minden pontjára: hány euró a pénznem egy egysége (NaN, ha nincs elég friss árfolyam)."""
        index = pd.DatetimeIndex(index)
        if currency in FIXED:
            return np.full(len(index), 1.0 / FIXED[currency])
        table = self.table()
        eur = table.get("EUR")                               # forint egy euróért
        cur = eur * 0 + 1.0 if currency == "HUF" and eur is not None else table.get(currency)
        if cur is None or eur is None:
            return np.full(len(index), np.nan)
        cross = (cur / eur).dropna()
        local = index.tz_convert("Europe/Budapest") if index.tz is not None else index
        days = local.tz_localize(None).normalize()
        pos = cross.index.searchsorted(days, side="right") - 1
        out = np.full(len(index), np.nan)
        for i, (p, day) in enumerate(zip(pos, days)):
            if p >= 0 and (day - cross.index[p]).days <= MAX_AGE_DAYS:
                out[i] = cross.iloc[p]
        return out


RATES = Rates()


def to_eur(frame, rates=None):
    """(Price, Currency) táblából eurós ársor, az átváltott és az eldobott pénznemek. Ismeretlen pénznemű ár nem kerül be."""
    rates = rates or RATES
    price = pd.to_numeric(frame["Price"]).astype(float)
    currency = frame["Currency"].astype("string").str.upper().fillna("ismeretlen")
    out = price.where((currency == "EUR").to_numpy())
    converted, dropped = [], []
    for cur in sorted(set(currency[price.notna()]) - {"EUR"}):
        mask = ((currency == cur) & price.notna()).to_numpy()
        value = np.round(price.to_numpy()[mask] * rates.factors(frame.index[mask], cur), 2)
        out.iloc[np.flatnonzero(mask)] = value
        (converted if np.isfinite(value).any() else dropped).append(str(cur))
    return out.dropna(), converted, dropped


def base_zone(zone):
    return "UA" if str(zone).startswith("UA") else zone          # az ENTSO-E kliens UA_IPS kódot is használ


def native_series(frame, zone):
    """A tárba kerülő ársor: csak a NON_EUR szerint az adott napon várt pénznemű sorok (átváltás nélkül)."""
    until, native = NON_EUR.get(base_zone(zone), ("", "EUR"))
    days = frame.index.tz_convert("UTC").strftime("%Y-%m-%d")
    expected = np.where(days <= until, native, "EUR")
    currency = frame["Currency"].astype("string").str.upper().fillna("").to_numpy(dtype=object)
    return pd.to_numeric(frame["Price"])[currency == expected].dropna()


def convert_series(series, zone, rates=None):
    """A tárból olvasott (közölt pénznemű) ársor eurósítva."""
    if zone not in NON_EUR or series is None or series.empty:
        return series
    until, cur = NON_EUR[zone]
    mask = np.asarray(series.index.tz_convert("UTC").strftime("%Y-%m-%d") <= until)
    out = series.astype(float).copy()
    if mask.any():
        out.iloc[np.flatnonzero(mask)] = np.round(out.to_numpy()[mask] * (rates or RATES).factors(series.index[mask], cur), 2)
    return out.dropna()


def scrub_history(history):
    """A history.json-ból kiveszi a jelöletlen (tehát még közölt pénznemű) zónaátlagot. Az átváltott érték "fx" jelet visel. Visszatér: [(zóna, hónap)]."""
    removed = []
    for key, month in (history.get("months") or {}).items():
        zones = month.get("z") or {}
        for zone, (until, _) in NON_EUR.items():
            rec = zones.get(zone)
            if rec is None or key > until[:7] or rec.get("fx"):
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


def convert_partition(obj, zone, rates):
    """Egy órás/negyedórás price_da.json helyben, euróra. Visszatér: (átváltott, árfolyam híján törölt)."""
    until, cur = NON_EUR[zone]
    t0, step = int(obj["t0"]), int(obj["step"])
    values = obj["series"]["price"]
    stamps = pd.to_datetime([t0 + i * step for i in range(len(values))], unit="s", utc=True)
    days = stamps.strftime("%Y-%m-%d")
    todo = [i for i, v in enumerate(values) if v is not None and days[i] <= until]
    if not todo:
        return 0, 0
    lost = 0
    for i, k in zip(todo, rates.factors(stamps[todo], cur)):
        if np.isfinite(k):
            values[i] = round(values[i] * float(k), 2)
        else:
            values[i], lost = None, lost + 1
    return len(todo) - lost, lost


def convert_balancing(obj, rates):
    """Egy órás imb_price / bal_price partíció helyben: a forintos órák (EURO_FROM előtt) euróra.
    Visszatér: (átváltott, árfolyam híján törölt)."""
    t0, step, limit = int(obj["t0"]), int(obj["step"]), int(EURO_FROM.timestamp())
    done = lost = 0
    for values in obj["series"].values():
        todo = [i for i, v in enumerate(values) if v is not None and t0 + i * step < limit]
        if not todo:
            continue
        stamps = pd.to_datetime([t0 + i * step for i in todo], unit="s", utc=True)
        for i, k in zip(todo, rates.factors(stamps, "HUF")):
            if np.isfinite(k):
                values[i], done = round(values[i] * float(k), 2), done + 1
            else:
                values[i], lost = None, lost + 1
    return done, lost


def _convert_balancing_hist(root, rates, now, changed):
    """A HU kiegyenlítő árak forintos órái euróra, az összesítések az átváltott órás sorból. {kategória: (átváltott, törölt)}."""
    import aggregate
    import hist_store as hs
    result = {}
    for cat in HUF_CATS:
        done = lost = 0
        for path in glob.glob(os.path.join(root, "h", HUF_ZONE, "*", cat + ".json")):
            with open(path, encoding="utf-8") as fh:
                obj = json.load(fh)
            d, l = convert_balancing(obj, rates)
            done, lost = done + d, lost + l
            if d or l:
                _write(path, obj)
                changed[path] = d
        if not (done or lost):
            continue
        result[cat] = (done, lost)
        df, meta = hs.load_all(root, HUF_ZONE, cat), hs.CATS[cat]
        ix = df.dropna(how="all").index
        for tier in hs.TIERS:
            path = hs.tier_path(root, tier, HUF_ZONE, cat)
            if os.path.exists(path):
                aggregate._write_tier(root, HUF_ZONE, cat, tier, meta, aggregate.rollup(df, tier, fine=(meta.get("prec") == 2), now=now),
                                      int(ix[-1].timestamp()) if len(ix) else None)
                changed[path] = 0
    return result


def convert_hist(root, rates=None, now=None):
    """A hist/ példány nem eurós árait euróra váltja, és az összesítéseket az órás sorból újraszámolja.
    A data ágon tárolt eredetit nem ezzel kell futtatni. Visszatér: {zóna: (átváltott, törölt)}."""
    import aggregate                      # itt töltjük be: a gyűjtő is importálja ezt a modult
    import hist_store as hs
    rates = rates or RATES
    marker = os.path.join(root, MARKER)
    if os.path.exists(marker):
        return {}
    now = now or pd.Timestamp.now(tz="UTC")
    result, changed = {}, {}
    for zone in NON_EUR:
        paths = glob.glob(os.path.join(root, "*", zone, "**", "price_da.json"), recursive=True)
        done, lost, tiers = 0, 0, []
        for path in paths:
            with open(path, encoding="utf-8") as fh:
                obj = json.load(fh)
            if "keys" in obj:
                tiers.append((path, obj))
                continue
            d, l = convert_partition(obj, zone, rates)
            done, lost = done + d, lost + l
            if d or l:
                _write(path, obj)
                changed[path] = d
        df = hs.load_all(root, zone, "price_da")
        if df is not None and tiers:                              # összesítés az átváltott órás sorból
            meta = hs.CATS["price_da"]
            ix = df.dropna(how="all").index
            last = int(ix[-1].timestamp()) if len(ix) else None
            for tier in hs.TIERS:
                path = hs.tier_path(root, tier, zone, "price_da")
                if os.path.exists(path):
                    aggregate._write_tier(root, zone, "price_da", tier, meta, aggregate.rollup(df, tier, price=True, now=now), last)
                    changed[path] = 0
        else:                                                     # nincs órás sor, amiből újraszámolható: hiány
            for path, obj in tiers:
                until = date.fromisoformat(min(NON_EUR[zone][0], "9998-12-31"))
                bad = [i for i, k in enumerate(obj["keys"]) if _bucket_start(str(k)) <= until]
                if bad:
                    _blank(obj.get("series") or {}, bad)
                    for i in bad:
                        if i < len(obj.get("h") or []):
                            obj["h"][i] = 0
                    _write(path, obj)
                    changed[path] = 0
        if done or lost:
            result[zone] = (done, lost)
    balancing = _convert_balancing_hist(root, rates, now, changed)
    fx = {z: NON_EUR[z][1] for z, (d, _) in result.items() if d}
    if changed:
        _update_manifest(root, changed, fx)
    _write(marker, {"source": "MNB", "zones": fx, "balancing": {cat: "HUF" for cat, (d, _) in balancing.items() if d}})
    result.update({f"{HUF_ZONE} {cat}": counts for cat, counts in balancing.items()})
    return result


def _update_manifest(root, changed, fx=None):
    """A manifest ne állítson lefedettséget eltávolított árra, és a módosult fájlok hash-e (gyorsítótár-kulcs) is frissüljön."""
    import aggregate                      # itt töltjük be: a gyűjtő is importálja ezt a modult
    import hist_store as hs
    path = os.path.join(root, "manifest.json")
    man = hs.read_json(path)
    if not man:
        return
    files, zones = man.get("files") or {}, set()
    if fx:
        man["fx"] = fx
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
        for zone, (done, lost) in convert_hist(a.hist).items():
            print(f"hist/ {zone}: {done} ár euróra váltva (MNB), {lost} árfolyam híján hiányzó")


if __name__ == "__main__":
    main()
