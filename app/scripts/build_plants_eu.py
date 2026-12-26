#!/usr/bin/env python3
"""EuroPhase – európai erőműlista (plants-eu.json), legalább 100 MW-os erőművek.

Forrás: powerplantmatching `powerplants.csv` (CC BY 4.0), rögzített változat – a változat azonosítója és ellenőrzőösszege lent áll. Kézzel
futtatandó, a közzététel nem tölti le. A nyers fájl hibáit (koncepció, 6.2 fejezet) három rétegben kezeljük:
  1. szabályok ebben a fájlban: lezárt és jövőbeli tételek kiszűrése, blokkok erőműszintű összevonása (a blokkszám megmarad), azonos nevű és
     helyű kettős tételek összevonása;
  2. kézi javítások a plants-eu-fixes.json-ban: mindegyiknek van indoklása és forrása; ha egy javítás nem talál tételt, a futás hibával áll le;
  3. ami egyik szabályba sem fér, azt a jelentés (docs/36-europai-eromulista.md) név szerint felsorolja.
Kimarad: Magyarország (a saját plants3.json az irányadó), és ami kizárólag a JRC tárolóleltárából (EESI) származik, mert annak
felhasználási joga tisztázatlan. Nincs kitalált érték: az ismeretlen indulási év null.

Futtatás (az app mappából):
  python3 scripts/build_plants_eu.py <powerplants.csv>            # plants-eu.json + docs/36-europai-eromulista.md
  python3 scripts/build_plants_eu.py <powerplants.csv> --check    # csak összevet, nem ír
"""
import csv, hashlib, json, math, os, re, sys, unicodedata
from collections import Counter, defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCE = {
    "name": "powerplantmatching",
    "file": "powerplants.csv",
    "commit": "4832b83fb64b91c29b1ff179c8e6302666721e55",
    "sha256": "ceccce02edd33813216a264fe6c8e3281ce2249435a259c1b1a1b729ce4f3d78",
    "url": "https://github.com/PyPSA/powerplantmatching/blob/4832b83fb64b91c29b1ff179c8e6302666721e55/powerplants.csv",
    "license": "CC BY 4.0",
    "retrieved": "2026-12-25",
}
YEAR = 2026        # a lista vonatkozási éve
MIN_MW = 100.0
ISO = {"Albania": "AL", "Austria": "AT", "Belgium": "BE", "Bosnia and Herzegovina": "BA", "Bulgaria": "BG", "Croatia": "HR", "Cyprus": "CY", "Czechia": "CZ",
       "Denmark": "DK", "Estonia": "EE", "Finland": "FI", "France": "FR", "Germany": "DE", "Greece": "GR", "Hungary": "HU", "Ireland": "IE", "Italy": "IT",
       "Kosovo": "XK", "Latvia": "LV", "Lithuania": "LT", "Luxembourg": "LU", "Malta": "MT", "Moldova": "MD", "Montenegro": "ME", "Netherlands": "NL",
       "North Macedonia": "MK", "Norway": "NO", "Poland": "PL", "Portugal": "PT", "Romania": "RO", "Serbia": "RS", "Slovakia": "SK", "Slovenia": "SI",
       "Spain": "ES", "Sweden": "SE", "Switzerland": "CH", "Ukraine": "UA", "United Kingdom": "GB"}

# típus: kulcs -> (magyar, angol, az oldal meglévő színcsoportja)
TYPES = {
    "nuclear": ("Atomerőmű", "Nuclear", "nuclear"), "lignite": ("Lignittüzelésű", "Lignite", "coal"), "hard_coal": ("Kőszéntüzelésű", "Hard coal", "coal"),
    "ccgt": ("Kombinált ciklusú gázerőmű", "Combined-cycle gas", "gas"), "gas": ("Egyéb gáztüzelésű", "Other gas-fired", "gas"),
    "oil": ("Olajtüzelésű", "Oil-fired", "gas"), "hydro_ror": ("Folyami vízerőmű", "Run-of-river hydro", "hydro"),
    "hydro_res": ("Tározós vízerőmű", "Reservoir hydro", "hydro"), "phs": ("Szivattyús tározó", "Pumped storage", "hydro"),
    "tidal": ("Árapály-erőmű", "Tidal", "hydro"), "wind_on": ("Szárazföldi szélpark", "Onshore wind", "wind"),
    "wind_off": ("Tengeri szélpark", "Offshore wind", "wind"), "solar": ("Napelempark", "Solar PV", "solar"), "csp": ("Naphőerőmű", "Solar thermal", "solar"),
    "oil_shale": ("Olajpala-tüzelésű", "Oil shale", "coal"), "bio": ("Biomassza", "Biomass", "bio"), "waste": ("Hulladéktüzelésű", "Waste-fired", "bio"), "geo": ("Geotermikus", "Geothermal", "other"),
    "battery": ("Akkumulátoros tároló", "Battery storage", "storage"), "caes": ("Sűrített levegős tározó", "Compressed-air storage", "storage"),
    "other": ("Egyéb", "Other", "other"),
}
THERMAL = {"ccgt", "gas", "oil"}


