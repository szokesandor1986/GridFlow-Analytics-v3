import json, re, sys
from playwright.sync_api import sync_playwright

BASE = sys.argv[1]
OUT = sys.argv[2]
WIDTH = int(sys.argv[3]) if len(sys.argv) > 3 else 1440
HU = re.compile(r"[áéíóöőúüűÁÉÍÓÖŐÚÜŰ]")
SECTIONS = ["most", "eromuvek", "piac", "halozat", "idojaras", "gaz", "elemzesek", "adattar", "modszertan"]

JS = r"""
() => {
  const hu = /[áéíóöőúüűÁÉÍÓÖŐÚÜŰ]/;
  const skipSel = 'script,style,textarea,code,pre,noscript,[data-i18n-ignore],[lang=hu]';
  const hits = [];
  const secOf = el => { const s = el.closest('section[id],main > [id],[data-spa-section],[id]'); return s ? (s.id || '') : ''; };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    const t = n.nodeValue.trim();
    if (!t || !hu.test(t)) continue;
    const p = n.parentElement;
    if (!p || p.closest(skipSel)) continue;
    hits.push({kind: 'text', text: t, tag: p.tagName.toLowerCase(), cls: (p.className && p.className.baseVal === undefined ? p.className : '') || '', sec: secOf(p)});
  }
  for (const el of document.querySelectorAll('[aria-label],[title],[placeholder],[alt],[data-l]')) {
    if (el.closest(skipSel)) continue;
    for (const a of ['aria-label', 'title', 'placeholder', 'alt', 'data-l']) {
      const v = el.getAttribute(a);
      if (v && hu.test(v)) hits.push({kind: a, text: v, tag: el.tagName.toLowerCase(), cls: (typeof el.className === 'string' ? el.className : ''), sec: secOf(el)});
    }
  }
  return hits;
}
"""

with sync_playwright() as pw:
    b = pw.chromium.launch()
    page = b.new_page(viewport={"width": WIDTH, "height": 900}, reduced_motion="reduce")
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    page.goto(BASE + "/index.html?demo&lang=en", wait_until="networkidle")
    for s in SECTIONS:
        try:
            page.evaluate("id => window.GFSpa && GFSpa.ensure && GFSpa.ensure(id)", s)
        except Exception as e:
            print("ensure fail", s, e)
    page.wait_for_timeout(800)
    page.evaluate("() => document.querySelectorAll('details').forEach(d => d.open = true)")
    h = page.evaluate("document.documentElement.scrollHeight")
    y = 0
    while y < h + 900:
        page.evaluate("y => window.scrollTo(0, y)", y)
        page.wait_for_timeout(120)
        y += 700
        h = page.evaluate("document.documentElement.scrollHeight")
    page.wait_for_timeout(1200)
    page.evaluate("() => window.GFI18n && GFI18n.set('en')")
    page.wait_for_timeout(1000)
    lang = page.evaluate("() => window.GFI18n && (typeof GFI18n.language === \"function\" ? GFI18n.language() : GFI18n.language)")
    hits = page.evaluate(JS)
    b.close()

json.dump({"lang": lang, "errors": errs, "hits": hits}, open(OUT, "w"), ensure_ascii=False, indent=0)
uniq = {h["kind"] + "|" + h["text"] for h in hits}
print("lang", lang, "hits", len(hits), "unique", len(uniq), "pageerrors", len(errs))
