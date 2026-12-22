#!/usr/bin/env python3
"""Lezáratlan CSS-blokk elleni őrteszt: a HTML <style> blokkok és az assets/*.css kapcsos zárójelei párban állnak."""
import glob
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def balanced(css):
    css = re.sub(r"/\*.*?\*/|\"(?:\\.|[^\"\\\n])*\"|'(?:\\.|[^'\\\n])*'", "", css, flags=re.S)
    depth = 0
    for ch in css:
        depth += {"{": 1, "}": -1}.get(ch, 0)
        if depth < 0:
            return False
    return depth == 0


def main():
    bad, count = [], 0
    for path in sorted(glob.glob(os.path.join(ROOT, "**", "*.html"), recursive=True)):
        with open(path, encoding="utf-8") as fh:
            html = re.sub(r"<script\b.*?</script>", "", fh.read(), flags=re.S | re.I)
        for i, css in enumerate(re.findall(r"<style[^>]*>(.*?)</style>", html, flags=re.S | re.I), 1):
            count += 1
            if not balanced(css):
                bad.append("%s <style> #%d" % (os.path.relpath(path, ROOT), i))
    for path in sorted(glob.glob(os.path.join(ROOT, "assets", "*.css"))):
        count += 1
        with open(path, encoding="utf-8") as fh:
            if not balanced(fh.read()):
                bad.append(os.path.relpath(path, ROOT))
    if bad or not count:
        print("HIBA: lezáratlan vagy fölös kapcsos zárójel: %s" % (", ".join(bad) or "nincs vizsgált CSS"))
        return 1
    print("CSS zárójelek rendben (%d blokk/fájl)" % count)
    return 0


if __name__ == "__main__":
    sys.exit(main())
