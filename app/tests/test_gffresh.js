// Offline integration of the hosted preview, including its shared promise.
"use strict";
const fs = require("node:fs"), vm = require("node:vm"), path = require("node:path");
const assert = require("node:assert/strict");
const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const host = "https://szokesandor1986.github.io", preview = "/GridFlow-Analytics-v3/";
const now = Date.parse("2026-12-16T08:13:00Z");
const iso = minutes => new Date(now + minutes * 60000).toISOString();
function pack(time, hour) {
  const base = {generated_utc:iso(time), hourly_ts:[iso(hour)]};
  const generation = Object.fromEntries("nuclear gas coal solar wind bio hydro other".split(" ").map(k=>[k,[100]]));
  return {
    status:{generated_utc:iso(time)},
    data:{...base, borders:[], prices:{ts:[iso(-13)], zones:{HU:[0]}}},
    engineer:{...base, load:{actual:[900]}, generation, flows:{SK:{phys_net:[100]}}},
    frequency:{generated_utc:iso(time),minute:{mean:[49.99,null],step:60,t0:iso(time-1)}}
  };
}
async function run(change, location={}, requests=4) {
  const old=pack(-130,-193), live=pack(-10,-73);
  change(live,old);
  const hits=[];
  let cleared=false;
  const ctx={
    Date:class extends Date {static now(){return now;}}, AbortController,
    location:{origin:host,pathname:preview,search:"",...location},
    setTimeout:fn=>setTimeout(fn,15), clearTimeout:id=>{cleared=true;clearTimeout(id);},
    GF:{getJson:async(url,opt)=>{
      const key=path.basename(url,".json").replace(/^demo-/,"");
      if (!url.startsWith("/")) return old[key] || null;
      assert.ok(url.startsWith("/GridFlow-Analytics-v2/"));
      hits.push(key);
      if (live[key]==="timeout") return new Promise((_,reject)=>opt.signal.addEventListener("abort",reject));
      if (!live[key]) throw Error("offline");
      return live[key];
    }}
  };
  ctx.window=ctx;
  vm.createContext(ctx);
  for(const name of ["gfsystem","gfnow","gfplants3"]) vm.runInContext(read("assets/"+name+".js"),ctx);
  const first=ctx.GFPlants3.shared();
  assert.equal(first,ctx.GFPlants3.shared());
  const s=await first;
  assert.equal(hits.length,requests);
  assert.equal(cleared,requests>0);
  assert.equal(s.E===live.engineer,s.D===live.data);
  return [s.origin==="v2",s.F===live.frequency];
}
(async()=>{
  let n=0;
  async function check(expected,...args){assert.deepEqual(await run(...args),expected);n++;}
  const local=[false,false], both=[true,true], pair=[true,false], freq=[false,true];
  await check(both,()=>{});
  await check(both,(_,o)=>{o.engineer=null;});
  for (const change of [r=>delete r.status,r=>r.status.demo=true,r=>r.status.generated_utc="bad",
    r=>r.status.generated_utc=iso(1),r=>r.status.generated_utc=iso(-135),r=>r.status="timeout"])
    await check(freq,change,{},2);
  for (const loc of [{search:"?demo"},{origin:"http://localhost"},{pathname:"/GridFlow-Analytics-v2/"}])
    await check(local,()=>{},loc,0);
  await check(local,(_,o)=>o.data.demo=true,{},0);
  for (const change of [r=>r.engineer.demo=true,r=>r.data.demo=true,r=>delete r.engineer,
    r=>r.engineer.generated_utc=iso(-45),r=>r.engineer.load.actual=[],r=>r.data.prices.zones.HU=[null],
    r=>delete r.data.borders,r=>r.engineer.hourly_ts.unshift("invalid"),r=>r.data.prices.ts[0]="invalid",r=>delete r.engineer.generation.gas,r=>delete r.engineer.flows.SK,
    r=>r.engineer.hourly_ts[0]=iso(-253),r=>r.engineer.hourly_ts[0]=iso(47),r=>r.data="timeout"])
    await check(freq,change);
  for (const change of [r=>delete r.frequency,r=>r.frequency.demo=true,r=>r.frequency.minute.mean=[null],
    r=>r.frequency.minute.t0=iso(-150),r=>r.frequency.minute.t0=iso(2)]) await check(pair,change);
  await check(local,r=>{r.status="timeout";r.frequency="timeout";},{},2);
  await check(local,r=>{r.data="timeout";r.frequency.demo=true;});
  await check(pair,r=>{r.frequency="timeout";},{},4);
  console.log(n+" snapshot cases OK");
})().catch(err=>{console.error(err);process.exitCode=1;});
