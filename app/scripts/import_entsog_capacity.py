#!/usr/bin/env python3
"""Az ENTSOG–GIE „System Capacity Map” kapacitástáblájának beolvasása és ellenőrzése.

Használat (app/ könyvtárból):
    python scripts/import_entsog_capacity.py --fetch                       letölti a hivatalos Excelt a local/ könyvtárba, és feldolgozza
    python scripts/import_entsog_capacity.py --xlsx <fájl> [--out local]   egy már letöltött fájlból

Kimenet (mind a local/ könyvtárba, amely NEM része a tárnak és a közzétett oldalnak):
    gas-capacity-2026.json     a tábla sorai, ahogy a forrásban állnak (sorszámmal visszakereshetően)
    gas-interconnections.json  pontonként és irányonként rendezve; ezt olvassa a hálózati nézet
    gas-capacity-report.md     ellenőrzési jelentés

FELHASZNÁLÁSI FELTÉTEL. A www.entsog.eu feltételei (4.2. pont) az ENTSOG előzetes írásos hozzájárulása nélkül nem engedik a tartalom
közzétételét, továbbadását és származtatott mű készítését; a letöltés, a tárolás és a saját használat megengedett (4.1. pont).
Ezért sem az Excel, sem a belőle készült állomány nem kerülhet a nyilvános tárba vagy az oldalra, amíg az engedély nincs meg.

Szabályok:
  - Üres kapacitás: null. Sem az előző sorból, sem az ellenirányból nem töltjük ki. A közölt 0 az 0.
  - Összevont kapacitáscella: egyetlen közös érték több üzemeltetőpárra; egyszer számít.
  - Az összevont sorszám- és névcella minden alatta lévő sorra érvényes; a képlettel írt sorszámnak az Excelben tárolt eredménye kell.
  - Azonos sorszám, eltérő pontnév: külön pont (58.1, 58.2).
  - Azonos pont, azonos irány, több eltérő érték: a kisebb érvényes („lesser rule”), az eredetiek megmaradnak. Ellenirányra ez nem vonatkozik.
  - Virtuális pont (V) külön jelölve. A virtuális pont megjegyzésében néven nevezett fizikai pont nem adható össze vele.

Csak a szabványos könyvtárat használja."""
import argparse
import hashlib
import json
import os
import re
import sys
import urllib.request
import zipfile
from xml.etree import ElementTree

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
PAGE = "https://www.entsog.eu/maps"
PDF = "https://www.entsog.eu/sites/default/files/2026-01/ENTSOG_GIE_SYSCAP_2026_1600x1200_FULL_016_FLAT.pdf"
XLSX = "https://www.entsog.eu/sites/default/files/2026-03/System%20Capacity%20Map%202026%20-%20Capacities.xlsx"
SHA256 = "c89ea03d9f2d613849784400cb92fb9046b7c1f8b1d7f655f09da350919260fa"
REFERENCE = "2026-01-01"
SHEET, HEAD = "Capacities", 12
COLS = {"number": 2, "virtual": 3, "point": 4, "cap": 8, "from_op": 9, "from_cc": 10, "from_bz": 11, "to_op": 12, "to_cc": 13, "to_bz": 14}
SECTIONS = [("cross", r"^Cross-border IP within EU"), ("intra", r"^Intra-Balancing Zone"), ("import", r"^Import Cross-border IP"), ("lng", r"^LNG Entry")]
CC = {"UK": "GB"}                     # az oldal országkódjai; a forrás írásmódja a nyers állományban marad
NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main", "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships"}


# ---------------------------------------------------------------- az Excel olvasása
def column(ref):
    n = 0
    for ch in re.match(r"[A-Z]+", ref).group(0):
        n = n * 26 + ord(ch) - 64
    return n


