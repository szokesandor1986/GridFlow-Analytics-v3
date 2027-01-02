#!/usr/bin/env python3
"""Európa földgázvezetékei, tárolói és LNG-termináljai az OpenStreetMapből – egyszeri letöltés az Overture Maps nyílt tárhelyéről.

Az Overture „base” témája az OpenStreetMap elemeit adja tovább változatlan geometriával és címkékkel (ODbL 1.0, © OpenStreetMap-közreműködők).
Az Overpass-kiszolgálók helyett azért innen, mert Európa egészét egy lépésben, a nyilvános lekérdezők terhelése nélkül adja.

Használat (app/ könyvtárból; pyarrow kell hozzá):
    python scripts/fetch_overture_gas.py <kimeneti könyvtár> [sites|objects|pipes] [fájlok sorszáma…]
Kimenet: sites_NN.jsonl és objects_NN.jsonl (név, üzemeltető, súlypont; területek, illetve mólók, platformok, tartályok) és pipes_NN.jsonl (címkék, vonal). A kész fájlt nem tölti le újra.
A feldolgozás: scripts/build_gas_sites.py és scripts/build_gas_network.py. A nyers letöltés nem kerül a tárolóba."""
import io
import json
import os
import re
import struct
import sys
import threading
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import pyarrow as pa
import pyarrow.compute as pc
import pyarrow.parquet as pq

BASE, RELEASE = "https://overturemaps-us-west-2.s3.amazonaws.com/", "2026-12-16.0"
BOX = (-12, 34, 46, 72)                                   # nyugat, dél, kelet, észak
LAND = ("industrial", "port", "dock", "storage", "works", "depot", "plant", "brownfield", "construction")
SITE = re.compile(r"\bLNG\b|\bGNL\b|gas ?storage|gasspeicher|untergrundspeicher|speicherstation|erdgaskaverne|kavernen|\bUGS\b|\bPMG\b|magazyn.*gazu|stockage.*gaz|storengy|geomethane|t[ée]r[ée]ga"
                  r"|stoccaggi.*gas|stogit|g[áa]zt[áa]ro[lz]|f[öo]ldg[áa]zt[áa]rol|z[áa]sobn[íi]k|gasopslag|aardgasbuffer|ПСГ|ПХГ|ПЗГ|газохранилище|підземн|almacenamiento|enag[aá]s|[îi]nmagazinare|podzemno skladi|gaslager"
                  r"|kr[āa]tuve|gaz.?depo|regasif|rigassif|terminal m[ée]thanier|armazenagem de g[áa]s|terminal de g[áa]s|gate terminal|eemsenergy|saggas|reganosa|bahía bizkaia gas|ukapljeni", re.I)


class Remote(io.RawIOBase):
    """Parquet-fájl a tárhelyen: csak a kért részek töltődnek le."""

    def __init__(self, key, size):
        self.url, self.n, self.p = BASE + key, size, 0

    def seekable(self):
        return True

    def readable(self):
        return True

    def tell(self):
        return self.p

    def seek(self, off, whence=0):
        self.p = off if whence == 0 else self.p + off if whence == 1 else self.n + off
        return self.p

    def read(self, n=-1):
        n = self.n - self.p if n < 0 else min(n, self.n - self.p)
        if n <= 0:
            return b""
        req = urllib.request.Request(self.url, headers={"Range": "bytes=%d-%d" % (self.p, self.p + n - 1), "User-Agent": "static-map-build/1.0"})
        for k in range(4):
            try:
                with urllib.request.urlopen(req, timeout=90) as r:
                    d = r.read()
                break
            except OSError:
                if k == 3:
                    raise
        self.p += len(d)
        return d

    def readinto(self, b):
        d = self.read(len(b))
        b[:len(d)] = d
        return len(d)


def listing(kind):
    with urllib.request.urlopen(BASE + "?list-type=2&prefix=release/%s/theme=base/type=%s/" % (RELEASE, kind), timeout=60) as r:
        return [(k, int(n)) for k, n in re.findall(r"<Key>(.*?)</Key>.*?<Size>(\d+)</Size>", r.read().decode())]


