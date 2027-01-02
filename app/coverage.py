#!/usr/bin/env python3
"""Lefedettség: országonként melyik adat van meg, és milyen friss. Kimenet: coverage.json (az Adatok oldal táblázata).

A közzététel futtatja, a már elkészült fájlokból; új adatot nem kér le. Kilenc adatfajta, 42 ország. Az állapotok:

  ok    megvan és friss           part  hiányos: nem minden zóna, határ vagy óra van meg
  old   megvan, de késik          none  gyűjtjük, de a forrás most nem ad adatot
  off   még nem gyűjtjük          na    nem értelmezhető (nincs ilyen erőmű)
  miss  gyűjtjük, de ebből a frissítésből kimaradt (elfogyott az idő, vagy a lekérés hibára futott)

Egy cella: s állapot, l az utolsó adat ideje (UTC óra, hónap vagy év), p a hiánytalan órák aránya az utolsó 48 órából (%),
have/all és unit a részleges lefedettséghez (zóna, határ, adatsor), n darabszám. Ami nincs, az kimarad; a hiányból sosem lesz 0.

    python coverage.py --dir dist --out dist/coverage.json
    python coverage.py --prefix demo- --out demo-coverage.json      # a demó adatfájlokból
"""
import argparse
import datetime as dt
import json
import os
import sys

UTC = dt.timezone.utc
WINDOW_H = 48          # ennyi utolsó óra hiánytalanságát nézzük
LATE_H = 12            # tényadat: ennél régebbi utolsó óra már késés
FULL = 0.9             # e fölött hiánytalannak vesszük
LATE_MONTHS = 5        # a havi Eurostat-adat kb. két-három hónappal később jelenik meg

