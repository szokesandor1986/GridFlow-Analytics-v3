"""Minden belső hivatkozás létező oldalra, létező részre és ismert paraméterrel mutat (E52). Böngésző nélkül, a forrásból.
Előzmény: a gázerőművek listájának 14 országhivatkozása orszagok.html?c=NL alakú volt, amit az országoldal nem ismer; a minőségi címkék
modszertan.html#minoseg hivatkozása pedig egy zárt lenyílónál állt meg. Futtatás:  python -I tests/test_hivatkozasok.py"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import build_pages as bp                                                     # noqa: E402

# Mit olvas ki az oldal a címéből. Új paraméterhez ide is új sor kell; a teszt megnézi, hogy a kód tényleg olvassa-e.
PARAMS = {"index.html": {"r"}, "orszagok.html": {"orszag"}, "technologia.html": {"t", "nezet"}, "tarolas.html": {"tarozo"}, "magyar-eromuvek.html": {"p"}, "stabilitas.html": {"dp"}, "eromuvek.html": {"e", "nezet", "t"}}
READERS = {"r": "gfeuropa.js", "orszag": "gforszag.js", "t": "gftechpage.js", "tarozo": "gftarolas.js", "nezet": "gfengineering.js", "p": "gfpage.js", "e": "gferomuvek.js"}
COMMON = {"demo", "lang", "modul"}
LINK = re.compile(r"(?<![\w/.-])((?:\.\./)?(?:(?:en|adatelemzesek|demo-elemzesek)/)?([\w-]+\.html))(\?[^\"'#`<>\s)}]*)?(?:#([\w-]*))?")
FAIL = []


def check(ok, msg):
    if not ok:
        FAIL.append(msg)
        print("  HIBA " + msg)


def read(path):
    return (ROOT / path).read_text(encoding="utf-8")


def main():
    parts = bp.bodies()
    routes, deep = bp.routes(parts), bp.deep(parts)
    country = {c[0] for c in bp.countries()}
    tech = set(re.findall(r'"id": ?"(\w+)"', read("assets/gftech.js"))) or None
    sources = [p.relative_to(ROOT).as_posix() for g in ("assets/*.js", "scripts/pages/*.html", "*.html", "adatelemzesek/*.html") for p in sorted(ROOT.glob(g))]
    main_pages, seen, count = {p["file"] for p in bp.PAGES}, set(), 0

    def anchor_ok(page, a):
        if page in parts:
            body_ids = set(re.findall(r'\sid="([\w-]+)"', parts[page]))
            to = bp.ALIAS.get(a, a)
            if a.endswith("-"):                                              # a kód fűzi hozzá a végét („#adatlap-” + azonosító): legyen ilyen kezdetű cél
                return any(i.startswith(a) for i in {*body_ids, *deep.get(page, {}), *(k for k, v in routes.items() if v == page)})
            return a in body_ids or a in deep.get(page, {}) or routes.get(to) in main_pages
        return re.search(r'\sid="%s"' % re.escape(a), read(page)) is not None

    for f in sources:
        if f in main_pages:
            continue                                                         # az építő írja a scripts/pages forrásból
        text = read(f)
        if f == "assets/gf.js":
            text = re.sub(r"// \[oldalak\].*?// \[/oldalak\]", "", text, flags=re.S)
        text = re.sub(r"<script data-spa-skip>.*?</script>", "", text)
        text = re.sub(r"^\s*(?://|/?\*).*$|\s//\s.*$", "", text, flags=re.M) if f.endswith(".js") else text      # a megjegyzések példái nem hivatkozások
        folder = "adatelemzesek" if f.startswith("adatelemzesek/") else ""
        for m in LINK.finditer(text):
            whole, path, name, query, anchor = m.group(0), m.group(1), m.group(2), (m.group(3) or "")[1:], m.group(4)
            key = (f, whole)
            if key in seen:
                continue
            seen.add(key)
            count += 1
            page = path.replace("../", "").replace("en/", "")
            if folder and "/" not in path:
                page = folder + "/" + page
            if not (ROOT / page).exists():
                # x.html a kódban mezőnév is lehet (d.html = …), és az elemzések jegyzéke mappa nélküli neveket is ír
                field = not query and not anchor and text[m.end():m.end() + 1] not in "\"'`"
                check(field or any((ROOT / d / name).exists() for d in ("adatelemzesek", "demo-elemzesek")), f"{f}: {whole} – nincs ilyen oldal")
                continue
            for pair in filter(None, query.replace("&amp;", "&").split("&")):
                k, _, v = pair.partition("=")
                check(k in COMMON or k in PARAMS.get(name, ()), f"{f}: {whole} – a(z) {name} nem ismeri a(z) {k} paramétert")
                check(k != "orszag" or not v or v in country, f"{f}: {whole} – ismeretlen ország")
                check(k != "t" or not v or not tech or v in tech, f"{f}: {whole} – ismeretlen technológia")
            if anchor:
                check(anchor_ok(page, anchor), f"{f}: {whole} – nincs ilyen rész")
    check(count > 200, f"a kereső megtalálja a hivatkozásokat ({count})")
    for k, js in READERS.items():
        check(re.search(r'(?:get|has)\("%s"\)|\[\?&\]%s=' % (k, k), read("assets/" + js)), f"assets/{js}: olvassa a(z) {k} paramétert")
    check('q0.get("t")' in read("assets/gferomuvek.js"), "assets/gferomuvek.js: olvassa a t paramétert (a térkép típusszűrője)")
    # a menü és az ugrósorok címei
    for p in bp.PAGES:
        for i, _, _ in p.get("nav", ()):
            check(anchor_ok(p["file"], i), f"{p['file']}#{i}: az ugrósor pontja létezik")
        check('role="tab"' not in parts[p["file"]], f"{p['file']}: nincs fül, minden szakasz nyitva van (E54)")
    # a felmérés címei böngésző nélkül is ellenőrizhetők
    for x in json.loads(read("tests/funkciok.json")):
        m = re.fullmatch(r"([\w-]+\.html)(?:\?[^#]*)?#([\w-]+)", x["cim"] or "")
        if m and m[1] in parts:
            if m[1] == "technologia.html" or m[2].startswith("cx"):
                continue                                                     # a technológiai lap és az országlap részeit a kód teszi ki: a test_funkciok_browser nézi
            check(anchor_ok(m[1], m[2]), f"{x['id']} {x['cim']}: létező rész")
    print(f"Hivatkozások: {count} belső hivatkozás {len(sources)} fájlban, {len(FAIL)} hiba")
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())
