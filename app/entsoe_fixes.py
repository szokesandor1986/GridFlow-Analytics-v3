"""Javítás az entsoe-py 1.0.0 12.3.E (aggregált szabályozási energia ajánlatok, A24) feldolgozásához.

A könyvtár a pontokat sorban osztja ki az időlépésekre (zip), a <position> mezőt nem nézi, és idősoronként csak az első
<period>-t olvassa. Az A03 görbénél a változatlan pozíciók kimaradnak a közlésből, ezért az értékek korábbi időpontokra
csúsznának, a további időszakaszok pedig elvesznének. Itt a pontok a pozíciójuk szerint kerülnek helyükre; A03-nál a
kihagyott pozíció az előző pont ismétlése (ha annak nincs aktivált értéke, ez sem lesz), A01-nél hiányzó marad.
"""
import pandas as pd

DIRECTION = {"A01": "Up", "A02": "Down"}


def parse_bids_timeseries(soup):
    """Ugyanaz a kimenet, mint az entsoe.parsers._parse_aggregated_bids_timeseries: (direction, mrid, unit) oszlopok."""
    from entsoe.parsers import _resolution_to_timedelta
    flow = DIRECTION[soup.find("flowdirection.direction").text]
    curve = soup.find("curvetype")
    repeat = curve is not None and curve.text.strip() == "A03"
    frames = []
    for period in soup.find_all("period"):
        interval = period.find("timeinterval")
        tx = pd.date_range(start=pd.to_datetime(interval.find("start").text), end=pd.to_datetime(interval.find("end").text),
                           freq=_resolution_to_timedelta(period.find("resolution").text), inclusive="left")
        rows = {}
        for point in period.find_all("point"):
            i = int(point.find("position").text) - 1
            if not 0 <= i < len(tx):
                continue
            values = (point.find("quantity"), point.find("secondaryquantity"))
            rows[tx[i]] = [float(v.text) if v is not None else float("nan") for v in values]
        df = pd.DataFrame.from_dict(rows, orient="index", columns=["Offered", "Activated"], dtype=float).sort_index()
        frames.append(df.reindex(tx, method="ffill") if repeat else df.reindex(tx))
    out = pd.concat(frames).sort_index()
    out = out[~out.index.duplicated(keep="last")]
    out.columns = pd.MultiIndex.from_product([[flow], [int(soup.find("mrid").text)], out.columns], names=("direction", "mrid", "unit"))
    return out


# Az élő gyűjtés csak az eurós eltérési árat fogadja el. A történeti visszatöltő a magyar forintos sorokat is eltárolja,
# mert a tárban a közölt pénznem marad, és a közzététel MNB-árfolyamon váltja át (eur_only.py).
ALLOWED_CURRENCIES = {"EUR"}


def euro_imbalance(original):
    """Az eltérési ár idősora csak euróban használható (átváltást nem végzünk): a más pénznemben közölt idősor kimarad.
    A könyvtár a pénznemet eldobja, a kiírás viszont €/MWh. Pénznem-megjelölés nélküli idősor változatlan."""
    def parse(soup):
        currency = soup.find("currency_unit.name")
        if currency is not None and currency.text.strip().upper() not in ALLOWED_CURRENCIES:
            return pd.DataFrame()
        return original(soup)
    parse.euro_only = True
    return parse


def apply():
    """A könyvtár belső függvényeit cseréli; ha egy függvény neve megváltozik (új verzió), hibát ad, nem marad csendben régi."""
    import entsoe.parsers as parsers
    for name in ("_parse_aggregated_bids_timeseries", "_parse_imbalance_prices_timeseries"):
        if not hasattr(parsers, name):
            raise RuntimeError(f"entsoe-py: {name} nem található; ellenőrizni kell az entsoe_fixes.py javítását")
    parsers._parse_aggregated_bids_timeseries = parse_bids_timeseries
    if not getattr(parsers._parse_imbalance_prices_timeseries, "euro_only", False):
        parsers._parse_imbalance_prices_timeseries = euro_imbalance(parsers._parse_imbalance_prices_timeseries)
