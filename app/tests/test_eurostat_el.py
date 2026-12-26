"""eurostat_el.py: hálózat nélkül, kitalált (nem valós) JSON-stat mintával.
Futtatás: python -I tests/test_eurostat_el.py"""
import contextlib
import datetime as dt
import io
import json
import os
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import eurostat_el as E  # noqa: E402

FAILS = []


def check(cond, msg):
    print(("  ok   " if cond else "  HIBA ") + msg)
    if not cond:
        FAILS.append(msg)


LAB = {"TOTAL": "Total", "N9000": "Nuclear fuels and other fuels n.e.c.", "RA100": "Hydro", "RA300": "Wind", "CF": "Combustible fuels",
       "I_TAX": "All taxes and levies included", "X_TAX": "Excluding taxes and levies"}


def doc(dims, table, labels=LAB, status=None):
    """dims: [(név, [kódok])]; table: {kódok sorban: érték}; a hiányzó kulcs hiányzó érték."""
    size, values, stat = [len(c) for _, c in dims], {}, {}
    for key, v in list(table.items()) + [(k, None) for k in (status or {})]:
        pos = 0
        for (_, codes), n, c in zip(dims, size, key):
            pos = pos * n + codes.index(c)
        if v is not None:
            values[str(pos)] = v
        if status and key in status:
            stat[str(pos)] = status[key]
    return {"id": [d for d, _ in dims], "size": size, "updated": "2001-01-01T00:00:00+0100", "value": values, "status": stat,
            "dimension": {d: {"category": {"index": {c: i for i, c in enumerate(codes)}, "label": {c: labels.get(c, c) for c in codes}}} for d, codes in dims}}


def gen(unit="GWH", labels=LAB, geo=("EL", "UK", "HU", "EU27_2020", "EA20", "ZZ")):
    d = [("freq", ["M"]), ("siec", ["TOTAL", "N9000", "RA100", "RA300", "CF"]), ("unit", [unit]), ("geo", list(geo)), ("time", ["2000-01", "2000-02"])]
    t = {}
    for g in geo:
        for s, v in (("TOTAL", 100.04), ("N9000", 0), ("RA100", 30), ("RA300", 20), ("CF", 50)):
            t[("M", s, unit, g, "2000-01")] = v
    del t[("M", "N9000", unit, "UK", "2000-01")]                       # hiányzó nukleáris érték
    t[("M", "TOTAL", unit, "HU", "2000-02")] = 80                       # csak az összes van meg, a részek még nem
    return doc(d, t, labels, status={("M", "TOTAL", unit, "HU", "2000-02"): "p"})


SPEC = E.SETS["gen"]
periods, data, flags, notes = E.parse(gen(), SPEC)
check(periods == ["2000-01", "2000-02"], "periódusok sorrendben")
check("GR" in data and "EL" not in data, "Görögország: EL -> GR")
check("GB" in data and "UK" not in data, "Egyesült Királyság: UK -> GB")
check("EU27" in data and "EA20" not in data, "az EU-27 megmarad, a többi országcsoport kimarad")
check(any("ismeretlen országkód: ZZ" in n for n in notes) and "ZZ" not in data, "ismeretlen országkód: jelzés, nem adat")
check(data["GR"]["total"] == [100.0, None], "kerekítés; a hiányzó hónap null, nem 0")
check(data["HU"]["nuclear"] == [0, None], "a közölt 0 megmarad 0-nak, a hiány null")
check("nuclear" not in data["GB"], "végig hiányzó sor nem kerül a fájlba")
check(flags["HU"]["total"] == {"2000-02": "p"}, "az előzetes jelölés megmarad")
check(any("nincs G3000 kód" in n for n in notes), "a válaszban nem szereplő kódra jelzés")
check(E.check_sum("x", periods, data) == [], "egyező összegre nincs jelzés; hiányos hónapra nem ellenőriz")
bad = json.loads(json.dumps(data))
bad["GR"]["wind"][0] = 30
check(len(E.check_sum("x", periods, bad)) == 1, "eltérő összegre jelzés")

try:
    E.parse(gen(unit="TJ"), SPEC)
    check(False, "más mértékegységnél leáll")
except ValueError as err:
    check("unit=GWH" in str(err), "más mértékegységnél a készlet nem dolgozható fel")
_, d2, _, n2 = E.parse(gen(labels=dict(LAB, RA300="Geothermal")), SPEC)
check("wind" not in d2["HU"] and any("RA300" in n for n in n2), "ha a kód mást jelent, a sor kimarad, jelzéssel")

# ---- éves kapacitás: üzemeltetőtől független összes; a napenergia a két közölt tagból, részösszeg nélkül
C = [("freq", ["A"]), ("siec", ["TOTAL", "RA410", "RA420"]), ("plant_tec", ["CAP_NET_ELC", "CAP_GRS_ELC"]), ("operator", ["PRR_MAIN", "TOTAL"]), ("unit", ["MW"]),
     ("geo", ["EL", "HU"]), ("time", ["2000", "2001"])]
