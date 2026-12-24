"""A havi adatsorok megőrzése és pótlása (history.py, az órás archívumból; hálózat nélkül, kitalált tárral és klienssel).
Futtatás:  python -I tests/test_history_repair.py"""
import importlib.util
import json
import pathlib
import sys
import tempfile

import numpy as np
import pandas as pd
import requests

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tests"))
sys.path.insert(1, str(ROOT))


def load(name):
    spec = importlib.util.spec_from_file_location(name, ROOT / f"{name}.py")
    mod = importlib.util.module_from_spec(spec)
    sys.modules[name] = mod
    spec.loader.exec_module(mod)
    return mod


col = load("collector")
hs = load("hist_store")
hist = load("history")
backfill = load("backfill")
from fake_history_client import FakeHistoryClient  # noqa: E402

BUD = "Europe/Budapest"
NOW = pd.Timestamp("2026-11-23 14:20", tz="UTC")
BORDERS_2021 = ["AT", "SK", "UA", "RO", "RS", "HR"]          # a magyar–szlovén vezeték ekkor még nem üzemelt


def hours(start, end):
    return pd.date_range(pd.Timestamp(start, tz=BUD), pd.Timestamp(end, tz=BUD), freq="h", inclusive="left").tz_convert("UTC")


def month_hours(key):
    p = pd.Period(key, "M")
    return len(hours(str(p.start_time.date()), str((p + 1).start_time.date())))


def make_store(root, year=2021, flows=None, months=12):
    idx = hours(f"{year}-01-01", f"{year}-{months + 1:02d}-01" if months < 12 else f"{year + 1}-01-01")
    hs.save_partition(root, "HU", year, "generation", pd.DataFrame({"nuclear": 1800.0, "gas": 500.0, "solar": 100.0}, index=idx))
    hs.save_partition(root, "HU", year, "load", pd.DataFrame({"load": 5000.0}, index=idx))
    hs.save_partition(root, "HU", year, "price_da", pd.DataFrame({"price": 90.0}, index=idx))
    f = flows if flows is not None else pd.DataFrame({c: 100.0 for c in BORDERS_2021}, index=idx)
    hs.save_partition(root, "HU", year, "flow_physical", f)
    return idx


def legacy_month(**kw):
    rec = {"partial": False, "gen": {"nuclear": 1300.0, "gas": 370.0, "solar": 70.0}, "load_gwh": 3700.0, "load_peak": 6000.0,
           "load_min": 3000.0, "load_avg": 5000.0, "solar_peak": 100.0, "res_min_mid": 4900.0, "ramp_p99": 0.0,
           "price": {"avg": 80.0, "n": 700}, "border": {"HR": -100.0, "SK": 0.0}, "imp_gwh": 55.0, "z": {}}
    rec.update(kw)
    return rec


def test_repair_restores_and_preserves():
    """Az eltűnt termelés és ár, a hibás határérték és az import pótlódik; az érvényes adat, az adatidő nem változik."""
    with tempfile.TemporaryDirectory() as d:
        flows = pd.DataFrame({c: 100.0 for c in BORDERS_2021}, index=hours("2021-01-01", "2022-01-01"))
        flows["RS"] = 0.0                                        # valódi nulla áramlás: adat, nem hiány
        flows["RO"] = -50.0                                      # export: negatív
        make_store(d, flows=flows)
        base = {"months": {f"2021-{m:02d}": legacy_month() for m in range(1, 13)}, "annual": {}, "years_complete": [2021],
                "generated_utc": "2026-11-20T00:00:00Z"}
        base["months"]["2021-02"]["gen"] = {}                    # a 2020-as hiba: a lezárt év termelése üres
        base["months"]["2021-03"]["price"] = None
        base["months"]["2021-04"]["load_gwh"] = 3599.9           # korábbi érvényes érték: nem cserélhető
        out, changes = hist.overlay_from_hist(json.loads(json.dumps(base)), d, NOW)
        m = out["months"]
        assert m["2021-02"]["gen"]["nuclear"] == round(1800 * month_hours("2021-02") / 1000, 1), m["2021-02"]["gen"]
        assert m["2021-03"]["price"]["avg"] == 90.0 and m["2021-03"]["price"]["n"] == 743, "tavaszi óraátállítás: 743 óra"
        assert m["2021-04"]["load_gwh"] == 3599.9 and m["2021-01"]["gen"]["nuclear"] == 1300.0, "érvényes adat nem változik"
        jan = m["2021-01"]
        assert jan["border_ok"] and sorted(jan["border"]) == sorted(BORDERS_2021), jan["border"]
        assert jan["border"]["RS"] == 0.0 and jan["border"]["RO"] == -37.2 and jan["border"]["SK"] == 74.4
        assert jan["border_legacy"] == {"HR": -100.0, "SK": 0.0}, "a nem ellenőrzött régi érték megmarad, de nem jelenik meg"
        assert jan["imp_gwh"] == round(74.4 * 4 - 37.2 + 0.0, 1), "a még nem üzemelő SI nem akadály, a valódi nulla beszámít"
        assert m["2021-03"]["border"]["AT"] == 74.3 and m["2021-10"]["border"]["AT"] == 74.5, "23 és 25 órás nap"
        assert out["generated_utc"] == "2026-11-20T00:00:00Z" and out["repair"]["months_changed"] == len(changes) == 12
        assert out["years_complete"] == [2021] and "gen" in m["2021-02"]["src_hist"]
        # másodszorra nincs mit változtatni
        again, ch2 = hist.overlay_from_hist(json.loads(json.dumps(out)), d, NOW)
        assert not ch2 and again["months"] == out["months"], list(ch2)[:3]
        json.dumps(out, allow_nan=False)
    print("1. pótlás az archívumból: az érvényes adat marad, a hiány és a hibás határérték pótlódik")