def num(x):
    try:
        v = float(x)
    except (TypeError, ValueError):
        return None
    return v if math.isfinite(v) else None


def kind(fuel, tech):
    t = (tech or "").lower()
    if fuel == "Hydro":
        return {"pumped storage": "phs", "run-of-river": "hydro_ror"}.get(t, "hydro_res")
    if fuel == "Natural Gas":
        return "ccgt" if t == "ccgt" else "gas"
    if fuel == "Wind":
        return "wind_off" if t == "offshore" else "wind_on"
    if fuel == "Solar":
        return "csp" if t == "csp" else "solar"
    return {"Nuclear": "nuclear", "Lignite": "lignite", "Hard Coal": "hard_coal", "Oil": "oil", "Solid Biomass": "bio", "Biogas": "bio", "Waste": "waste",
            "Geothermal": "geo", "Battery": "battery"}.get(fuel, "other")


def sources(project_id):
    """A forrásadatbázisok és azonosítóik: {'GEM': ['G100000600126'], …}"""
    out = {}
    for m in re.finditer(r"'([^']+)': \{([^}]*)\}", project_id or ""):
        out[m.group(1)] = sorted(re.findall(r"'([^']+)'", m.group(2)))
    return out


def tokens(name):
    s = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().lower()
    return {w for w in re.findall(r"[a-z]{3,}", s) if w not in {"solar", "farm", "wind", "park", "power", "plant", "offshore", "the", "kraftwerk", "windpark", "central"}}


def km(a, b):
    la, lb = math.radians(a["lat"]), math.radians(b["lat"])
    return 6371 * math.hypot(la - lb, math.radians(a["lon"] - b["lon"]) * math.cos((la + lb) / 2))


def farms(turbines):
    """Németországban a szélparkok toronyként szerepelnek (Marktstammdatenregister). Azonos parknév és típus, legfeljebb 15 km-re egymástól = egy park;
    csak az üzemelő tornyok teljesítménye adódik össze, a `units` a tornyok száma."""
    groups = defaultdict(list)
    for t in turbines:
        if (t["out"] is None or t["out"] > YEAR) and (t["year"] is None or t["year"] <= YEAR):
            groups[(t["country"], t["type"], t["name"])].append(t)
    out = []
    for g in groups.values():
        while g:
            near = [t for t in g if km(g[0], t) <= 15]
            g = [t for t in g if km(near[0], t) > 15]
            mw = sum(t["mw"] for t in near)
            if len(near) > 1 and mw >= MIN_MW:
                out.append(dict(near[0], mw=mw, units=len(near), year=min((t["year"] for t in near if t["year"]), default=None), src=join(near),
                                lat=sum(t["lat"] for t in near) / len(near), lon=sum(t["lon"] for t in near) / len(near)))
    return out


def load(path):
    rows, turbines = [], []
    with open(path, encoding="utf-8") as f:
        for r in csv.DictReader(f):
            mw = num(r["Capacity"])
            tower = r["Fueltype"] == "Wind" and r["projectID"].startswith("{'MASTR'") and "'}, '" not in r["projectID"] and num(r["lat"]) is not None
            if mw is None or mw < 10 and not tower:         # a kisebb egységek (300 ezer sor) a 100 MW-os listába nem kerülnek be
                continue
            src = sources(r["projectID"])
            (turbines if tower else rows).append({"name": r["Name"].strip(), "country": ISO.get(r["Country"], r["Country"]), "type": kind(r["Fueltype"], r["Technology"]), "mw": mw,
                         "lat": num(r["lat"]), "lon": num(r["lon"]), "year": int(num(r["DateIn"])) if num(r["DateIn"]) else None,
                         "out": int(num(r["DateOut"])) if num(r["DateOut"]) else None, "ppm": r["id"], "src": src})
    return rows + farms(turbines)


