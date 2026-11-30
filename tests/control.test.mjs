import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { getFunctionName } from "convex/server";
import * as functions from "../.qa/control.mjs";
import { CODE_HASHES } from "../.qa/security.mjs";
import { readLocal, writeLocal } from "../.qa/storage.mjs";
import { INITIAL_STATE, calendarMonths, firstMonthIndex, openingMonthIndex, nextControlState } from "../shared/control.mjs";
import { createSandboxCommands } from "../scripts/sandbox-commands.mjs";
import { cardFragments, stripFragments, crackNetwork, fallPosition, YEAR_TIMING } from "../.qa/cinematic.mjs";

// An in-memory transactional context exercises the actual server handlers,
// not a separate frontend simulation. Production Convex also supplies transaction isolation.
function environment() {
  let rows = new Map(), nextId = 0, serial = 0;
  const db = {
    query(table) {
      const conditions = [];
      const range = {
        eq(key,value) { conditions.push(r=>r[key]===value); return range; },
        lt(key,value) { conditions.push(r=>r[key]<value); return range; },
      };
      const items = () => [...rows.values()].filter(r=>r._table===table && conditions.every(match=>match(r)));
      const q = {
        withIndex(_index,callback) { callback(range); return q; },
        unique: async()=> { const a=items(); assert.ok(a.length<=1); return a[0]??null; },
        collect: async()=>items(), take: async count=>items().slice(0,count),
      }; return q;
    },
    async insert(table,value) { const id=table+":"+ ++nextId; rows.set(id,{_id:id,_table:table,...value}); return id; },
    async patch(id,value) { assert.ok(rows.has(id)); rows.set(id,{...rows.get(id),...value}); },
    async delete(id) { rows.delete(id); },
  };
  const ctx={db,runMutation:async(ref,args)=>invoke(getFunctionName(ref).split(":")[1],args)};
  async function invoke(name,args) {
    const snapshot=structuredClone(rows);
    try { return await functions[name]._handler(ctx,args); } catch(error) { rows=snapshot; throw error; }
  }
  return {
    invoke,db,rows:()=>[...rows.values()],state:token=>invoke("getState",{ownerToken:token}),
    authorize:async(code,scope="launch",deviceId="test-device-"+ ++serial)=>invoke("authorize",{code,scope,deviceId}),
    async command(code,scope="launch") {
      const a=await this.authorize(code,scope); assert.equal(a.ok,true);
      return invoke("execute",{ticket:a.ticket});
    },
  };
}
test("2027 has 12 correctly aligned months and keeps 2026 separate",()=>{
  const months=calendarMonths(2027);
  assert.equal(months.length,12);
  assert.deepEqual(months.map(m=>new Date(m.year,m.month-1,1).getDay()),[5,1,1,4,6,2,4,0,3,5,1,3]);
  assert.equal(new Date(2027,2,0).getDate(),28);
  assert.equal(firstMonthIndex(months,new Date(2026,10,29)),0);
  assert.equal(firstMonthIndex(months,new Date(2027,7,10)),7);
  assert.equal(firstMonthIndex(months,new Date(2028,0,1)),11);
  assert.equal(calendarMonths(2026).length,5);
  assert.ok(months.every(m=>m.year===2027));
});
test("authorization waits for execute, preserving archived assignments and colors",async()=>{
  const e=environment(), archive={year:2026,month:11,day:9,color:"#bbf7d0",assignments:[{id:"a",title:"Prova",description:"Revisão"}]};
  await e.db.insert("calendarDays",archive);
  const a=await e.authorize(" 2027 ");
  assert.equal((await e.state()).year2027,false);
  await e.invoke("execute",{ticket:a.ticket});
  assert.equal((await e.state()).graduationRevision,1);
  const saved=e.rows().find(r=>r._table==="calendarDays");
  assert.deepEqual(saved.assignments,archive.assignments);
  assert.equal(saved.color,archive.color);
  assert.equal(e.rows().filter(r=>r._table==="calendarDays"&&r.year===2027).length,0);
});
test("DELETE, DONO and 2DOPE isolate owner access and preserve graduation",async()=>{
  const e=environment(); await e.command("2027"); await e.command("delete");
  const owner=await e.command("DoNo","unlock");
  assert.match(owner.ownerToken,/^[a-f0-9]{64}$/);
  assert.equal((await e.state(owner.ownerToken)).ownerAllowed,true);
  assert.equal((await e.state()).ownerAllowed,false);
  assert.equal((await e.state()).locked,true);
  assert.notEqual(e.rows().find(r=>r._table==="siteOwnerSessions").tokenHash,owner.ownerToken);
  await e.command("2dope","unlock");
  assert.equal((await e.state()).locked,false);
  assert.equal((await e.state()).year2027,true);
  await e.command("DELETE");
  assert.equal((await e.state(owner.ownerToken)).ownerAllowed,false);
});
test("invalid codes, wrong scope, forged, replayed and stale tickets are rejected",async()=>{
  const e=environment();
  assert.equal((await e.authorize("wrong")).ok,false);
  assert.equal((await e.authorize("DONO","launch")).ok,false);
  assert.equal((await e.authorize("2027","unlock")).ok,false);
  await assert.rejects(e.invoke("execute",{ticket:"0".repeat(64)}));
  const a=await e.authorize("2027");
  await e.invoke("execute",{ticket:a.ticket});
  await assert.rejects(e.invoke("execute",{ticket:a.ticket}));
  const stale=await e.authorize("DELETE"); await e.command("DELETE");
  await assert.rejects(e.invoke("execute",{ticket:stale.ticket}));
});
test("expired authorization and owner sessions stop working",async()=>{
  const e=environment(),a=await e.authorize("2027");
  const ticket=e.rows().find(r=>r._table==="siteControlTickets");
  await e.db.patch(ticket._id,{expiresAt:Date.now()-1});
  await assert.rejects(e.invoke("execute",{ticket:a.ticket}));
  await e.command("DELETE");const owner=await e.command("DONO","unlock");
  const session=e.rows().find(r=>r._table==="siteOwnerSessions");
  await e.db.patch(session._id,{expiresAt:Date.now()-1});
  assert.equal((await e.state(owner.ownerToken)).ownerAllowed,false);
});
test("attempt limits persist on failure, including rotating devices",async()=>{
  const e=environment();
  for(let i=0;i<8;i++)await e.authorize("invalid","launch","same-device");
  assert.match((await e.authorize("2027","launch","same-device")).message,/Muitas tentativas/);
  const second=environment();
  for(let i=0;i<80;i++)await second.authorize("invalid","launch","rotating-device-"+i);
  assert.match((await second.authorize("2027")).message,/Muitas tentativas/);
});
test("repeated activations are idempotent",()=>{
  const once=nextControlState(INITIAL_STATE,"graduate");
  assert.deepEqual(nextControlState(once,"graduate"),once);
  const lock=nextControlState(once,"lock");
  assert.deepEqual(nextControlState(lock,"lock"),lock);
  assert.equal(nextControlState(lock,"unlock").year2027,true);
});
test("the exact original logo is preserved and server hashes never ship to browsers",()=>{
  assert.equal(createHash("sha256").update(readFileSync("public/ceam-lock-logo.png")).digest("hex"),"a6047076f93e58d8190a1ae46b91abccf0ae78e1fc8621a0dd09dffe0ff523ba");
  const js=readdirSync("dist/assets").filter(p=>p.endsWith(".js")).map(p=>readFileSync("dist/assets/"+p,"utf8")).join("");
  for(const code of ["2DOPE","DONO"])assert.equal(js.includes(code),false);
  for(const {fallback} of Object.values(CODE_HASHES))assert.equal(js.includes(fallback),false);
});
test("blocked localStorage still remembers seen animations for the current visit",()=>{
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  Object.defineProperty(globalThis,"localStorage",{configurable:true,get(){throw new Error("Storage blocked");}});
  try { writeLocal("ceam-test-marker",3); assert.equal(readLocal("ceam-test-marker",0),3); }
  finally { if(descriptor)Object.defineProperty(globalThis,"localStorage",descriptor);else delete globalThis.localStorage; }
});
test("the new calendar always opens in January 2027",()=>{
  const months = calendarMonths(2027);
  assert.equal(openingMonthIndex(months,new Date(2026,10,29)),0);
  assert.equal(openingMonthIndex(months,new Date(2027,7,1)),0);
  assert.equal(openingMonthIndex(months,new Date(2028,0,1)),0);
});
test("December 2027 has 31 days, starting Wednesday and ending Friday",()=>{
  assert.equal(new Date(2027,11,1).getDay(),3);
  assert.equal(new Date(2027,12,0).getDate(),31);
  assert.equal(new Date(2027,11,31).getDay(),5);
});
test("fracture pieces cover the complete surface without out-of-bounds vertices",()=>{
  const area=polygon=>Math.abs(polygon.reduce((sum,p,index)=>{
    const q=polygon[(index+1)%polygon.length];return sum+p[0]*q[1]-q[0]*p[1];
  },0)/2);
  for(let seed=0;seed<60;seed++){
    for(const pieces of [cardFragments(seed),stripFragments(5,seed),stripFragments(2,seed)]){
      for(const polygon of pieces){
        assert.ok(area(polygon)>0);
        for(const point of polygon)assert.ok(point.every(value=>Number.isFinite(value)&&value>=0&&value<=100));
      }
      assert.ok(Math.abs(pieces.reduce((sum,polygon)=>sum+area(polygon),0)-10000)<.0001);
    }
  }
});
test("cinematic physics accelerates downward, is deterministic and finishes within eight seconds",()=>{
  assert.deepEqual(crackNetwork(2027),crackNetwork(2027));
  assert.equal(crackNetwork().length,32);
  assert.ok(YEAR_TIMING.end<=8000);
  assert.ok(YEAR_TIMING.split<YEAR_TIMING.rebuild&&YEAR_TIMING.rebuild<YEAR_TIMING.assemble&&YEAR_TIMING.assemble<YEAR_TIMING.settle);
  const at=t=>fallPosition(t,100,-50,900);
  assert.deepEqual(at(0),{x:0,y:0});
  assert.ok(at(1).y>at(.5).y);
  assert.ok(at(1).y-at(.5).y>at(.5).y-at(0).y);
});
test("local test codes have the right scopes, are repeatable and never need Convex",()=>{
  const local = createSandboxCommands(Object.fromEntries(Object.entries(CODE_HASHES).map(([effect,config])=>[effect,config.fallback])));
  const command=(code,scope="launch")=>{
    const authorization=local.authorize({code,scope});
    assert.equal(authorization.ok,true);
    const result=local.execute({ticket:authorization.ticket});
    assert.equal(result.ok,true);
    assert.equal(local.execute({ticket:authorization.ticket}).ok,false);
    return result.effect;
  };
  assert.equal(local.authorize({code:"DONO",scope:"launch"}).ok,false);
  assert.equal(local.authorize({code:"2027",scope:"unlock"}).ok,false);
  assert.equal(local.authorize({code:"wrong",scope:"launch"}).ok,false);
  assert.equal(command("2027"),"graduate");
  assert.equal(command("2027"),"graduate");
  assert.equal(command("delete"),"lock");
  assert.equal(command("2dope","unlock"),"unlock");
  assert.equal(command("DoNo","unlock"),"owner");
  const pending=local.authorize({code:"2027",scope:"launch"});
  local.reset();
  assert.equal(local.execute({ticket:pending.ticket}).ok,false);
});