def test_repair_needs_coverage_and_keeps_verified():
    """Hiányos határ: nincs érték és nincs országos import; az ellenőrzött (border_ok) értéket az archívum nem írja felül."""
    with tempfile.TemporaryDirectory() as d:
        idx = hours("2021-01-01", "2022-01-01")
        flows = pd.DataFrame({c: 100.0 for c in BORDERS_2021}, index=idx)
        jan = flows.index < pd.Timestamp("2021-02-01", tz=BUD).tz_convert("UTC")
        flows.loc[flows.index[jan][:40], "AT"] = np.nan          # január órái 5 %-ában nincs AT
        make_store(d, flows=flows)
        verified = legacy_month(border={c: 12.3 for c in BORDERS_2021}, imp_gwh=73.8, border_ok=True)
        base = {"months": {"2021-01": legacy_month(), "2021-02": verified}, "annual": {}, "years_complete": [2021]}
        out, _ = hist.overlay_from_hist(json.loads(json.dumps(base)), d, NOW)
        j, f = out["months"]["2021-01"], out["months"]["2021-02"]
        assert "AT" not in j["border"] and j["imp_gwh"] is None and j["border"]["SK"] == 74.4, j["border"]
        assert f["border"] == verified["border"] and f["imp_gwh"] == 73.8
        assert 2021 not in out["years_complete"], "a hiányos év újra letöltendő marad"
    print("2. hiányos lefedettségnél nincs érték; az ellenőrzött érték marad")


def test_new_interconnector():
    """SI: az üzembe helyezés (2022-06-30) előtt nem hiányzik; a hónapban, amikor indult, csak az üzemelő órák kellenek."""
    with tempfile.TemporaryDirectory() as d:
        idx = hours("2022-01-01", "2023-01-01")
        flows = pd.DataFrame({c: 100.0 for c in BORDERS_2021}, index=idx)
        flows["SI"] = np.where(idx >= pd.Timestamp("2022-06-30", tz=BUD).tz_convert("UTC"), 100.0, np.nan)
        make_store(d, 2022, flows=flows)
        out, _ = hist.overlay_from_hist({"months": {}, "annual": {}, "years_complete": []}, d, NOW)
        may, june, july = (out["months"][f"2022-0{m}"] for m in (5, 6, 7))
        assert "SI" not in may["border"] and may["imp_gwh"] == round(6 * 74.4, 1)
        assert june["border"]["SI"] == 2.4 and june["imp_gwh"] == round(6 * 72.0 + 2.4, 1), june["border"]
        assert july["border"]["SI"] == 74.4 and july["imp_gwh"] == round(7 * 74.4, 1)
    print("3. az új összeköttetés csak az üzembe helyezéstől számít")