def select(rows, stat, running=()):
    """1. szabály: csak üzemelő tétel; Magyarország és a tisztázatlan jogú tárolóleltár kimarad. A forrásfájl lezárási éve nem megbízható: egyetlen
    blokk leállása az egész erőművet lezártnak mutatja, ezért az igazoltan működőket a kézi javítólista (`keep`) visszahozza."""
    keep = []
    for r in rows:
        big = r["mw"] >= MIN_MW
        if r["type"] in ("hydro_res", "hydro_ror", "phs") and r["year"] == 1970:      # a forrásban az 1970 a hiányzó év jele (129 szivattyús tározóból 65-nél ez áll)
            r = dict(r, year=None)
        if r["ppm"] in running:
            keep.append(r)
            continue
        if r["country"] == "HU":
            why = "magyar (a plants3.json az irányadó)"
        elif r["out"] is not None and r["out"] <= YEAR:
            why = "lezárt"
        elif r["year"] is not None and r["year"] > YEAR:
            why = "jövőbeli"
        elif set(r["src"]) == {"EESI"}:
            why = "csak a JRC tárolóleltárában szerepel"
        elif re.search(r"\bOblast\b", r["name"]):          # a GEM ukrán megyei összesítői nem egy-egy erőművet jelentenek
            why = "területi összesítő"
        elif r["lat"] is None or r["lon"] is None:
            why = "nincs helye"
        else:
            keep.append(r)
            continue
        if big:
            stat[why] += 1
    return keep


def merge_blocks(rows, stat):
    """2. szabály: „Név 1”, „Név 2”, „Név B 1” egy helyen = egy erőmű több blokkal; a teljesítmény összeadódik."""
    groups, rest = defaultdict(list), []
    for r in rows:
        m = re.match(r"^(.*?)(?: [A-Z])? (\d{1,2})$", r["name"])
        if r["type"] == "nuclear" and m:
            groups[(r["country"], m.group(1))].append(r)
        else:
            rest.append(r)
    for (c, base), g in groups.items():
        a = dict(max(g, key=lambda r: r["mw"]), name=base, mw=sum(r["mw"] for r in g), units=len(g), year=min((r["year"] for r in g if r["year"]), default=None),
                 parts=[r["ppm"] for r in g], src=join(g))
        stat["összevont atomblokk"] += len(g) - 1
        rest.append(a)
    return rest


def join(g):
    out = defaultdict(set)
    for r in g:
        for k, v in r["src"].items():
            out[k] |= set(v)
    return {k: sorted(v) for k, v in out.items()}


def merge_twins(rows, log):
    """3. szabály: azonos ország és típus, legfeljebb 3 km, közös névszó, a teljesítmény 15%-on belül = ugyanaz kétszer. A több forrásból
    igazolt tétel marad, a teljesítmény nem adódik össze."""
    small = [r for r in rows if r["mw"] < MIN_MW or r["type"] == "nuclear"]        # a küszöb alatti tétel összevonás nélkül is kimarad; az atomerőműveket a blokkszabály kezeli
    rows = sorted((r for r in rows if not (r["mw"] < MIN_MW or r["type"] == "nuclear")), key=lambda r: (-sum(len(v) for v in r["src"].values()), r["ppm"]))
    out = []
    for r in rows:
        twin = next((a for a in out if a["country"] == r["country"] and a["type"] == r["type"] and abs(a["lat"] - r["lat"]) < .05 and km(a, r) <= 3
                     and tokens(a["name"]) & tokens(r["name"]) and min(a["mw"], r["mw"]) / max(a["mw"], r["mw"]) >= .85
                     and not (set(a["src"]) & set(r["src"]) and r["type"].startswith(("wind", "solar")))), None)
        if twin:
            log.append((twin, r))
            twin.setdefault("parts", [twin["ppm"]]).append(r["ppm"])
            twin["src"] = join([twin, r])
        else:
            out.append(dict(r))
    return out + small


def vague_places(rows, stat):
    """4. szabály: ha három vagy több külön szél- vagy naperőmű pontosan ugyanazon a ponton áll, az nem hely, hanem az ország középpontja: a hely null."""
    at = defaultdict(list)
    for r in rows:
        if r["type"] in ("wind_on", "wind_off", "solar") and r["mw"] >= MIN_MW:
            at[(r["country"], round(r["lat"], 3), round(r["lon"], 3))].append(r)
    for g in at.values():
        if len(g) >= 3:
            for r in g:
                r["lat"] = r["lon"] = None
            stat["ismeretlen helyű"] += len(g)
    return rows


