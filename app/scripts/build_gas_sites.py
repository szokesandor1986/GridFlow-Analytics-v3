#!/usr/bin/env python3
"""assets/gfgassites.js: Európa földgáztárolói és LNG-termináljai valódi koordinátán, az OpenStreetMapből.

Használat (app/ könyvtárból):  python scripts/build_gas_sites.py <a fetch_overture_gas.py kimeneti könyvtára>

A táblázat csak keresési hely: név, ország, hozzávetőleges hely és a térképi elem nevére illő minta. A koordináta mindig a megtalált OpenStreetMap-elem súlypontja;
amihez nincs a közelben ilyen nevű elem, az kimarad, és a futás végén a neve kiíródik. Kézzel beírt helyet a kimenet nem tartalmaz.
Kimaradnak a tudottan bezárt (Berlin, Buchholz, Kirchheilingen) és az épülő (Grubišno Polje) tárolók. Az üzemi állapotot az OpenStreetMap nem közli, a felület ezt kiírja.
Forrás: © OpenStreetMap-közreműködők, ODbL 1.0, az Overture Maps kiadásán át."""
import glob
import json
import math
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RELEASE = "2026-12-16.0"
LNG = [
    ("Barcelona", "ES", 41.34, 2.16, r"enag[aá]s|regasif"), ("Cartagena", "ES", 37.577, -0.955, r"enag[aá]s|regasif"), ("Huelva", "ES", 37.19, -6.90, r"enag[aá]s|regasif"), ("Sagunto", "ES", 39.643, -0.21, r"saggas"),
    ("Bilbao", "ES", 43.362, -3.097, r"bahía (de )?bizkaia gas"), ("Mugardos", "ES", 43.461, -8.239, r"reganosa"), ("Gijón (El Musel)", "ES", 43.571, -5.693, r"regasificadora"), ("Sines", "PT", 37.938, -8.849, r"terminal de gás"),
    ("Montoir-de-Bretagne", "FR", 47.304, -2.141, r"méthanier"), ("Fos Cavaou", "FR", 43.42, 4.90, r"fosmax"), ("Fos Tonkin", "FR", 43.453, 4.852, r"méthanier"), ("Dunkerque", "FR", 51.035, 2.192, r"méthanier"),
    ("Zeebrugge", "BE", 51.352, 3.223, r"lng"), ("Gate, Rotterdam", "NL", 51.971, 4.059, r"^gate terminal"), ("EemsEnergyTerminal", "NL", 53.444, 6.853, r"eemsenergy"), ("Świnoujście", "PL", 53.91, 14.297, r"terminal lng"),
    ("Hamina", "FI", 60.518, 27.162, r"lng"), ("Panigaglia", "IT", 44.074, 9.832, r"rigassificatore"), ("Krk", "HR", 45.20, 14.534, r"ukapljeni"), ("Delimara", "MT", 35.827, 14.554, r"lng"),
    ("South Hook", "GB", 51.713, -5.08, r"lng"), ("Dragon", "GB", 51.706, -4.99, r"lng"), ("Isle of Grain", "GB", 51.451, 0.683, r"lng"), ("Revithoussa", "GR", 37.963, 23.403, r"lng|υφα|δεσφα"), ("Klaipėda", "LT", 55.66, 21.13, r"lng|sgd"),
    ("Inkoo", "FI", 60.0, 24.0, r"lng"), ("Wilhelmshaven", "DE", 53.64, 8.11, r"lng"), ("Brunsbüttel", "DE", 53.894, 9.192, r"lng"), ("Mukran", "DE", 54.49, 13.59, r"lng"), ("Alexandroupolis", "GR", 40.7, 25.9, r"lng|fsru"),
    ("Adriatic LNG", "IT", 45.09, 12.585, r"lng|gnl"), ("OLT Toscana", "IT", 43.645, 9.99, r"lng|gnl|olt"), ("Piombino", "IT", 42.93, 10.55, r"lng|gnl|fsru"), ("Ravenna", "IT", 44.46, 12.40, r"fsru|rigass"),
]
UGS = [
    ("Zsana", "HU", 46.423, 19.701, r"gáztár"), ("Pusztaederics", "HU", 46.657, 16.795, r"gáztár"), ("Kardoskút", "HU", 46.494, 20.715, r"földgáztár"), ("Hajdúszoboszló", "HU", 47.47, 21.36, r"gáztár"), ("Szőreg-1", "HU", 46.2, 20.2, r"gáztár"),
    ("Haidach", "AT", 47.998, 13.245, r"haidach"), ("Puchkirchen", "AT", 48.016, 13.573, r"puchkirchen"), ("Schönkirchen", "AT", 48.356, 16.70, r"speicher"), ("Tallesbrunn", "AT", 48.355, 16.778, r"speicher"), ("Nussdorf (7Fields)", "AT", 47.946, 12.981, r"nussdorf"), ("Oberkling (7Fields)", "AT", 48.072, 13.097, r"oberkling"), ("Pfaffstätt (7Fields)", "AT", 48.081, 13.124, r"pfaffstätt"),
    ("Láb", "SK", 48.453, 17.009, r"zásobník"), ("Dolní Bojanovice", "CZ", 48.868, 16.995, r"zásobník"), ("Uhřice", "CZ", 49.043, 16.934, r"zásobník"), ("Háje", "CZ", 49.658, 14.048, r"zásobník"), ("Štramberk", "CZ", 49.594, 18.092, r"zásobník"), ("Třanovice", "CZ", 49.715, 18.532, r"zásobník"), ("Dolní Dunajovice", "CZ", 48.86, 16.6, r"zásobník"), ("Tvrdonice", "CZ", 48.76, 17.0, r"zásobník"), ("Lobodice", "CZ", 49.4, 17.3, r"zásobník"),
    ("Mogilno", "PL", 52.65, 17.81, r"mogilno"), ("Kosakowo", "PL", 54.606, 18.454, r"kosakowo"), ("Wierzchowice", "PL", 51.475, 17.306, r"wierzchowice"), ("Husów", "PL", 50.008, 22.263, r"husów"), ("Strachocina", "PL", 49.627, 22.072, r"strachocina"), ("Swarzów", "PL", 50.198, 20.945, r"swarzów"), ("Brzeźnica", "PL", 50.091, 21.486, r"brzeźnica"), ("Bonikowo", "PL", 52.115, 16.553, r"bonikowo"), ("Daszewo", "PL", 54.06, 15.929, r"daszewo"),
    ("Inčukalns", "LV", 57.168, 24.696, r"inčukaln"), ("Lille Torup", "DK", 56.64, 9.414, r"gaslager"), ("Stenlille", "DK", 55.548, 11.623, r"gaslager"), ("Chiren", "BG", 43.35, 23.592, r"чирен"), ("Okoli", "HR", 45.595, 16.52, r"okoli"),
    ("Rehden", "DE", 52.615, 8.493, r"rehden"), ("Etzel", "DE", 53.451, 7.908, r"etzel"), ("Epe (Uniper)", "DE", 52.161, 7.004, r"e\.on"), ("Epe (RWE)", "DE", 52.176, 7.006, r"gasspeicheranlage"), ("Epe (Trianel)", "DE", 52.175, 6.984, r"trianel"), ("Epe (Eneco)", "DE", 52.181, 6.976, r"eneco"), ("Epe (Nuon)", "DE", 52.177, 7.007, r"nuon"),
    ("Bierwang", "DE", 48.125, 12.388, r"bierwang"), ("Breitbrunn", "DE", 47.922, 12.434, r"breitbrunn"), ("Inzenham-West (Schmidhausen)", "DE", 47.915, 12.039, r"speicher schmidhausen$"), ("Wolfersberg", "DE", 48.043, 11.818, r"wolfersberg"), ("Bad Lauchstädt", "DE", 51.427, 11.836, r"gasspeicher"), ("Staßfurt", "DE", 51.892, 11.556, r"staßfurt"), ("Peckensen", "DE", 52.801, 10.942, r"peckensen"), ("Rüdersdorf", "DE", 52.472, 13.807, r"erdgaskaverne"),
    ("Harsefeld", "DE", 53.44, 9.48, r"harsefeld"), ("Kraak", "DE", 53.423, 11.361, r"kraak"), ("Kiel-Rönne", "DE", 54.267, 10.20, r"kiel"), ("Empelde", "DE", 52.34, 9.649, r"empelde"), ("Uelsen", "DE", 52.505, 6.827, r"uelsen"), ("Kalle", "DE", 52.582, 6.891, r"kalle"), ("Stockstadt", "DE", 49.798, 8.503, r"^untertagegasspeicher"), ("Hähnlein", "DE", 49.743, 8.602, r"haehnlein"), ("Allmenhausen", "DE", 51.219, 10.711, r"allmenhausen"), ("Sandhausen", "DE", 49.327, 8.644, r"sandhausen$"), ("Frankenthal", "DE", 49.555, 8.405, r"frankenthal"), ("Xanten", "DE", 51.664, 6.427, r"xanten"),
    ("Jemgum", "DE", 53.27, 7.38, r"speicher"), ("Nüttermoor", "DE", 53.28, 7.44, r"speicher"), ("Huntorf", "DE", 53.19, 8.41, r"erdgas|gasspeicher"), ("Bernburg", "DE", 51.83, 11.72, r"speicher"), ("Fronhofen", "DE", 47.88, 9.5, r"speicher"),
    ("Bergermeer", "NL", 52.651, 4.718, r"bergermeer"), ("Norg (Langelo)", "NL", 53.091, 6.428, r"langelo"), ("Grijpskerk", "NL", 53.279, 6.313, r"grijpskerk"), ("Zuidwending", "NL", 53.083, 6.936, r"zuidwending"), ("Loenhout", "BE", 51.43, 4.65, r"loenhout"),
    ("Chémery", "FR", 47.389, 1.486, r"storengy"), ("Céré-la-Ronde", "FR", 47.282, 1.218, r"storengy"), ("Cerville-Velaine", "FR", 48.702, 6.299, r"storengy"), ("Hauterives", "FR", 45.241, 5.052, r"hauterives"), ("Tersanne", "FR", 45.22, 4.98, r"tersanne"), ("Étrez", "FR", 46.34, 5.2, r"stockage.*[ée]trez"), ("Manosque", "FR", 43.858, 5.793, r"geomethane"), ("Beynes", "FR", 48.843, 1.875, r"beynes"), ("Saint-Illiers", "FR", 48.983, 1.551, r"illiers"), ("Saint-Clair-sur-Epte", "FR", 49.214, 1.698, r"saint-clair"), ("Gournay-sur-Aronde", "FR", 49.525, 2.70, r"gournay"), ("Germigny-sous-Coulombs", "FR", 49.077, 3.129, r"germigny"), ("Lussagnet", "FR", 43.77, -0.23, r"t[ée]r[ée]ga|lussagnet"), ("Izaute", "FR", 43.76, -0.10, r"t[ée]r[ée]ga|izaute"),
    ("Cortemaggiore", "IT", 44.999, 9.959, r"cortemaggiore"), ("Settala", "IT", 45.452, 9.406, r"settala"), ("Sergnano", "IT", 45.428, 9.688, r"sergnano"), ("Ripalta", "IT", 45.315, 9.695, r"ripalta"), ("Brugherio", "IT", 45.563, 9.233, r"brugherio"), ("Bordolano", "IT", 45.286, 9.976, r"bordolano"), ("Minerbio", "IT", 44.611, 11.503, r"minerbio"), ("Sabbioncello", "IT", 44.80, 11.90, r"sabbioncello"), ("Fiume Treste", "IT", 42.024, 14.70, r"fiume treste"), ("Cornegliano", "IT", 45.28, 9.47, r"stoccaggio"),
    ("Yela", "ES", 40.808, -2.823, r"yela"), ("Serrablo", "ES", 42.549, -0.397, r"serrablo"), ("Gaviota", "ES", 43.443, -2.756, r"gaviota"), ("Carriço", "PT", 39.984, -8.854, r"armazenagem"),
    ("Bilche-Volytsko-Uherske", "UA", 49.36, 23.905, r"підземн|псг"), ("Opary", "UA", 49.394, 23.704, r"опар"), ("Bohorodchany", "UA", 48.817, 24.497, r"впзг|вупзг|псг"), ("Mryn", "UA", 51.058, 31.596, r"мрин"), ("Proletarske", "UA", 48.999, 35.156, r"пролетар"), ("Krasnopopivka", "UA", 49.107, 38.163, r"підземн"),
    ("Aldbrough", "GB", 53.814, -0.088, r"aldbrough"), ("Hornsea (Atwick)", "GB", 53.947, -0.207, r"atwick"), ("Hatfield Moor", "GB", 53.553, -0.959, r"hatfield"), ("Holford", "GB", 53.226, -2.408, r"holford"), ("Stublach", "GB", 53.234, -2.434, r"stublach"),
    ("Silivri", "TR", 41.109, 28.183, r"silivri"), ("Tuz Gölü", "TR", 38.61, 33.894, r"tuz g"),
    ("Bilciurești", "RO", 44.75, 25.85, r"[iî]nmagazinare|depozit|depogaz"), ("Urziceni", "RO", 44.7, 26.6, r"[iî]nmagazinare|depozit|depogaz"), ("Sărmășel", "RO", 46.75, 24.18, r"[iî]nmagazinare|depozit|depogaz"), ("Târgu Mureș", "RO", 46.5, 24.45, r"[iî]nmagazinare|depomure"), ("Banatski Dvor", "RS", 45.5, 20.5, r"складиште|skladište"),
]


