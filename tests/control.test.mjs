import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { CODE_HASHES } from "../.qa/security.mjs";
import { readLocal, writeLocal } from "../.qa/storage.mjs";
import { INITIAL_STATE, calendarMonths, firstMonthIndex, openingMonthIndex, nextControlState, pendingControlAnimation, createSteelAnimationDeadline } from "../shared/control.mjs";
import { createSandboxCommands } from "../scripts/sandbox-commands.mjs";
import { cardFragments, stripFragments, crackNetwork, fallPosition, YEAR_TIMING } from "../.qa/cinematic.mjs";
import { createIntroTimeline, REDUCED_INTRO_DURATION } from "../.qa/introTimeline.mjs";

function introClock(callbacks = {}, visible = true) {
  let time = 0, nextFrame = 0;
  const frames = new Map();
  const timeline = createIntroTimeline({
    request: run => { const id = ++nextFrame; frames.set(id, run); return id; },
    cancel: id => frames.delete(id), now: () => time, isVisible: () => visible,
    onStart() {}, onFrame() {}, onPause() {}, onResume() {}, ...callbacks,
  });
  return { timeline,
    frame(at) {
      time = at;
      const pending = [...frames.values()]; frames.clear();
      for (const run of pending) run(at);
    },
    show(value) { visible = value; timeline.visibilityChanged(); },
    queued: () => frames.size,
  };
}

test("a mobile app opened in the background neither consumes nor records the first introduction", () => {
  let recorded = false, completed = false;
  const clock = introClock({ onStart: () => { recorded = true; } }, false);
  clock.timeline.at(YEAR_TIMING.end, () => { completed = true; });
  clock.timeline.start(); clock.frame(60000);
  assert.equal(recorded, false); assert.equal(completed, false); assert.equal(clock.queued(), 0);
  clock.show(true); clock.frame(60016);
  assert.equal(recorded, false); // Allow one actual paint before recording playback.
  clock.frame(60032); assert.equal(recorded, true); assert.equal(completed, false);
  clock.frame(60032 + YEAR_TIMING.end - 1); assert.equal(completed, false);
  clock.frame(60032 + YEAR_TIMING.end); assert.equal(completed, true);
  clock.timeline.dispose();
});

test("the introduction pauses while the app is hidden and resumes its remaining visible time once", () => {
  let starts = 0, pauses = 0, resumes = 0;
  const stages = [];
  const clock = introClock({ onStart: () => starts++, onPause: () => pauses++, onResume: () => resumes++ });
  for (const [stage, time] of Object.entries(YEAR_TIMING)) clock.timeline.at(time, () => stages.push(stage));
  clock.timeline.start(); clock.frame(0); clock.frame(16); clock.frame(1016);
  clock.show(false); clock.frame(30000);
  assert.equal(clock.queued(), 0); assert.deepEqual(stages, []);
  clock.show(true); clock.frame(30449); assert.deepEqual(stages, []);
  clock.frame(30450); assert.deepEqual(stages, ["split"]);
  clock.frame(36800); assert.deepEqual(stages, ["split", "rebuild", "assemble", "settle", "end"]);
  assert.equal(starts, 1); assert.equal(pauses, 1); assert.equal(resumes, 1);
  clock.timeline.dispose();
});

test("unmounting before a visible paint leaves the intro unseen, and disposal cancels all scene work", () => {
  let started = false, finished = false;
  const clock = introClock({ onStart: () => { started = true; } });
  clock.timeline.at(0, () => { finished = true; });
  clock.timeline.start(); clock.frame(0); clock.timeline.dispose();
  clock.frame(10000); clock.show(false); clock.show(true);
  assert.equal(started, false); assert.equal(finished, false); assert.equal(clock.queued(), 0);
});

test("the reduced-motion welcome remains visible long enough to read and still finishes without movement", () => {
  let finished = false;
  const clock = introClock();
  assert.ok(REDUCED_INTRO_DURATION >= 2000);
  clock.timeline.at(REDUCED_INTRO_DURATION, () => { finished = true; });
  clock.timeline.start(); clock.frame(0); clock.frame(16);
  clock.frame(16 + 850); assert.equal(finished, false);
  clock.frame(16 + REDUCED_INTRO_DURATION); assert.equal(finished, true);
  clock.timeline.dispose();
});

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
test("repeated activations are idempotent",()=>{
  const once=nextControlState(INITIAL_STATE,"graduate");
  assert.deepEqual(nextControlState(once,"graduate"),once);
  const lock=nextControlState(once,"lock");
  assert.deepEqual(nextControlState(lock,"lock"),lock);
  assert.equal(nextControlState(lock,"unlock").year2027,true);
});

