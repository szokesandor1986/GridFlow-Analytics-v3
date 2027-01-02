"""Egy főoldal egymás mellé tölti a moduljait: ha egy felirat azonosítója két betöltött részben azonos,
az aria-labelledby / aria-describedby / label[for] a másik szakasz feliratára mutat. Ez a teszt ezt fogja meg, oldalanként.
Futtatás:  python -I tests/test_spa_ids.py"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
MAIN = ["index.html", "magyarorszag.html", "orszagok.html", "egynap.html", "magyar-idojaras.html", "magyar-aszaly.html", "eromuvek.html", "magyar-eromuvek.html", "piac.html", "magyar-piac.html", "magyar-halozat.html", "stabilitas.html", "frekvencia.html", "kiegyenlites.html", "rampak.html", "tarolas.html", "gaz.html", "gaz-halozat.html", "magyar-foldgaz.html", "elemzesek.html", "magyar-elemzesek.html", "magyar-evek.html", "tudasbazis.html", "egyensuly.html", "kerdesek.html", "orszagok-tablazat.html", "adatok.html", "technologia.html"]


def markup(name):
    """A HTML a szkriptek és megjegyzések nélkül: a JavaScriptben összerakott szövegek nem számítanak."""
    text = (ROOT / name).read_text(encoding="utf-8")
    return re.sub(r"<script\b.*?</script>|<!--.*?-->", "", text, flags=re.S | re.I)


fails, checked, modules = [], 0, set()
for main in MAIN:
    loaded = sorted(set(re.findall(r'data-src="([\w-]+\.html)"', (ROOT / main).read_text(encoding="utf-8"))))
    if "modul-eromuvek.html" in loaded:
        loaded.append("muszaki.html")            # az erőműmodul tölti be
    modules.update(loaded)
    docs = {name: markup(name) for name in [main] + loaded}
    owners = {}
    for name, text in docs.items():
        for i in re.findall(r'<[^>]*?\sid="([^"]+)"', text):
            owners.setdefault(i, set()).add(name)
    for name, text in docs.items():
        refs = []
        for value in re.findall(r'<[^>]*?\saria-(?:labelledby|describedby|controls)="([^"]+)"', text):
            refs += value.split()
        refs += re.findall(r'<label\b[^>]*?\sfor="([^"]+)"', text)
        for ref in refs:
            checked += 1
            if len(owners.get(ref, ())) > 1:
                fails.append("%s: %s: a(z) „%s” azonosító több betöltött részben is szerepel (%s)" % (main, name, ref, ", ".join(sorted(owners[ref]))))
    # a szakaszhorgonyok (menü, régi hivatkozások) egyértelműek
    for i in re.findall(r'<section id="([\w-]+)" class="spa-', docs[main]):
        checked += 1
        if len(owners[i]) > 1:
            fails.append("%s: a(z) „%s” szakasz azonosítója egy betöltött modulban is szerepel (%s)" % (main, i, ", ".join(sorted(owners[i]))))

assert len(modules) > 14 and checked > 20, "a teszt nem találta meg a modul-oldalakat vagy a hivatkozásokat (%d, %d)" % (len(modules), checked)
for line in sorted(set(fails)):
    print("  HIBA " + line)
print("test_spa_ids: %d oldal, %d modul, %d hivatkozás, %d hiba" % (len(MAIN), len(modules), checked, len(set(fails))))
sys.exit(1 if fails else 0)
