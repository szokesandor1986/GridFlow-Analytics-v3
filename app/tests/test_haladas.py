"""A haladási napló (docs/35-haladas.md) rendje: az összeolvasztások könnyen megkettőznek egy sort, vagy benne hagynak egy helyfoglalót.
  - az Állapot táblában minden csomag egyszer szerepel, van állapota és létező formájú pull request hivatkozása;
  - ami a táblában áll, annak van naplórésze (vagy egy másik csomag naplórésze megemlíti);
  - a napló által hivatkozott docs/*.md fájlok léteznek.
Futtatás:  python -I tests/test_haladas.py"""
import re
import sys
from collections import Counter
from pathlib import Path

DOCS = Path(__file__).resolve().parents[1] / "docs"
text = (DOCS / "35-haladas.md").read_text(encoding="utf-8")
fails = 0


def check(cond, what):
    global fails
    fails += not cond
    print(("  ok   " if cond else "  HIBA ") + what)


table = re.search(r"\n## Állapot\n(.*?)\n## ", text, re.S).group(1)
rows = [[c.strip() for c in line.strip().strip("|").split("|")] for line in table.splitlines() if re.match(r"\|\s*E\d", line)]
names = [r[0].split()[0] for r in rows]
check(len(rows) >= 40, "a táblázat beolvasható (%d sor)" % len(rows))
twice = [n for n, k in Counter(names).items() if k > 1]
check(not twice, "minden csomag egyszer szerepel %s" % twice)
check(all(len(r) == 3 and r[1] for r in rows), "minden sorban három cella van, kitöltött állapottal")
bad = [r[0] for r in rows if not re.search(r"\(https://github\.com/[\w.-]+/[\w.-]+/pull/\d+\)", r[2])]
check(not bad, "minden sorban van hivatkozás a pull requestre %s" % bad)
check("PRLINK" not in text, "nem maradt benne helyfoglaló")
check(not re.search(r"^(<{7}|={7}|>{7})", text, re.M), "nem maradt benne összeolvasztási jel")
heads = " ".join(re.findall(r"^#{2,4} .*$", text, re.M))
lost = [n for n in names if not re.search(r"\b%s\b" % n, heads) and len(re.findall(r"\b%s\b" % n, text)) < 2]
check(not lost, "minden csomagról szól a napló %s" % lost)
gone = [f for f in sorted(set(re.findall(r"(?:docs/)?(\d\d-[a-z0-9-]+\.md)", text))) if not (DOCS / f).exists()]
check(not gone, "a hivatkozott leírások léteznek %s" % gone)
print("%d hiba" % fails)
sys.exit(1 if fails else 0)
