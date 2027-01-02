"""Az ENTSOG-kapacitástábla beolvasójának tesztje (scripts/import_entsog_capacity.py).

1. Kis, itt előállított munkafüzet a hivatalos tábla felépítésével, kitalált pontokkal: ezen minden olvasási szabály ellenőrizhető.
2. Regresszió a hivatalos fájlon, ha helyben megvan (app/local/entsog-syscap-2026.xlsx vagy ENTSOG_XLSX). A fájl és az értékei a forrás
   feltételei miatt nem kerülhetnek a nyilvános tárba, ezért a várt értékeknek itt csak az ujjlenyomata áll."""
import hashlib
import json
import os
import sys
import tempfile
import zipfile
from xml.sax.saxutils import escape

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import import_entsog_capacity as E  # noqa: E402

bad = count = 0


def ok(cond, what):
    global bad, count
    count += 1
    if not cond:
        bad += 1
        print("HIBA", what)


# ---------------------------------------------------------------- 1. kitalált munkafüzet
def book(path, rows, merges):
    """rows: {sor: {oszlopbetű: érték}}; ("=képlet", eredmény) párral képletes cella."""
    def cell(ref, v):
        if isinstance(v, tuple):
            return '<c r="%s"><f>%s</f><v>%s</v></c>' % (ref, v[0][1:], v[1])
        if isinstance(v, (int, float)):
            return '<c r="%s"><v>%s</v></c>' % (ref, v)
        return '<c r="%s" t="inlineStr"><is><t xml:space="preserve">%s</t></is></c>' % (ref, escape(v))
    ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'
    data = "".join('<row r="%d">%s</row>' % (r, "".join(cell(c + str(r), v) for c, v in sorted(x.items()))) for r, x in sorted(rows.items()))
    with zipfile.ZipFile(path, "w") as z:
        z.writestr("xl/workbook.xml", '<workbook %s xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Capacities" sheetId="1" r:id="rId1"/></sheets></workbook>' % ns)
        z.writestr("xl/_rels/workbook.xml.rels", '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="x" Target="worksheets/sheet1.xml"/></Relationships>')
        z.writestr("xl/worksheets/sheet1.xml", "<worksheet %s><sheetData>%s</sheetData><mergeCells>%s</mergeCells></worksheet>" % (ns, data, "".join('<mergeCell ref="%s"/>' % m for m in merges)))


def line(num, v, name, cap, a, b):
    d = {"I": a[0], "J": a[1], "K": a[2], "L": b[0], "M": b[1], "N": b[2]}
    d = {k: x for k, x in d.items() if x}
    if num is not None:
        d["B"] = num
    if v:
        d["C"] = v
    if name:
        d["D"] = name
    if cap is not None:
        d["H"] = cap
    return d


A, A2, B, X = ("Teszt A", "XA", "Zóna A"), ("Teszt A2", "XA", "Zóna A"), ("Teszt B", "XB", "Zóna B"), ("Teszt X", "UK", "Zóna X")
ROWS = {
    12: {"B": "Number", "D": "Point", "H": "Technical physical capacity (GWh/d)"},
    15: {"B": "Cross-border IP within EU and with non-EU"},
    16: line(1, "", "Kétirányú pont\n", 10.5, A, B), 17: line(None, "", None, 20, B, A),
    19: line(2, "V", "Virtuális pont\nEz a pont egyesíti ezeket: 'Északfok' és más", 30, A, B), 20: line(None, "", None, None, B, A),
    22: line(3, "", "Közös kapacitás", 40, A, B), 23: line(None, "", None, None, A2, B),
    25: line(4, "", "Ellentmondó pont", 50, A, B), 26: line(None, "", None, 45, A2, B), 27: line(None, "", None, 60, B, A),
    29: line(5, "", "Egyik pont", 0, A, B), 30: line(None, "", "Másik pont / Túloldal", 7, B, A),
    32: line(6, "", "Északfok (XA) / Délfok (XB)", 99, A, B),
    33: {"B": "Intra-Balancing Zone Point"}, 34: line(150, "", "Belső pont", 5, A, A2), 35: line(None, "", None, 6, A2, A),
    36: {"B": "Import Cross-border IP with non-EU"}, 37: line(200, "", "Import\nEntries are limited by a cluster capacity of 1.234,5 GWh/d.", 8, X, B),
    38: {"B": "LNG Entry point"}, 39: line(300, "", "Első terminál", 70, ("LNG A", None, None), A), 41: line(("=B39+1", 301), "", "Második terminál", 80, ("LNG B", None, None), A), 42: line(None, "", None, None, ("LNG C", None, None), (None, None, None)),
}
with tempfile.TemporaryDirectory() as tmp:
    f = os.path.join(tmp, "t.xlsx")
    book(f, ROWS, ["B16:B17", "D16:G17", "H22:H23", "H41:H42", "L41:L42", "M41:M42", "N41:N42", "B41:B42", "D5:E6"])
    rows = {r["row"]: r for r in E.read(f)}
    pts = {p["id"]: p for p in E.points(list(rows.values()))}
    text, sums = E.report(list(rows.values()), list(pts.values()), "x")

