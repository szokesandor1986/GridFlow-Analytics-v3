"""Energy-Charts beépített teljesítmény (energycharts.py): v2 és v1 válasz, hiány-kezelés, tartalék, hiba. Hálózat nélkül.
Futtatás:  python -I tests/test_energycharts.py"""
import json
import pathlib
import sys
import tempfile
from datetime import datetime, timedelta, timezone

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import energycharts as ec  # noqa: E402

CHECKS = 0


def check(c, m):
    global CHECKS
    CHECKS += 1
    assert c, m


V2 = {"unit": "GW", "resolution": "P1M", "license": "CC BY 4.0",
      "series": [{"id": "solar", "name": "Solar"}, {"id": "wind", "name": "Wind onshore"}, {"id": "empty", "name": "Geothermal"}],
      "data": [{"timestamp": "2024-01-01T00:00+01:00", "values": {"solar": 4.1, "wind": 0.32, "empty": None}},
               {"timestamp": "2024-02-01T00:00+01:00", "values": {"solar": 4.2, "wind": None, "empty": None}}]}
V1 = {"time": ["01.2024", "02.2024"], "production_types": [{"name": "Solar", "data": [4100.0, None]}, {"name": "Nuclear", "data": [2000, 2000]}], "unit": "MW"}


class Fake:
    def __init__(self, routes):
        self.routes, self.calls = routes, []

    def get(self, url, params=None, headers=None, timeout=0):
        self.calls.append((url, (params or {}).get("time_step")))
        r = self.routes.get(url.replace(ec.BASE, ""))
        if isinstance(r, Exception):
            raise r
        if r is None:
            e = RuntimeError("HTTP 404"); e.status_code = 404; raise e
        return r


class NoWait:
    def wait(self):
        pass


def test_parse():
    p = ec.parse(V2, "monthly")
    check(p["periods"] == ["2024-01", "2024-02"] and p["unit"] == "GW", "v2: időszakok és a közölt egység")
    s = {x["id"]: x for x in p["series"]}
    check(s["solar"]["values"] == [4.1, 4.2] and s["wind"]["values"] == [0.32, None], "v2: a hiány null, nem nulla")
    check([x["id"] for x in ec.usable(p["series"])] == ["solar", "wind"], "a csupa-null típus kimarad")
    q = ec.parse(V1, "monthly")
    check(q["periods"] == ["2024-01", "2024-02"] and q["series"][0]["values"] == [4100.0, None] and q["unit"] == "MW", "v1: oszlopos alak")
    check(ec.period_label("2024", "yearly") == "2024" and ec.period_label("2024-03-01T00:00+01:00", "yearly") == "2024", "éves címke")
    check(ec.period_label("???", "monthly") is None and ec.parse({}, "monthly")["series"] == [], "ismeretlen alak: üres, nem találgat")
    check(ec.num("x") is None and ec.num(None) is None and ec.num(0) == 0.0, "a nulla érvényes érték, a szöveg hiány")


def test_collect():
    f = Fake({"/v2/installed_power": V2})
    o = ec.collect(f, throttle=NoWait())
    check(o["time_step"] == "monthly" and len(o["series"]) == 2 and o["unit"] == "GW" and not o["errors"], "v2 havi lekérés")
    check(len(f.calls) == 1, "egy kérés elég (2 kérés/perc korlát)")
    f = Fake({"/installed_power": V1})
    o = ec.collect(f, throttle=NoWait())
    check(o["series"] and o["errors"] and o["time_step"] == "monthly", "v2 hiba esetén v1 tartalék, a hiba jelezve")
    f = Fake({})
    o = ec.collect(f, throttle=NoWait())
    check(o["series"] == [] and o["time_step"] is None and o["errors"], "ha minden hibás: üres kimenet, nincs kitalált adat")
    e = RuntimeError("HTTP 429"); e.status_code = 429; e.retry_after = 3
    waits = []
    f = Fake({"/v2/installed_power": e})
    ec.collect(f, throttle=NoWait(), sleep=waits.append)
    check(waits and waits[0] == 3, "429: a Retry-After fejléc szerint vár")


def test_installed_only():
    # az élő v1 éves válasz alakja (2026-12-23): egység nélkül, 2027–2028 tervértékekkel
    r = {"unit": None, "resolution": None, "periods": ["2025", "2026", "2027", "2028"],
         "series": [{"id": "n", "name": "Nuclear", "values": [1.92, 1.92, 1.92, 1.92]},
                    {"id": "h", "name": "Fossil hard coal", "values": [0.04, None, None, None]},
                    {"id": "f", "name": "Only future", "values": [None, None, 1.0, 1.0]},
                    {"id": "b", "name": "Battery Storage (Capacity)", "values": [0.5, 0.6, 0.7, 0.8]}]}
    out, notes = ec.installed_only(r, "yearly", datetime(2026, 12, 24, tzinfo=timezone.utc))
    check(out["periods"] == ["2025", "2026"] and out["unit"] == "GW", "tervév kimarad, a hiányzó egység GW")
    check([s["name"] for s in out["series"]] == ["Nuclear", "Fossil hard coal"], "az energiatartalom és a csak jövőbeli sorozat kimarad")
    check(out["series"][0]["values"] == [1.92, 1.92] and len(notes) == 3 and r["periods"][-1] == "2028", "megjegyzések, a bemenet nem módosul")
    big = {"unit": None, "resolution": None, "periods": ["2026"], "series": [{"id": "n", "name": "Nuclear", "values": [1916.0]}]}
    check(ec.installed_only(big, "yearly", datetime(2026, 1, 1, tzinfo=timezone.utc))[0]["unit"] is None, "MW nagyságrendnél nem feltételez GW-ot")
    month = {"unit": "MW", "resolution": "P1M", "periods": ["2026-12", "2027-01"], "series": [{"id": "s", "name": "Solar", "values": [9000.0, 9100.0]}]}
    out, notes = ec.installed_only(month, "monthly", datetime(2026, 12, 24, tzinfo=timezone.utc))
    check(out["periods"] == ["2026-12"] and out["unit"] == "MW", "havi lépés: a folyó hónap marad, a közölt egység nem változik")


def test_due():
    now = datetime(2026, 12, 24, 21, 0, tzinfo=timezone.utc)
    with tempfile.TemporaryDirectory() as d:
        p = pathlib.Path(d) / "installed-hu.json"
        check(ec.due(p, now), "nincs fájl: le kell kérni")
        ec.note_failure(p, now)
        check(not p.exists(), "hiányzó fájlba nem ír")
        p.write_text(json.dumps({"generated_utc": "2026-12-24T10:00:00Z", "series": [1]}), encoding="utf-8")
        check(not ec.due(p, now), "friss adat: nem kér le")
        p.write_text(json.dumps({"generated_utc": "2026-12-23T17:28:28Z", "series": [1]}), encoding="utf-8")
        check(ec.due(p, now), "egy napnál régebbi adat: lekér")
        ec.note_failure(p, now)
        kept = json.loads(p.read_text(encoding="utf-8"))
        check(kept["generated_utc"] == "2026-12-23T17:28:28Z" and kept["series"] == [1], "hiba után az adat nem változik")
        check(not ec.due(p, now + timedelta(hours=5)), "hiba után 6 óráig nem próbálkozik")
        check(ec.due(p, now + timedelta(hours=7)), "6 óra után újra próbálkozik")


if __name__ == "__main__":
    test_parse()
    test_collect()
    test_installed_only()
    test_due()
    print(f"test_energycharts: {CHECKS} ellenőrzés OK")
