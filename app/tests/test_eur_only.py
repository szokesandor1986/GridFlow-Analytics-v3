"""Nem euróban közölt day-ahead ár nem kerülhet ki €/MWh-ként. Hálózat nélkül. Futtatás: python -I tests/test_eur_only.py"""
import inspect
import json
import os
import pathlib
import sys
import tempfile

import pandas as pd

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
import collector as col  # noqa: E402
import eur_only  # noqa: E402
import hist_store as hs  # noqa: E402
import history  # noqa: E402
from entsoe import EntsoePandasClient  # noqa: E402
from entsoe.exceptions import NoMatchingDataError  # noqa: E402

N = 0


def check(c, m):
    global N
    assert c, m
    N += 1
    print("  ok  ", m)


# 1. a könyvtár valódi metódusa tudja a pénznemet adni (ha egy új verzióból eltűnne, ez szól, nem csendben marad ki a szűrés)
check("include_currency" in inspect.signature(EntsoePandasClient.query_day_ahead_prices).parameters, "az entsoe-py ad pénznemet az árhoz")

idx = pd.date_range("2021-06-17 22:00", periods=4, freq="h", tz="Europe/Budapest")


class Prices:
    def __init__(self, currencies):
        self.currencies, self.asked = currencies, []

    def query_day_ahead_prices(self, zone, start=None, end=None, include_currency=False):
        self.asked.append(include_currency)
        return pd.DataFrame({"Price": [400.0, 401.0, 80.0, 81.0], "Currency": self.currencies}, index=idx)


# 2. a burkoló csak az eurós órákat adja tovább; a teljesen idegen pénznemű zóna "nincs adat"
raw = Prices(["RON", "RON", "EUR", "EUR"])
got = col.GroupClient(raw).query_day_ahead_prices("RO", start=idx[0], end=idx[-1])
check(raw.asked == [True] and list(got.index) == list(idx[2:]) and list(got) == [80.0, 81.0], "a váltás előtti lej-árak kimaradnak, az eurósak maradnak")
client = col.GroupClient(Prices(["UAH"] * 4), fail_limit=2)
for zone in ("UA_A", "UA_B", "UA_C"):
    try:
        client.query_day_ahead_prices(zone, start=idx[0], end=idx[-1])
        check(False, "a hrivnya-ár nem jöhet vissza")
    except NoMatchingDataError:
        pass
check(client.stopped is None, "a nem eurós zóna nem számít kiszolgálóhibának (a futás nem áll le)")
unknown = Prices(["EUR", None, "EUR", "EUR"])
check(len(col.GroupClient(unknown).query_day_ahead_prices("X", start=idx[0], end=idx[-1])) == 3, "ismeretlen pénznemű ár sem kerül be euróként")


class Plain:                                    # pénznemet nem adó (teszt-)kliens változatlanul működik
    def query_day_ahead_prices(self, zone, start=None, end=None):
        return pd.Series([1.0, 2.0], index=idx[:2])


check(list(col.GroupClient(Plain()).query_day_ahead_prices("HU", start=idx[0], end=idx[-1])) == [1.0, 2.0], "egyszerű sorozatot adó kliens változatlan")


# 2/b. a valódi entsoe-py feldolgozón át (csak a HTTP-válasz hamis): a pénznemes ág működik negyedórás és órás közléssel is
def day_xml(day, currency, price, resolution="PT60M", points=24):
    nxt = (pd.Timestamp(day) + pd.Timedelta(days=1)).strftime("%Y-%m-%d")
    pts = "".join("<Point><position>%d</position><price.amount>%s</price.amount></Point>" % (i + 1, price + i) for i in range(points))
    return ("<TimeSeries><mRID>1</mRID><currency_Unit.name>%s</currency_Unit.name><curveType>A01</curveType><Period><timeInterval>"
            "<start>%sT22:00Z</start><end>%sT22:00Z</end></timeInterval><resolution>%s</resolution>%s</Period></TimeSeries>") % (currency, day, nxt, resolution, pts)


class Reply:
    def __init__(self, text):
        self.text = text


def library(*series):
    client = EntsoePandasClient(api_key="nem-valodi")

    def request(params, start, end):
        if params.get("offset"):
            raise NoMatchingDataError
        return Reply("<Publication_MarketDocument>%s</Publication_MarketDocument>" % "".join(series))

    client._base_request = request
    return col.GroupClient(client)