ok(sums["values"] == 15 and sums["sections"] == {"cross": 10, "intra": 2, "import": 1, "lng": 2}, "a számértékek szakaszonként: %s" % sums)
ok([(d["from"], d["to"], d["capacity"]) for d in pts["1"]["directions"]] == [("XA", "XB", 10.5), ("XB", "XA", 20.0)], "kétirányú pont: a két irány külön marad")
ok(rows[17]["number"] == 1 and rows[17]["point"] == "Kétirányú pont", "az összevont sorszám és név a következő sorra is érvényes")
ok(pts["2"]["virtual"] and not pts["1"]["virtual"], "a virtuális pont jelölve van")
ok(rows[20]["capacity"] is None and rows[20]["shares_row"] is None and pts["2"]["directions"][1]["capacity"] is None, "az üres kapacitás null, nem az előző sor és nem az ellenirány értéke")
ok(sums["empty"] == [20] and "20. sor" in text, "az üres irány a jelentésben szerepel: %s" % sums["empty"])
ok(rows[23]["capacity"] is None and rows[23]["shares_row"] == 22 and pts["3"]["directions"][0]["capacity"] == 40 and pts["3"]["directions"][0]["shared"] and len(pts["3"]["directions"][0]["operators"]) == 2, "az összevont kapacitás közös, egyszer számít, mindkét üzemeltetőpár megmarad")
d = pts["4"]["directions"]
ok(d[0]["capacity"] == 45 and d[0]["lesser_rule"] and [x["capacity"] for x in d[0]["published"]] == [50, 45] and d[1]["capacity"] == 60 and not d[1]["lesser_rule"], "kisebb érték szabálya csak azonos irányon, az eredeti értékek megmaradnak")
ok(pts["5.1"]["name"] == "Egyik pont" and pts["5.2"]["name"] == "Másik pont / Túloldal" and "5" not in pts, "azonos sorszám, eltérő név: két pont")
ok(pts["5.1"]["directions"][0]["capacity"] == 0 and rows[29]["capacity"] == 0, "a közölt nulla nulla marad, nem hiányzó")
ok(len(pts["150"]["directions"]) == 2, "zónán belüli pont: az üzemeltetők különböztetik meg a két irányt")
ok(pts["200"]["directions"][0]["from"] == "GB" and rows[37]["from_cc"] == "UK", "az országkód egységes, a nyers sorban az eredeti marad")
ok(pts["200"]["cluster_limit"] == 1234.5, "közös felső határ a megjegyzésből: %s" % pts["200"]["cluster_limit"])
ok(pts["301"]["directions"][0]["capacity"] == 80 and rows[41]["number"] == 301, "képlettel írt sorszám: a tárolt eredmény")
ok(rows[42]["from_operator"] == "LNG C" and rows[42]["to_cc"] == "XA" and len(pts["301"]["directions"]) == 1 and len(pts["301"]["directions"][0]["operators"]) == 2, "összevont fogadó oldal több betápláló üzemeltetővel")
ok(pts["2"]["covers"] == ["6"], "a virtuális pont megjegyzésében megnevezett fizikai pont: %s" % pts["2"]["covers"])
s = E.border(list(pts.values()), "XA", "XB")
ok(s == {"physical": 95.5, "virtual": 30.0, "total": 125.5, "points": 5}, "a határ összege kihagyja a virtuális pontban már benne lévő fizikait: %s" % s)
ok(E.border(list(pts.values()), "XB", "XC")["total"] is None, "ahol nincs adat, az összeg null, nem nulla")