def sheet(path, name=SHEET):
    """{(sor, oszlop): érték}, összevont tartományok. A képletes cellának az Excelben tárolt eredménye az értéke."""
    with zipfile.ZipFile(path) as z:
        if sum(i.file_size for i in z.infolist()) > 60e6:
            raise SystemExit("Túl nagy fájl.")
        root = lambda n: ElementTree.fromstring(z.read(n))  # noqa: E731
        shared = ["".join(t.text or "" for t in si.iter("{%s}t" % NS["m"])) for si in root("xl/sharedStrings.xml").findall("m:si", NS)] if "xl/sharedStrings.xml" in z.namelist() else []
        book = {s.get("name"): s.get("{%s}id" % NS["r"]) for s in root("xl/workbook.xml").find("m:sheets", NS)}
        if name not in book:
            raise SystemExit("Nincs „%s” munkalap: %s" % (name, ", ".join(book)))
        rel = {r.get("Id"): r.get("Target") for r in root("xl/_rels/workbook.xml.rels")}
        target = rel[book[name]].lstrip("/")
        xml = root(target if target.startswith("xl/") else "xl/" + target)
    cells = {}
    for c in xml.iter("{%s}c" % NS["m"]):
        v, kind = c.find("m:v", NS), c.get("t")
        if kind == "inlineStr":
            val = "".join(t.text or "" for t in c.iter("{%s}t" % NS["m"]))
        elif v is None or v.text is None:
            continue
        elif kind == "s":
            val = shared[int(v.text)]
        elif kind in ("str", "e"):
            val = None if kind == "e" else v.text
        else:
            val = float(v.text)
        if val is None or (isinstance(val, str) and not val.strip()):
            continue
        ref = c.get("r")
        cells[(int(re.search(r"\d+", ref).group(0)), column(ref))] = val
    merged = []
    for m in xml.iter("{%s}mergeCell" % NS["m"]):
        a, _, b = m.get("ref").partition(":")
        b = b or a
        merged.append((int(re.search(r"\d+", a).group(0)), column(a), int(re.search(r"\d+", b).group(0)), column(b)))
    return cells, merged


def words(v):
    return None if v is None else re.sub(r"\s+", " ", str(v)).strip() or None


def split_name(v):
    """Az első sor a pont neve, a többi a forrás megjegyzése."""
    parts = [words(x) for x in str(v).split("\n")]
    parts = [x for x in parts if x]
    return (parts[0] if parts else None), (" ".join(parts[1:]) or None)


# ---------------------------------------------------------------- a tábla sorai
def read(path):
    cells, merged = sheet(path)
    get = lambda r, c: cells.get((r, c))  # noqa: E731
    if not str(get(HEAD, COLS["number"]) or "").startswith("Number") or "capacity" not in str(get(HEAD, COLS["cap"]) or "").lower():
        raise SystemExit("A fejléc nem a %d. sorban van, vagy megváltozott a tábla felépítése." % HEAD)
    span = {}                                         # (sor, oszlop) -> az összevont tartomány első sora; csak függőleges összevonásnál
    for r0, c0, r1, c1 in merged:
        if r1 > r0 and r0 > HEAD:
            for r in range(r0, r1 + 1):
                for c in range(c0, c1 + 1):
                    span[(r, c)] = (r0, c0)
    last = max(r for r, _ in cells)
    rows, section, cur = [], None, None
    for r in range(HEAD + 1, last + 1):
        head = get(r, COLS["number"])
        if isinstance(head, str):
            hit = [k for k, rx in SECTIONS if re.match(rx, head.strip())]
            if not hit:
                raise SystemExit("Ismeretlen szakasz a %d. sorban: %r" % (r, head))
            section, cur = hit[0], None
            continue
        if head is not None:
            if head != int(head):
                raise SystemExit("Nem egész sorszám a %d. sorban: %r" % (r, head))
            cur = {"number": int(head), "virtual": False, "point": None, "note": None}
        if get(r, COLS["point"]) is not None and cur:
            name, note = split_name(get(r, COLS["point"]))
            cur = {"number": cur["number"], "virtual": str(get(r, COLS["virtual"]) or "").strip() == "V", "point": name, "note": note}
        ops = [words(get(r, COLS[k])) for k in ("from_op", "from_cc", "from_bz", "to_op", "to_cc", "to_bz")]
        for i, k in enumerate(("from_op", "from_cc", "from_bz", "to_op", "to_cc", "to_bz")):      # összevont üzemeltető vagy ország
            if ops[i] is None and (r, COLS[k]) in span:
                ops[i] = words(get(*span[(r, COLS[k])]))
        cap = get(r, COLS["cap"])
        if not any(ops) and cap is None:
            continue
        if cur is None or section is None:
            raise SystemExit("A %d. sor nem tartozik ponthoz." % r)
        if cap is not None and not isinstance(cap, float):
            raise SystemExit("Nem szám a kapacitás a %d. sorban: %r" % (r, cap))
        owner = span.get((r, COLS["cap"]), (r, 0))[0]
        rows.append(dict(row=r, section=section, **cur, capacity=cap, shares_row=owner if owner != r and get(owner, COLS["cap"]) is not None else None,
                         from_operator=ops[0], from_cc=ops[1], from_bz=ops[2], to_operator=ops[3], to_cc=ops[4], to_bz=ops[5]))
    return rows


# ---------------------------------------------------------------- pontok és irányok
def code(cc):
    return CC.get(cc, cc) if cc else None


def lesser(values):
    """Azonos pont, azonos irány: a legkisebb közölt érték. Hiányzó nem számít nullának."""
    v = [x for x in values if x is not None]
    return min(v) if v else None


