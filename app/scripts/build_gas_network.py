#!/usr/bin/env python3
"""assets/gfgasnet.js: Európa földgáz-szállítóvezetékei és határátlépéseik az OpenStreetMapből, a gfeumap.js vetületében.

Használat (app/ könyvtárból; shapely kell hozzá):
    python scripts/build_gas_network.py <pipes_NN.jsonl könyvtár> <könyvtár az ne_10m_admin_0_countries.geojson fájllal>

Vezeték: minden elem az OpenStreetMap vonala; az egyszerűsítés legfeljebb 0,4 km-rel tér el tőle. Az elosztó-, gyűjtő- és telephelyi vezetékek kimaradnak;
a besorolatlan vonal akkor marad, ha szállítórendszer-üzemeltetőé, legalább 300 mm átmérőjű, vagy egy legalább 40 km hosszú, összefüggő vonal része.
Határátlépés: ahol egy megtartott vezeték két ország közös határát (Natural Earth 1:10 millió) metszi; a 9 km-en belüli metszések egy pont.
A NAMES táblázat csak nevet ad a legközelebbi, legfeljebb 30 km-re lévő metszésnek; koordinátát nem. Amihez nincs metszés, az kimarad, és a futás végén kiíródik.
A tenger alatti összeköttetéseknél a pont a vezeték partot érése a fogadó országban.
Nincs benne kapacitás, áramlás és üzemi állapot: azt az OpenStreetMap nem közli. Forrás: © OpenStreetMap-közreműködők, ODbL 1.0."""
import glob
import json
import math
import os
import re
import sys
import unicodedata
from collections import defaultdict

from shapely import STRtree
from shapely.geometry import LineString, MultiLineString, Point, shape
from shapely.ops import linemerge, unary_union

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_europe_grid import X_MAX, Y_MAX, Y_MIN, outside, path, projection  # noqa: E402

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
OUT = os.path.join(ROOT, "assets", "gfgasnet.js")
RELEASE, TOL = "2026-12-16.0", 0.055
TSO = re.compile(r"natran|grtgaz|ter[ée]ga|enag[aá]s|fgsz|булгартрансгаз|bulgartransgaz|gassco|bota[şs]|ontras|gaz.?system|open grid|oge\b|snam|distrigaz|gasum|thyssengas|gasunie|tanap|trans ?adriatic|tap ag|latvijas|conexus"
                 r"|transgaz|amber grid|eustream|net4gas|gas connect|tag gmbh|trans austria|plinacro|plinovodi|srbijagas|транснафт|укртрансгаз|оператор гтс|ukrtransgaz|desfa|δεσφα|fluxys|energinet|national ga[sz]|national grid|gascade"
                 r"|bayernets|terranets|nowega|nordion|swedegas|elering|nord stream|interconnector|bbl|ren\b|gas networks ireland|bord g[aá]is|transitgas|swissgas|wingas|moldova|газпром|gazprom|белтрансгаз|gastrade|icgb", re.I)