def apply_fixes(rows, fixes):
    """Kézi javítások. Egy tételt a forrásfájl sorazonosítója (`id`) jelöl ki; a név csak ellenőrzés, hogy a rögzített változat ne csússzon el."""
    by = {}
    for r in rows:
        for p in r.get("parts", [r["ppm"]]):
            by[p] = r
    drop, used = set(), []
    for f in fixes:
        if not f.get("why") or not f.get("source"):
            raise SystemExit("Indoklás vagy forrás nélküli javítás: %s" % f["id"])
        if f["do"] == "add":
            rows.append(dict({"name": f["name"], "ppm": None, "own": f["id"], "src": {}, "out": None}, **f["set"]))
            used.append(f)
            continue
        r = by.get(f["id"])
        if r is None or not (tokens(f["name"]) & tokens(r["name"]) or f["name"] == r["name"]):
            raise SystemExit("A kézi javítás nem talál tételt: %s (%s)" % (f["id"], f["name"]))
        if f["do"] == "drop":
            if len(r.get("parts", [])) > 1:
                raise SystemExit("Összevont tételből egy blokk nem törölhető, az egész eltűnne; add meg a maradékot set-tel: %s (%s)" % (f["id"], f["name"]))
            drop.add(id(r))
        elif f["do"] == "merge":                             # `into`: melyik tételbe olvad; `sum`: a teljesítmény összeadódik-e (külön gépegység) vagy nem (kettős tétel)
            t = by.get(f["into"])
            if t is None or t is r:
                raise SystemExit("Az összevonás célja nem található: %s -> %s" % (f["id"], f["into"]))
            if f.get("sum"):
                t["mw"] += r["mw"]
            t["src"] = join([t, r])
            drop.add(id(r))
        elif f["do"] in ("set", "keep"):
            r.update(f.get("set", {}))
        else:
            raise SystemExit("Ismeretlen művelet: %s" % f["do"])
        used.append(f)
    return [r for r in rows if id(r) not in drop], used


def nice(name):
    """A forrás gépies nevének olvasható alakja: cégforma, rövidítés és ismétlés nélkül. A tartalmon nem változtat."""
    n = re.sub(r"\b(Gmbh Co Kg|Gmbh|Owp|Psw|Pss|Timepoint|Bauphase)\b", " ", name)
    n = re.sub(r"^(Wp|Phase|Pv|He|Rhe|Rwe) | (Phase|Maschine|Maschine Turbine|Gud Anlage)$", " ", n)
    n = re.sub(r"\b(Offshore Wind Farm|Wind Farm|Solar Farm)( Wind Farm| Solar Farm)$", r"\1", n)
    n = re.sub(r"\b(\w{4,}(?: \w{4,})?) \1\b", r"\1", n).replace("Enbw", "EnBW").replace("Bess ", "")
    return re.sub(r"\s+", " ", n).strip() or name


def slug(r):
    s = unicodedata.normalize("NFKD", nice(r["name"])).encode("ascii", "ignore").decode().lower()
    return r["country"].lower() + "-" + re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def emit(rows, used):
    rows = sorted((r for r in rows if r["mw"] >= MIN_MW), key=lambda r: (r["country"], -r["mw"], r["name"]))
    seen, plants = Counter(), []
    for r in rows:
        i = slug(r)
        seen[i] += 1
        p = {"id": i if seen[i] == 1 else "%s-%d" % (i, seen[i]), "n": nice(r["name"]), "t": r["type"], "c": r["country"], "mw": round(r["mw"]),
             "lat": None if r["lat"] is None else round(r["lat"], 3), "lon": None if r["lon"] is None else round(r["lon"], 3),
             "y": r["year"], "src": "ppm:" + r["ppm"] if r["ppm"] else "fix:" + r["own"]}
        for k in ("units", "with", "s"):
            if r.get(k):
                p[k] = r[k]
        plants.append(p)
    return {
        "schema": 1, "as_of": YEAR, "min_mw": MIN_MW, "retrieved": SOURCE["retrieved"], "source": SOURCE,
        "attribution": "powerplantmatching (CC BY 4.0); alapadatai: Global Energy Monitor, ENTSO-E, Open Power System Data, Global Power Plant Database, JRC vízerőmű-adatbázis, "
                       "Marktstammdatenregister, Beyond Fossil Fuels, Global Energy Observatory, © OpenStreetMap contributors (ODbL)",
        "note": "Közösségi és összefésült adat: a teljesítmény tájékoztató, nem hatósági. Magyarország a plants3.json-ban van. Az y az első ismert üzembe helyezési év; null = nem ismert. "
                "with: a határon közös erőmű másik országa; units: blokkok száma; s: reserve = tartalékban áll, starting = üzembe helyezés alatt, offline = tartósan nem termel; lat/lon null = a hely nem ismert.",
        "types": {k: {"hu": v[0], "en": v[1], "group": v[2]} for k, v in TYPES.items()},
        "fixes": len(used), "plants": plants,
    }