s, e = pd.Timestamp("2021-06-16 00:00", tz="Europe/Budapest"), pd.Timestamp("2021-06-19 00:00", tz="Europe/Budapest")
got = library(day_xml("2021-06-16", "RON", 400), day_xml("2021-06-17", "EUR", 80)).query_day_ahead_prices("RO", start=s, end=e)
check(isinstance(got, pd.Series) and got.dropna().tolist() == [80.0 + i for i in range(24)], "könyvtár, órás: csak az eurós nap 24 ára jön át")
s, e = pd.Timestamp("2025-12-31 00:00", tz="Europe/Budapest"), pd.Timestamp("2026-01-03 00:00", tz="Europe/Budapest")
wrapped = library(day_xml("2025-12-31", "EUR", 100, "PT15M", 96))
got = wrapped.query_day_ahead_prices("HU", start=s, end=e)
plain = wrapped._b.query_day_ahead_prices("HU", start=s, end=e)          # a könyvtár pénznem nélküli, eddig használt ága
check(got.notna().sum() == 96 and got.iloc[0] == 100.0 and got.dropna().equals(plain.dropna().astype(float)),
      "könyvtár, negyedórás euró: ugyanaz a 96 ár, mint a pénznem nélküli ágon")
try:
    library(day_xml("2025-12-31", "UAH", 3000)).query_day_ahead_prices("UA", start=s, end=e)
    check(False, "a hrivnya-ár nem jöhet vissza")
except NoMatchingDataError:
    check(True, "könyvtár: a hrivnyában közölt zóna „nincs adat”")


# 3. a már eltárolt history.json
def month(**zones):
    return {"z": {z: dict(v) for z, v in zones.items()}}


full = {"avg": 9000.0, "neg": 0, "corr": 0.6, "same": 0.0}
H = {"months": {"2021-05": month(RO=full, HU=full), "2021-06": month(RO=full), "2021-07": month(RO=full), "2026-11": month(UA=full, HU=full)}}
removed = eur_only.scrub_history(H)
m = H["months"]
check(("RO", "2021-05") in removed and "avg" not in m["2021-05"]["z"]["RO"] and m["2021-05"]["z"]["RO"]["corr"] == 0.6 and m["2021-05"]["z"]["RO"]["neg"] == 0,
      "nem eurós hónap: az átlag és az azonos-ár arány eltűnik, a korreláció és a negatív órák maradnak")
check("corr" not in m["2021-06"]["z"]["RO"] and "avg" not in m["2021-06"]["z"]["RO"], "a váltás hónapja kevert: a korreláció is kiesik")
check(m["2021-07"]["z"]["RO"] == full and m["2021-05"]["z"]["HU"] == full and m["2026-11"]["z"]["HU"] == full, "az eurós hónapok és zónák érintetlenek")
check("avg" not in m["2026-11"]["z"]["UA"], "Ukrajna tárolt árai kiesnek")
check(eur_only.scrub_history(H) == [], "másodszor már nincs mit eltávolítani")

# a közzétehető havi rekord sem viheti tovább (pótlás, összefésülés, részmentés ezen megy át)
rec = {"z": {"UA": dict(full)}, "price": {"avg": 100}}
clean = history.sanitize_month("2024-03", rec)
check("avg" not in clean["z"]["UA"] and rec["z"]["UA"]["avg"] == 9000.0 and clean["price"] == {"avg": 100}, "a history.py kimenete is tiszta; a bemenetet nem írja át")