# ---------------------------------------------------------------- 2. a hivatalos fájl, ha megvan
REAL = os.environ.get("ENTSOG_XLSX") or os.path.join(ROOT, "local", "entsog-syscap-2026.xlsx")
h = lambda *v: hashlib.sha256("|".join(map(str, v)).encode()).hexdigest()[:16]  # noqa: E731
# (pont, honnan, hová, sor) -> az érték ujjlenyomata: a tulajdonos által az eredeti fájlból ellenőrzött magyar kapacitások
HUNGARY = {("47", "AT", "HU", 190): "49f3a1fa36b3b026", ("50", "HU", "SK", 200): "f870a06c427b05a1", ("50", "SK", "HU", 201): "286f2f72a2f121ed", ("57", "HR", "HU", 220): "3022472610f987b1", ("57", "HU", "HR", 221): "ff366c83def716eb", ("58.1", "HU", "RS", 223): "dcbed6cf51bdd964",
           ("58.2", "RS", "HU", 224): "d32a86ced721e996", ("59", "HU", "RO", 226): "993afe1e844464ba", ("59", "RO", "HU", 227): "971f2560249f46b3", ("82", "UA", "HU", 266): "6d1a18d807b1ed7f", ("82", "HU", "UA", 267): "f28beeb6096b11ac"}
if os.path.exists(REAL):
    with open(REAL, "rb") as f:
        ok(hashlib.sha256(f.read()).hexdigest() == E.SHA256, "a hivatalos fájl ujjlenyomata")
    rows = E.read(REAL)
    pts = {p["id"]: p for p in E.points(rows)}
    text, sums = E.report(rows, list(pts.values()), E.SHA256)
    ok(sums["values"] == 192 and sums["sections"] == {"cross": 140, "intra": 4, "import": 17, "lng": 31}, "192 számérték szakaszonként: %s" % sums)
    ok(sums["empty"] == [267], "egyetlen megadott irány kapacitás nélkül: %s" % sums["empty"])
    ok(len({r["row"] for r in rows if r["capacity"] is not None}) == 192, "minden érték egy sorhoz tartozik")
    got = {}
    for p in pts.values():
        for d in p["directions"]:
            if p["section"] != "lng" and "HU" in (d["from"], d["to"]):
                got[(p["id"], d["from"], d["to"], d["rows"][0])] = d["capacity"]
    ok(set(got) == set(HUNGARY), "a magyar irányok listája: %s" % sorted(set(got) ^ set(HUNGARY)))
    for k, want in HUNGARY.items():
        ok(h(*k, got.get(k)) == want, "%s %s → %s (%d. sor): %s" % (k + (got.get(k),)))
    ok(pts["82"]["virtual"] and not any(pts[i]["virtual"] for i in ("47", "50", "57", "58.1", "58.2", "59")), "VIP Bereg virtuális, a többi magyar pont fizikai")
    gate = [d for p in ("336", "351") for d in pts[p]["directions"]]
    ok(len(gate) == 2 and all(d["shared"] and len(d["operators"]) == 2 for d in gate), "375–376. és 380–381. sor: közös LNG-kapacitás, egyszer számítva")
    ok(pts["203.2"]["merged_into"] == "203.1" and pts["203.1"]["cluster_limit"] and pts["212"]["cluster_limit"] == pts["213"]["cluster_limit"], "beolvadt pont és közös felső határ")
    tried = "a hivatalos fájlon is"
else:
    tried = "a hivatalos fájl nincs helyben, a regresszió kimaradt"
with open(os.path.join(ROOT, "..", ".gitignore"), encoding="utf-8") as f:
    ok("/app/local/" in f.read(), "az app/local/ könyvtár nem kerülhet a tárba")
print("ENTSOG-kapacitás: %d ellenőrzés, %d hiba (%s)" % (count, bad, tried))
sys.exit(1 if bad else 0)
