// A hálózatielem-kereső (GFNetworkInspector.matches) illesztési szabályai.
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm"), assert = require("node:assert");
const window = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../assets/gfnetwork-inspector.js"), "utf8"), { window });
const m = window.GFNetworkInspector.matches;
const pecs = "Pécs alállomás alállomás 400 kV", line = "380–400 kV Ausztria AT távvezeték határkeresztező";
assert(m(pecs, null, ""), "üres keresés mindent ad");
assert(m(pecs, null, "pecs"), "ékezet nélkül is");
assert(m(pecs, null, "PÉCS 400"), "több szó, kis-/nagybetű nélkül");
assert(!m(pecs, null, "pécs 220"), "minden szónak illeszkednie kell");
assert(m(line, 57, "ausztria 400"), "ország és feszültség");
assert(m(line, 57, "#57"), "sorszám");
assert(!m(line, 57, "#5"), "a sorszám pontos egyezés");
assert(!m(line, 400, "750"), "más feszültség");
assert(!m("220 kV Magyarország HU távvezeték", 400, "400"), "a sima szám nem a sorszámot keresi");
assert(!m(pecs, null, "#"), "alállomásnak nincs sorszáma");
console.log("MINDEN OK");
