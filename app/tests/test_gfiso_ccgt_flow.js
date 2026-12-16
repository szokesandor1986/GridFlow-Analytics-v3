const assert = require("node:assert/strict");
globalThis.GFI18n = {language:"hu"};
const model = require("../assets/gfiso-ccgt-flow.js");
const hu = model.scene();
const ids = model.parts.map(p=>p[0]);
assert.equal(ids.length,9);
assert.equal((hu.match(/role="button"/g)||[]).length,9);
assert.equal((hu.match(/tabindex="0"/g)||[]).length,9);
assert.ok(ids.every(id=>hu.includes('data-iso-part="'+id+'"')));
assert.ok(!/NaN|undefined|Infinity/.test(hu));
assert.equal(model.scene(),hu);
const links = {
  "air-intake":"gas", "compressor-combustor":"gas", "combustor-turbine":"gas",
  "exhaust-hrsg":"gas","hrsg-stack":"gas","stack-atmosphere":"gas",
  "hrsg-steam-turbine":"steam","steam-turbine-condenser":"steam",
  "condenser-pumps":"water","pumps-hrsg":"water",
  "condenser-cooling":"cooling","cooling-condenser":"cooling",
  "fuel-combustor":"fuel","generator-transformer":"electric","transformer-grid":"electric",
  "turbine-generator":"shaft","generator-steam-turbine":"shaft"
};
for (const [id,type] of Object.entries(links)) {
  const match=hu.match(new RegExp('<path data-flow="'+type+'" data-link="'+id+'"[^>]+>'));
  assert.ok(match,id);
  if(type==="shaft") {
    assert.match(match[0],/stroke-dasharray/);
    assert.doesNotMatch(match[0],/marker-end/);
  } else assert.match(match[0],new RegExp('marker-end="url\\(#ccflow-'+type+'\\)"'));
}
assert.ok(hu.includes("Hőhasznosító kazán")&&hu.includes("Kondenzátor"));
globalThis.GFI18n.language="en";
const en=model.scene();
assert.ok(en.includes("Heat recovery boiler")&&en.includes("Condenser")&&!en.includes("Hőhasznosító kazán"));
assert.ok(en.includes('aria-label="Gas turbine"'));
assert.equal(en.match(/data-link="/g).length,hu.match(/data-link="/g).length);
console.log("OK · nine accessible components, direction and medium of 17 connections, bilingual labels, repeatable geometry");