def suspects(rows):
    """Ami a szabályok és a javítások után is közel áll egymáshoz: kézi átnézésre, a jelentésbe."""
    out = []
    rows = [r for r in rows if r["lat"] is not None]
    for i, a in enumerate(rows):
        for b in rows[i + 1:]:
            if abs(a["lat"] - b["lat"]) > .04:
                continue
            same = a["type"] == b["type"] or {a["type"], b["type"]} <= THERMAL or a["type"][:5] == b["type"][:5] == "hydro" or {a["type"], b["type"]} <= {"phs", "hydro_res", "hydro_ror"}
            if same and km(a, b) <= (3 if tokens(a["name"]) & tokens(b["name"]) else 1):
                out.append((a, b))
    return out


def build(rows, fixes):
    stat, twins = Counter(), []
    rows = merge_blocks(select(rows, stat, {f["id"] for f in fixes if f["do"] == "keep"}), stat)
    rows = vague_places(merge_twins(rows, twins), stat)
    rows, used = apply_fixes(rows, fixes)
    rows = [r for r in rows if r["mw"] >= MIN_MW]
    stat["összevont kettős tétel"] = len(twins)
    return rows, used, stat, twins


GROUPS = [("nuclear", "Atom"), ("coal", "Szén"), ("gas", "Gáz, olaj"), ("hydro", "Víz"), ("wind", "Szél"), ("solar", "Nap"), ("bio", "Bio"), ("storage", "Tároló"), ("other", "Egyéb")]
DO = {"merge": "összevonva", "set": "javítva", "keep": "visszahozva", "drop": "kihagyva", "add": "pótolva"}
STATE = {"reserve": "tartalékban", "starting": "üzembe helyezés alatt", "offline": "nem termel"}


def table(head, rows):
    cell = lambda x: str(x).replace("|", "/").replace("\n", " ")
    return ["| " + " | ".join(head) + " |", "|" + "---|" * len(head)] + ["| " + " | ".join(cell(c) for c in r) + " |" for r in rows] + [""]