def test_partial_month_is_to_date():
    """A folyó hónap energiája az eddig ismert órákra szól (nincs előre vetítés a hónap végéig)."""
    with tempfile.TemporaryDirectory() as d:
        now = pd.Timestamp("2021-03-11 00:30", tz="UTC")
        idx = hours("2021-01-01", "2021-03-11")
        hs.save_partition(d, "HU", 2021, "load", pd.DataFrame({"load": 5000.0}, index=idx))
        hs.save_partition(d, "HU", 2021, "flow_physical", pd.DataFrame({c: 100.0 for c in BORDERS_2021}, index=idx))
        out, _ = hist.overlay_from_hist({"months": {}, "annual": {}, "years_complete": []}, d, now)
        r = out["months"]["2021-03"]
        assert r["partial"] and r["hours"] == 240 and r["load_gwh"] == 1200.0, (r["hours"], r["load_gwh"])
        assert r["border"]["AT"] == 24.0 and r["imp_gwh"] == 144.0 and r["through"] == "2021-03-10T23:00Z", r
    print("4. a folyó hónap tényadat, nem vetítés")


def test_failed_chunk_keeps_other_months():
    """Egy hónap lekérdezése időtúllépést ad: a többi hónap frissül, a hibás hónap a korábbi jó adatot tartja meg."""
    good = hist.collect_history(FakeHistoryClient(NOW), now=NOW, from_year=2025, workers=4)

    class MarchTimeout(FakeHistoryClient):
        def query_generation(self, zone, start, end, **kw):
            if start.year == 2025 and start.month == 3 and start.day == 1:
                raise requests.exceptions.ReadTimeout("read timeout=90")
            return super().query_generation(zone, start, end, **kw)

    reopened = json.loads(json.dumps(good))
    reopened["years_complete"] = []                              # a 2025 újra letöltendő (pl. nem volt még lezárva)
    h = hist.collect_history(MarchTimeout(NOW), now=NOW, from_year=2025, existing=reopened, workers=4)
    m, o = h["months"], good["months"]
    assert m["2025-03"]["gen"] == o["2025-03"]["gen"] and "gen" in m["2025-03"]["carried"], m["2025-03"]["gen"]
    assert m["2025-07"]["gen"] == o["2025-07"]["gen"] and "carried" not in m["2025-07"]
    assert 2025 not in h["years_complete"] and any("termelés 2025" in e and "részkérés" in e for e in h["errors"]), h["errors"]
    # korábbi adat nélkül: a márciusi termelés hiányzik (nem nulla), a többi hónap megvan
    cold = hist.collect_history(MarchTimeout(NOW), now=NOW, from_year=2025, workers=4)
    assert not cold["months"]["2025-03"]["gen"] and cold["months"]["2025-07"]["gen"]
    print("5. hibás részkérés csak a saját hónapját érinti")


def test_older_run_does_not_downgrade():
    """Egy régebben indult részfutás eredménye nem ronthatja le a közben mentett frissebb és teljesebb adatot."""
    good_month = legacy_month(border={c: 1.0 for c in BORDERS_2021}, imp_gwh=6.0, border_ok=True)
    cur = {"partial": True, "through": "2026-11-20T00:00Z", "hours": 456, "gen": {"gas": 10.0}, "border": {}, "border_ok": True}
    base = {"months": {"2021-05": good_month, "2026-11": cur}, "annual": {}, "years_complete": []}
    part = {"part_years": [2021, 2026], "months": {
        "2021-05": {"partial": False, "gen": {}, "load_gwh": None, "price": None, "border": {}, "border_ok": True, "imp_gwh": None, "z": {}},
        "2026-11": {**cur, "through": "2026-11-18T00:00Z", "gen": {"gas": 9.0}}}}
    out, _ = hist.merge_parts(json.loads(json.dumps(base)), [part], NOW)
    r = out["months"]["2021-05"]
    assert r["gen"] == good_month["gen"] and r["border"] == good_month["border"] and r["imp_gwh"] == 6.0 and r["price"], r
    assert out["months"]["2026-11"]["gen"] == {"gas": 10.0} and out["months"]["2026-11"]["through"] == "2026-11-20T00:00Z"
    print("6. régebbi futás nem írja vissza a frissebb adatot")


def test_known_gaps_are_rechecked_later():
    """A sikeres lekérdezésben is hiányzó adat miatt az évet nem töltjük le minden futásban, csak időnként."""
    rec = legacy_month(border={c: 1.0 for c in ["AT", "SK", "UA", "RO", "RS", "SI"]}, border_ok=True)
    base = {"months": {"2024-03": rec}, "years_complete": [2024],
            "annual": {"2024": {"gaps": ["border:HR@2024-03"], "gaps_checked": "2026-11-01"}}}
    assert hist.year_holes(base, now=NOW) == set()
    assert hist.year_holes(base, now=NOW + pd.Timedelta(days=61)) == {2024}
    base["annual"]["2024"]["gaps"] = []
    assert hist.year_holes(base, now=NOW) == {2024}
    print("7. ismert hiány: ritkább újrapróbálás, nem végtelen ismétlés")