SKIP = {"distribution", "distibution", "household_distribution", "flowline", "gathering", "flare_header", "facility", "industrial", "injection", "storage", "penstock", "branch"}
ON = {"transmission", "tra", "transport", "transportation"}
C = {"AL", "AT", "BA", "BE", "BG", "BY", "CH", "CZ", "DE", "DK", "EE", "ES", "FI", "FR", "GB", "GR", "HR", "HU", "IE", "IT", "LT", "LU", "LV", "MD", "ME", "MK", "NL", "NO", "PL", "PT", "RO", "RS", "RU", "SE", "SI", "SK", "TR", "UA", "XK"}
# Határpontok: ország-pár, név (mindkét oldal neve, ahol eltér), hozzávetőleges hely. A hely csak a keresés kiindulópontja, nem kerül a fájlba.
NAMES = [
    ("AT-HU", "Mosonmagyaróvár", 48.0, 17.1), ("HR-HU", "Drávaszerdahely", 45.8, 18.1), ("HU-RO", "Csanádpalota", 46.2, 20.7), ("HU-RS", "Kiskundorozsma / Horgoš", 46.15, 20.0),
    ("HU-SK", "Balassagyarmat / Veľké Zlievce", 48.1, 19.3), ("HU-UA", "Bereg (Beregdaróc / Berehove)", 48.2, 22.5), ("AT-DE", "Kiefersfelden", 47.62, 12.19), ("AT-DE", "Überackern / Burghausen", 48.2, 12.86),
    ("AT-DE", "Oberkappel", 48.56, 13.74), ("AT-DE", "Lindau", 47.55, 9.72), ("AT-DE", "Pfronten", 47.56, 10.55), ("AT-IT", "Tarvisio / Arnoldstein", 46.52, 13.65), ("AT-SI", "Murfeld / Ceršak", 46.71, 15.67), ("AT-SK", "Baumgarten", 48.33, 16.91),
    ("AT-SK", "Petržalka / Kittsee", 48.08, 17.06), ("BA-HR", "Slavonski Brod", 45.13, 17.97), ("BA-RS", "Zvornik", 44.38, 19.1), ("BE-DE", "Eynatten / Raeren", 50.7, 6.09), ("BE-FR", "Alveringem / Hondschoote", 50.93, 2.6), ("BE-FR", "Blaregnies / Taisnières", 50.34, 3.87),
    ("BE-NL", "Zelzate", 51.2, 3.84), ("BE-NL", "Zandvliet", 51.36, 4.22), ("BE-NL", "Poppel / Hilvarenbeek", 51.4, 5.06), ("BE-NL", "Dilsen / Obbicht", 51.0, 5.77), ("BE-NL", "’s-Gravenvoeren", 50.77, 5.76), ("BE-LU", "Pétange", 49.59, 5.84), ("BE-LU", "Bras", 50.0, 5.81),
    ("BG-RO", "Kardam / Negru Vodă", 43.79, 28.14), ("BG-RO", "Ruse / Giurgiu", 43.87, 25.97), ("BG-RS", "Kireevo / Zaječar", 43.84, 22.36), ("BG-RS", "Kalotina / Dimitrovgrad", 43.0, 22.85), ("BG-TR", "Strandzha / Malkoçlar", 42.06, 27.02), ("BG-GR", "Kulata / Sidirokastro", 41.38, 23.36),
    ("BG-GR", "Komotini / Stara Zagora (IGB)", 41.3, 25.5), ("BG-MK", "Kyustendil / Žideľovo", 42.27, 22.5), ("BY-LT", "Kotlovka", 54.77, 25.72), ("BY-PL", "Wysokoje", 52.35, 23.21), ("BY-PL", "Kondratki (Jamal)", 53.02, 23.9), ("BY-PL", "Tietierowka", 53.13, 23.89),
    ("CH-DE", "Basel / Lörrach", 47.58, 7.58), ("CH-DE", "Wallbach", 47.59, 7.9), ("CH-DE", "Thayngen", 47.71, 8.71), ("CH-FR", "Oltingue / Rodersdorf", 47.55, 7.49), ("CH-FR", "La Cure", 46.46, 6.06), ("CH-IT", "Griespass / Passo Gries", 46.45, 8.38), ("CH-IT", "Bizzarone", 45.83, 8.94),
    ("CZ-DE", "Waidhaus / Rozvadov", 49.66, 12.5), ("CZ-DE", "Brandov / Olbernhau", 50.6, 13.45), ("CZ-PL", "Cieszyn / Český Těšín", 49.75, 18.62), ("CZ-SK", "Lanžhot", 48.72, 17.01), ("DE-DK", "Ellund", 54.8, 9.29), ("DE-FR", "Medelsheim / Obergailbach", 49.11, 7.25),
    ("DE-LU", "Remich", 49.54, 6.35), ("DE-NL", "Bocholtz", 50.83, 6.0), ("DE-NL", "Zevenaar / Elten", 51.89, 6.15), ("DE-NL", "Winterswijk / Vreden", 51.98, 6.79), ("DE-NL", "Enschede / Epe / Gronau", 52.2, 6.95), ("DE-NL", "Oude Statenzijl / Bunde", 53.2, 7.2), ("DE-PL", "Mallnow", 52.47, 14.61), ("DE-PL", "Lasów", 51.23, 15.01),
    ("EE-LV", "Karksi", 57.93, 25.56), ("EE-LV", "Korneti / Misso", 57.57, 27.04), ("EE-RU", "Värska", 57.83, 27.73), ("EE-RU", "Narva", 59.42, 28.12), ("ES-FR", "Larrau", 42.97, -1.0), ("ES-FR", "Irún / Biriatou", 43.33, -1.78), ("ES-PT", "Badajoz / Campo Maior", 38.94, -7.03), ("ES-PT", "Tui / Valença do Minho", 42.05, -8.63),
    ("FI-RU", "Imatra", 61.1, 28.81), ("GR-TR", "Kipoi / İpsala", 40.94, 26.35), ("AL-GR", "Bilisht / Ieropigi (TAP)", 40.58, 21.02), ("HR-SI", "Rogatec", 46.21, 15.75), ("IT-SI", "Gorizia / Šempeter", 45.93, 13.63), ("LT-LV", "Kiemėnai", 56.29, 24.27), ("LT-PL", "Santaka", 54.22, 23.35), ("LT-RU", "Šakiai", 54.93, 22.75),
    ("MD-RO", "Ungheni", 47.2, 27.8), ("MD-UA", "Oleksiivka", 48.41, 27.29), ("MD-UA", "Hrebenyky", 46.87, 29.74), ("PL-SK", "Výrava / Strachocina", 49.23, 22.01), ("PL-UA", "Hermanowice / Drozdovychi", 49.72, 22.9), ("RO-UA", "Isaccea / Orlivka", 45.27, 28.52), ("RO-UA", "Mediașu Aurit / Tekove", 47.93, 22.95),
    ("RU-UA", "Sudzha", 51.17, 35.1), ("RU-UA", "Sokhranivka", 49.55, 39.77), ("SK-UA", "Veľké Kapušany / Uzhhorod", 48.54, 22.14), ("SK-UA", "Budince", 48.53, 22.13),
]
# Tenger alatti vezetékek: név, honnan, hova, a fogadó part neve és hozzávetőleges helye, a vezeték neve az OpenStreetMapben, megjegyzés (üzemen kívül: közismert tény, forrása a docs/43).
SEA = [
    ("Langeled", "NO", "GB", "Easington", 53.66, 0.12, r"langeled", ""), ("Vesterled", "NO", "GB", "St Fergus", 57.57, -1.84, r"vesterled", ""), ("Europipe I–II", "NO", "DE", "Dornum", 53.66, 7.45, r"europipe", ""), ("Norpipe", "NO", "DE", "Emden", 53.35, 7.2, r"norpipe", ""),
    ("Zeepipe", "NO", "BE", "Zeebrugge", 51.33, 3.2, r"zeepipe", ""), ("Franpipe", "NO", "FR", "Dunkerque", 51.03, 2.2, r"franpipe", ""), ("Interconnector", "BE", "GB", "Bacton", 52.86, 1.46, r"interconnector", ""), ("BBL", "NL", "GB", "Bacton", 52.86, 1.46, r"bbl|balgzand", ""),
    ("Baltic Pipe", "DK", "PL", "Niechorze", 54.09, 15.07, r"baltic ?pipe", ""), ("Baltic Pipe", "NO", "DK", "Houstrup / Nybro", 55.75, 8.2, r"baltic ?pipe", ""), ("Balticconnector", "FI", "EE", "Paldiski", 59.35, 24.05, r"baltic ?connector", ""), ("Moffat – Brighouse Bay", "GB", "IE", "Gormanston / Loughshinny", 53.6, -6.2, r"interconnector|ic ?[12]|brighouse|moffat|gormanston|loughshinny", ""),
    ("TAP", "AL", "IT", "Melendugno", 40.3, 18.4, r"adriati", ""), ("Medgaz", "DZ", "ES", "Almería", 36.85, -2.2, r"medgaz", ""), ("Transmed", "TN", "IT", "Mazara del Vallo", 37.62, 12.6, r"trans-? ?med|ttpc|mazara", ""), ("Magreb–Európa", "ES", "MA", "Tarifa", 36.05, -5.65, r"ma[gh]+reb", ""), ("Greenstream", "LY", "IT", "Gela", 37.07, 14.25, r"green ?stream", ""),
    ("TurkStream", "RU", "TR", "Kıyıköy", 41.63, 28.1, r"t[uü]rk ?(stream|akım)", ""), ("Nord Stream 1–2", "RU", "DE", "Lubmin", 54.14, 13.65, r"nord ?stream|северный поток", "off"),
]
OPS = [("NaTran (GRTgaz)", r"natran|grtgaz"), ("Teréga", r"ter[ée]ga"), ("Enagás", r"enag[aá]s"), ("REN", r"^ren\b"), ("National Gas", r"national g"), ("Gas Networks Ireland", r"gas networks ireland|bord g"), ("Fluxys", r"fluxys|distrigaz"), ("Gasunie", r"gasunie"), ("Open Grid Europe", r"open grid"),
       ("ONTRAS", r"ontras"), ("GASCADE", r"gascade|wingas|opal nel|nel gastransport"), ("Thyssengas", r"thyssengas"), ("terranets bw", r"terranets"), ("bayernets", r"bayernets|bayerngas"), ("Ferngas", r"ferngas netz"), ("TENP", r"\btenp"), ("MEGAL", r"megal"), ("NET4GAS", r"net4gas|gas4net"), ("eustream", r"eustream"),
       ("Gas Connect Austria", r"gas connect"), ("Trans Austria Gasleitung", r"trans austria|\btag\b"), ("FGSZ", r"fgsz"), ("Plinacro", r"plinacro"), ("Plinovodi", r"plinovodi"), ("Transgaz", r"^(sntgn )?transgaz"), ("Bulgartransgaz", r"булгартрансгаз|bulgartransgaz|булгаргаз"), ("DESFA", r"desfa|δεσφα"), ("TAP", r"trans ?adriatic"),
       ("ICGB", r"icgb"), ("TANAP", r"tanap"), ("BOTAŞ", r"bota[sş]"), ("Srbijagas", r"srbijagas|србијагас"), ("GAZ-SYSTEM", r"gaz.?system|europol"), ("Amber Grid", r"amber grid"), ("Conexus (Latvijas gāze)", r"latvijas|conexus"), ("Elering", r"elering"), ("Gasgrid Finland (Gasum)", r"gasum|gasgrid"), ("Energinet", r"energinet"),
       ("Nordion (Swedegas)", r"swedegas|nordion"), ("Gassco", r"gassco|equinor"), ("Snam", r"snam"), ("Transitgas", r"transitgas"), ("Swissgas", r"swissgas|erdgas ostschweiz|gasverbund mittelland|gaznat|unigaz"), ("Creos", r"creos"), ("Ukrán GTS-üzemeltető", r"трансгаз(?!.*газпром)(?<!газпром трансгаз)|оператор гтс|ukrtransgaz"),
       ("Gazprom Transgaz Belarusz", r"беларусь|белтрансгаз|transgas belarus"), ("Nord Stream", r"nord stream"), ("Interconnector", r"interconnector"), ("BBL Company", r"\bbbl")]