def points(b):
    """Egy WKB-geometria pontjai (sokszögnél a külső gyűrű)."""
    def one(o):
        e = "<" if b[o] == 1 else ">"
        t = struct.unpack_from(e + "I", b, o + 1)[0] & 0xFF
        o += 5
        if t == 1:
            return [struct.unpack_from(e + "dd", b, o)], o + 16
        n = struct.unpack_from(e + "I", b, o)[0]
        o += 4
        if t == 2:
            return [struct.unpack_from(e + "dd", b, o + 16 * i) for i in range(n)], o + 16 * n
        out = []
        for k in range(n):
            if t == 3:
                m = struct.unpack_from(e + "I", b, o)[0]
                o += 4
                part = [struct.unpack_from(e + "dd", b, o + 16 * i) for i in range(m)]
                o += 16 * m
                out = part if k == 0 else out
            else:
                part, o = one(o)
                out += part
        return out, o
    return one(0)[0]


def pick(kind, f, g):
    """Egy sorcsoport ide tartozó sorai."""
    if kind == "pipes":
        mask = pc.equal(f.read_row_group(g, columns=["class"])["class"], "pipeline")
    else:
        t = f.read_row_group(g, columns=["class", "names.primary"])
        names = [x and x.get("primary") for x in t["names"].to_pylist()]
        mask = pa.array([(kind == "objects" or c in LAND) and bool(n) and bool(SITE.search(n)) for c, n in zip(t["class"].to_pylist(), names)])
    if not pc.sum(mask).as_py():
        return []
    out = []
    for q in f.read_row_group(g, columns=["id", "class", "geometry", "names", "source_tags"]).filter(mask).to_pylist():
        tags, name, p = dict(q["source_tags"] or []), (q["names"] or {}).get("primary"), points(q["geometry"])
        if kind == "pipes":
            if re.search("gas", (tags.get("substance") or "") + (tags.get("type") or ""), re.I):
                out.append({"id": q["id"], "name": name, "tags": tags, "line": [[round(x, 5), round(y, 5)] for x, y in p]})
        else:
            lo, la = sum(x for x, _ in p) / len(p), sum(y for _, y in p) / len(p)
            out.append({"id": q["id"], "name": name, "op": tags.get("operator"), "class": q["class"], "lat": round(la, 4), "lon": round(lo, 4)})
    return out


def one_file(kind, i, key, size, path):
    meta = pq.ParquetFile(Remote(key, size)).metadata
    col = {meta.schema.column(k).path: k for k in range(meta.num_columns)}
    groups, local = [], threading.local()
    for g in range(meta.num_row_groups):
        s = lambda n: meta.row_group(g).column(col["bbox." + n]).statistics                     # noqa: B023, E731 – azonnal kiértékelődik
        if s("xmax").max >= BOX[0] and s("xmin").min <= BOX[2] and s("ymax").max >= BOX[1] and s("ymin").min <= BOX[3]:
            groups.append(g)

    def job(g):
        if not hasattr(local, "f"):
            local.f = pq.ParquetFile(Remote(key, size), metadata=meta)
        return pick(kind, local.f, g)
    n = 0
    with open(path + ".part", "w", encoding="utf-8") as w, ThreadPoolExecutor(6) as pool:
        for rows in pool.map(job, groups):
            n += len(rows)
            w.writelines(json.dumps(x, ensure_ascii=False) + "\n" for x in rows)
    os.replace(path + ".part", path)
    print("%s %02d: %d sorcsoport, %d elem" % (kind, i, len(groups), n), flush=True)


def main():
    out, kinds = sys.argv[1], [sys.argv[2]] if len(sys.argv) > 2 else ["sites", "objects", "pipes"]
    only = {int(x) for x in sys.argv[3:]}
    os.makedirs(out, exist_ok=True)
    for kind in kinds:
        for i, (key, size) in enumerate(listing("land_use" if kind == "sites" else "infrastructure")):
            path = os.path.join(out, "%s_%02d.jsonl" % (kind, i))
            if (not only or i in only) and not os.path.exists(path):
                one_file(kind, i, key, size, path)


if __name__ == "__main__":
    main()