test("production visitors enter an unlocked calendar directly even after historical unlocks", () => {
  const state = { ...INITIAL_STATE, revision: 8, lockRevision: 7, unlockRevision: 8 };
  for (const seen of [() => 0, () => 8]) {
    assert.equal(pendingControlAnimation(state, { locked: false, seen }), null);
    assert.equal(pendingControlAnimation(state, { locked: false, testing: false, seen }), null);
  }
  const owner = { ...state, locked: true };
  assert.equal(pendingControlAnimation(owner, { locked: false, seen: () => 0 }), null);
});

test("removing the production entrance does not suppress locks, graduation or demo unlocks", () => {
  const state = { ...INITIAL_STATE, revision: 3, year2027: true, graduationRevision: 1, lockRevision: 2, unlockRevision: 3 };
  assert.equal(pendingControlAnimation(state, { locked: true, seen: () => 0 }), "lock");
  assert.equal(pendingControlAnimation(state, { locked: false, seen: () => 0 }), "graduate");
  assert.equal(pendingControlAnimation(state, { locked: false, testing: true, seen: () => 0 }), "unlock");
  assert.equal(pendingControlAnimation(state, { locked: false, seen: () => 3 }), null);
});

test("frequent server renders cannot postpone the end of a steel transition", () => {
  const jobs = [];
  const deadline = createSteelAnimationDeadline((fn, delay) => {
    const job = { fn, delay, cancelled: false }; jobs.push(job); return job;
  }, job => { job.cancelled = true; });
  let completed = -1;
  for (let render = 0; render < 100; render++)
    deadline.update("unlock", () => { completed = render; });
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].delay, 2200);
  assert.equal(jobs[0].cancelled, false);
  jobs[0].fn(); assert.equal(completed, 99);
  deadline.update(null, () => {});
  deadline.update("lock", () => {}, true);
  assert.equal(jobs[1].delay, 300);
  deadline.dispose(); assert.equal(jobs[1].cancelled, true);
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
test("starting graduation is enough to skip it after a full reload, without waiting for completion", async () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const saved = new Map();
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: key => saved.get(key) ?? null,
    setItem: (key, value) => saved.set(key, value),
  } });
  try {
    const first = await import("../.qa/storage.mjs?graduation-first-visit");
    const state = { ...INITIAL_STATE, year2027: true, revision: 4, graduationRevision: 4 };
    const pending = history => pendingControlAnimation(state, {
      locked: false, seen: key => history.readLocal("ceam_seen_" + key, 0),
      graduationSeen: history.graduationWasSeen(),
    });
    assert.equal(pending(first), "graduate");
    first.rememberGraduation(state.graduationRevision);
    // A new module has no memory from the first page. No completion callback ran.
    const reopened = await import("../.qa/storage.mjs?graduation-reopened");
    assert.equal(reopened.graduationWasSeen(), true);
    assert.equal(pending(reopened), null);
    assert.equal(pendingControlAnimation({ ...state, revision: 12, graduationRevision: 12 }, {
      locked: false, seen: () => 4, graduationSeen: reopened.graduationWasSeen(),
    }), null);
    // Another browser still gets its first playback.
    saved.clear();
    const other = await import("../.qa/storage.mjs?graduation-other-browser");
    assert.equal(pending(other), "graduate");
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "localStorage", descriptor);
    else delete globalThis.localStorage;
  }
});
test("old completed introductions are respected and graduation history does not suppress locks or demo unlocks", async () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: key => key === "ceam_seen_graduate" ? "3" : null,
    setItem() { throw new Error("Checking old history must not write storage"); },
  } });
  try {
    const history = await import("../.qa/storage.mjs?graduation-legacy-marker");
    assert.equal(history.graduationWasSeen(), true);
    const state = { ...INITIAL_STATE, year2027: true, revision: 9,
      graduationRevision: 7, lockRevision: 8, unlockRevision: 9 };
    const options = { seen: () => 0, graduationSeen: history.graduationWasSeen() };
    assert.equal(pendingControlAnimation(state, { ...options, locked: false }), null);
    assert.equal(pendingControlAnimation(state, { ...options, locked: true }), "lock");
    assert.equal(pendingControlAnimation(state, { ...options, locked: false, testing: true }), "unlock");
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "localStorage", descriptor);
    else delete globalThis.localStorage;
  }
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
test("local test codes have the right scopes, are repeatable and never need a hosted backend",()=>{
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

