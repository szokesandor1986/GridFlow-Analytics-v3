/* Az új oldal előnézetének (/uj/) átirányító rétege. A build_preview.py szúrja be az előnézet minden oldalába; az éles oldalon nincs jelen.
   Az előnézetnek nincs saját gyűjtése: a felsorolt adatfájlokat (és az azokra mutató hivatkozásokat) a főoldalról olvassa.
   root: az előnézet gyökere az oldalhoz képest ("./" vagy "../"), names: a főoldalon lévő adatfájlok és adatmappák neve. */
(function (scope, root, names) {
  "use strict";
  function map(url) {
    var base = new URL(root, scope.location.href), full;
    try { full = new URL(url, scope.document ? scope.document.baseURI : scope.location.href); } catch (e) { return url; }
    if (full.origin !== base.origin || full.pathname.indexOf(base.pathname) !== 0) return url;
    var rest = full.pathname.slice(base.pathname.length);
    if (names.indexOf(rest.split("/")[0]) < 0) return url;
    return new URL("../" + rest + full.search + full.hash, base).href;
  }
  scope.GFPreview = { map: map, names: names };
  var original = scope.fetch;
  scope.fetch = function (input, init) {
    if (typeof input === "string" || input instanceof URL) return original.call(scope, map(String(input)), init);
    var to = map(input.url);
    return original.call(scope, to === input.url ? input : new Request(to, input), init);
  };
  if (!scope.document || !scope.document.addEventListener) return;
  scope.document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest && e.target.closest("a[href]"); if (!a) return;
    var to = map(a.href); if (to !== a.href) a.href = to;
  }, true);
})(window, "__ROOT__", __NAMES__);
