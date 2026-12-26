#!/usr/bin/env python3
"""Európai villamosenergia-statisztika az Eurostatból országonként. Kimenet: eurostat-el.json.

Havi nettó termelés, éves beépített teljesítmény, megújuló arány, importfüggőség és fogyasztói árak. Kulcs nem kell. A forrás
megjelölésével használható. Az EU-n, az EFTA-n és a hivatalos tagjelölteken kívüli országok adata csak nem kereskedelmi célra: ezeket a
fájl `noncommercial` listája nevezi meg (https://ec.europa.eu/eurostat/help/copyright-notice, ellenőrizve 2026-12-26).

- A hiányzó érték null marad, soha nem 0; részösszeg nincs: ha egy tag hiányzik, az összeg is hiányzik.
- A mértékegységet és a kódok jelentését minden futás a válasz saját címkéiből ellenőrzi. Ha egy kód mást jelent, mint amit
  várunk, az a sor kimarad, és a `notes` leírja; hibás mértékegységnél az egész készlet kimarad.
- Az Eurostat országkódja két helyen eltér a többi adatunkétól: Görögország `EL` (nálunk GR), Egyesült Királyság `UK` (GB).
- Ha egy készlet most nem jön meg, a tárolt példánya marad, `held` jelöléssel.

    python eurostat_el.py --out eurostat-el.json    # lekérés és mentés
    python eurostat_el.py --dry-run                 # csak kiírja, mit kapott
    python eurostat_el.py --codes                   # készletenként a válasz dimenziói és kódjai (a kódlista ellenőrzéséhez)
"""
import argparse
import datetime as dt
import json
import re
import sys

from eurostat_gas import fetch

API = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/"
VIEW = "https://ec.europa.eu/eurostat/databrowser/view/%s/default/table"

EU27 = ("AT", "BE", "BG", "CY", "CZ", "DE", "DK", "EE", "ES", "FI", "FR", "GR", "HR", "HU", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PL",
        "PT", "RO", "SE", "SI", "SK")
EFTA = ("CH", "IS", "LI", "NO")
CANDIDATE = ("AL", "BA", "GE", "MD", "ME", "MK", "RS", "TR", "UA")
OTHER = ("GB", "XK")
KNOWN = set(EU27 + EFTA + CANDIDATE + OTHER)
GEO = {"EL": "GR", "UK": "GB", "EU27_2020": "EU27"}       # Eurostat-kód -> a mi kódunk; a többi azonos
AGGREGATE = re.compile(r"^(EU|EA|EEA)\d*(_\d{4})?$")          # országcsoportok; csak az EU27_2020 kell belőlük

# Az energiaforrás kódja (SIEC) -> (a mi nevünk, amit a kód angol címkéjének tartalmaznia kell).
SIEC = {
    "TOTAL": ("total", r"^total"),
    "N9000": ("nuclear", r"nuclear"),
    "RA100": ("hydro", r"^hydro"),
    "RA130": ("pumped", r"pumped"),                          # a hydro része, nem adódik hozzá
    "RA200": ("geothermal", r"^geothermal"),
    "RA300": ("wind", r"^wind(?!.*shore)"),
    "RA310": ("wind_onshore", r"on ?-?shore"),
    "RA320": ("wind_offshore", r"off ?-?shore"),
    "RA410": ("solar_thermal", r"solar thermal"),
    "RA420": ("solar_pv", r"photovoltaic$"),
    "CF": ("combustible", r"^combustible fuels$"),
    "C0000": ("coal", r"^coal"),
    "G3000": ("gas", r"^natural gas"),
    "X9900": ("other", r"^other"),
}
# A havi termelésnél és az éves kapacitásnál más-más kód szerepel ugyanarra.
SIEC_GEN = dict(SIEC, **{"RA400": ("solar", r"^solar$"), "O4000XBIO": ("oil", r"^oil"), "RA500_5160": ("other_ren", r"^other renewable"),
                         "CF_R": ("combustible_ren", r"combustible.*renewable"), "CF_NR_OTH": ("combustible_other", r"combustible.*non-renewable")})
