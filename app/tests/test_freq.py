"""A freq.py tesztje kitalált klienssel, hálózat nélkül.  Futtatás:  python -I tests/test_freq.py"""
import importlib.util
import json
import pathlib
import sys
from datetime import datetime, timezone

import numpy as np

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tests"))
spec = importlib.util.spec_from_file_location("freq", ROOT / "freq.py")
fq = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fq)
from fake_freq_client import EVENT, FakeEnergyCharts, series_for  # noqa: E402

NOW = datetime(2026, 11, 23, 13, 20, tzinfo=timezone.utc)
TODAY = NOW.date()
fast = fq.Throttle(gap=0)

# 1. kézzel ellenőrizhető statisztika: állandó 50,000 Hz, benne egy 50,060 Hz-es 100 s-os szakasz
t = np.arange(0, 86400, dtype=float)
f = np.full(len(t), 50.0)
f[1000:1100] = 50.06
s = fq.day_stats(t, f)
assert s["n"] == 86400 and s["cov"] == 1.0 and s["max"] == 50.06 and s["min"] == 50.0
assert abs(s["out50"] - 100 / 86400 * 100) < 0.001 and s["out100"] == 0.0, s
assert sum(s["hist"]) == 86400 and len(s["hist"]) == len(fq.HIST_LABELS) == 42
assert s["hist"][21] == 86400 - 100 and s["hist"][27] == 100        # 0..10 mHz és 60..70 mHz sáv
assert abs(s["dfdt"] - 6.0) < 0.01, s["dfdt"]                       # 60 mHz / 10 s = 6 mHz/s
print("1 OK  napi statisztika")

# 2. v2 és v1 válasz ugyanazt adja, a hibás értékek kimaradnak
h = FakeEnergyCharts(NOW)
js2 = h.get("https://x/v2/frequency", {"start": "2026-11-20T00:00Z", "end": "2026-11-20T00:09:59Z"})
js1 = h.get("https://x/frequency", {"start": "2026-11-20T00:00Z", "end": "2026-11-20T00:09:59Z"})
t2, f2 = fq.parse_series(js2)
t1, f1 = fq.parse_series(js1)
assert len(f2) == 600 and np.allclose(f1, f2) and np.allclose(t1, t2)
js2["data"][5]["values"]["frequency"] = None
js2["data"][6]["values"]["frequency"] = 12.0
assert len(fq.parse_series(js2)[1]) == 598
print("2 OK  v2 / v1 értelmezés")

# 3. teljes gyűjtés: mai, tegnapi és pótlandó napok, percsorozat
out, got = fq.collect(FakeEnergyCharts(NOW), None, TODAY, fast, max_fetch=5, keep_days=10)
assert got == 5 and len(out["daily"]) == 5, (got, sorted(out["daily"]))
assert str(TODAY) in out["daily"] and out["daily"][str(TODAY)]["cov"] < 0.6          # a mai nap csak 13:20-ig van
m = out["minute"]
assert len(m["mean"]) == 1440 and m["min"][-1] is not None and m["t0"].startswith("2026-11-22T13:2")
assert any("hiányzik" in n for n in out["notes"])
print("3 OK  gyűjtés:", sorted(out["daily"]))

# 4. második futás: csak a mai és a tegnapi + a hiányzók; a már megvalós napok nem kérdeződnek le újra
h2 = FakeEnergyCharts(NOW)
out2, got2 = fq.collect(h2, json.loads(json.dumps(out)), TODAY, fast, max_fetch=4, keep_days=10)
asked = sorted(p["start"][:10] for _, p in h2.calls)
assert asked[-1] == str(TODAY) and len(asked) == 4 and len(set(asked)) == 4, asked
assert len(out2["daily"]) == 7, len(out2["daily"])
assert not set(asked) & set(sorted(out["daily"])[:3]), "lezárt napot újra kért"
print("4 OK  inkrementális:", len(out2["daily"]), "nap")

# 5. a kitalált erőműkiesés látszik a statisztikában
ev = datetime.fromtimestamp(EVENT, tz=timezone.utc).date()
out3, _ = fq.collect(FakeEnergyCharts(NOW), None, ev, fast, max_fetch=2, keep_days=3)
d = out3["daily"][str(ev)]
assert d["min"] < 49.86 and d["min_ts"].startswith(str(ev) + "T08:14"), d
assert d["dfdt"] > 3, d["dfdt"]
print("5 OK  kilengés észlelve:", d["min"], "Hz", d["min_ts"], "df/dt", d["dfdt"], "mHz/s")

# 6. 429 -> Retry-After szerint újrapróbál; v1 tartalék; üres nap hibaként jelenik meg
o4, g4 = fq.collect(FakeEnergyCharts(NOW, rate_limit_first=True), None, TODAY, fast, max_fetch=1, keep_days=3)
assert g4 == 2 and not o4["errors"]      # a mai és a tegnapi nap mindig kérdezett
o5, g5 = fq.collect(FakeEnergyCharts(NOW, v1_only=True), None, TODAY, fast, max_fetch=1, keep_days=3)
assert g5 == 2
o6, g6 = fq.collect(FakeEnergyCharts(NOW, empty_days=[str(TODAY)]), None, TODAY, fast, max_fetch=2, keep_days=3)
assert any(str(TODAY) in e for e in o6["errors"]) and (TODAY - __import__("datetime").timedelta(days=1)).isoformat() in o6["daily"]
print("6 OK  429, v1 tartalék, üres nap")