def report(data, raw, fixes, opened, stat, twins, pairs, notes=()):
    """docs/36-europai-eromulista.md: minden, amit kihagytunk, összevontunk, javítottunk vagy nem tudtunk igazolni."""
    P, T = data["plants"], data["types"]
    gw = defaultdict(Counter)
    for p in P:
        gw[p["c"]][T[p["t"]]["group"]] += p["mw"] / 1000
    n = Counter(p["c"] for p in P)
    f1 = lambda x: ("%.1f" % x).replace(".", ",")
    out = ["# 36 – Az európai erőműlista ellenőrzése", "",
           "Ezt a fájlt a `scripts/build_plants_eu.py` írja, kézzel ne szerkeszd. A javítások és a nyitott pontok a `plants-eu-fixes.json`-ban vannak.", "",
           "- **Forrás:** [powerplantmatching](%s), %s, letöltve %s." % (SOURCE["url"], SOURCE["license"], SOURCE["retrieved"]),
           "- **Tartalom:** %d erőmű 100 MW-tól, %d ország. Magyarország a `plants3.json`-ban van." % (len(P), len(n)),
           "- **Pontosság:** közösségi, összefésült adat, nem hatósági nyilvántartás. A teljesítmény tájékoztató.", "",
           "## Mi történt a nyers adattal", ""]
    out += table(["Lépés", "Tétel (100 MW-tól)"], [[k, v] for k, v in stat.items()] + [["kézi javítás, forrással", len(fixes)]])
    out += ["## Országonként, GW", "", "Csak a legalább 100 MW-os erőművek, ezért a szél, a nap és a kis vízerőművek összege jóval kisebb az országos kapacitásnál.", ""]
    out += table(["Ország", "Db"] + [g[1] for g in GROUPS] + ["Összesen"], [[c, n[c]] + [f1(gw[c][g]) if gw[c][g] else "–" for g, _ in GROUPS] + [f1(sum(gw[c].values()))] for c in sorted(gw)])
    out += compare(P, notes)
    out += ["## Nem folyamatosan termelő erőművek", ""]
    out += table(["Ország", "Erőmű", "MW", "Állapot"], [[p["c"], p["n"], p["mw"], STATE[p["s"]]] for p in P if p.get("s")])
    out += ["## Nem igazolt, nyitott pontok", ""] + table(["Ország", "Mi", "Miért nyitott"], [[o["country"], o["what"], o["why"]] for o in opened])
    out += ["## Kézi javítások", ""] + table(["Sor", "Tétel", "Mi történt", "Miért", "Forrás"], [[f["id"], f["name"], DO[f["do"]], f["why"], f["source"]] for f in fixes])
    out += ["## Szabállyal összevont kettős tételek", ""] + table(["Ország", "Megmaradt", "Beolvadt", "MW"], [[a["country"], a["name"], b["name"], "%d / %d" % (a["mw"], b["mw"])] for a, b in twins])
    out += ["## Közeli tételek, amelyeket külön hagytunk", "", "Azonos fajtájú erőművek egymás mellett. Többségük valóban külön egység; átnéztük őket, de nem mindegyikre van külön forrásunk.", ""]
    out += table(["Ország", "Egyik", "Másik"], [[a["country"], "%s (%d MW)" % (nice(a["name"]), a["mw"]), "%s (%d MW)" % (nice(b["name"]), b["mw"])] for a, b in pairs])
    back = {f["id"] for f in fixes if f["do"] == "keep"}
    gone = defaultdict(list)
    for r in raw:
        if r["mw"] >= MIN_MW and r["country"] != "HU" and r["out"] is not None and r["out"] <= YEAR and r["ppm"] not in back:
            gone[r["country"]].append("%s (%d MW, %d)" % (nice(r["name"]), r["mw"], r["out"]))
    out += ["## Lezártként kihagyott erőművek", "", "A forrásfájl lezárási éve alapján. Ha ezek között működő erőmű van, a `plants-eu-fixes.json` `keep` művelete hozza vissza, forrással.", ""]
    out += ["- **%s:** %s." % (c, "; ".join(sorted(v))) for c, v in sorted(gone.items())]
    return "\n".join(out) + "\n"


# Az összevethető csoportok: (kulcs, magyar név, a mi típusaink, az eurostat_el.py sora). A tárolók és a geotermia kimaradnak: ott a két lista mást számol.
PAIRS = [("nuclear", "Atom", {"nuclear"}, "nuclear"), ("fuel", "Tüzelőanyag", {"lignite", "hard_coal", "oil_shale", "ccgt", "gas", "oil", "bio", "waste"}, "combustible"),
         ("hydro", "Víz", {"hydro_ror", "hydro_res", "phs"}, "hydro"), ("wind", "Szél", {"wind_on", "wind_off"}, "wind"), ("solar", "Nap", {"solar", "csp"}, "solar")]


def differences(plants, cap):
    """Országonként és csoportonként a lista összege és az Eurostat kapacitása (GW) az utolsó közölt évben: [ország, csoport, lista, Eurostat, év, jelzés].
    Csak az a tétel számít, amelyik az adott évben már üzemelt. A lista 100 MW-tól indul, ezért a kevesebb a természetes; jelzést az kap, ami
    több a hivatalosnál, az atomerőműnél bármely irányú 5 % fölötti eltérés, a tüzelőanyagnál és a víznél pedig, ha a hivatalosnak a fele sincs meg."""
    out = []
    for c in sorted({p["c"] for p in plants}):
        rows = cap["data"].get(c, {})
        for key, name, types, row in PAIRS:
            values = [(y, v) for y, v in zip(cap["periods"], rows.get(row, [])) if v is not None]
            year, official = values[-1] if values else (None, None)
            ours = sum(p["mw"] for p in plants if p["c"] == c and p["t"] in types and p.get("s") != "starting" and (year is None or not p["y"] or p["y"] <= int(year)))
            if official is None:
                if ours:
                    out.append((c, name, ours / 1000, None, None, "nincs Eurostat-adat"))
                continue
            gap, flag = ours - official, ""
            if gap > max(50, .05 * official):
                flag = "több a hivatalosnál"
            elif key == "nuclear" and -gap > max(50, .05 * official):
                flag = "kevesebb a hivatalosnál"
            elif key in ("fuel", "hydro") and official > 1000 and ours < .5 * official:
                flag = "a fele sincs meg"
            out.append((c, name, ours / 1000, official / 1000, year, flag))
    return out