SIEC_CAP = dict(SIEC, **{"O4000": ("oil", r"^oil"), "RA500": ("other_ren", r"^tide"), "R5000_W6000": ("biofuels_waste", r"^biofuels and waste")})
SUMS = {"cap": {"solar": ("solar_pv", "solar_thermal")}}      # a kapacitásnál nincs közölt napenergia-összeg: a két közölt tagból, ha mindkettő megvan
PARTS = ("combustible", "nuclear", "hydro", "geothermal", "wind", "solar", "other_ren", "other")   # ezek összege a teljes

# unit: a várt egység kódja; one: rögzített dimenziók; keys: a kért sorok kódja -> (név, címkeminta)
SETS = {
    "gen": dict(id="nrg_cb_pem", freq="M", since="2016-01", unit="GWH", dim="siec", keys=SIEC_GEN, digits=1),
    "cap": dict(id="nrg_inf_epc", freq="A", since="2010", unit="MW", dim="siec", keys=SIEC_CAP, digits=1, one={"plant_tec": "CAP_NET_ELC", "operator": "TOTAL"}),
    "ren": dict(id="nrg_ind_ren", freq="A", since="2010", unit="PC", dim="nrg_bal", digits=1,
                keys={"REN": ("all", r"overall"), "REN_ELC": ("electricity", r"electricity"), "REN_HEAT_CL": ("heat", r"heating and cooling$"),
                      "REN_TRA": ("transport", r"transport")}),
    "dep": dict(id="nrg_ind_id", freq="A", since="2010", unit="PC", dim="siec", digits=1,
                keys={"TOTAL": ("total", r"^total"), "G3000": ("gas", r"^natural gas"), "O4000XBIO": ("oil", r"^oil and petroleum"), "C0000X0350-0370": ("coal", r"solid fossil")}),
    "price_home": dict(id="nrg_pc_204", freq="S", since="2015-S1", unit="KWH", dim="tax", digits=4,
                       one={"currency": "EUR", "nrg_cons": "KWH2500-4999", "siec": "E7000"},
                       keys={"I_TAX": ("all_taxes", r"all taxes.*included"), "X_TAX": ("no_taxes", r"excluding taxes")}),
    "price_firm": dict(id="nrg_pc_205", freq="S", since="2015-S1", unit="KWH", dim="tax", digits=4,
                       one={"currency": "EUR", "nrg_cons": "MWH500-1999", "siec": "E7000"},
                       keys={"X_VAT": ("no_vat", r"excluding vat"), "X_TAX": ("no_taxes", r"excluding taxes")}),
}
UNITS = {"gen": "GWh", "cap": "MW", "ren": "%", "dep": "%", "price_home": "EUR/kWh", "price_firm": "EUR/kWh"}


def url(spec):
    """Csak az egységre és a rögzített dimenziókra szűr; a sorokat a válaszból választjuk ki, így a hiányzó kód látszik."""
    fixed = dict(spec.get("one", {}), unit=spec["unit"])
    return API + spec["id"] + "?format=JSON&lang=en&sinceTimePeriod=" + spec["since"] + "".join("&%s=%s" % kv for kv in sorted(fixed.items()))


def country(code):
    """Eurostat-kód -> a mi országkódunk; országcsoportra None, ismeretlen kódra KeyError."""
    out = GEO.get(code, code)
    if out in KNOWN or out == "EU27":
        return out
    if AGGREGATE.match(code):
        return None
    raise KeyError(code)