K = lambda s, g, t="2000", o="TOTAL": ("A", s, "CAP_NET_ELC", o, "MW", g, t)  # noqa: E731
CLAB = dict(LAB, RA410="Solar thermal", RA420="Solar photovoltaic")
cap = doc(C, {K("TOTAL", "EL"): 1025.5, K("TOTAL", "EL", o="PRR_MAIN"): 7, K("RA410", "EL"): 5, K("RA420", "EL"): 200, K("RA420", "EL", "2001"): 300, K("TOTAL", "HU"): 9, K("RA420", "HU"): 9}, CLAB)
c = E.block("cap", cap)["data"]
check(c["GR"]["total"] == [1025.5, None], "az összes üzemeltető értéke, nem egy csoporté")
check(c["GR"]["solar"] == [205, None] and "solar" not in c["HU"], "napenergia összesen: csak ha mindkét tag megvan")
try:
    E.parse(doc([d for d in C if d[0] != "operator"] + [("operator", ["X"])], {}), E.SETS["cap"])
    check(False, "hiányzó üzemeltetőcsoport")
except ValueError:
    check(True, "ha nincs összesített üzemeltető, leáll")
try:
    E.parse(doc([("freq", ["A"]), ("nrg_bal", ["REN"]), ("extra", ["a", "b"]), ("unit", ["PC"]), ("geo", ["HU"]), ("time", ["2000"])], {}), E.SETS["ren"])
    check(False, "váratlan dimenzió")
except ValueError as err:
    check("váratlan dimenzió" in str(err), "váratlan, többértékű dimenziónál leáll, nem választ találomra")

# ---- félévi árak
P = [("freq", ["S"]), ("siec", ["E7000"]), ("nrg_cons", ["KWH2500-4999"]), ("unit", ["KWH"]), ("tax", ["X_TAX", "X_VAT", "I_TAX"]), ("currency", ["EUR"]),
     ("geo", ["HU"]), ("time", ["2000-S1", "2000-S2"])]
p = E.block("price_home", doc(P, {("S", "E7000", "KWH2500-4999", "KWH", "I_TAX", "EUR", "HU", "2000-S1"): 0.12345}))
check(p["periods"] == ["2000-S1", "2000-S2"] and p["data"] == {"HU": {"all_taxes": [0.1235, None]}} and p["unit"] == "EUR/kWh", "félévi ár, négy tizedes, null")

T = [("freq", ["M"]), ("siec", ["TOTAL", "CF"]), ("unit", ["GWH"]), ("geo", ["HU", "CH"]), ("time", ["2000-01"])]
b3 = E.block("gen", doc(T, {("M", "TOTAL", "GWH", "HU", "2000-01"): 9, ("M", "CF", "GWH", "HU", "2000-01"): 9, ("M", "CF", "GWH", "CH", "2000-01"): 1}, LAB))
check(list(b3["data"]) == ["HU"] and any("CH: a közölt sorok" in n for n in b3["notes"]), "ország összes nélkül: kimarad, jelzéssel")

# ---- hamis nullák
z = {"UA": {"wind": [476.7, 0, 5], "wind_onshore": [0, 0, 5], "wind_offshore": [0, 0, 0]}, "AT": {"solar": [9, None], "solar_pv": [0, 0], "solar_thermal": [None, None]}}
check(E.drop_false_zeros("gen", z) == 3 and z["UA"]["wind_onshore"] == [None, 0, 5] and z["UA"]["wind_offshore"] == [None, 0, 0], "csupa 0 bontás nem 0 egész mellett: hiány; a valódi 0 marad")
check(z["AT"]["solar_pv"] == [None, 0] and "solar_thermal" not in z["AT"], "az egész hiányánál a közölt 0 marad; a végig üres sor kimarad")

check(E.drop_false_zeros("cap", {"AT": {"combustible": [9], "coal": [0]}}) == 0, "a kapacitásnál a tüzelőanyagok csupa 0 bontása maradhat (vegyes tüzelés)")

# ---- lekérés: szűrés, tárolt példány, üres válasz
for name, spec in E.SETS.items():
    u = E.url(spec)
    check("unit=" + spec["unit"] in u and "sinceTimePeriod=" in u and u.startswith(E.API + spec["id"] + "?"), "%s: a cím az egységre szűr" % name)


def only_gen(u):
    if "nrg_cb_pem" in u:
        return gen()
    raise OSError("nincs hálózat")


now = dt.datetime(2000, 4, 2, 3, 4, 5, tzinfo=dt.timezone.utc)
first = E.build(only_gen, now=now)
check(list(first["sets"]) == ["gen"] and len(first["errors"]) == 5, "a meg nem érkezett készlet hiányként szerepel, a többi elkészül")
check(first["retrieved_utc"] == "2000-04-02T03:04:05Z" and "HU" in first["eu27"] and first["noncommercial"] == ["GB", "XK"], "idő, EU-27 lista, felhasználási korlát")


def fail(_u):
    raise OSError("nincs hálózat")


second = E.build(fail, old=first)
check(second["sets"]["gen"]["held"] is True and second["sets"]["gen"]["data"] == first["sets"]["gen"]["data"], "kieséskor a tárolt példány marad, jelölve")
with tempfile.TemporaryDirectory() as tmp:
    path = os.path.join(tmp, "e.json")
    with contextlib.redirect_stdout(io.StringIO()):
        E.main(["--out", path], fetcher=only_gen)
    before = open(path, encoding="utf-8").read()
    check(json.loads(before)["sets"]["gen"]["data"]["GR"]["hydro"] == [30, None], "a fájl elkészül")
    try:
        with contextlib.redirect_stdout(io.StringIO()):
            E.main(["--out", path], fetcher=fail)
        check(False, "teljes kiesésnél leáll")
    except SystemExit:
        check(open(path, encoding="utf-8").read() == before, "teljes kiesésnél a jó fájl nem íródik felül")

print("\nHIBÁS: %d" % len(FAILS) if FAILS else "\nMINDEN OK")
sys.exit(1 if FAILS else 0)