def compare(plants, notes):
    """A jelentés része. Bemenet: data-src/eurostat-kapacitas.json, az eurostat_el.py kapacitáskészletének rögzített példánya."""
    head = ["## Összevetés az Eurostattal", ""]
    path = os.path.join(ROOT, "data-src", "eurostat-kapacitas.json")
    if not os.path.exists(path):
        return head + ["**Még nem készült el:** az Eurostat kapacitásadata (E06) kell hozzá.", ""]
    cap = json.load(open(path, encoding="utf-8"))
    rows, f = differences(plants, cap), lambda x: "–" if x is None else ("%.1f" % x).replace(".", ",")
    known = {(n["country"], n["group"]): n["why"] for n in notes}
    odd = [r for r in rows if r[5] and r[3] is not None]
    lost = {(r[0], r[1]) for r in odd} ^ set(known)
    if lost - {(r[0], r[1]) for r in odd}:
        raise SystemExit("A plants-eu-fixes.json olyan eltérést magyaráz, amelyik már nincs: %s" % sorted(lost))
    by = defaultdict(dict)
    for r in rows:
        by[r[0]][r[1]] = r
    out = head + ["Forrás: Eurostat [%s](%s), nettó beépített teljesítmény, letöltve %s. A cella: a mi listánk / az Eurostat, GW. A mi listánk csak a 100 MW-os és nagyobb" % (cap["dataset"], cap["link"], cap["retrieved"]),
                  "erőműveket tartalmazza, ezért a szél, a nap és a kis vízerőművek összege jóval kisebb. Csak az számít, ami az Eurostat évében már üzemelt.", ""]
    names = [p[1] for p in PAIRS]
    out += table(["Ország", "Év"] + names, [[c, max((r[4] for r in g.values() if r[4]), default="–")] + ["%s / %s" % (f(g[n][2]), f(g[n][3])) if n in g else "–" for n in names] for c, g in sorted(by.items())])
    out += ["### Eltérések", "", "Ami több a hivatalosnál (5 % fölött), az atomerőmű bármely irányú 5 % fölötti eltérése, és ahol a hivatalosnak a fele sincs meg.", ""]
    out += table(["Ország", "Csoport", "Lista, GW", "Eurostat, GW", "Jelzés", "Ok"], [[r[0], r[1], f(r[2]), f(r[3]), r[5], known.get((r[0], r[1]), "nem tisztázott")] for r in odd])
    return out


def main(argv):
    path = argv[1]
    raw = open(path, "rb").read()
    if hashlib.sha256(raw).hexdigest() != SOURCE["sha256"]:
        raise SystemExit("A bemenet nem a rögzített változat (%s). Új változatnál a SOURCE adatait és a kézi javításokat is át kell nézni." % SOURCE["commit"][:7])
    FX = json.load(open(os.path.join(ROOT, "plants-eu-fixes.json"), encoding="utf-8"))
    fixes, rawrows = FX["fixes"], load(path)
    rows, used, stat, twins = build(rawrows, fixes)
    data, pairs = emit(rows, used), suspects(rows)
    text = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace('{"id"', '\n{"id"') + "\n"
    out = os.path.join(ROOT, "plants-eu.json")
    if "--check" in argv:
        same = os.path.exists(out) and open(out, encoding="utf-8").read() == text
        print("plants-eu.json: " + ("egyezik" if same else "ELTÉR"))
        return 0 if same else 1
    with open(out, "w", encoding="utf-8") as f:
        f.write(text)
    with open(os.path.join(ROOT, "docs", "36-europai-eromulista.md"), "w", encoding="utf-8") as f:
        f.write(report(data, rawrows, fixes, FX["open"], stat, twins, pairs, FX.get("eurostat", [])))
    print(len(data["plants"]), "erőmű,", len(text) // 1024, "kB;", dict(stat), "javítás:", len(used), "közeli pár:", len(pairs))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