# 7. egy forrásnál hiányzó nap nem állítja meg a visszapótlást; hetente újra megpróbáljuk (2026-09-24, HTTP 404)
from datetime import timedelta  # noqa: E402

gap = (TODAY - timedelta(days=2)).isoformat()
o7, _ = fq.collect(FakeEnergyCharts(NOW, empty_days=[gap]), None, TODAY, fast, max_fetch=3, keep_days=6)
assert o7["unavailable"][gap]["reason"] == "missing" and gap not in o7["daily"], o7["unavailable"]
h8 = FakeEnergyCharts(NOW, empty_days=[gap])
o8, _ = fq.collect(h8, json.loads(json.dumps(o7)), TODAY, fast, max_fetch=3, keep_days=6)
older = (TODAY - timedelta(days=3)).isoformat()
assert older in o8["daily"] and gap not in {p["start"][:10] for _, p in h8.calls}, sorted(o8["daily"])
assert any("forrás nem ad" in n for n in o8["notes"])
h9 = FakeEnergyCharts(NOW)
o9, _ = fq.collect(h9, json.loads(json.dumps(o8)), TODAY + timedelta(days=8), fast, max_fetch=12, keep_days=15)
assert gap in o9["daily"] and gap not in o9["unavailable"], "egy hét után újra lekérdezzük"
assert not fq.deferred({"reason": "error", "fails": 2, "checked": str(TODAY)}, TODAY)
assert fq.deferred({"reason": "error", "fails": 3, "checked": str(TODAY)}, TODAY)
print("7 OK  hiányzó nap: félretéve, a pótlás halad, később újrapróbálva")

# 8. időkeret: a lassú forrás nem viheti el a futást (a lépés 8 perces korlátja mindent eldobott), a kész napok megmaradnak
class Clock:
    def __init__(self):
        self.t = 1000.0

    def monotonic(self):
        return self.t

    def sleep(self, s):
        self.t += s


class Slow(FakeEnergyCharts):
    def __init__(self, clock, seconds, **kw):
        super().__init__(NOW, **kw)
        self.clock, self.seconds, self.timeouts = clock, seconds, []

    def get(self, url, params=None, headers=None, timeout=120, deadline=None):
        self.timeouts.append(timeout)
        self.clock.sleep(self.seconds)
        return super().get(url, params, headers)


real_time, fq.time = fq.time, Clock()
o10, g10 = fq.collect(Slow(fq.time, 150), None, TODAY, fq.Throttle(gap=31), max_fetch=4, keep_days=6, budget=400)
assert g10 == 3 and fq.time.t - 1000 <= 460, (g10, fq.time.t)          # 0-150, 150-300, 300-450; a negyedik már nem indul
assert any("időkerete" in e for e in o10["errors"]) and not o10["unavailable"], (o10["errors"], o10["unavailable"])
fq.time = Clock()
slow = Slow(fq.time, 5, rate_limit_first=False)
fq.collect(slow, None, TODAY, fq.Throttle(gap=31), max_fetch=2, keep_days=3, budget=400)
assert all(10 <= x <= 120 for x in slow.timeouts), slow.timeouts


class Limited(FakeEnergyCharts):
    def get(self, url, params=None, headers=None, timeout=120, deadline=None):
        e = RuntimeError("HTTP 429")
        e.status_code, e.retry_after = 429, 3600
        raise e


fq.time = Clock()
o11, g11 = fq.collect(Limited(NOW), json.loads(json.dumps(out)), TODAY, fq.Throttle(gap=31), max_fetch=3, keep_days=10, budget=100)
assert g11 == 0 and fq.time.t - 1000 < 100, (g11, fq.time.t)
assert o11["generated_utc"] == out["generated_utc"] and o11["daily"] == out["daily"] and o11["minute"] == out["minute"], \
    "új adat nélkül a fájl nem látszhat frissnek, és semmi nem veszhet el"
fq.time = real_time
print("8 OK  időkeret: kész napok megmaradnak, 429 nem akasztja meg, régi adat nem látszik frissnek")