def load(folder):
    out = {}
    for path in sorted(glob.glob(os.path.join(folder, "objects_*.jsonl"))) + sorted(glob.glob(os.path.join(folder, "sites_*.jsonl"))):
        with open(path, encoding="utf-8") as f:
            for line in f:
                q = json.loads(line)
                out[q["id"]] = dict(q, part="objects_" in path)
    return list(out.values())


def find(rows, la, lo, pattern, far=6.0):
    """A minta szerinti legközelebbi elem, legfeljebb 6 km-re a keresési helytől; a telephely területe előbbre való, mint egy-egy kapuja vagy tartálya."""
    rx, best = re.compile(pattern, re.I), None
    for q in rows:
        d = math.hypot((q["lat"] - la) * 111.2, (q["lon"] - lo) * 111.2 * math.cos(math.radians(la)))
        key = (q["part"], d)
        if d <= far and rx.search(q["name"] or "") and (best is None or key < best[0]):
            best = (key, q)
    return best


def main():
    rows, out, lost = load(sys.argv[1]), {"lng": [], "ugs": []}, []
    for kind, table in (("lng", LNG), ("ugs", UGS)):
        for name, c, la, lo, pattern in table:
            hit = find(rows, la, lo, pattern)
            if hit:
                out[kind].append([name, c, hit[1]["lat"], hit[1]["lon"]])
            else:
                lost.append("%s %s (%s)" % ("LNG" if kind == "lng" else "tároló", name, c))
        out[kind].sort(key=lambda x: (x[1], x[0]))
    text = ("/* EuroPhase – GFGasSites: földgáztárolók és LNG-terminálok helye. Generált fájl: scripts/build_gas_sites.py; kézzel ne módosítsd.\n"
            "   Forrás: © OpenStreetMap-közreműködők, ODbL 1.0 (https://www.openstreetmap.org/copyright), az Overture Maps %s kiadásából.\n"
            "   Sorok: [név, ország, szélesség, hosszúság]. A hely a térképi elem súlypontja; az üzemi állapotot a forrás nem közli. */\n"
            "(function (root) {\nconst D = %s;\nif (typeof module === \"object\" && module.exports) module.exports = D; else root.GFGasSites = D;\n})(typeof window !== \"undefined\" ? window : this);\n"
            % (RELEASE, json.dumps(dict(release=RELEASE, **out), ensure_ascii=False, separators=(",", ":"))))
    with open(os.path.join(ROOT, "assets", "gfgassites.js"), "w", encoding="utf-8") as f:
        f.write(text)
    print("%d LNG-terminál, %d tároló; nincs OpenStreetMap-eleme: %s" % (len(out["lng"]), len(out["ugs"]), "; ".join(lost) or "–"))


if __name__ == "__main__":
    main()
