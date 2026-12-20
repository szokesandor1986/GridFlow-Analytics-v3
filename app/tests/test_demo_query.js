/* DEMO is a presence flag. Test the actual query expression at each caller. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const sites = {"aszaly.html":1, "europa.html":3, "hatarok.html":3};
for (const [file, count] of Object.entries(sites)) {
  const html = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
  const expressions = [...html.matchAll(/new URLSearchParams\(location\.search\)\.(?:get|has)\("demo"\)/g)].map(m=>m[0]);
  assert.equal(expressions.length,count,file+" query call sites");
  for (const expression of expressions) {
    for (const [query, expected] of [["?demo",true],["?demo=1",true],["?demo=&lang=en",true],["?lang=en",false],["",false]]) {
      const actual = vm.runInNewContext(expression,{URLSearchParams,location:{search:query}});
      assert.equal(Boolean(actual),expected,file+" "+expression+" "+query);
    }
  }
}
console.log("OK · seven actual DEMO query call sites (six previously broken), bare and valued flags, normal mode");
