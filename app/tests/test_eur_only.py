"""Nem euróban közölt day-ahead ár csak MNB-árfolyamon átváltva kerülhet ki €/MWh-ként. Hálózat nélkül. Futtatás: python -I tests/test_eur_only.py"""
import inspect
import json
import os
import pathlib
import sys
import tempfile

import pandas as pd

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
import aggregate  # noqa: E402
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


def no_rates(start, end):
    raise OSError("nincs hálózat")


eur_only.RATES = eur_only.Rates(no_rates)          # alapból nincs árfolyam: a teszt nem ér hálózathoz

# 1. a könyvtár valódi metódusa tudja a pénznemet adni (ha egy új verzióból eltűnne, ez szól, nem csendben marad ki a szűrés)
check("include_currency" in inspect.signature(EntsoePandasClient.query_day_ahead_prices).parameters, "az entsoe-py ad pénznemet az árhoz")

idx = pd.date_range("2021-06-17 22:00", periods=4, freq="h", tz="Europe/Budapest")


class Prices:
    def __init__(self, currencies):
        self.currencies, self.asked = currencies, []

    def query_day_ahead_prices(self, zone, start=None, end=None, include_currency=False):
        self.asked.append(include_currency)
        return pd.DataFrame({"Price": [400.0, 401.0, 80.0, 81.0], "Currency": self.currencies}, index=idx)


# 2. árfolyam nélkül a burkoló csak az eurós órákat adja tovább; a teljesen idegen pénznemű zóna "nincs adat"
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


# 2/c. átváltás MNB-árfolyamon
REPLY = ('<s:Envelope><GetExchangeRatesResult>&lt;MNBExchangeRates&gt;'
         '&lt;Day date="2021-06-16"&gt;&lt;Rate unit="1" curr="EUR"&gt;350,00&lt;/Rate&gt;&lt;Rate unit="1" curr="RON"&gt;70,00&lt;/Rate&gt;'
         '&lt;Rate unit="1" curr="UAH"&gt;7,00&lt;/Rate&gt;&lt;/Day&gt;'
         '&lt;Day date="2025-12-31"&gt;&lt;Rate unit="1" curr="EUR"&gt;385,00&lt;/Rate&gt;&lt;Rate unit="1" curr="UAH"&gt;7,70&lt;/Rate&gt;&lt;/Day&gt;'
         '&lt;/MNBExchangeRates&gt;</GetExchangeRatesResult></s:Envelope>')
table = eur_only.parse_mnb(REPLY)
check(table["UAH"].iloc[-1] == 7.7 and table["EUR"].iloc[0] == 350.0, "az MNB-válasz tizedesvesszős árfolyamai beolvashatók")
check(eur_only.parse_mnb('<x>&lt;Day date="2025-01-02"&gt;&lt;Rate unit="100" curr="JPY"&gt;250,00&lt;/Rate&gt;&lt;/Day&gt;</x>')["JPY"].iloc[0] == 2.5, "az egységszorzó figyelembe van véve")
rates = eur_only.Rates(lambda a, b: table)
days = pd.DatetimeIndex(["2025-12-31 10:00", "2026-01-03 10:00", "2026-02-01 10:00"], tz="Europe/Budapest")
f = rates.factors(days, "UAH")
check(abs(f[0] - 0.02) < 1e-12 and f[1] == f[0] and pd.isna(f[2]), "hétvégén az utolsó árfolyam, túl régi árfolyammal nincs átváltás")
check(abs(rates.factors(days[:1], "BGN")[0] - 1 / 1.95583) < 1e-12, "BGN: rögzített váltószám")
eur_only.RATES = rates
client = col.GroupClient(Prices(["RON", "RON", "EUR", "EUR"]))
june = pd.date_range("2021-06-16 22:00", periods=4, freq="h", tz="Europe/Budapest")


class June(Prices):
    def query_day_ahead_prices(self, zone, start=None, end=None, include_currency=False):
        return pd.DataFrame({"Price": [400.0, 401.0, 80.0, 81.0], "Currency": self.currencies}, index=june)