# 4. a hist/ árfájlok
with tempfile.TemporaryDirectory() as root:
    def put(path, obj):
        p = os.path.join(root, *path.split("/"))
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, "w", encoding="utf-8") as fh:
            json.dump(obj, fh)
        return p

    def read(p):
        with open(p, encoding="utf-8") as fh:
            return json.load(fh)

    t0 = int(pd.Timestamp("2021-06-17 22:00", tz="UTC").timestamp())
    hourly = put("h/RO/2021/price_da.json", {"t0": t0, "step": 3600, "series": {"price": [400, 401, 80, 81]}})
    daily = put("d/RO/price_da.json", {"keys": ["2021-06-17", "2021-06-18"], "h": [24, 24], "series": {"price": {"avg": [400, 80], "min": [300, 60]}}})
    monthly = put("m/RO/price_da.json", {"keys": ["2021-05", "2021-06", "2021-07"], "h": [744, 720, 744], "series": {"price": {"avg": [380, 200, 90]}}})
    weekly = put("w/UA/price_da.json", {"keys": ["2024-W01"], "h": [168], "series": {"price": {"avg": [3300]}}})
    hu = put("d/HU/price_da.json", {"keys": ["2021-06-17"], "h": [24], "series": {"price": {"avg": [83]}}})
    changed = eur_only.scrub_hist(root)
    check(read(hourly)["series"]["price"] == [None, None, 80, 81], "órás: a UTC 2021-06-17 végéig hiány, utána marad")
    check(read(daily)["series"]["price"] == {"avg": [None, 80], "min": [None, 60]} and read(daily)["h"] == [0, 24], "napi: minden statisztika és az óraszám is")
    check(read(monthly)["series"]["price"]["avg"] == [None, None, 90], "havi: a kevert 2021-06 is kiesik")
    check(read(weekly)["series"]["price"]["avg"] == [None] and read(hu)["series"]["price"]["avg"] == [83] and len(changed) == 4, "heti UA kiesik, HU érintetlen")
    check(eur_only.scrub_hist(root) == {}, "ismételt futás nem módosít")

# a manifest: nincs lefedettség eltávolított árra, a módosult fájl hash-e frissül
with tempfile.TemporaryDirectory() as root:
    for zone, year, values in (("RO", 2020, 400.0), ("RO", 2021, 90.0), ("UA", 2021, 3000.0)):
        grid = hs.year_grid(year, 3600)
        hs.save_partition(root, zone, year, "price_da", pd.DataFrame({"price": values}, index=grid))
    cat = {"series": ["price"], "years": [2020, 2021], "cov": {"2020": 1.0, "2021": 1.0}, "first": 1, "last": 2, "q_years": [2020]}
    part = hs.part_path(root, "RO", 2021, "price_da")
    man = {"generated_utc": "2026-12-24T00:00:00Z", "files": {"h/RO/2021/price_da.json": "régi", "h/RO/2020/price_da.json": "régi"},
           "zones": {"RO": {"cats": {"price_da": dict(cat)}}, "UA": {"cats": {"price_da": dict(cat, years=[2021])}}}}
    with open(os.path.join(root, "manifest.json"), "w", encoding="utf-8") as fh:
        json.dump(man, fh)
    eur_only.scrub_hist(root)
    got = hs.read_json(os.path.join(root, "manifest.json"))
    ro = got["zones"]["RO"]["cats"]["price_da"]
    check(ro["years"] == [2021] and list(ro["cov"]) == ["2021"] and 0.4 < ro["cov"]["2021"] < 0.6 and ro["q_years"] == [], "RO: csak az eurós év és a valós lefedettség marad")
    check(pd.Timestamp(ro["first"], unit="s", tz="UTC") == pd.Timestamp("2021-06-18", tz="UTC"), "RO: az első ár a váltás utáni nap")
    check("price_da" not in got["zones"]["UA"]["cats"], "UA: eurós ár nélkül nincs ársor a tartalomjegyzékben")
    check(got["files"]["h/RO/2021/price_da.json"] == hs.file_hash(part), "a módosult fájl hash-e frissült")

# 5. eltérési ár: a nem euróban közölt idősor kimarad (a valódi könyvtári feldolgozón keresztül)
import entsoe.parsers  # noqa: E402
import entsoe_fixes  # noqa: E402

entsoe_fixes.apply()
entsoe_fixes.apply()                                            # ismételt hívás nem csomagolja duplán


def imbalance_xml(currency):
    return ("<Balancing_MarketDocument><TimeSeries><mRID>1</mRID><currency_Unit.name>%s</currency_Unit.name><curveType>A01</curveType><Period>"
            "<timeInterval><start>2026-01-01T00:00Z</start><end>2026-01-01T01:00Z</end></timeInterval><resolution>PT60M</resolution>"
            "<Point><position>1</position><imbalance_Price.amount>500</imbalance_Price.amount>"
            "<imbalance_Price.category>A04</imbalance_Price.category></Point></Period></TimeSeries></Balancing_MarketDocument>") % currency


eur = entsoe.parsers.parse_imbalance_prices(imbalance_xml("EUR"))
check(list(eur.columns) == ["Long"] and eur["Long"].iloc[0] == 500, "eurós eltérési ár megmarad")
check(entsoe.parsers.parse_imbalance_prices(imbalance_xml("RON")).empty, "lejben közölt eltérési ár kimarad")

print("\ntest_eur_only: %d ellenőrzés OK" % N)