def parse(doc, spec):
    """JSON-stat 2.0 -> (periódusok, {ország: {sor: [érték vagy null]}}, {ország: {sor: {periódus: jel}}}, figyelmeztetések)."""
    ids, size, dims = doc["id"], doc["size"], doc["dimension"]
    index = {d: dims[d]["category"]["index"] for d in ids}
    index = {d: ({c: i for i, c in enumerate(v)} if isinstance(v, list) else v) for d, v in index.items()}
    label = {d: dims[d]["category"].get("label", {}) for d in ids}
    stride, step = {}, 1
    for d, n in reversed(list(zip(ids, size))):
        stride[d], step = step, step * n
    notes, base = [], 0
    for d, want in dict(spec.get("one", {}), unit=spec["unit"], freq=spec["freq"]).items():
        if d not in index:
            raise ValueError("%s: hiányzik a(z) %s dimenzió" % (spec["id"], d))
        if want not in index[d]:
            raise ValueError("%s: a várt %s=%s nincs a válaszban (%s)" % (spec["id"], d, want, ", ".join(sorted(index[d])[:8])))
        base += index[d][want] * stride[d]
    used = set(spec.get("one", {})) | {"unit", "freq", "geo", "time", spec["dim"]}
    for d, n in zip(ids, size):
        if d not in used and n != 1:
            raise ValueError("%s: váratlan dimenzió: %s=%d" % (spec["id"], d, n))
    rows = {}
    for code, (key, pattern) in spec["keys"].items():
        if code not in index[spec["dim"]]:
            notes.append("%s: nincs %s kód a válaszban (%s)" % (spec["id"], code, key))
        elif not re.search(pattern, label[spec["dim"]].get(code, ""), re.I):
            notes.append("%s: a %s kód címkéje „%s”, nem az, amit várunk (%s); a sor kimarad" % (spec["id"], code, label[spec["dim"]].get(code, ""), key))
        else:
            rows[key] = index[spec["dim"]][code] * stride[spec["dim"]]
    values, status = doc.get("value", {}), doc.get("status", {})
    if isinstance(values, list):
        values = {str(i): v for i, v in enumerate(values) if v is not None}
    periods = sorted(index["time"])
    data, flags = {}, {}
    for code, gi in index["geo"].items():
        try:
            place = country(code)
        except KeyError:
            notes.append("%s: ismeretlen országkód: %s" % (spec["id"], code))
            continue
        if place is None:
            continue
        for key, offset in rows.items():
            series, marks = [], {}
            for p in periods:
                at = base + offset + gi * stride["geo"] + index["time"][p] * stride["time"]
                v = values.get(str(at))
                series.append(None if v is None else round(v, spec["digits"]))
                mark = "".join(sorted({c for c in status.get(str(at)) or "" if c in "pes"}))
                if mark and series[-1] is not None:
                    marks[p] = mark
            if any(v is not None for v in series):
                data.setdefault(place, {})[key] = series
                if marks:
                    flags.setdefault(place, {})[key] = marks
    return periods, data, flags, notes


# Mi minek a része. A kapacitásnál a tüzelőanyag kimarad: ott a vegyes tüzelésű erőművek külön kódokon vannak, így a csupa 0 bontás igaz is lehet.
INSIDE = {"gen": {"wind": ("wind_onshore", "wind_offshore"), "solar": ("solar_pv", "solar_thermal"),
                  "combustible": ("coal", "gas", "oil", "combustible_ren", "combustible_other")},
          "cap": {"wind": ("wind_onshore", "wind_offshore")}}


def drop_false_zeros(name, data):
    """Néhány ország a részletes bontás helyére 0-t ír, miközben az egész nem 0 (pl. Ukrajna 2022-ben). Ez hiány, nem mért nulla: null lesz belőle."""
    count = 0
    for rows in data.values():
        for whole, members in INSIDE.get(name, {}).items():
            here = [m for m in members if m in rows]
            for i, v in enumerate(rows.get(whole, [])):
                if v and v > 1 and here and all(rows[m][i] in (0, None) for m in here) and any(rows[m][i] == 0 for m in here):
                    for m in here:
                        count += rows[m][i] is not None
                        rows[m][i] = None
        for key in [k for k, v in rows.items() if all(x is None for x in v)]:
            del rows[key]
    return count


def add_sums(name, periods, data):
    """Származtatott sorok (SUMS): csak abban az időszakban van érték, amelyikben minden tag megvan."""
    for key, members in SUMS.get(name, {}).items():
        for rows in data.values():
            if all(m in rows for m in members):
                rows[key] = [None if any(rows[m][i] is None for m in members) else round(sum(rows[m][i] for m in members), 1) for i in range(len(periods))]


