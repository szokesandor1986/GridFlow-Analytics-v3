"use strict";
const assert=require("node:assert/strict");
const F=require("../assets/gfflex.js");
const start=1797721200, end=start+24*3600; // 24 UTC intervals
const times=Array.from({length:24},(_,i)=>start+i*3600);
function q(cat,keys=times) {
 const series=Object.fromEntries(F.CATS[cat].map(k=>[k,keys.map(()=>0)]));
 return {res:"h",step:3600,unit:"MW",stat:"avg",cat,keys:[...keys],series};
}
function data(){
 const x={generation:q("generation"),load:q("load"),flow_physical:q("flow_physical")};
 times.forEach((t,i)=>{
  x.generation.series.nuclear[i]=2000; x.generation.series.gas[i]=500+i*40;
  x.generation.series.solar[i]=1000-i*30; x.generation.series.wind[i]=100;
  x.load.series.load[i]=4400+i*10; x.flow_physical.series.AT[i]=800;
 });
 return x;
}
let checks=0;
function test(name,fn){fn();checks++;console.log("OK",name);}
const add=a=>a.reduce((s,[k,v])=>s+v,0);
test("complete daily accounting identity, signed terms and real zero preserved",()=>{
 const a=F.analyze(data(),start,end); assert.equal(a.validHours,24);assert.equal(a.pairs.length,23);
 const p=a.pairs[0];assert.equal(p.target,40);assert.equal(p.netLoadB-p.netLoadA,40);
 assert.equal(add(p.left),40);assert.equal(add(p.right),40);
 assert.equal(Object.fromEntries(p.left).solar,30);assert.equal(Object.fromEntries(p.right).gas,40);
 assert.equal(Object.fromEntries(p.right).net,0);
 assert.equal(p.balanceB-p.balanceA,Object.fromEntries(p.right).residual);
});
test("UTC alignment, not array order",()=>{
 const x=data();x.load.keys.reverse();x.load.series.load.reverse();
 assert.deepEqual(F.analyze(x,start,end),F.analyze(data(),start,end));
});
test("missing single border or generator or load breaks both adjacent pairs",()=>{
 for (const [cat,key] of [["flow_physical","UA"],["generation","bio"],["load","load"]]){
  const x=data();x[cat].series[key][10]=null;
  const r=F.analyze(x,start,end);assert.equal(r.validHours,23);assert.equal(r.pairs.length,21);
  assert(!r.pairs.some(p=>p.from===times[10]||p.to===times[10]));
 }
});
test("missing row, NaN and string values are not zero",()=>{
 const x=data();x.load.keys.splice(8,1);x.load.series.load.splice(8,1);
 x.generation.series.gas[12]=NaN;x.flow_physical.series.AT[15]="0";
 assert.equal(F.analyze(x,start,end).validHours,21);assert.equal(F.analyze(x,start,end).pairs.length,17);
});
test("schema rejects incomplete fields, wrong units, wrong resolution and duplicates",()=>{
 for(const bad of [x=>delete x.flow_physical.series.UA,x=>x.generation.unit="MWh",
  x=>x.load.step=900,x=>x.load.keys[1]=x.load.keys[0],x=>x.load.stat="energy"]){
   const x=data();bad(x);assert.throws(()=>F.analyze(x,start,end));
 }
});
test("signed import decrease and nonzero balance residual",()=>{
 const x=data();x.flow_physical.series.AT[1]=700;
 const r=F.analyze(x,start,end).pairs[0];
 assert.equal(Object.fromEntries(r.right).net,-100);assert.equal(Object.fromEntries(r.right).residual,100);assert.equal(add(r.right),r.target);
});
test("DST 23 and 25 hour days and missing tail",()=>{
 for(const n of [23,25]){
  const keys=Array.from({length:n},(_,i)=>start+i*3600);
  const x=Object.fromEntries(Object.keys(F.CATS).map(cat=>[cat,q(cat,keys)]));
  const r=F.analyze(x,start,start+n*3600);assert.equal(r.expectedPairs,n-1);assert.equal(r.pairs.length,n-1);
 }
 const r=F.analyze(data(),start,start+25*3600);
 assert.equal(r.expectedHours,25);assert.equal(r.validHours,24);assert.equal(r.pairs.length,23);
});
test("rise/fall signs, deterministic ties and selection",()=>{
 const p=[{target:-5,to:1},{target:7,to:2},{target:7,to:3}];
 assert.equal(F.choose(p,"absolute").to,2);assert.equal(F.choose(p,"rise").to,2);assert.equal(F.choose(p,"fall").to,1);
 assert.equal(F.choose(p,"3").to,3); assert.equal(F.choose(p.slice(1),"fall"),null);
 assert.equal(F.choose([],"rise"),null);assert.equal(F.choose(p,"bad"),null);
});
test("latest local day excludes unfinished day by default",()=>{
 const day=e=>new Date(e*1000).toISOString().slice(0,10),midnight=d=>Date.parse(d+"T00:00Z")/1000;
 const r={avail:()=>({first:midnight("2026-01-01"),last:midnight("2026-02-01")+3600}),day,midnight,addDays:(d,n)=>day(midnight(d)+n*86400)};
 assert.deepEqual(F.bounds(r),{min:"2026-01-01",max:"2026-02-01",initial:"2026-01-31",last:midnight("2026-02-01")+3600});
});
console.log(checks+" targeted tests passed");
