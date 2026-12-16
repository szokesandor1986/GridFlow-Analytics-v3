const assert = require("node:assert/strict");
globalThis.GFI18n = {language:"hu"};
const original = require("../assets/gfiso-ccgt.js");
const schematic = require("../assets/gfiso-ccgt-flow.js");
const model = require("../assets/gfiso-ccgt-detailed.js");
assert.strictEqual(model.parts,original.parts);
const flowBefore = schematic.scene(), hu = model.scene();
assert.equal(model.parts.length,9);
assert.equal((hu.match(/role="button"/g)||[]).length,9);
assert.equal((hu.match(/data-ccgt-rotor="shaft"/g)||[]).length,22);
assert.equal((hu.match(/data-ccgt-rotor="fan"/g)||[]).length,1);
for (const name of ["air","fuel","exhaust","steam","exhaust-steam","condensate","feedwater","cooling-out","cooling-return","electricity"]) {
  assert.ok(hu.includes('data-ccgt-route="'+name+'"'),name);
}
assert.doesNotMatch(hu,/NaN|undefined|Infinity/);
assert.equal(model.scene(),hu);
assert.equal(schematic.scene(),flowBefore);
assert.match(hu,/aria-label="Gázturbina"/);
globalThis.GFI18n.language="en";
assert.match(model.scene(),/aria-label="Gas turbine"/);
assert.equal(model.scene().match(/role="button"/g).length,9);
console.log("OK · shared original descriptions, nine components, 22 coaxial rotors and fan, directional paths, bilingual deterministic geometry");