client = col.GroupClient(June(["RON", "RON", "EUR", "EUR"]))
got = client.query_day_ahead_prices("RO", start=june[0], end=june[-1])
check(list(got) == [80.0, 80.2, 80.0, 81.0] and client.fx == {"RO": "RON"}, "a lej-ár átváltva, az euróár változatlan, a fájlba kerülő jelzés megvan")
ua = col.GroupClient(June(["UAH"] * 4))
check(list(ua.query_day_ahead_prices("UA_IPS", start=june[0], end=june[-1]))[0] == 8.0 and ua.fx == {"UA": "UAH"}, "UA_IPS: a jelzés az UA zónára kerül")
stored = col.GroupClient(June(["RON", "RON", "EUR", "EUR"]), native=True).query_day_ahead_prices("RO", start=june[0], end=june[-1])
check(list(stored) == [400.0, 401.0] and col.GroupClient(June(["UAH"] * 4), native=True).query_day_ahead_prices("UA_IPS", start=june[0], end=june[-1]).iloc[0] == 400.0,
      "a tárba a közölt pénznemű ár kerül, a váltás utáni napon csak az a pénznem, amelyet a táblázat vár")
eur_only.RATES = eur_only.Rates(no_rates)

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
done = {"months": {"2026-11": month(UA=dict(full, avg=130.0, fx="UAH"))}}
check(eur_only.scrub_history(done) == [] and done["months"]["2026-11"]["z"]["UA"]["avg"] == 130.0, "az átváltott (jelölt) átlag megmarad")

# a közzétehető havi rekord sem viheti tovább (pótlás, összefésülés, részmentés ezen megy át)
rec = {"z": {"UA": dict(full)}, "price": {"avg": 100}}
clean = history.sanitize_month("2024-03", rec)
check("avg" not in clean["z"]["UA"] and rec["z"]["UA"]["avg"] == 9000.0 and clean["price"] == {"avg": 100}, "a history.py kimenete is tiszta; a bemenetet nem írja át")

# 4. a hist/ árfájlok átváltása a közzététel példányán
def build(root):
    for zone, year, values in (("RO", 2021, 400.0), ("UA", 2021, 3500.0), ("HU", 2021, 90.0)):
        hs.save_partition(root, zone, year, "price_da", pd.DataFrame({"price": values}, index=hs.year_grid(year, 3600)))
    for zone in ("RO", "UA"):
        meta = hs.CATS["price_da"]
        df = hs.load_all(root, zone, "price_da")
        for tier in hs.TIERS:
            aggregate._write_tier(root, zone, "price_da", tier, meta, aggregate.rollup(df, tier, price=True), 0)
    cat = {"series": ["price"], "years": [2021], "cov": {"2021": 1.0}, "first": 1, "last": 2}
    man = {"generated_utc": "2026-12-24T00:00:00Z", "files": {"h/UA/2021/price_da.json": "régi"},
           "zones": {z: {"cats": {"price_da": dict(cat)}} for z in ("RO", "UA")}}
    with open(os.path.join(root, "manifest.json"), "w", encoding="utf-8") as fh:
        json.dump(man, fh)


def stored_values(root, zone):
    return hs.load_partition(root, zone, 2021, "price_da")["price"]


every_day = pd.date_range("2021-01-01", "2021-12-31")
flat = {"EUR": pd.Series(350.0, index=every_day), "UAH": pd.Series(7.0, index=every_day), "RON": pd.Series(70.0, index=every_day)}
with tempfile.TemporaryDirectory() as root:
    build(root)
    res = eur_only.convert_hist(root, eur_only.Rates(lambda a, b: flat))
    ua, ro = stored_values(root, "UA"), stored_values(root, "RO")
    check(ua.min() == ua.max() == 70.0 and res["UA"][1] == 0, "UA: minden óra átváltva")
    check(ro["2021-03-01":"2021-03-02"].iloc[0] == 80.0 and ro["2021-09-01":"2021-09-02"].iloc[0] == 400.0 and stored_values(root, "HU").iloc[0] == 90.0,
          "RO: csak a nem eurós időszak vált, HU érintetlen")
    with open(os.path.join(root, "d", "UA", "price_da.json"), encoding="utf-8") as fh:
        daily = json.load(fh)
    check(max(v for v in daily["series"]["price"]["avg"] if v is not None) == 70.0, "a napi összesítés az átváltott órás sorból készül")
    got = hs.read_json(os.path.join(root, "manifest.json"))
    check(got["fx"] == {"UA": "UAH", "RO": "RON"} and got["files"]["h/UA/2021/price_da.json"] == hs.file_hash(hs.part_path(root, "UA", 2021, "price_da")),
          "a tartalomjegyzék jelzi az átváltást, a hash frissült")
    check(eur_only.convert_hist(root, eur_only.Rates(lambda a, b: flat)) == {} and stored_values(root, "UA").iloc[0] == 70.0, "ismételt futás nem vált még egyszer")
