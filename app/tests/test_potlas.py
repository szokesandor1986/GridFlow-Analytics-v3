"""Pótló termelés (potlas.py): az Energy-Charts API és heti diagramfájl, az Energinet, a hiányok és az ismételt értékek kezelése. Hálózat nélkül.
Futtatás:  python -I tests/test_potlas.py"""
import json
import pathlib
import sys
import tempfile
from datetime import datetime, timedelta, timezone

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import potlas as P  # noqa: E402

CHECKS = 0
NOW = datetime(2027, 1, 2, 7, 10, tzinfo=timezone.utc)          # szombat, az ISO szerinti 2026/53. hét
H = int(NOW.timestamp() // 3600)
BASE = {"hydro_run_of_river": 1500.0, "hydro_water_reservoir": 60.0, "hydro_pumped_storage": 800.0, "hydro_pumped_storage_consumption": -2000.0,
        "biomass": 4000.0, "waste": 1300.0, "fossil_brown_coal_lignite": 6000.0, "fossil_hard_coal": 1500.0, "fossil_coal_derived_gas": 400.0,
        "fossil_gas": 3600.0, "fossil_oil": 108.0, "geothermal": 13.2, "others": 222.7, "wind_offshore": 1200.0, "wind_onshore": 26000.0}


def check(c, m):
    global CHECKS
    CHECKS += 1
    assert c, m


def quarters(h0, h1, **fix):
    """Kitalált negyedórák [h0, h1): minden érték kissé változik, a nap nappal süt. fix: {sorozat: f(negyedóra epoch s) -> érték vagy None}."""
    ts = [h0 * 3600 + 900 * i for i in range((h1 - h0) * 4)]
    out = {k: [v + (0 if k in ("geothermal", "others") else (t // 900) % 7) for t in ts] for k, v in BASE.items()}
    out["solar"] = [(3000.0 + (t // 900) % 5) if 7 <= t // 3600 % 24 <= 15 else 0.0 for t in ts]
    for k, f in fix.items():
        out[k] = [f(t, v) for t, v in zip(ts, out[k])]
    return ts, out


def api(ts, s, unit="MW"):
    at = lambda t: datetime.fromtimestamp(t, P.BERLIN).isoformat()      # noqa: E731  (a valós API berlini időt ad, UTC-eltolással)
    return {"unit": unit, "data": [{"timestamp": at(t), "values": {**{k: v[i] for k, v in s.items()}, "load": 40000.0, "renewable_share_of_load": 80.0}} for i, t in enumerate(ts)]}


def chart(ts, s):
    rows = [{"name": {"en": P.EC[k][0]}, "data": v} for k, v in s.items()]
    rows += [{"name": {"en": "Load"}, "data": [1.0] * len(ts)}, {"name": {"en": "Solar forecast"}, "data": [9999.0] * len(ts)},
             {"name": [{"en": "Day Ahead Auction (DE-LU)"}], "data": [77.77] * len(ts)}]
    rows[0].update(xAxisValues=[t * 1000 for t in ts], xAxisFormat="unixTime")
    return rows


def dk(h0, h1, **fix):
    recs = []
    for h in range(h0, h1):
        for a, k in (("DK1", 1), ("DK2", 2)):
            r = {"TimeUTC": P.iso(h)[:-1], "PriceArea": a, **{c: 100.0 * k for c in P.DK}}
            r.update({c: f(h, a) for c, f in fix.items()})
            recs.append(r)
    return {"records": recs}


class Fake:
    """A kéréseket címenként szolgálja ki; a válasz lehet kivétel is. A heti fájlt az év/hét alapján adja."""

    def __init__(self, api=None, weeks=None, dk=None):
        self.api, self.weeks, self.dk, self.calls = api, weeks or {}, dk, []

    def get(self, url, params=None, timeout=0):
        self.calls.append((url, params or {}))
        r = self.api if url == P.API else self.dk if url == P.ENERGINET else next((v for k, v in self.weeks.items() if url == P.CHART % k), None)
        if r is None:
            raise RuntimeError("HTTP 504")
        if isinstance(r, Exception):
            raise r
        return r

    def count(self, part):
        return sum(part in u for u, _ in self.calls)


W53, W52 = P.week_hours(2026, 53), P.week_hours(2026, 52)
WEEKS = {(2026, 53): chart(*quarters(W53[0], H - 2)), (2026, 52): chart(*quarters(*W52))}


def val(out, zone, group, h):
    return out["zones"][zone]["generation"][group][out["hourly_ts"].index(P.iso(h))]


def test_weeks():
    check(P.iso(W53[0]) == "2026-12-27T23:00:00Z", "a hét berlini hétfő éjfélkor kezdődik (téli idő: 23:00 UTC)")
    check(P.iso_weeks(H - P.HOURS, H) == [(2026, 53), (2026, 52)], "a 216 órás ablak két hetet fed le")
    s = P.week_hours(2026, 13)          # 2026-03-29: óraátállítás
    check(s[1] - s[0] == 167, "az óraátállítás hete 167 órás")


def test_german():
    hours, held = P.german_hours(*quarters(H - 30, H - 2))
    check(len(hours) == 28 and not held, "minden teljes óra megvan, nincs ismétlés")
    r = hours[H - 5]
    mean = sum((t // 900) % 7 for t in range((H - 5) * 3600, (H - 4) * 3600, 900)) / 4
    check(abs(r["wind"] - (27200 + 2 * mean)) < 1e-6, "a szél a szárazföldi és a tengeri összege, órás átlag")
    check(abs(r["hydro"] - (1500 + 60 + 800 - 2000 + 4 * mean)) < 1e-6, "a víz a szivattyúzással csökkentett érték, mint a countries.json-ban")
    check(set(r) == {"gas", "coal", "solar", "wind", "bio", "hydro", "other"}, "csoportok; atomerőmű nincs, nem is nulla")

    cut = (H - 4) * 3600 + 1800
    hours, _ = P.german_hours(*quarters(H - 30, H - 2, wind_offshore=lambda t, v: None if t >= cut else v))
    check(max(hours) == H - 5, "hiányzó tengeri szélnél a részleges óra sem kerül be")
    hours, _ = P.german_hours(*quarters(H - 30, H - 2, wind_onshore=lambda t, v: 26769.4 if t >= cut else v))
    check(max(hours) == H - 5, "az utolsó ismert értékkel kitöltött szél hiány, nem adat")
    hours, held = P.german_hours(*quarters(H - 30, H - 2, biomass=lambda t, v: 3997.0 if t >= (H - 20) * 3600 else v))
    check(max(hours) == H - 3 and held == {"bio": P.iso(H - 20)}, "az ismételt biomassza marad, de a held mező megmondja, mikortól becsült")
    hours, _ = P.german_hours(*quarters(H - 32, H - 2, solar=lambda t, v: 0.0))
    check(all(not (6 <= h % 24 <= 17) for h in hours) and hours, "egész nap 0 MW napenergia: hamis nulla, a nappali órák kimaradnak")
    ts, s = quarters(H - 10, H - 2)
    del s["fossil_gas"]
    try:
        P.german_hours(ts, s)
        check(False, "hiányzó fő sorozatnál hiba kell")
    except ValueError as e:
        check("fossil_gas" in str(e), "a hiba megnevezi a hiányzó sorozatot")


def test_read():
    ts, s = quarters(H - 6, H - 2)
    a, b = P.read_api(api(ts, s)), P.read_chart(chart(ts, s))
    check(a == b and a[0] == ts, "az API és a heti fájl ugyanazt az alakot és időt adja")
    check("load" not in b[1] and len(b[1]) == len(P.EC), "fogyasztás, előrejelzés és tőzsdei ár nem kerül be")
    for bad in (api(ts, s, unit="GW"), {}, {"data": []}):
        try:
            P.read_api(bad)
            check(False, "ismeretlen API-válasz nem fogadható el")
        except ValueError:
            check(True, "")
    for bad in ([], {}, [{"name": {"en": "Solar"}, "data": [1]}]):
        try:
            P.read_chart(bad)
            check(False, "ismeretlen diagramfájl nem fogadható el")
        except ValueError:
            check(True, "")


def test_collect():
    f = Fake(weeks=WEEKS, dk=dk(H - 216, H - 1))
    out, fresh = P.collect(f, NOW)
    check(set(out["zones"]) == {"DE_LU", "DK", "DK_1", "DK_2"} and fresh == ["DE_LU", "DK_1", "DK_2"], "mind a négy zóna megvan, mindkét forrás friss")
    check(out["zones"]["DE_LU"]["via"] == ["chart"] and any("504" in e for e in out["errors"]), "API-hiba: a heti fájlból jön, a hiba a naplóban")
    check(f.count("week_2026_53") == 1 and f.count("week_2026_52") == 1, "első futás: két heti fájl")
    check("77.77" not in json.dumps(out) and "9999" not in json.dumps(out), "ár és előrejelzés sehol a kimenetben")
    check(len(out["hourly_ts"]) == P.HOURS + 1 and val(out, "DE_LU", "wind", H) is None and val(out, "DE_LU", "wind", H - 3) > 27000, "a hiányzó óra null")
    check(val(out, "DK_1", "wind", H - 5) == 200 and val(out, "DK_2", "bio", H - 5) == 600 and val(out, "DK", "wind", H - 5) == 600, "Dánia: zónák és összegük")
    check("nuclear" not in out["zones"]["DK"]["generation"], "nem létező forrás nem jelenik meg")

    ts, s = quarters(H - 31, H - 1)
    g = Fake(api=api(ts, s), dk=dk(H - 216, H - 1))
    nxt, fresh = P.collect(g, NOW + timedelta(minutes=30), out)
    check(nxt["zones"]["DE_LU"]["via"] == ["api"] and g.count("week_") == 0, "ha az API válaszol és a régi órák megvannak, heti fájl nem kell")
    check(val(nxt, "DE_LU", "wind", H - 150) == val(out, "DE_LU", "wind", H - 150) and nxt["zones"]["DE_LU"]["last_ts"] == P.iso(H - 2), "a régi órák az előző állapotból")
    check(len(g.calls) == 2, "egy futás két kérés: egy német, egy dán")

    dead, fresh = P.collect(Fake(), NOW + timedelta(hours=1), out)
    check(not fresh and val(dead, "DE_LU", "wind", H - 3) == val(out, "DE_LU", "wind", H - 3), "ha semmi sem válaszol, a régi órák megmaradnak, friss zóna nincs")
    check(dead["zones"]["DE_LU"]["fetched_utc"] == out["generated_utc"], "a lekérés ideje az utolsó sikeresé")
    empty, fresh = P.collect(Fake(), NOW)
    check(empty["zones"] == {} and not fresh, "előzmény nélkül üres, nem nullás")


def test_held():
    from_h = H - 55
    flat = {(2026, 53): chart(*quarters(W53[0], H - 2, biomass=lambda t, v: 3997.0 if t >= from_h * 3600 else v)), (2026, 52): WEEKS[(2026, 52)]}
    one, _ = P.collect(Fake(weeks=flat), NOW)
    check(one["zones"]["DE_LU"]["held"] == {"bio": P.iso(from_h)}, "az ismétlés kezdete a heti fájlból")
    ts, s = quarters(H - 31, H - 1, biomass=lambda t, v: 3997.0)
    two, _ = P.collect(Fake(api=api(ts, s)), NOW, one)
    check(two["zones"]["DE_LU"]["held"] == {"bio": P.iso(from_h)}, "az API csak két napot lát: a korábbi kezdet megmarad")
    both, _ = P.collect(Fake(api=api(ts, s), weeks=flat), NOW)
    check(both["zones"]["DE_LU"]["held"] == {"bio": P.iso(from_h)}, "ha mindkettő megjön, a korábbi kezdet számít")
    ts, s = quarters(H - 31, H - 1)
    f = Fake(api=api(ts, s), weeks=WEEKS)
    three, _ = P.collect(f, NOW, two)
    check(three["zones"]["DE_LU"]["held"] == {} and f.count("week_2026_53") == 1, "ha a forrás pótolta a biomasszát, a becsült órákat újra lekérjük")
    check(val(three, "DE_LU", "bio", H - 50) != val(two, "DE_LU", "bio", H - 50), "a becsült érték helyére a valódi kerül")


def test_danish():
    out = P.danish_hours(dk(H - 3, H, SolarPower=lambda h, a: None if h == H - 1 and a == "DK1" else 5.0))
    check(H - 1 not in out["DK_1"] and H - 1 in out["DK_2"], "hiányos dán óra kimarad, nem nullaként számít")
    res, _ = P.collect(Fake(dk=dk(H - 3, H, SolarPower=lambda h, a: None if h == H - 1 and a == "DK1" else 5.0)), NOW)
    check(val(res, "DK", "wind", H - 1) is None and val(res, "DK_2", "wind", H - 1) == 400, "Dánia összege csak akkor van, ha mindkét zóna megvan")
    crazy, _ = P.collect(Fake(dk=dk(H - 3, H, OnshoreWindPower=lambda h, a: 99999.0 if h == H - 2 else 50.0)), NOW)
    check(val(crazy, "DK_1", "wind", H - 2) is None and any("hihetetlen" in e for e in crazy["errors"]), "hihetetlen érték nem kerül be")


def test_main():
    with tempfile.TemporaryDirectory() as d:
        p, argv, http = pathlib.Path(d) / "potlas.json", sys.argv, P.Http
        try:
            sys.argv = ["potlas.py", "--out", str(p)]
            now_h = int(datetime.now(timezone.utc).timestamp() // 3600)
            P.Http = lambda: Fake(dk=dk(now_h - 5, now_h - 1))
            P.main()
            first = p.read_text(encoding="utf-8")
            check(json.loads(first)["zones"]["DK"]["last_ts"] == P.iso(now_h - 2), "a fájl elkészül, ha csak az egyik forrás válaszol")
            P.Http = lambda: Fake()
            try:
                P.main()
                check(False, "ha semmi sem válaszol, hibával áll le")
            except SystemExit as e:
                check("nem változik" in str(e) and p.read_text(encoding="utf-8") == first, "és a fájl nem változik")
        finally:
            sys.argv, P.Http = argv, http


if __name__ == "__main__":
    for t in (test_weeks, test_german, test_read, test_collect, test_held, test_danish, test_main):
        t()
    print(f"test_potlas: {CHECKS} ellenőrzés OK")
