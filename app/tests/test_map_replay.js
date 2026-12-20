// UTC joins, Budapest clock changes and incomplete coverage.
const assert = require("node:assert/strict");
global.window = global;
require("../assets/gfhist.js");
require("../assets/gfsystem.js");
require("../assets/gfmap-replay.js");

async function check(day, hours) {
  const reader = GFHist.createReader();
  const t = reader.midnight(day);
  reader.hasHourly = () => true;
  reader.query = async ({cat}) => {
    if (cat === "price_da") return {keys:[t+3600,t],series:{price:[-12,0]}};
    if (cat === "load") return {keys:[t],series:{load:[5000]}};
    const keys = cat === "generation" ? GFSystem.TECH : GFSystem.BORDERS;
    return {keys:[t,t+3600],series:Object.fromEntries(keys.map(([id],i) =>
      [id,[0,i === 0 ? null : 10]]))};
  };
  const rows = await GFMapReplay.frames(reader,day,Infinity);
  assert.equal(rows.length,hours);
  assert.equal(new Set(rows.map(r => r.ts)).size,hours);
  assert.deepEqual(rows.slice(0,2).map(r => [r.price,r.net,r.genTotal,r.load]),[[0,0,0,5000],[-12,null,null,null]]);
  assert.equal(rows[2].price,null);
  reader.query = () => Promise.reject(new Error("unavailable"));
  assert.deepEqual(await GFMapReplay.frames(reader,day,Infinity),[]);
}
(async () => {
  await check("2025-03-30",23);
  await check("2025-10-26",25);
  console.log("OK · 23/25-hour days, UTC joins, gaps, negative price, zero flows, archive unavailable");
})().catch(err => {console.error(err); process.exitCode = 1;});
