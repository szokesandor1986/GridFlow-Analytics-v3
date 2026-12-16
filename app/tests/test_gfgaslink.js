"use strict";
const assert=require("node:assert/strict"), fs=require("node:fs"),path=require("node:path");
const G=require("../assets/gfgaslink.js");
const H=3600, near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8, a+" != "+b);
let checks=0;
function test(name,fn){fn();checks++;console.log("ok "+name);}
const epoch=s=>Date.parse(s)/1000;
const start=d=>G.gasStart(d);
const hours=d=>(start(G.addDays(d,1))-start(d))/H;
function partition(d,id,values,offset=0){
  const n=values.length,t0=start(d)+offset*H;
  return {year:+d.slice(0,4),t0,n,step:H,series:{[id]:values},
    ...(id==="gas"?{zone:"HU",cat:"generation",unit:"MW"}:{units:{temp:"°C"}})};
}
function doc(days,wdr,inj,gis){return {agsi:{dates:days,hu_last_day:days.at(-1),series:{HU:{wdr,inj,gis}}}};}
const day="2026-01-03", d2=G.addDays(day,1);
test("winter and summer gas-day boundary",()=>{
  assert.equal(start(day),epoch(day+"T05:00:00Z"));
  assert.equal(start("2026-07-03"),epoch("2026-07-03T04:00:00Z"));
  assert.equal(start("2026-02-31"),null);
  assert.equal(G.addDays("bad",1),null);
});
test("DST dates: gas-day transition is previous calendar day",()=>{
  assert.equal(hours("2026-03-28"),23);
  assert.equal(hours("2026-03-29"),24);
  assert.equal(hours("2026-10-24"),25);
  assert.equal(hours("2026-10-25"),24);
});
test("latest complete gas day excludes partial current day",()=>{
  for(const d of [day,"2026-03-28","2026-10-24"]) {
    assert.equal(G.lastComplete(start(G.addDays(d,1))-H),d);
    assert.equal(G.lastComplete(start(G.addDays(d,1))-2*H),G.addDays(d,-1));
  }
  assert.equal(G.lastComplete(undefined),null);
  assert.equal(G.lastComplete(10),null);
});
for(const d of [day,"2026-03-28","2026-10-24"]) test("exact gas-day energy/temperature "+d,()=>{
  const n=hours(d);
  const a=partition(d,"gas",[999,...Array(n).fill(1000),999],-1);
  const b=partition(d,"temp",[99,...Array(n).fill(-3),99],-1);
  const r=G.build(doc([d],[20],[30]),[a],[b],d,d);
  assert.equal(r.rows[0].generation,n);assert.equal(r.rows[0].temp,-3);
  assert.equal(r.rows[0].withdrawal,-10);assert.equal(r.coverage.common,1);
  assert.equal(r.stats,null);
});
test("year boundary with two distinct partitions",()=>{
  const d="2026-12-31",n=hours(d),split=18;
  const g=[partition(d,"gas",Array(split).fill(1000)),partition(d,"gas",Array(n-split).fill(2000),split)];
  const w=[partition(d,"temp",Array(split).fill(0)),partition(d,"temp",Array(n-split).fill(6),split)];
  const r=G.build(doc([d],[0],[0]),g,w,d,d);
  assert.equal(r.rows[0].generation,30);
  assert.equal(r.rows[0].temp,1.5);
  assert.equal(r.rows[0].withdrawal,0);
});
test("missing, duplicate, wrong unit and cadence are never filled",()=>{
  const x=doc([day],[0],[0]),values=Array(24).fill(1000),wx=partition(day,"temp",Array(24).fill(2));
  values[5]=null;
  let r=G.build(x,[partition(day,"gas",values)],[wx],day,day);
  assert.equal(r.rows[0].nGen,23);assert.equal(r.rows[0].generation,null);assert.equal(r.coverage.common,0);
  values[5]=0;const g=partition(day,"gas",values);
  assert.equal(G.build(x,[g],[wx],day,day).rows[0].generation,23);
  assert.equal(G.build(x,[g,g],[wx],day,day).rows[0].generation,null);
  assert.equal(G.build(x,[{...g,unit:"GWh"}],[wx],day,day).rows[0].generation,null);
  assert.equal(G.build(x,[{...g,step:900}],[wx],day,day).rows[0].generation,null);
  assert.equal(G.build(x,[g],[{...wx,step:900}],day,day).rows[0].temp,null);
});
test("valid reported negative generation retained; string cannot be numeric",()=>{
  const g=partition(day,"gas",Array(24).fill(-10)),w=partition(day,"temp",Array(24).fill("2"));
  const r=G.build(doc([day],[0],[0]),[g],[w],day,day);
  near(r.rows[0].generation,-0.24);assert.equal(r.rows[0].temp,null);
});
test("absent or invalid withdrawal/injection, duplicate gas dates and gaps",()=>{
  const g=partition(day,"gas",Array(24).fill(500)),w=partition(day,"temp",Array(24).fill(5));
  for(const x of [doc([day],[null],[10]),doc([day],[10],[null]),doc([day],[-1],[0]),doc([day],["10"],[0]),doc([day,day],[10,10],[0,0])]){
    const r=G.build(x,[g],[w],day,d2);
    assert.equal(r.rows[0].withdrawal,null);assert.equal(r.rows[1].withdrawal,null);
    assert.equal(r.rows[1].generation,null);assert.equal(r.rows[1].temp,null);
  }
  assert.equal(G.build(doc([day],[10],[5]),[g],[w],day,d2).rows[0].withdrawal,5);
});
test("storage stock is independent of daily flows and retains TWh",()=>{
  const r=G.build(doc([day,d2],[null,0],[0,0],[12.35,0]),[],[],day,d2);
  assert.equal(r.rows[0].inventory,12.35);assert.equal(r.rows[0].withdrawal,null);
  assert.equal(r.rows[1].inventory,0);assert.equal(r.coverage.inventory,2);
  assert.equal(r.coverage.common,0);
  assert.equal(G.build(doc([day,day],[1,1],[0,0],[1,1]),[],[],day,day).rows[0].inventory,null);
});
test("complete common cohort only, thresholds and known correlation",()=>{
  const ds=Array.from({length:30},(_,i)=>G.addDays(day,i));
  const gp=ds.map((d,i)=>partition(d,"gas",Array(24).fill(i*1000)));
  const wp=ds.map((d,i)=>partition(d,"temp",Array(24).fill(-i)));
  const x=doc(ds,ds.map((d,i)=>i),ds.map(()=>0));
  let r=G.build(x,gp,wp,ds[0],ds.at(-1));
  assert.equal(r.coverage.common,30);near(r.stats.tempGeneration,-1);near(r.stats.tempWithdrawal,-1);
  near(r.stats.generationWithdrawal,1);near(r.stats.generationMean,348);
  r=G.build(x,gp.slice(0,20),wp,ds[0],ds.at(-1));
  assert.equal(r.coverage.common,20);assert.equal(r.eligible,false);assert.equal(r.stats,null);
  r=G.build(x,gp.slice(0,21),wp,ds[0],ds.at(-1));
  assert.equal(r.eligible,true);near(r.stats.generationMean,240);
  assert.equal(G.pearson([{a:1,b:2},{a:1,b:3}],"a","b"),null);
});
test("temperature bands use identical samples, boundaries and minimum counts",()=>{
  const rows=[-2,-1,-1,0,0,1,2,4,5,10,15,20,25].map((temp,i)=>({temp,withdrawal:i,generation:i*2}));
  const bins=G.tempBins(rows);
  assert.equal(bins.reduce((sum,b)=>sum+b.n,0),rows.length);
  assert.deepEqual(bins.map(b=>b.n),[3,5,1,1,1,2]);
  assert.equal(bins[0].withdrawal,null);assert.equal(bins[1].withdrawal,5);
  assert.equal(bins[1].generation,10);assert.equal(bins[5].generation,null);
});
async function integration(){
  const root=path.join(__dirname,".."), read=rel=>JSON.parse(fs.readFileSync(path.join(root,rel.split("?")[0]),"utf8"));
  const gas=read("demo-gas.json");
  const calls=[];
  const get=async rel=>{calls.push(rel);return read(rel);};
  const r=await G.load(gas,true,90,get);
  assert.equal(r.to,"2026-11-22");
  assert.equal(r.from,"2026-08-25");
  assert.equal(r.coverage.days,90);
  assert.ok(r.coverage.common>80);
  assert.ok(r.coverage.inventory>80);
  const last=r.rows.at(-1), gen=read("demo-hist/h/HU/2026/generation.json"),wx=read("demo-wx/h/2026.json");
  const i=(G.gasStart(last.day)-gen.t0)/H;
  near(last.generation,gen.series.gas.slice(i,i+24).reduce((a,b)=>a+b)/1000);
  const j=(G.gasStart(last.day)-wx.t0)/H;
  near(last.temp,wx.series.temp.slice(j,j+24).reduce((a,b)=>a+b)/24);
  assert.ok(calls.every(s=>s.startsWith("demo-")));
  assert.equal(calls.length,4);assert.ok(calls.filter(s=>s.includes("?v=")).length===2);
  checks++;console.log("ok real repository DEMO fixture and manifest provenance");
  const missing=await G.load(gas,true,90,async p=>{
    if(p.includes("/generation.json"))throw Error("missing");
    return read(p);
  });
  assert.equal(missing.coverage.generation,0);assert.equal(missing.coverage.common,0);assert.equal(missing.stats,null);
  assert.equal(missing.missing,1);
  await assert.rejects(G.load(gas,false,90,get),/mode/);
  await assert.rejects(G.load(gas,true,90,async p=>({...read(p),demo:false})),/mode/);
  await assert.rejects(G.load(gas,true,10,get),/mode/);
  checks++;console.log("ok failed partition and demo separation");
  // A 365-day request spans two calendar years; the absent prior-year fixture
  // is kept missing, never monthly fallback or filled from the newer year.
  const yr=await G.load(gas,true,365,get);
  assert.equal(yr.coverage.days,365);assert.ok(yr.coverage.common<365);
  assert.equal(yr.rows[0].generation,null);
  checks++;console.log("ok multi-year coverage and gaps");
  console.log(checks+" gas-day checks OK");
}
integration().catch(e=>{console.error(e);process.exitCode=1;});
