"""Az angol címek (/en/…, E29) lapjai: a kész magyar oldalból ugyanaz a lap angol szöveggel.

A scripts/build_pages.py hívja. Mit cserél:
- [data-en] elem: az angol szöveg lesz a tartalom, a magyar a data-hu-ba kerül (a gf.js GF.texts így oda-vissza vált);
- minden más álló szöveg és felirat (aria-label, title, placeholder, alt): a scripts/pages/en.json fordítása; a magyar eredetit a
  data-orig viszi, a gfi18n.js ebből tud visszaváltani. Hiányzó fordításnál az építés megáll: félig magyar angol lap nem készülhet;
- src és href: az angol lap egy könyvtárral lejjebb van. Főoldalra mutató hivatkozás marad az /en/ alatt, a többi a gyökérbe visz.
"""
import html
import json
import re

TOKEN = re.compile(r"<!--.*?-->|<(?:script|style|noscript)\b.*?</(?:script|style|noscript)>|<[^>]+>|[^<]+", re.S | re.I)
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}
LABELS = ("aria-label", "title", "placeholder", "alt", "data-l")
LETTER = re.compile(r"[^\W\d_]")
# Név, mértékegység vagy eleve angol szöveg: mindkét nyelven ugyanaz.
SAME = {"Euro", "Phase", "EuroPhase", "European Energy Intelligence", "Safety first. Power always.", "v3 ·", "CO₂", "CO₂-",
        "English preview: some technical content and charts are still in Hungarian."}


def attribute(tag, name):
    m = re.search(r'\s%s="([^"]*)"' % re.escape(name), tag)
    return None if m is None else html.unescape(m.group(1))


def put(tag, name, value):
    """Beállítja vagy a nyitó címke végére írja az attribútumot."""
    text = ' %s="%s"' % (name, html.escape(value, quote=True))
    new, n = re.subn(r'\s%s="[^"]*"' % re.escape(name), lambda m: text, tag, count=1)
    return new if n else re.sub(r"\s*/?>$", lambda m: text + m.group(0), tag, count=1)


def move(tag, twins):
    """src és href az angol lapról nézve."""
    def one(m):
        name, url = m.group(1), html.unescape(m.group(2))
        if re.match(r"[a-z][a-z0-9+.-]*:|[#/?]|$", url, re.I):
            return m.group(0)
        file = re.split(r"[?#]", url)[0]
        if name == "href" and file in twins:
            return m.group(0)
        if name == "href" and file.endswith(".html"):
            head, sep, tail = url.partition("#")
            url = head + ("&" if "?" in head else "?") + "lang=en" + sep + tail
        return ' %s="../%s"' % (name, html.escape(url, quote=True))
    return re.sub(r'\s(src|href)="([^"]*)"', one, tag)


def english(page, words, twins, missing, marks=True):
    """page: a kész magyar HTML <body>-ja; words: {magyar: angol}; missing: ide gyűlnek a fordítás nélküli szövegek.

    marks=False: nem ír data-orig jelölést. Ilyen a JavaScript nélküli rész és a [data-i18n-ignore] doboz: az utóbbit a saját
    szkriptje mindkét nyelven maga tölti ki, a jelölést senki nem olvasná.
    """
    def word(text):
        if text in SAME or not LETTER.search(text):
            return None
        if text not in words:
            missing.add(text)
            return None
        return words[text]

    out, stack = [], []          # stack: (név, a címke helye az out listában, jelölés nélkül, data-en szöveg, hármasok)
    for m in TOKEN.finditer(page):
        t = m.group(0)
        if t.startswith("<!--") or re.match(r"<(?:script|style)\b", t, re.I):
            out.append(move(t, twins) if re.match(r"<script[^>]*\ssrc=", t) else t)
            continue
        if re.match(r"<noscript\b", t, re.I):
            open_, inner, close = re.match(r"(<noscript[^>]*>)(.*)(</noscript>)$", t, re.S | re.I).groups()
            own = re.match(r'\s*<(?:nav|p) class="ns', inner)      # a közös menü és tájékoztató: a build_pages.py nyelvenként írja
            out.append(open_ + (inner if own else english(inner, words, twins, missing, False)) + close)
            continue
        if t.startswith("</"):
            name = t[2:-1].strip().lower()
            while stack:
                top = stack.pop()
                if top[4]:
                    out[top[1]] = put(out[top[1]], "data-orig", json.dumps(top[4], ensure_ascii=False, separators=(",", ":")))
                if top[0] == name:
                    break
            out.append(t)
            continue
        if t.startswith("<"):
            name = re.match(r"<([\w-]+)", t).group(1).lower()
            bare = not marks or bool(stack and stack[-1][2]) or "data-i18n-ignore" in t
            triples, en = [], attribute(t, "data-en")
            for label in LABELS:
                hu = attribute(t, label)
                new = word(hu) if hu else None
                if new is not None:
                    if not bare:
                        triples.append([label, new, hu])
                    t = put(t, label, new)
            t = move(t, twins)
            out.append(t)
            if name in VOID or t.endswith("/>"):
                if triples:
                    out[-1] = put(out[-1], "data-orig", json.dumps(triples, ensure_ascii=False, separators=(",", ":")))
            else:
                stack.append((name, len(out) - 1, bare, en, triples))
            continue
        top = stack[-1] if stack else None
        hu = html.unescape(t.strip())
        if not hu:
            out.append(t)
        elif top and top[3] is not None:      # [data-en]
            out[top[1]] = put(out[top[1]], "data-hu", html.unescape(t))
            out.append(html.escape(top[3], quote=False))
        else:
            new = word(hu)
            if new is not None:
                if marks and top and not top[2]:
                    top[4].append(["", new, hu])
                t = t.replace(t.strip(), html.escape(new, quote=False))
            out.append(t)
    return "".join(out)