with tempfile.TemporaryDirectory() as root:
    build(root)
    eur_only.convert_hist(root, eur_only.Rates(no_rates))
    got = hs.read_json(os.path.join(root, "manifest.json"))
    check(stored_values(root, "UA").notna().sum() == 0 and "fx" not in got and "price_da" not in got["zones"]["UA"]["cats"],
          "árfolyam nélkül a hrivnya-ár hiányzó adat, nem kerül ki euróként")
    check(stored_values(root, "RO")["2021-09-01":"2021-09-02"].iloc[0] == 400.0, "árfolyam nélkül az eurós időszak megmarad")

# 4b. a HU kiegyenlítő árak forintos órái (2026-10-01 00:00 előtt) euróra váltva, a többi érintetlen
def build_balancing(root):
    grid = hs.year_grid(2026, 3600)
    huf = grid < eur_only.EURO_FROM
    imb = pd.DataFrame({"long": [40000.0 if x else 150.0 for x in huf], "short": [-8000.0 if x else -20.0 for x in huf]}, index=grid)
    hs.save_partition(root, "HU", 2026, "imb_price", imb)
    meta = hs.CATS["imb_price"]
    for tier in hs.TIERS:
        aggregate._write_tier(root, "HU", "imb_price", tier, meta, aggregate.rollup(hs.load_all(root, "HU", "imb_price"), tier), 0)


def at(df, stamp):
    return df.loc[pd.Timestamp(stamp, tz="Europe/Budapest")]


year = pd.date_range("2025-12-01", "2026-12-31")
huf_rates = {"EUR": pd.Series(400.0, index=year)}
check(abs(eur_only.Rates(lambda a, b: huf_rates).factors(pd.DatetimeIndex(["2026-03-01"], tz="UTC"), "HUF")[0] - 0.0025) < 1e-15, "HUF: 1 / EUR-árfolyam")
with tempfile.TemporaryDirectory() as root:
    build_balancing(root)
    res = eur_only.convert_hist(root, eur_only.Rates(lambda a, b: huf_rates))
    got = hs.load_partition(root, "HU", 2026, "imb_price")
    check(at(got, "2026-09-30 23:00")["long"] == 100.0 and at(got, "2026-09-30 23:00")["short"] == -20.0, "a váltás előtti utolsó óra átváltva")
    check(at(got, "2026-10-01 00:00")["long"] == 150.0 and at(got, "2026-10-01 00:00")["short"] == -20.0, "budapesti éjféltől eurós, nem váltjuk még egyszer")
    with open(os.path.join(root, "d", "HU", "imb_price.json"), encoding="utf-8") as fh:
        daily = json.load(fh)
    check(max(v for v in daily["series"]["long"]["max"] if v is not None) == 150.0, "a napi összesítés az átváltott órákból készül")
    check(res["HU imb_price"][1] == 0 and hs.read_json(os.path.join(root, eur_only.MARKER))["balancing"] == {"imb_price": "HUF"}, "a jelölő rögzíti az átváltást")
    check(eur_only.convert_hist(root, eur_only.Rates(lambda a, b: huf_rates)) == {} and at(hs.load_partition(root, "HU", 2026, "imb_price"), "2026-03-01 00:00")["long"] == 100.0,
          "ismételt futás nem vált még egyszer")
with tempfile.TemporaryDirectory() as root:
    build_balancing(root)
    eur_only.convert_hist(root, eur_only.Rates(no_rates))
    got = hs.load_partition(root, "HU", 2026, "imb_price")
    check(pd.isna(at(got, "2026-03-01 00:00")["long"]) and at(got, "2026-11-01 00:00")["long"] == 150.0, "árfolyam nélkül a forintos ár hiányzó, az eurós marad")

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
check(entsoe.parsers.parse_imbalance_prices(imbalance_xml("HUF")).empty, "forintos eltérési ár az élő gyűjtésben kimarad")
entsoe_fixes.ALLOWED_CURRENCIES.add("HUF")                     # a visszatöltő így futtatja: a tárban a forint marad
check(entsoe.parsers.parse_imbalance_prices(imbalance_xml("HUF"))["Long"].iloc[0] == 500, "a visszatöltő a forintos sort eltárolhatja")
entsoe_fixes.ALLOWED_CURRENCIES.discard("HUF")

print("\ntest_eur_only: %d ellenőrzés OK" % N)
