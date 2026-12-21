"use strict";
const assert=require("node:assert/strict"),F=require("../assets/gfreg.js");
const start=Date.parse("2026-07-01T00:00Z")/1000,n=96,end=start+n*3600;
const times=Array.from({length:n},(_,i)=>start+3600*i);
function q(cat,fields,keys=times){return {cat,res:"h",step:3600,unit:"MW",stat:"avg",keys:[...keys],series:Object.fromEntries(fields.map(k=>[k,keys.map(()=>0)]))};}
function data(){
 const x={generation:q("generation",["solar","wind"]),load:q("load",["load"]),bal_afrr:q("bal_afrr",F.FIELDS),bal_mfrr:q("bal_mfrr",F.FIELDS)};
 let r=3000;
 times.forEach((t,i)=>{
   r+= i%3===0?-200:i%3===1?0:200;
   x.load.series.load[i]=r+1000;x.generation.series.solar[i]=900;x.generation.series.wind[i]=100;
   for(const p of ["bal_afrr","bal_mfrr"]){x[p].series.up_offered[i]=500;x[p].series.down_offered[i]=400;x[p].series.up[i]=i%3===2?50:0;x[p].series.down[i]=i%3===0?70:0;}
 });
 return x;
}
let checks=0;function test(name,fn){fn();checks++;console.log("OK",name);}
test("matched medians use later hour, common sample and descriptive bins",()=>{
 const r=F.analyze(data(),start,end),s=F.compare(r,"afrr","up");
 assert.equal(r.hours,96);assert.equal(r.rampHours,95);
 assert.equal(r.quality.afrr.up.n,96);assert.equal(r.quality.afrr.up.last,times.at(-1));
 assert.equal(s.find(x=>x.id==="rise").activated,50);
 assert.equal(s.find(x=>x.id==="fall").activated,0);
 assert.equal(s.find(x=>x.id==="flat").offered,500);
 assert.equal(F.compare(r,"afrr","down").find(x=>x.id==="fall").activated,70);
});
test("missing activation is not zero, current offered series can remain valid",()=>{
 const x=data();x.bal_afrr.series.up.fill(null);
 const r=F.analyze(x,start,end);assert.equal(r.quality.afrr.up.n,0);assert.equal(r.quality.afrr.up.last,null);assert.equal(r.quality.afrr.up_offered.n,96);
 assert(F.compare(r,"afrr","up").every(c=>c.paired===0&&c.activated===null&&c.offered===null));
});
test("missing one ramp hour breaks both adjacent changes",()=>{
 const x=data();x.generation.series.solar[12]=null;
 const r=F.analyze(x,start,end);assert.equal(r.rampHours,93);assert(!r.observations.some(o=>o.t===times[12]||o.t===times[13]));
});
test("malformed fields, duplicate timestamps, wrong units are rejected",()=>{
 for(const bad of [x=>x.load.keys[1]=x.load.keys[0],x=>x.bal_afrr.unit="MWh",x=>x.generation.step=900,x=>x.bal_mfrr.series.up=[]]){
  const x=data();bad(x);assert.throws(()=>F.analyze(x,start,end));
 }
});
test("UTC key alignment independent of array order",()=>{
 const x=data();x.bal_afrr.keys.reverse();for(const a of Object.values(x.bal_afrr.series))a.reverse();
 assert.deepEqual(F.analyze(x,start,end),F.analyze(data(),start,end));
});
test("absent series and negative/nonfinite invalid magnitudes are missing",()=>{
 const x=data();delete x.bal_mfrr.series.up;x.bal_afrr.series.up[0]=-4;x.bal_afrr.series.up[1]=NaN;x.bal_afrr.series.up[2]="0";
 const r=F.analyze(x,start,end);assert.equal(r.quality.mfrr.up.n,0);assert.equal(r.quality.afrr.up.n,93);
});
test("insufficient coverage and min sample suppress medians",()=>{
 const x=data();for(let i=0;i<n;i++)if(i<60)x.bal_afrr.series.up[i]=null;
 const r=F.analyze(x,start,end);assert(F.compare(r,"afrr","up").every(g=>!g.sufficient&&g.offered===null&&g.activated===null));
});
test("actual zero values included, pairs exclude missing offers",()=>{
 const x=data();x.bal_afrr.series.up_offered[3]=null;
 const r=F.analyze(x,start,end),fall=F.compare(r,"afrr","up")[0];assert.equal(fall.paired,fall.eligible-1);assert.equal(fall.activated,0);
});
test("unavailable product never breaks other product",()=>{
 const x=data();x.bal_mfrr=null;const r=F.analyze(x,start,end);
 assert.equal(r.quality.mfrr.up.n,0);assert(F.compare(r,"afrr","up").every(g=>g.sufficient));
});
test("month window honors cutoff and DST, no future hours",()=>{
 const tz=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Budapest",hourCycle:"h23",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit"});
 const day=t=>tz.format(new Date(t*1000)).slice(0,10);
 const midnight=d=>{const u=Date.parse(d+"T00:00Z")/1000;return [u-7200,u-3600].find(t=>tz.format(new Date(t*1000)).startsWith(d+" 00:00"));};
 const addDays=(d,n)=>new Date(Date.parse(d+"T00:00Z")+n*86400000).toISOString().slice(0,10);
 const reader={midnight,day,addDays};
 let d=F.monthWindow(reader,"2026-10",Date.parse("2026-11-02T00:00Z")/1000);assert.equal((d.end-d.start)/3600,745);assert.equal(d.partial,false);
 d=F.monthWindow(reader,"2026-03",Date.parse("2026-04-02T00:00Z")/1000);assert.equal((d.end-d.start)/3600,743);
 d=F.monthWindow(reader,"2026-12",Date.parse("2026-12-21T10:00Z")/1000);assert.equal((d.end-d.start)/3600,492);assert.equal(d.partial,true);
});
test("sparse overall ramp coverage suppresses medians even when paired subgroup passes",()=>{const x=data();for(let i=0;i<60;i++)x.load.series.load[i]=null;const r=F.analyze(x,start,end);assert(r.rampHours/r.expectedTransitions<.5);assert(F.compare(r,"afrr","up").every(g=>!g.sufficient));});
console.log(checks+" targeted tests passed");
