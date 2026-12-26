#!/usr/bin/env python3
"""Szivattyús tározók külön mezőben (storage.py, E05): előjel, hiány ≠ 0, tagzónák összege, és hogy a régi „hydro” érték nem változik.
A minta (fixtures/a75-minta.xml) kitalált, de az ENTSO-E A75 dokumentumának alakját követi. Hálózat nélkül fut."""
import json
import pathlib
import sys

import numpy as np
import pandas as pd
from entsoe.exceptions import NoMatchingDataError

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT), str(ROOT / "tests")]
import collector as col  # noqa: E402
import storage as st  # noqa: E402
from fake_client import FakeClient  # noqa: E402

XML = (ROOT / "tests" / "fixtures" / "a75-minta.xml").read_text(encoding="utf-8")
NOW = pd.Timestamp("2026-11-23 12:20", tz="UTC")
n = 0


def check(c, m):
    global n
    n += 1
    assert c, m


def vals(s):
    return [None if pd.isna(v) else float(v) for v in s]


# --- 1. irány és hiány a nyers dokumentumból
raw = st.parse(XML)
check(list(raw.columns) == ["gen", "pump"] and str(raw.index.tz) == "UTC", "oszlopok, UTC")
check(vals(raw["gen"]) == [0, 0, 50, None, 400, 900], "termelés: a kimaradt óra hiány, a közölt nulla nulla: %s" % vals(raw["gen"]))
check(vals(raw["pump"]) == [800, 1000, 600, 20, 0, 0], "szivattyúzás: pozitív szám, külön oszlop")
h = st.hourly(raw)
net = h["gen"] - h["pump"]
check(net.iloc[1] == -1000 and net.iloc[5] == 900, "előjel: szivattyúzáskor a nettó negatív, termeléskor pozitív")
check(pd.isna(net.iloc[3]), "ahol az egyik irány hiányzik, a nettó is hiányzik, nem −20")

# --- 2. egyirányú közlés: a másik irány ismeretlen, nem nulla; a csak szivattyúzó hét nem lesz termelés
blocks = XML.split("  <TimeSeries>")
only_pump = st.parse(blocks[0] + "  <TimeSeries>" + blocks[2] + "</GL_MarketDocument>")
check(only_pump["gen"].isna().all() and only_pump["pump"].max() == 1000, "csak szivattyúzás")
try:
    st.parse(blocks[0] + "  <TimeSeries>" + blocks[3] + "</GL_MarketDocument>")
    check(False, "a folyami vízerőmű nem tározó")
except NoMatchingDataError:
    check(True, "")
bad = pd.DataFrame({"gen": [100.0, -5.0], "pump": [0.0, 10.0]}, index=pd.date_range("2026-06-10", periods=2, freq="h", tz="UTC"))
check(vals(st.hourly(bad)["gen"]) == [100, None], "negatív közölt érték hiány, nem előjelváltás")
q = pd.DataFrame({"gen": [100.0, 200, 300, 400, 500, 500], "pump": [0.0] * 6}, index=pd.date_range("2026-06-10", periods=6, freq="15min", tz="UTC"))
check(vals(st.hourly(q)["gen"]) == [250, None], "a hiányos óra kimarad, nem a két negyedóra átlaga")

# --- 3. tagzónák
idx = pd.date_range("2026-06-10", periods=3, freq="h", tz="UTC")
mk = lambda g, p: pd.DataFrame({"gen": g, "pump": p}, index=idx, dtype="float64")  # noqa: E731
c = st.combine([mk([10, 20, 30], [1, 1, 1]), mk([5, np.nan, 5], [np.nan] * 3)], idx)
check(vals(c["gen"]) == [15, None, 35], "részösszeg nincs: ha egy tagzóna órája hiányzik, az összeg is")
check(vals(c["pump"]) == [1, 1, 1], "amelyik tagzóna egy irányt sosem közöl, az nem törli a többiét")

# --- 4. a teljes fájl
class Client(FakeClient):
    def query_pumped_storage(self, zone, start, end, **kw):
        if zone == "FR":
            raise ValueError("599")
        return super().query_pumped_storage(zone, start, end, **kw)