def points(rows):
    groups, order = {}, []
    for r in rows:
        key = (r["section"], r["number"], r["point"])
        if key not in groups:
            groups[key] = []
            order.append(key)
        groups[key].append(r)
    names = {}
    for s, n, p in order:
        names.setdefault(n, []).append((s, n, p))
    out = []
    for key in order:
        g, same = groups[key], names[key[1]]
        dirs, seen = [], {}
        for r in g:
            a, b = code(r["from_cc"]), code(r["to_cc"])
            # az országon belüli pontnál (pl. tároló csatlakozása) az üzemeltetők különböztetik meg a két irányt
            k = (a, b) if a != b else (a, b, r["from_operator"], r["to_operator"])
            if r["section"] == "lng":
                k = ("lng", b)
            if k not in seen:
                seen[k] = {"from": a, "to": b, "capacity": None, "published": [], "operators": [], "rows": [], "from_bz": r["from_bz"], "to_bz": r["to_bz"]}
                dirs.append(seen[k])
            d = seen[k]
            d["rows"].append(r["row"])
            d["operators"].append([r["from_operator"], r["to_operator"]])
            if r["capacity"] is not None:
                d["published"].append({"row": r["row"], "capacity": r["capacity"]})
        for d in dirs:
            d["capacity"] = lesser([x["capacity"] for x in d["published"]])
            d["lesser_rule"] = len({x["capacity"] for x in d["published"]}) > 1
            d["shared"] = len(d["published"]) == 1 and len(d["operators"]) > 1
        note = g[0]["note"] or ""
        m = re.search(r"cluster capacity of ([\d.,]+) ?GWh", note, re.I)
        limit = None
        if m:
            t = m.group(1).rstrip(".,")
            limit = float(t.replace(".", "").replace(",", ".") if re.search(r",\d{1,2}$", t) else t.replace(",", ""))
        out.append({"id": "%d" % key[1] if len(same) == 1 else "%d.%d" % (key[1], same.index(key) + 1), "number": key[1], "name": key[2], "note": g[0]["note"], "section": key[0],
                    "virtual": g[0]["virtual"], "cluster_limit": limit, "covers": [], "merged_into": None, "directions": dirs})
    # a virtuális pont megjegyzésében néven nevezett fizikai pont benne van a virtuálisban
    plain = lambda s: re.sub(r"[^a-z]", "", (s or "").lower().translate(str.maketrans("éèêáàöüóőűíčšžť", "eeeaaouoouicszt")))  # noqa: E731
    for v in out:
        if v["virtual"] and v["note"]:
            v["covers"] = [p["id"] for p in out if not p["virtual"] and p["name"] and any(len(w) > 4 and w in plain(v["note"]) for w in map(plain, re.split(r"[/()]| - ", p["name"])))]
        if v["note"] and "merged into" in v["note"]:
            into = [p["id"] for p in out if p is not v and p["number"] == v["number"]]
            v["merged_into"] = into[0] if into else None
    return out


def border(pts, a, b):
    """Egy határ egy irányának összege: fizikai és virtuális külön. total: csak ha a virtuális pont egyik fizikaival sem fed át."""
    phys, virt, drop = [], [], {i for p in pts for i in p["covers"]} | {p["id"] for p in pts if p["merged_into"]}
    for p in pts:
        for d in p["directions"]:
            if d["from"] == a and d["to"] == b and a != b and d["capacity"] is not None and p["id"] not in drop:
                (virt if p["virtual"] else phys).append(d["capacity"])
    s = lambda v: round(sum(v), 3) if v else None  # noqa: E731
    return {"physical": s(phys), "virtual": s(virt), "total": s(phys + virt), "points": len(phys) + len(virt)}