RUS = re.compile(r"газпром|gazprom|gasprom", re.I)
OTHER = "egyéb vagy nincs megadva"


def km(a, b):
    return math.hypot((a[0] - b[0]) * 111.2 * math.cos(math.radians((a[1] + b[1]) / 2)), (a[1] - b[1]) * 111.2)


def length(line):
    return sum(km(a, b) for a, b in zip(line, line[1:]))


def diameter(tags):
    """Átmérő milliméterben, ha a címke egyértelmű szám; több érték közül a legnagyobb."""
    v = [float(x) for x in re.findall(r"\d+(?:\.\d+)?", (tags.get("diameter") or "").replace(",", "."))]
    v = [x * 25.4 if x < 57 and '"' in tags["diameter"] else x for x in v]
    v = [x for x in v if 50 <= x <= 1500]
    return max(v) if v else None


def igb(tags, line):
    """A görög–bolgár összekötő (IGB, 813 mm) 2022. október óta üzemel, de az OpenStreetMapben még épülőként szerepel."""
    return diameter(tags) == 813 and all(25 < x < 26 and 40.9 < y < 42.7 for x, y in line)


def load(folder):
    """A szállítóvezetékek [vonal, átmérő, üzemeltető, név], és külön a besorolatlan, rövid töredékek."""
    sure, maybe = [], []
    for f in sorted(glob.glob(os.path.join(folder, "pipes_*.jsonl"))):
        with open(f, encoding="utf-8") as h:
            for row in h:
                q = json.loads(row)
                t, line = q["tags"], [tuple(p) for p in q["line"]]
                if t.get("usage") in SKIP or t.get("substance") not in ("gas", "natural_gas", "gas_topology", None) or len(line) < 2:
                    continue
                if any(k in t for k in ("proposed", "proposed:man_made", "abandoned", "abandoned:man_made", "disused:man_made")) or t.get("disused") == "yes" or (t.get("construction") not in (None, "no") and not igb(t, line)):
                    continue
                if "condensate" in (q["name"] or "").lower() or all(outside(*p) for p in line):
                    continue
                d = diameter(t)
                item = (line, d, t.get("operator"), q["name"])
                if t.get("usage") in ON or TSO.search((t.get("operator") or "") + " " + (q["name"] or "")) or (d or 0) >= 300:
                    sure.append(item)
                elif d is None:
                    maybe.append(item)
    # a besorolatlan vonalak összefüggő darabjai, végponttól végpontig (kb. 50 m tűréssel)
    parent = list(range(len(maybe)))

    def root(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i
    ends = {}
    for i, it in enumerate(maybe):
        for p in (it[0][0], it[0][-1]):
            k = (round(p[0] * 1500), round(p[1] * 2000))
            if k in ends:
                parent[root(i)] = root(ends[k])
            else:
                ends[k] = i
    total = defaultdict(float)
    for i, it in enumerate(maybe):
        total[root(i)] += length(it[0])
    return sure + [it for i, it in enumerate(maybe) if total[root(i)] >= 40], [it for i, it in enumerate(maybe) if total[root(i)] < 40]


def countries(folder):
    with open(os.path.join(folder, "ne_10m_admin_0_countries.geojson"), encoding="utf-8") as f:
        feats = json.load(f)["features"]
    out = {}
    for q in feats:
        p = q["properties"]
        c = next((p[k] for k in ("ISO_A2", "ISO_A2_EH", "WB_A2") if p.get(k) not in (None, "-99")), None)
        c = "XK" if p["ADM0_A3"] == "KOS" else c
        if c in C and c not in out:
            out[c] = shape(q["geometry"]).buffer(0)
    return out


def borders(land):
    """Országpárok közös, szárazföldi határa."""
    out, names = [], sorted(land)
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            if land[a].distance(land[b]) < 0.02:
                g = land[a].boundary.intersection(land[b].buffer(0.02))
                if g.length > 0.02:
                    out.append((a, b, g))
    return out


def crossings(pipes, land):
    """Vezeték és országhatár metszései, páronként 9 km-en belül összevonva."""
    pairs = borders(land)
    tree = STRtree([g for _, _, g in pairs])
    hits = defaultdict(list)
    for line, d, op, name in pipes:
        g = LineString(line)
        for i in tree.query(g):
            a, b, edge = pairs[i]
            x = g.intersection(edge)
            if x.is_empty:
                continue
            for p in (x.geoms if hasattr(x, "geoms") else [x]):
                hits[(a, b)].append(((p.centroid.x, p.centroid.y), d, op, name))
    out = []
    for (a, b), rows in sorted(hits.items()):
        groups = []
        for r in rows:
            near = next((q for q in groups if any(km(r[0], s[0]) < 9 for s in q)), None)
            near.append(r) if near else groups.append([r])
        for q in groups:
            mid = (sum(r[0][0] for r in q) / len(q), sum(r[0][1] for r in q) / len(q))
            best = min(q, key=lambda r: km(r[0], mid))
            out.append({"pair": (a, b), "at": best[0], "n": len(q), "d": max((r[1] or 0 for r in q)) or None, "op": sorted({r[2] for r in q if r[2]}), "names": sorted({r[3] for r in q if r[3]})})
    return out


def operator(tag):
    """Az OpenStreetMap üzemeltető-címkéjének egységes neve."""
    t = tag or ""
    if RUS.search(t) and not re.search(r"беларусь|belarus|белтрансгаз|nord", t, re.I):
        return "Gazprom"
    return next((n for n, r in OPS if re.search(r, t, re.I)), OTHER)


def named(pipes, land, found, scraps):
    """A NAMES pontjai: a legközelebbi metszés, ennek hiányában a határhoz legfeljebb 3 km-re érő vezeték pontja; külön a hiányzók."""
    edges = {(a, b): g for a, b, g in borders(land)}
    out, lost, used = [], [], set()
    for pair, name, la, lo in NAMES:
        p = tuple(pair.split("-"))
        near = sorted((km(x["at"], (lo, la)), i) for i, x in enumerate(found) if x["pair"] == p and i not in used)
        if near and near[0][0] <= 30:
            used.add(near[0][1])
            x = found[near[0][1]]
            out.append({"pair": p, "name": name, "at": x["at"], "d": x["d"], "op": sorted({operator(o) for o in x["op"]} - {OTHER}), "how": "x"})
            continue
        best = None
        for item in pipes + scraps:
            line, d, op, _ = item
            if min(abs(q[0] - lo) for q in line) > 0.5 or min(abs(q[1] - la) for q in line) > 0.35:
                continue
            for q in line:
                if km(q, (lo, la)) < 30:
                    e = edges[p].distance(Point(q)) * 90
                    if e <= 3 and (best is None or e < best[0]):
                        best = (e, q, d, op, item)
        if best:
            if best[4] not in pipes:
                pipes.append(best[4])                                                 # a határon átvezető töredék is a térképre kerül
            out.append({"pair": p, "name": name, "at": best[1], "d": best[2], "op": sorted({operator(best[3])} - {OTHER}), "how": "~"})
        else:
            lost.append((pair, name))
    return out, lost, [x for i, x in enumerate(found) if i not in used]


def landfalls(pipes):
    """A SEA vezetékeinek partot érése: a névre illő vezeték végpontja a megadott hely 25 km-es körzetében."""
    out, lost = [], []
    for name, a, b, place, la, lo, rx, note in SEA:
        ends = [(km(p, (lo, la)), p, d, op) for line, d, op, nm in pipes if re.search(rx, nm or "", re.I) for p in (line[0], line[-1])]
        near = min(ends, key=lambda e: e[0], default=None)
        if not near or near[0] > 25:                                                  # név nélküli vezeték a parton: csak 5 km-en belül
            near = min(((km(p, (lo, la)), p, d, op) for line, d, op, nm in pipes if not nm for p in line if abs(p[0] - lo) < 0.1 and abs(p[1] - la) < 0.06), key=lambda e: e[0], default=near)
        if near and near[0] <= 25:
            out.append({"name": name, "pair": (a, b), "place": place, "at": near[1], "d": near[2], "op": sorted({operator(near[3])} - {OTHER}), "note": note})
        else:
            lost.append((name, place, near and round(near[0])))
    return out, lost


def slug(name):
    t = unicodedata.normalize("NFKD", name.split(" (")[0].lower()).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")


def width(d):
    """Átmérő-osztály: 3: legalább 1000 mm, 2: 600–999, 1: kisebb, 0: nincs megadva."""
    return 0 if not d else 3 if d >= 1000 else 2 if d >= 600 else 1


def draw(pipes):
    """Vezetékek [üzemeltető, osztály, név, út] csoportokban; név csak a legalább 100 km hosszú, egynevű vonalaknál."""
    to, long = projection(), defaultdict(float)
    for line, _, _, name in pipes:
        long[name] += length(line)
    groups = defaultdict(list)
    for line, d, op, name in pipes:
        key = (operator(op), width(d), name if name and long[name] >= 100 else "")
        part = []
        for p in line + [None]:
            xy = None if p is None or outside(*p) else to(*p)
            if xy and xy[0] <= X_MAX and Y_MIN <= xy[1] <= Y_MAX:
                part.append(xy)
                continue
            if len(part) > 1:
                groups[key].append(LineString(part))
            part = []
    out = []
    for key, lines in sorted(groups.items()):
        g = linemerge(unary_union(lines)) if len(lines) > 1 else lines[0]
        d = "".join(path(x.simplify(TOL)) for x in (g.geoms if hasattr(g, "geoms") else [g]))
        if d:
            out.append([*key, d])
    return out


def heading(at, a, b, land, to):
    """A határ merőlegese a ponton, a-ból b felé, a térkép síkjában (fok, jobbra 0, lefelé 90): a 12 km-re lévő irányok közül melyik melyik országba esik."""
    x0, y0 = to(*at)
    vx = vy = 0.0
    for i in range(48):
        t = math.radians(i * 7.5)
        lon, lat = at[0] + 12 * math.cos(t) / (111.2 * math.cos(math.radians(at[1]))), at[1] + 12 * math.sin(t) / 111.2
        s = sum(w for z, w in ((a, -1), (b, 1)) if z in land and land[z].contains(Point(lon, lat)))
        if s:
            x, y = to(lon, lat)
            n = math.hypot(x - x0, y - y0)
            vx, vy = vx + s * (x - x0) / n, vy + s * (y - y0) / n
    return round(math.degrees(math.atan2(vy, vx)))


def main(pipes, ne):
    P, scraps = load(pipes)
    L = countries(ne)
    found = crossings(P, L)
    N, lost, rest = named(P, L, found, scraps)
    S, gone = landfalls(P)
    lines = draw(P)
    to = projection()
    ops, names = sorted({x[0] for x in lines if x[0] != OTHER}, key=str.lower), sorted({x[2] for x in lines if x[2]})
    at = lambda v, l: l.index(v) if v in l else -1                                   # noqa: E731
    row = lambda x, n: [slug(n), n, x["pair"][0], x["pair"][1], round(x["at"][1], 3), round(x["at"][0], 3), int(round(x["d"] or 0)), [at(o, ops) for o in x["op"] if o in ops], heading(x["at"], *x["pair"], L, to)]   # noqa: E731
    doc = {
        "release": RELEASE, "ops": ops, "names": names, "pipes": [[at(o, ops), w, at(n, names), d] for o, w, n, d in lines],
        "points": [row(x, x["name"]) + [1 if x["how"] == "x" else 0] for x in N],
        "sea": [row(x, x["name"] + " – " + x["place"]) + [x["name"], x["place"], x["note"]] for x in S],
        "lost": [[slug(n), n, *p.split("-")] for p, n in lost], "more": len(rest),
    }
    ids = [x[0] for x in doc["points"] + doc["sea"] + doc["lost"]]
    assert len(ids) == len(set(ids)), "két pont azonosítója egyezik"
    with open(OUT, "w", encoding="utf-8") as f:
        f.write("/* EuroPhase – GFGasNet: Európa földgáz-szállítóvezetékei, határátlépései és a tengeri vezetékek partot érése. Készíti: scripts/build_gas_network.py – kézzel ne szerkeszd.\n"
                "   Forrás: © OpenStreetMap-közreműködők (ODbL 1.0), Overture Maps " + RELEASE + " kiadásából. Kapacitás, áramlás és üzemi állapot nincs benne. */\n"
                "(function (root) { root.GFGasNet = " + json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "; })(typeof window !== \"undefined\" ? window : this);\n"
                "if (typeof module === \"object\" && module.exports) module.exports = this.GFGasNet;\n")
    print(len(P), "vezetékdarab,", round(sum(length(p[0]) for p in P)), "km;", len(found), "metszés;", len(N), "névvel, ebből határhoz érő vég:", [x["name"] for x in N if x["how"] == "~"])
    print("nincs vezetéke az OpenStreetMapben:", lost, "; név nélküli metszés:", len(rest))
    print("tengeri partot érés:", len(S), "hiányzik:", gone)
    print(len(lines), "csoport,", len(names), "név,", os.path.getsize(OUT) // 1024, "KB")


if __name__ == "__main__":
    main(*sys.argv[1:3])