# ország: (magyar, angol, zónák, összesített zóna vagy None). DE és LU egy árzóna, az adatuk közös.
NO, SE, DK = ["NO_%d" % i for i in range(1, 6)], ["SE_%d" % i for i in range(1, 5)], ["DK_1", "DK_2"]
IT = ["IT_NORD", "IT_CNOR", "IT_CSUD", "IT_SUD", "IT_CALA", "IT_SICI", "IT_SARD"]
COUNTRIES = {
    "AL": ("Albánia", "Albania"), "AT": ("Ausztria", "Austria"), "BA": ("Bosznia-Hercegovina", "Bosnia and Herzegovina"), "BE": ("Belgium", "Belgium"),
    "BG": ("Bulgária", "Bulgaria"), "BY": ("Belarusz", "Belarus"), "CH": ("Svájc", "Switzerland"), "CY": ("Ciprus", "Cyprus"), "CZ": ("Csehország", "Czechia"),
    "DE": ("Németország", "Germany", ["DE_LU"]), "DK": ("Dánia", "Denmark", DK, "DK"), "EE": ("Észtország", "Estonia"), "ES": ("Spanyolország", "Spain"),
    "FI": ("Finnország", "Finland"), "FR": ("Franciaország", "France"), "GB": ("Egyesült Királyság", "United Kingdom"), "GE": ("Grúzia", "Georgia"),
    "GR": ("Görögország", "Greece"), "HR": ("Horvátország", "Croatia"), "HU": ("Magyarország", "Hungary"), "IE": ("Írország", "Ireland"), "IS": ("Izland", "Iceland"),
    "IT": ("Olaszország", "Italy", IT), "LT": ("Litvánia", "Lithuania"), "LU": ("Luxemburg", "Luxembourg", ["DE_LU"]), "LV": ("Lettország", "Latvia"),
    "MD": ("Moldova", "Moldova"), "ME": ("Montenegró", "Montenegro"), "MK": ("Észak-Macedónia", "North Macedonia"), "MT": ("Málta", "Malta"),
    "NL": ("Hollandia", "Netherlands"), "NO": ("Norvégia", "Norway", NO, "NO"), "PL": ("Lengyelország", "Poland"), "PT": ("Portugália", "Portugal"),
    "RO": ("Románia", "Romania"), "RS": ("Szerbia", "Serbia"), "SE": ("Svédország", "Sweden", SE, "SE"), "SI": ("Szlovénia", "Slovenia"),
    "SK": ("Szlovákia", "Slovakia"), "TR": ("Törökország", "Türkiye"), "UA": ("Ukrajna", "Ukraine"), "XK": ("Koszovó", "Kosovo"),
}
EU27 = {"AT", "BE", "BG", "CY", "CZ", "DE", "DK", "EE", "ES", "FI", "FR", "GR", "HR", "HU", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PL", "PT", "RO", "SE", "SI", "SK"}
# Ahol van legalább 100 MW-os szivattyús tározó. A teszt a storage.py listájával és az erőműlistával is összeveti.
PUMPED = {"AT", "BA", "BE", "BG", "CH", "CZ", "DE", "ES", "FR", "GB", "GR", "HR", "IE", "IT", "LT", "LU", "NO", "PL", "PT", "RO", "RS", "SE", "SI", "SK", "UA"}

KINDS = [
    ("price", "Másnapi ár", "Day-ahead price", "ENTSO-E 12.1.D"),
    ("load", "Fogyasztás", "Consumption", "ENTSO-E 6.1.A"),
    ("gen", "Termelés forrásonként", "Generation by source", "ENTSO-E 16.1.B&C"),
    ("flow", "Határáramlás", "Cross-border flow", "ENTSO-E 12.1.G"),
    ("fc", "Nap- és szél-előrejelzés", "Solar and wind forecast", "ENTSO-E 14.1.D"),
    ("storage", "Szivattyús tározók", "Pumped storage", "ENTSO-E 16.1.B&C"),
    ("hist", "Többéves órás adat", "Multi-year hourly data", "ENTSO-E"),
    ("stat", "Havi és éves statisztika", "Monthly and yearly statistics", "Eurostat"),
    ("plants", "Erőművek helye", "Power plant locations", "powerplantmatching, OpenStreetMap"),
]
HIST = ("price_da", "load", "generation")       # ezek kellenek a teljes történeti képhez


def zones_of(c):
    row = COUNTRIES[c]
    return row[2] if len(row) > 2 else [c]


def whole_of(c, have):
    """Az összesített zóna, ha a fájlban szerepel; különben a zónák."""
    row = COUNTRIES[c]
    return [row[3]] if len(row) > 3 and row[3] in have else zones_of(c)


def when(ts):
    return dt.datetime.fromisoformat(ts.replace("Z", "+00:00"))


def stream(ts, rows, now, ahead=False):
    """Egy órás adatsor (vagy együtt tartozó sorok) állapota. ahead: előre közölt adat, a mostani órát is fednie kell.
    Egy óra akkor teljes, ha minden olyan sornak van értéke, amelyik ebben az időszakban egyáltalán szerepel."""
    rows = [r for r in rows if r and any(v is not None for v in r)]
    if not ts or not rows:
        return {"s": "none"}
    hour = now.replace(minute=0, second=0, microsecond=0)
    at = [when(t) for t in ts]
    full = {t for i, t in enumerate(at) if all(i < len(r) and r[i] is not None for r in rows)}
    some = [t for i, t in enumerate(at) if any(i < len(r) and r[i] is not None for r in rows)]
    last = max(some)
    end = min(last, hour)
    share = sum(1 for t in full if end - dt.timedelta(hours=WINDOW_H) < t <= end) / WINDOW_H
    late = last < hour if ahead else hour - last > dt.timedelta(hours=LATE_H)
    return {"s": "old" if late else "ok" if share >= FULL else "part", "l": last.strftime("%Y-%m-%dT%H:%MZ"), "p": round(100 * share)}


def join(cells, unit):
    """Zónák cellái -> az ország cellája. Ha van zóna adat nélkül, az ország hiányos; az idő a legrégebbi, az arány a legkisebb."""
    have = [c for c in cells if c["s"] not in ("none", "off", "miss")]
    if not have:
        return {"s": "miss" if any(c["s"] == "miss" for c in cells) else cells[0]["s"] if cells else "none"}
    out = {"s": next((s for s in ("old", "part") if any(c["s"] == s for c in have)), "ok")}
    for key in ("l", "p"):
        if any(key in c for c in have):
            out[key] = min(c[key] for c in have if key in c)
    if len(cells) > 1:
        out.update(have=len(have), all=len(cells), unit=unit)
        if len(have) < len(cells) and out["s"] == "ok":
            out["s"] = "part"
    return out


def cover(files, now):
    """A betöltött fájlok ({név: tartalom vagy None}) -> coverage.json tartalma."""
    eu, cn, en, hu, st, es, eu_plants, hu_plants, man = (files.get(k) for k in ("europe", "countries", "engineer", "data", "storage", "eurostat-el", "plants-eu", "plants3", "manifest"))
    off = {"s": "off"}

    def missed(cell, src, rows, query):
        """Üres cella: ha a gyűjtő „missing” listáján nincs rajta, akkor nem a forrás nem közölt adatot, hanem a lekérdezés maradt ki."""
        empty = cell["s"] == "none" and not any(rows) and "missing" in src
        return {"s": "miss"} if empty and query not in src["missing"] else cell

    def price(c):
        if not eu:
            return off
        row = eu.get("zones", {}).get
        return join([missed(stream(eu.get("ts"), [row(z)], now, ahead=True), eu, [row(z)], "ár " + z) for z in zones_of(c)], "zone")

    def hourly(c, query, pick, ahead=False):
        """HU az engineer.json-ból, a többi a countries.json-ból. query: a lekérdezés neve a gyűjtő „missing” listáján."""
        src = en if c == "HU" else cn
        if not src:
            return off
        if c == "HU":
            return stream(src.get("hourly_ts"), pick(src), now, ahead)
        recs = [(z, pick(src.get("zones", {}).get(z, {}))) for z in whole_of(c, src.get("zones", {}))]
        return join([missed(stream(src.get("hourly_ts"), r, now, ahead), src, r, query + " " + z) for z, r in recs], "zone")

    def flow(c):
        if c == "HU":
            if not hu:
                return off
            net, whole = hu.get("net_import_mw") or [], hu.get("complete") or []
            return stream(hu.get("hourly_ts"), [[v if i < len(whole) and whole[i] else None for i, v in enumerate(net)]], now)
        if not cn:
            return off
        recs = [cn.get("zones", {}).get(z, {}) for z in whole_of(c, cn.get("zones", {}))]
        known = [r.get("net_borders") for r in recs]
        if any(known):
            have, total = sum(k[0] for k in known if k), sum(k[1] for k in known if k)
            if not have:
                return {"s": "none"}
            out = join([stream(cn.get("hourly_ts"), [r.get("net_import_mw")], now) for r in recs], "zone")
            out = {k: v for k, v in out.items() if k in ("s", "l", "p")}
            if have < total:                        # az ország mérlege csak minden határral együtt számolható
                out["s"] = "part"
            return dict(out, have=have, all=total, unit="border")
        pairs = [f for f in (eu or {}).get("flows", []) if (f["a"] in (c, *zones_of(c))) != (f["b"] in (c, *zones_of(c))) and any(v is not None for v in f["mw"])]
        return {"s": "part", "have": len(pairs), "unit": "border"} if pairs else {"s": "none"}

    def storage(c):
        if c not in PUMPED:
            return {"s": "na"}
        if not st:
            return off
        have = st.get("zones", {})
        cells = []
        for z in whole_of(c, set(have) | set(st.get("no_data", [])) | set(st.get("failed", []))):
            r = have.get(z, {})
            cell = stream(st.get("hourly_ts"), [r.get("gen"), r.get("pump")], now)
            sides = sum(1 for k in ("gen", "pump") if any(v is not None for v in r.get(k) or []))
            if sides == 1 and cell["s"] == "ok":
                cell["s"] = "part"
            cells.append(cell)
        return join(cells, "zone")

    def hist(c):
        if not man:
            return off
        zones = man.get("zones", {})
        cats = [zones.get(z, {}).get("cats", {}) for z in ([c] if c in zones else zones_of(c))]
        have = [k for k in HIST if all(z.get(k, {}).get("years") for z in cats)]
        if not have:                                # sok zónáról csak az összes termelés és a nap–szél rész van meg, napi bontásban (a forgó tömeg becsléséhez)
            first = [min(z["inv_gen"]["cov"]) for z in cats if z.get("inv_gen", {}).get("cov")]
            return {"s": "part", "l": max(first), "unit": "inv"} if first and len(first) == len(cats) else {"s": "none"}
        latest = min(max(z[k]["years"][-1] for k in have) for z in cats)
        out = {"s": "part" if len(have) < len(HIST) else "ok" if latest >= now.year - 1 else "old", "l": str(min(z[k]["years"][0] for z in cats for k in have))}
        return dict(out, have=len(have), all=len(HIST), unit="series") if len(have) < len(HIST) else out

    def stat(c):
        if not es:
            return off
        sets = es.get("sets", {})
        gen, cap = (sets.get(k, {}) for k in ("gen", "cap"))
        last = lambda b: max((p for r in b.get("data", {}).get(c, {}).values() for p, v in zip(b["periods"], r) if v is not None), default=None)  # noqa: E731
        month, year = last(gen), last(cap)
        if not month and not year:
            return {"s": "none"}
        if not month or not year:
            return {"s": "part", "l": month or year, "have": 1, "all": 2, "unit": "series"}
        age = (now.year - int(month[:4])) * 12 + now.month - int(month[5:7])
        return {"s": "ok" if age <= LATE_MONTHS else "old", "l": month}

    def plants(c):
        src = hu_plants if c == "HU" else eu_plants
        if not src:
            return off
        n = len(src["plants"]) if c == "HU" else sum(1 for p in src["plants"] if p["c"] == c)
        return {"s": "ok", "n": n} if n else {"s": "none"}

    make = {"price": price, "load": lambda c: hourly(c, "fogyasztás", lambda r: [(r.get("load") or {}).get("actual")]),
            "gen": lambda c: hourly(c, "termelés", lambda r: list((r.get("generation") or {}).values())), "flow": flow,
            "fc": lambda c: hourly(c, "nap/szél előrejelzés", lambda r: list((r.get("solar_wind_forecast") or {}).values()), ahead=True),
            "storage": storage, "hist": hist, "stat": stat, "plants": plants}
    return {"schema": 1, "generated_utc": now.strftime("%Y-%m-%dT%H:%M:%SZ"), "demo": any((f or {}).get("demo") for f in (eu, cn, en)),
            "window_h": WINDOW_H, "late_h": LATE_H,
            "kinds": [dict(id=i, hu=h, en=e, source=s) for i, h, e, s in KINDS],
            "countries": [{"c": c, "hu": row[0], "en": row[1], "eu": c in EU27, "d": {k[0]: make[k[0]](c) for k in KINDS}} for c, row in COUNTRIES.items()]}


def load(folder, prefix):
    """A hiányzó vagy olvashatatlan fájl None: az adatfajta ilyenkor „még nem gyűjtjük” állapotú."""
    names = {k: prefix + k + ".json" for k in ("europe", "countries", "engineer", "data", "storage", "eurostat-el")}
    names.update({"plants-eu": "plants-eu.json", "plants3": "plants3.json", "manifest": prefix + "hist/manifest.json"})
    out = {}
    for key, name in names.items():
        try:
            with open(os.path.join(folder, name), encoding="utf-8") as fh:
                out[key] = json.load(fh)
        except (OSError, ValueError):
            out[key] = None
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--dir", default=".")
    ap.add_argument("--out", default="coverage.json")
    ap.add_argument("--prefix", default="", help="a fájlnevek előtagja (demo-); ilyenkor a „most” a demó időpontja")
    args = ap.parse_args(argv)
    files = load(args.dir, args.prefix)
    if not files["countries"] and not files["europe"]:
        sys.exit("Nincs se countries.json, se europe.json; a coverage.json nem íródik felül.")
    now = when(files["countries"]["generated_utc"]) if args.prefix else dt.datetime.now(UTC)
    out = cover(files, now)
    with open(args.out, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
    for k in KINDS:
        states = [c["d"][k[0]]["s"] for c in out["countries"]]
        print("%-26s" % k[1], ", ".join("%s %d" % (s, states.count(s)) for s in ("ok", "part", "old", "none", "miss", "off", "na") if s in states))
    return 0


if __name__ == "__main__":
    sys.exit(main())