# 9. részleges lekérés nem törölhet: ha a mai nap nem jön meg, a percsorozat vége nem csúszik vissza; kevesebb minta nem ír felül
o12, _ = fq.collect(FakeEnergyCharts(NOW, empty_days=[str(TODAY)]), json.loads(json.dumps(out)), TODAY, fast, max_fetch=2, keep_days=10)
assert o12["minute"] == out["minute"], "a csak tegnapi adat nem tolhatja vissza a percsorozatot"
o13, _ = fq.collect(FakeEnergyCharts(NOW.replace(hour=2)), json.loads(json.dumps(out)), TODAY, fast, max_fetch=2, keep_days=10)
assert o13["daily"][str(TODAY)] == out["daily"][str(TODAY)], "kevesebb mintás napi statisztika nem írhat felül"
# A kitalált kliens a hosszabb sorozatban kicsit más zajt ad, ezért a megmaradást ellenőrizzük, nem az értékegyezést.
kept = o13["minute"]
assert kept["t0"] == out["minute"]["t0"] and kept["mean"][-1] == out["minute"]["mean"][-1], "a sorozat vége nem csúszhat vissza"
assert all(new is not None for new, old in zip(kept["mean"], out["minute"]["mean"]) if old is not None), "perc nem veszhet el"
late, _ = fq.collect(FakeEnergyCharts(NOW + timedelta(hours=1)), json.loads(json.dumps(out)), TODAY, fast, max_fetch=2, keep_days=10)
assert late["minute"]["t0"] > out["minute"]["t0"] and late["minute"]["mean"][-1] is not None, "az új percek bekerülnek"
print("9 OK  részleges és rövidebb lekérés nem töröl")

# 10. leállt API (HTTP 503): a napok a diagram napi fájljából jönnek, az API-t egy futásban csak egyszer várjuk ki
down = FakeEnergyCharts(NOW, api_status=503, static=True)
o14, g14 = fq.collect(down, None, TODAY, fast, max_fetch=3, keep_days=5)
api_calls = [u for u, _ in down.calls if "api.energy-charts.info" in u]
assert g14 == 3 and not o14["errors"] and len(api_calls) == 1, (g14, o14["errors"], api_calls)
assert o14["daily"][str(TODAY)]["n"] == 13 * 3600 + 20 * 60 + 1, o14["daily"][str(TODAY)]["n"]   # csak az eltelt rész
assert o14["daily"][str(TODAY - timedelta(days=1))]["n"] == 86400 and o14["minute"]["mean"][-1] is not None
assert sum("napi fájljából" in n for n in o14["notes"]) == 3 and "HTTP 503" in o14["notes"][0], o14["notes"]
same, _ = fq.collect(FakeEnergyCharts(NOW), None, TODAY, fast, max_fetch=3, keep_days=5)
assert same["daily"] == o14["daily"] and same["minute"] == o14["minute"], "a két út ugyanazt a mérést ugyanúgy értékeli"
print("10 OK leállt API: napi fájl, egyetlen API-várakozás")

# 11. ha a napi fájl sincs meg, a hiba mindkét okot megnevezi, semmi nem vész el; idegen szerkezetből nem lesz adat
o15, g15 = fq.collect(FakeEnergyCharts(NOW, api_status=503), json.loads(json.dumps(out)), TODAY, fast, max_fetch=2, keep_days=10)
assert g15 == 0 and o15["daily"] == out["daily"] and o15["generated_utc"] == out["generated_utc"]
assert any("HTTP 503" in e and "napi fájl" in e and "404" in e for e in o15["errors"]), o15["errors"]
good = FakeEnergyCharts(NOW, static=True).static_day("x/day_2026_11_20.json")
assert len(fq.parse_static(good, "2026-11-20")[1]) == 86400
assert len(fq.parse_static(good, "2026-11-21")[1]) == 0, "más nap pontja nem kerülhet be"
for bad in ([{**good[0], "timeZone": "Europe/Berlin"}], [{**good[0], "data": good[0]["data"][:-1]}], {"data": []},
            [{**good[0], "name": [{"en": "Voltage"}]}]):
    try:
        fq.parse_static(bad, "2026-11-20")
    except ValueError:
        continue
    raise AssertionError("hibás szerkezet átment")
print("11 OK napi fájl hiánya és idegen szerkezet")

# 12. a napi fájlt írás közben üresen kapjuk: várunk és újrakérjük; ha végig üres, hiba marad, adat nem vész el
fq.time = Clock()
torn = FakeEnergyCharts(NOW, api_status=503, static=True, torn=2)
o16, g16 = fq.collect(torn, None, TODAY, fq.Throttle(gap=0), max_fetch=2, keep_days=3, budget=400)
assert g16 == 2 and not o16["errors"] and fq.time.t - 1000 >= 50, (g16, o16["errors"], fq.time.t)
fq.time = Clock()
o17, g17 = fq.collect(FakeEnergyCharts(NOW, api_status=503, static=True, torn=99), json.loads(json.dumps(out)), TODAY, fq.Throttle(gap=0),
                      max_fetch=2, keep_days=10, budget=400)
assert g17 == 0 and o17["daily"] == out["daily"] and any("napi fájl: JSONDecodeError" in e for e in o17["errors"]), o17["errors"]
assert fq.time.t - 1000 <= 2 * 2 * fq.STATIC_PAUSE + 5, fq.time.t          # naponként legfeljebb két várakozás
fq.time = real_time
print("12 OK üres (épp írt) napi fájl: újrapróbálás")

print("MINDEN TESZT ÁTMENT")