# ---------------------------------------------------------------- ellenőrzési jelentés
def report(rows, pts, sha):
    num = [r for r in rows if r["capacity"] is not None]
    by = {k: sum(1 for r in num if r["section"] == k) for k, _ in SECTIONS}
    hu = {"cross": "határkeresztező pont", "intra": "kiegyenlítési zónán belüli pont", "import": "EU-n kívüli import", "lng": "LNG-belépési pont"}
    empty = [r for r in rows if r["capacity"] is None and r["shares_row"] is None]
    multi = {}
    for p in pts:
        multi.setdefault(p["number"], []).append(p["name"])
    spell = {}
    for r in rows:
        for c, z in ((r["from_cc"], r["from_bz"]), (r["to_cc"], r["to_bz"])):
            if c and z:
                spell.setdefault(c, set()).add(z)
    L = ["# ENTSOG–GIE System Capacity Map 2026 – ellenőrzési jelentés", "",
         "Forrás: %s" % XLSX, "SHA-256: `%s`%s" % (sha, " – egyezik a rögzített értékkel" if sha == SHA256 else " – **ELTÉR a rögzített értéktől (%s)**" % SHA256),
         "Referenciaidő: %s. Mértékegység: GWh/nap (műszaki fizikai kapacitás)." % REFERENCE, "",
         "| Szakasz | Számérték |", "|---|---|"] + ["| %s | %d |" % (hu[k], by[k]) for k, _ in SECTIONS] + ["| **összesen** | **%d** |" % len(num), "",
         "- Pontok: %d (ebből virtuális: %d), különböző sorszám: %d." % (len(pts), sum(p["virtual"] for p in pts), len(multi)),
         "- Kétirányú pont: %d; egyirányú: %d." % (sum(1 for p in pts if sum(d["capacity"] is not None for d in p["directions"]) > 1), sum(1 for p in pts if sum(d["capacity"] is not None for d in p["directions"]) == 1)),
         "- Több üzemeltetőpár közös kapacitása (összevont cella): %d irány." % sum(d["shared"] for p in pts for d in p["directions"]),
         "- Kisebb érték szabálya (azonos pont és irány, eltérő értékek): %d irány." % sum(d["lesser_rule"] for p in pts for d in p["directions"]),
         "- Valódi nulla: %d." % sum(r["capacity"] == 0 for r in num), "", "## Megadott irány kapacitás nélkül (null)", ""]
    L += ["- %d. sor: %s %s, %s → %s" % (r["row"], r["number"], r["point"], r["from_cc"], r["to_cc"]) for r in empty] or ["- nincs"]
    L += ["", "## Azonos sorszám, több pont", ""] + ["- %d: %s" % (n, "; ".join(v)) for n, v in sorted(multi.items()) if len(v) > 1]
    L += ["", "## Kettős számítás veszélye", ""] + ["- %s %s magában foglalja: %s" % (p["id"], p["name"], ", ".join(p["covers"])) for p in pts if p["covers"]] + ["- %s %s beolvadt ide: %s" % (p["id"], p["name"], p["merged_into"]) for p in pts if p["merged_into"]] + ["- %s %s: közös felső határ %s GWh/nap" % (p["id"], p["name"], p["cluster_limit"]) for p in pts if p["cluster_limit"]]
    L += ["", "## Eltérő zónanevek ugyanahhoz az országhoz (a forrásban)", ""] + ["- %s: %s" % (c, "; ".join(sorted(z))) for c, z in sorted(spell.items()) if len(z) > 1]
    L += ["", "## Irány hiányzó országkóddal", ""] + (["- %d. sor: %s, %s → %s" % (r["row"], r["point"], r["from_operator"], r["to_operator"]) for r in rows if r["section"] != "lng" and (not r["from_cc"] or not r["to_cc"])] or ["- nincs"])
    return "\n".join(L) + "\n", {"values": len(num), "sections": by, "points": len(pts), "virtual": sum(p["virtual"] for p in pts), "empty": [r["row"] for r in empty]}


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--xlsx")
    ap.add_argument("--fetch", action="store_true")
    ap.add_argument("--out", default=os.path.join(ROOT, "local"))
    a = ap.parse_args(argv)
    os.makedirs(a.out, exist_ok=True)
    path = a.xlsx or os.path.join(a.out, "entsog-syscap-2026.xlsx")
    if a.fetch:
        with urllib.request.urlopen(urllib.request.Request(XLSX, headers={"User-Agent": "Mozilla/5.0"}), timeout=90) as r, open(path, "wb") as f:
            f.write(r.read())
    with open(path, "rb") as f:
        sha = hashlib.sha256(f.read()).hexdigest()
    if sha != SHA256:
        print("FIGYELEM: a fájl ujjlenyomata eltér a rögzítettől: %s" % sha, file=sys.stderr)
    rows = read(path)
    pts = points(rows)
    text, sums = report(rows, pts, sha)
    src = {"title": "ENTSOG–GIE System Capacity Map 2026", "page": PAGE, "xlsx": XLSX, "pdf": PDF, "sha256": sha, "reference_date": REFERENCE, "unit": "GWh/d",
           "rights": "ENTSOG website terms, 4.2: no publication or derivative work without prior written consent. Local use only."}
    for name, data in (("gas-capacity-2026.json", {"schema": 1, "source": src, "summary": sums, "rows": rows}), ("gas-interconnections.json", {"schema": 1, "source": src, "summary": sums, "points": pts})):
        with open(os.path.join(a.out, name), "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(a.out, "gas-capacity-report.md"), "w", encoding="utf-8") as f:
        f.write(text)
    print(text)
    return 0


if __name__ == "__main__":
    sys.exit(main())