def test_zone_code_variants_are_combined():
    """Az ukrán zónakód-változatok az időszak más-más részét adhatják: a részleges első válasz nem takarhatja el a többit."""
    year = pd.date_range("2022-01-01", "2023-01-01", freq="h", tz=BUD, inclusive="left")

    class Base:
        calls = []

        def query_crossborder_flows(self, a, b, start, end):
            self.calls.append(a)
            if a == "UA_IPS":
                part = year[year >= pd.Timestamp("2022-09-22", tz=BUD)]
                return pd.Series(1.0, index=part)
            return pd.Series(2.0, index=year)

    client = col.GroupClient(Base())
    s = client.query_crossborder_flows("UA", "HU", start=year[0], end=pd.Timestamp("2023-01-01", tz=BUD))
    assert len(s) == len(year) and s.iloc[0] == 2.0 and s.iloc[-1] == 1.0 and Base.calls == ["UA_IPS", "UA"], (len(s), Base.calls)
    Base.calls.clear()
    client = col.GroupClient(Base())
    client.query_crossborder_flows("UA", "HU", start=pd.Timestamp("2022-10-01", tz=BUD), end=pd.Timestamp("2022-11-01", tz=BUD))
    assert Base.calls == ["UA_IPS"], "ha az első válasz lefedi az időszakot, nincs második kérés"
    # áramlásnál harmadikként a Burshtyn-sziget kódja tölti ki, amit az előző kettő nem ad; árnál nem kérdezzük
    class Island(Base):
        def query_crossborder_flows(self, a, b, start, end):
            self.calls.append(a)
            if a == "UA_BEI":
                return pd.Series(3.0, index=year)
            if a == "UA_IPS":
                return pd.Series(1.0, index=year[year >= pd.Timestamp("2022-09-22", tz=BUD)])
            raise ValueError("nincs adat")

        def query_day_ahead_prices(self, zone, start, end):
            self.calls.append(zone)
            raise ValueError("nincs ár")

    Base.calls.clear()
    s = col.GroupClient(Island()).query_crossborder_flows("UA", "HU", start=year[0], end=pd.Timestamp("2023-01-01", tz=BUD))
    assert len(s) == len(year) and s.iloc[0] == 3.0 and s.iloc[-1] == 1.0 and Base.calls == ["UA_IPS", "UA", "UA_BEI"], Base.calls
    Base.calls.clear()
    try:
        col.GroupClient(Island()).query_day_ahead_prices("UA", start=year[0], end=year[-1])
    except ValueError:
        pass
    assert "UA_BEI" not in Base.calls, Base.calls
    print("8. zónakód-változatok összefűzése (áramlásnál UA_BEI is)")


def test_backfill_plan_sees_missing_border():
    """A tár terve akkor is hozza az évet, ha csak egy üzemelő határ hiányzik; a még nem üzemelő nem hiány."""
    with tempfile.TemporaryDirectory() as d:
        idx = hours("2021-01-01", "2022-01-01")
        flows = pd.DataFrame({c: 100.0 for c in BORDERS_2021 if c != "HR"}, index=idx)
        make_store(d, flows=flows)
        assert backfill.border_holes(d, 2021, NOW) == ["HR"]
        hs.save_partition(d, "HU", 2021, "flow_physical", pd.DataFrame({"HR": 100.0}, index=idx))
        assert backfill.border_holes(d, 2021, NOW) == [], "SI 2021-ben még nem üzemelt"
    print("9. a visszatöltési terv határonként ellenőriz")


if __name__ == "__main__":
    col.time.sleep = lambda s: None
    test_repair_restores_and_preserves()
    test_repair_needs_coverage_and_keeps_verified()
    test_new_interconnector()
    test_partial_month_is_to_date()
    test_failed_chunk_keeps_other_months()
    test_older_run_does_not_downgrade()
    test_known_gaps_are_rechecked_later()
    test_zone_code_variants_are_combined()
    test_backfill_plan_sees_missing_border()
    print("MINDEN TESZT ÁTMENT")