out = st.collect(col.GroupClient(Client(NOW)), col.Batch(60, workers=4, wait=0), now=NOW, hours=48, groups=col.ZONE_GROUPS, names=col.ALL_ZONES)
Z = out["zones"]
check(len(out["hourly_ts"]) == 48 and all(len(v) == 48 for z in Z.values() for v in z.values() if v), "azonos hosszú sorok")
check(all(v is None or v >= 0 for z in Z.values() for s in z.values() if s for v in s), "minden közölt érték nem negatív")
check(Z["PL"]["pump"] is None and Z["PL"]["gen"], "a nem közölt irány None")
check("RO" in out["no_data"] and "RO" not in Z, "ahol nincs adat, ott nincs nullás sor")
check(out["failed"] == ["FR"] and "FR" not in Z and any("FR" in e for e in out["errors"]), "a hibás lekérés nem „nincs adat”")
one = [Client(NOW).query_pumped_storage(m, pd.Timestamp(out["hourly_ts"][0]), pd.Timestamp(out["hourly_ts"][-1]) + pd.Timedelta(hours=1)) for m in ("NO_2", "NO_5")]
check(abs(Z["NO"]["gen"][20] - sum(st.hourly(o)["gen"].iloc[20] for o in one)) < 0.11, "Norvégia a tagzónák összege")
noon, eve = pd.DatetimeIndex(out["hourly_ts"]).tz_convert("Europe/Budapest").hour.isin([13]), pd.DatetimeIndex(out["hourly_ts"]).tz_convert("Europe/Budapest").hour.isin([19])
a = pd.DataFrame(Z["AT"], dtype="float64")
check((a["gen"] - a["pump"])[noon].max() < 0 < (a["gen"] - a["pump"])[eve].min(), "délben tölt (nettó negatív), este termel (nettó pozitív)")
check(set(st.STORAGE_ZONES) <= set(col.ALL_ZONES), "a zónakódok ugyanazok, mint az országadatokban")
json.dumps(out, allow_nan=False)

# --- 5. a régi „hydro” csoport értéke változatlan: B11 + B12 + (termelés − szivattyúzás), a könyvtár saját nettósításával
from entsoe.parsers import parse_generation  # noqa: E402
flat = col.flatten_types(parse_generation(XML, nett=True))
ix = pd.date_range("2026-06-10T10:00Z", periods=6, freq="h")
check(col.group_sum(flat, ix)["hydro"] == [1500.0, 1300.0, 1750.0, 2280.0, 2700.0, 3200.0], col.group_sum(flat, ix)["hydro"])
before = json.dumps(col.collect_countries(col.GroupClient(FakeClient(NOW)), now=NOW, hours=48, budget_s=60, zones=["AT", "NO"])["zones"], sort_keys=True)
check('"storage"' not in before and '"pump"' not in before, "a countries.json szerkezete nem változott")

# --- 6. a gyűjtő csak kapcsolóval kéri le, a legvégén; az éles futásban a kapcsoló és az előző fájl visszahozása együtt kell
src = (ROOT / "collector.py").read_text(encoding="utf-8")
check('"--storage", action="store_true"' in src and src.index("        write_countries(client, args)\n    if args.storage:\n        write_storage(client, args)") > 0, "kapcsoló nélkül nem fut, és az országadatok után következik")
wf = (ROOT.parent / ".github" / "workflows" / "gyujto-update.yml")
if wf.exists():
    text = wf.read_text(encoding="utf-8")
    back = [ln for ln in text.splitlines() if ln.strip().startswith("for f in data.json")]
    check("--storage" in text and len(back) == 1 and "storage.json" in back[0], "élesben (tulajdonosi jóváhagyás: 2026-12-26) a kapcsoló és a visszahozott fájl együtt szerepel")

# --- 7. a fájl írása: siker, üres válasz, hiba, friss példány
import contextlib  # noqa: E402
import io  # noqa: E402
import tempfile  # noqa: E402
import types  # noqa: E402


class Broken(FakeClient):
    def query_pumped_storage(self, *a, **kw):
        raise ValueError("599")


with tempfile.TemporaryDirectory() as tmp:
    f = pathlib.Path(tmp) / "storage.json"
    args = types.SimpleNamespace(out=str(pathlib.Path(tmp) / "data.json"), wide_every=0, storage_budget=60, workers=8, hours=48)
    log = io.StringIO()
    real = pd.Timestamp.now(tz="UTC")
    with contextlib.redirect_stdout(log):
        col.write_storage(col.GroupClient(FakeClient(real)), args)
        good = f.read_bytes()
        slow, col.with_retry = col.with_retry, lambda fn, tries=2, wait=0: fn()
        col.write_storage(col.GroupClient(Broken(real)), args)
        col.with_retry = slow
        args.wide_every = 120
        col.write_storage(None, args)                                      # friss fájlnál a klienshez sem nyúl
    check(json.loads(good)["zones"]["AT"]["pump"] and json.loads(good)["demo"] is False, "a fájl elkészül")
    check(f.read_bytes() == good and "nem íródik felül" in log.getvalue() and "nem kérdezzük újra" in log.getvalue(), "hibánál és friss példánynál a meglévő fájl marad")
    check([p.name for p in pathlib.Path(tmp).iterdir()] == ["storage.json"], "más fájlhoz nem nyúl")

print("%d ellenőrzés, 0 hiba" % n)