def check_sum(name, periods, data):
    """A részek és a közölt összes eltérése 2 % fölött: csak jelzés, az adatot nem módosítja."""
    out = []
    for place, rows in sorted(data.items()):
        if "total" not in rows:
            continue
        worst = None
        for i, p in enumerate(periods):
            parts = [rows[k][i] for k in PARTS if k in rows]
            total = rows["total"][i]
            if total and parts and all(v is not None for v in parts):
                gap = (sum(parts) - total) / total
                if abs(gap) > 0.02 and (worst is None or abs(gap) > abs(worst[1])):
                    worst = (p, gap)
        if worst:
            out.append("%s, %s: a részek összege %+.1f %%-kal tér el a közölt összestől (%s)" % (name, place, 100 * worst[1], worst[0]))
    return out


def block(name, doc):
    spec = SETS[name]
    periods, data, flags, notes = parse(doc, spec)
    if not data:
        raise ValueError("%s: nincs egyetlen érték sem" % spec["id"])
    if "TOTAL" in spec["keys"] and name in ("gen", "cap"):
        for place in [c for c, rows in data.items() if "total" not in rows]:      # pl. Svájc: egyetlen melléksor, összes nélkül
            del data[place]
            notes.append("%s, %s: a közölt sorok között nincs összes; az ország kimarad" % (spec["id"], place))
    lost = drop_false_zeros(name, data)
    if lost:
        notes.append("%s: %d nulla helyett hiány: a részletes bontás csupa 0, az egész viszont nem az" % (spec["id"], lost))
    add_sums(name, periods, data)
    if name in ("gen", "cap"):
        notes += check_sum(spec["id"], periods, data)
    return {"dataset": spec["id"], "link": VIEW % spec["id"], "unit": UNITS[name], "updated": doc.get("updated"),
            "periods": periods, "data": data, "flags": flags, "notes": notes}


def build(fetcher, old=None, now=None):
    now = now or dt.datetime.now(dt.timezone.utc)
    old_sets, sets, errors = (old or {}).get("sets", {}), {}, []
    for name, spec in SETS.items():
        try:
            sets[name] = block(name, fetcher(url(spec)))
        except Exception as err:  # noqa: BLE001
            errors.append("%s: %s" % (spec["id"], str(err) if isinstance(err, ValueError) else type(err).__name__))
            if name in old_sets:
                sets[name] = dict(old_sets[name], held=True)
    return {"schema": 1, "source": "Eurostat", "retrieved_utc": now.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "flag_names": {"p": "előzetes", "e": "becsült", "s": "Eurostat-becslés"},
            "eu27": list(EU27), "noncommercial": list(OTHER), "sets": sets, "errors": errors}


def show_codes(fetcher):
    for name, spec in SETS.items():
        print("== %s (%s)" % (spec["id"], name))
        try:
            doc = fetcher(url(spec))
        except Exception as err:  # noqa: BLE001
            print("  nem elérhető:", type(err).__name__)
            continue
        for d, n in zip(doc["id"], doc["size"]):
            cat = doc["dimension"][d]["category"]
            names = list(cat["index"])
            print("  %s (%d):" % (d, n), "; ".join("%s = %s" % (c, cat.get("label", {}).get(c, "")) for c in names) if d not in ("geo", "time") else " ".join(names[:3] + ["…"] + names[-3:]))


def main(argv=None, fetcher=fetch):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", default="eurostat-el.json")
    ap.add_argument("--dry-run", action="store_true", help="nem ír fájlt")
    ap.add_argument("--codes", action="store_true", help="a válaszok kódlistája; nem ír fájlt")
    args = ap.parse_args(argv)
    if args.codes:
        show_codes(fetcher)
        return 0
    try:
        with open(args.out, encoding="utf-8") as fh:
            old = json.load(fh)
    except (OSError, ValueError):
        old = None
    out = build(fetcher, old)
    fresh = [n for n, b in out["sets"].items() if not b.get("held")]
    for name, b in out["sets"].items():
        print("Eurostat %s: %d ország, %s – %s%s" % (b["dataset"], len(b["data"]), b["periods"][0], b["periods"][-1], " (tárolt példány)" if b.get("held") else ""))
        for note in b["notes"][:20]:
            print("  -", note)
    for err in out["errors"]:
        print("Hiba –", err)
    if not fresh:
        sys.exit("Az Eurostat egyetlen készlete sem jött meg; a %s nem íródik felül." % args.out)
    if not args.dry_run:
        with open(args.out, "w", encoding="utf-8") as fh:
            json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
