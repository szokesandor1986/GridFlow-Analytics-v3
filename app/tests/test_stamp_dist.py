"""A közzététel utolsó ellenőrzése (scripts/stamp_dist.py) a valós forrásfájlokkal (gf.js, index.html) és ideiglenes adatfájlokkal.
Futtatás:  python -I tests/test_stamp_dist.py
"""
import importlib.util
import json
import pathlib
import shutil
import tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("stamp_dist", ROOT / "scripts" / "stamp_dist.py")
sd = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sd)


def dist_with(files):
    d = pathlib.Path(tempfile.mkdtemp(prefix="gf-dist-"))
    (d / "assets").mkdir()
    shutil.copy(ROOT / "assets" / "gf.js", d / "assets" / "gf.js")
    shutil.copy(ROOT / "index.html", d / "index.html")
    for name, text in files.items():
        p = d / name
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text, encoding="utf-8")
    return d


DATA = json.dumps({"generated_utc": "2026-12-23T21:38:24Z", "demo": False})
RUN = ["--sha", "0123456789abcdef", "--data-sha", "fedcba9876543210", "--run", "42"]

# 1. rendes csomag: a demó kikapcsolva, a lábléc a valós azonosítót mutatja
d = dist_with({"data.json": DATA, "hist/manifest.json": '{"generated_utc": "2026-12-23T12:23:11Z"}'})
assert sd.main([str(d), *RUN]) == 0
gf = (d / "assets" / "gf.js").read_text(encoding="utf-8")
page = (d / "index.html").read_text(encoding="utf-8")
assert "var DEMO_ALLOWED = false;" in gf and sd.SWITCH not in gf
assert "<code>0123456</code>" in page and "<code>fedcba9</code>" in page
assert "2026-12-23 21:38 UTC" in page and "2026-12-23 12:23 UTC" in page and "helyi fejlesztői változat" not in page
build = json.loads((d / "build.json").read_text(encoding="utf-8"))
assert build["app_sha"] == "0123456789abcdef" and build["run_id"] == "42" and build["data"]["data.json"] == "2026-12-23T21:38:24Z"
print("1 OK  build-azonosító, demó kikapcsolva")

# a különálló lapok verziósora is a valós azonosítót kapja, nincs benne régi (v2, dátumos) felirat
d = dist_with({"data.json": DATA, "europa.html": (ROOT / "europa.html").read_text(encoding="utf-8")})
assert sd.main([str(d), *RUN]) == 0 and "<code>0123456</code>" in (d / "europa.html").read_text(encoding="utf-8")
pages = [p for p in ROOT.glob("*.html") if sd.VER.search(p.read_text(encoding="utf-8"))]
assert len(pages) >= 7 and not any("Oldalverzió: v2" in p.read_text(encoding="utf-8") for p in ROOT.glob("*.html"))
print("1b OK modul-lapok verziósora")

# mind a kilenc főoldal lábléce a valós azonosítót kapja; ha egyikből hiányzik a sor, nincs közzététel
MAIN = sorted(p.name for p in ROOT.glob("*.html") if " data-gf-page=" in p.read_text(encoding="utf-8"))
texts = {n: (ROOT / n).read_text(encoding="utf-8") for n in MAIN}
d = dist_with({"data.json": DATA, **texts})
assert len(MAIN) == 11 and sd.main([str(d), *RUN]) == 0
assert all("<code>0123456</code>" in (d / n).read_text(encoding="utf-8") for n in MAIN)
assert sd.main([str(dist_with({"data.json": DATA, "piac.html": texts["piac.html"].replace('id="gfBuild"', "")})), *RUN]) == 1
english = {"en/" + n: (ROOT / "en" / n).read_text(encoding="utf-8") for n in MAIN}
d = dist_with({"data.json": DATA, "hist/manifest.json": '{"generated_utc": "2026-12-23T12:23:11Z"}', **texts, **english})
assert sd.main([str(d), *RUN]) == 0
page = (d / "en" / "piac.html").read_text(encoding="utf-8")
line = sd.FOOT.search(page).group(0)
assert ">Site version:</span> v3" in line and ">flows and generation</span>" in line and "<code>0123456</code>" in line and "2026-12-23 12:23 UTC" in line
assert "Oldalverzió" not in sd.re.sub(r'data-orig="[^"]*"', "", line) and json.loads(sd.html.unescape(sd.re.search(r'data-orig="([^"]*)"', line).group(1))) == [["", "Site version:", "Oldalverzió:"]]
assert "Oldalverzió:" in sd.FOOT.search((d / "piac.html").read_text(encoding="utf-8")).group(0)
assert sd.main([str(dist_with({"data.json": DATA, "en/piac.html": english["en/piac.html"].replace('id="gfBuild"', "")})), *RUN]) == 1
assert {label for _, label in sd.PACKAGES} <= set(sd.ENGLISH), "minden adatcsomagnak van angol neve"
print("1c OK főoldalak lábléce, angolul is")

# 2. demófájl vagy demóadat: nem tehető közzé
assert sd.main([str(dist_with({"data.json": DATA, "demo-data.json": "{}"})), *RUN]) == 1
assert sd.main([str(dist_with({"data.json": DATA, "demo-hist/manifest.json": "{}"})), *RUN]) == 1
assert sd.main([str(dist_with({"data.json": DATA, "gas.json": '{"demo": true}'})), *RUN]) == 1
print("2 OK  demóadat -> nincs közzététel")

# 3. a data.json hiányzik vagy sérült: nincs közzététel; más sérült fájl kimarad
assert sd.main([str(dist_with({})), *RUN]) == 1
assert sd.main([str(dist_with({"data.json": "{\"a\": NaN}"})), *RUN]) == 1
assert sd.main([str(dist_with({"data.json": "<html>404</html>"})), *RUN]) == 1
d = dist_with({"data.json": DATA, "weather.json": '{"generated_utc": "2026', "europe.json": '{"v": Infinity}'})
assert sd.main([str(d), *RUN]) == 0 and not (d / "weather.json").exists() and not (d / "europe.json").exists()
print("3 OK  sérült fájlok")

# 4. a forrásban a demó engedélyezve marad (fejlesztői előnézet), és a kapcsoló pontosan egy van
src = (ROOT / "assets" / "gf.js").read_text(encoding="utf-8")
assert src.count(sd.SWITCH) == 1 and len(sd.FOOT.findall((ROOT / "index.html").read_text(encoding="utf-8"))) == 1
print("4 OK  fejlesztői forrás változatlan viselkedésű")
print("MINDEN TESZT ÁTMENT")
