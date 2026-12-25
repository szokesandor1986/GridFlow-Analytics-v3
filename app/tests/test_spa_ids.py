"""Az egyoldalas nézet egymás mellé tölti a modul-oldalakat: ha egy felirat azonosítója két oldalon azonos,
az aria-labelledby / aria-describedby / label[for] a másik fejezet feliratára mutat. Ez a teszt ezt fogja meg.
Futtatás:  python -I tests/test_spa_ids.py"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
index = (ROOT / "index.html").read_text(encoding="utf-8")
pages = ["index.html"] + sorted(set(re.findall(r'data-src="([\w-]+\.html)"', index)))


def markup(name):
    """A HTML a szkriptek és megjegyzések nélkül: a JavaScriptben összerakott szövegek nem számítanak."""
    text = (ROOT / name).read_text(encoding="utf-8")
    return re.sub(r"<script\b.*?</script>|<!--.*?-->", "", text, flags=re.S | re.I)


docs = {name: markup(name) for name in pages}
owners = {}
for name, text in docs.items():
    for i in re.findall(r'<[^>]*?\sid="([^"]+)"', text):
        owners.setdefault(i, set()).add(name)

fails, checked = [], 0
for name, text in docs.items():
    refs = []
    for value in re.findall(r'<[^>]*?\saria-(?:labelledby|describedby)="([^"]+)"', text):
        refs += value.split()
    refs += re.findall(r'<label\b[^>]*?\sfor="([^"]+)"', text)
    for ref in refs:
        checked += 1
        if len(owners.get(ref, ())) > 1:
            fails.append("%s: a(z) „%s” azonosító több oldalon is szerepel (%s)" % (name, ref, ", ".join(sorted(owners[ref]))))

assert len(pages) > 10 and checked > 20, "a teszt nem találta meg a modul-oldalakat vagy a hivatkozásokat (%d, %d)" % (len(pages), checked)
for line in sorted(set(fails)):
    print("  HIBA " + line)
print("test_spa_ids: %d oldal, %d hivatkozás, %d hiba" % (len(pages), checked, len(set(fails))))
sys.exit(1 if fails else 0)
