import { test } from "node:test";
import assert from "node:assert/strict";
import YearTransition from "../.qa/yearTransitionScene.mjs";
import { YEAR_TIMING } from "../.qa/cinematic.mjs";
import { REDUCED_INTRO_DURATION } from "../.qa/introTimeline.mjs";

function scene({ reduced = false, visible = true } = {}) {
  const descriptors = new Map();
  const replace = (key, value) => {
    descriptors.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  };
  let time = 0, id = 0, started = 0, rebuilt = 0, completed = 0;
  const frames = new Map(), events = new Map(), classes = new Set();
  const root = { classList: { add: key => classes.add(key), remove: key => classes.delete(key) } };
  const layer = { replaceChildren() {} };
  const canvas = { getContext: () => null };
  const refs = [root, layer, canvas];
  let effect, cleanup;
  const app = { querySelectorAll: () => [], querySelector: () => null,
    animate: () => ({ pause() {}, play() {}, cancel() {} }), setAttribute() {}, removeAttribute() {} };
  const document = { visibilityState: visible ? "visible" : "hidden", querySelector: () => app,
    addEventListener: (key, run) => events.set(key, run), removeEventListener: key => events.delete(key) };
  replace("__ceamSceneTest", { useRef: value => ({ current: value === null ? refs.shift() : value }),
    useEffect: run => { effect = run; } });
  replace("document", document);
  const browser = { scrollTo() {}, addEventListener: (key, run) => events.set(key, run),
    removeEventListener: key => events.delete(key),
    requestAnimationFrame(run) {
      if (this !== browser) throw new TypeError("Illegal invocation: requestAnimationFrame requires Window");
      frames.set(++id, run); return id;
    },
    cancelAnimationFrame(frame) {
      if (this !== browser) throw new TypeError("Illegal invocation: cancelAnimationFrame requires Window");
      frames.delete(frame);
    },
  };
  replace("window", browser);
  replace("innerWidth", 390); replace("innerHeight", 650); replace("devicePixelRatio", 3);
  replace("performance", { now: () => time });
  replace("matchMedia", () => ({ matches: reduced }));
  replace("requestAnimationFrame", browser.requestAnimationFrame);
  replace("cancelAnimationFrame", browser.cancelAnimationFrame);
  try {
    YearTransition({ onStart: () => started++, onRebuild: () => rebuilt++, onDone: () => completed++ });
    cleanup = effect();
  } catch (error) {
    for (const [key, descriptor] of descriptors) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key];
    }
    throw error;
  }
  return {
    frame(at) {
      time = at; const pending = [...frames.values()]; frames.clear();
      for (const run of pending) run(at);
    },
    resize(width, height) { globalThis.innerWidth = width; globalThis.innerHeight = height; events.get("resize")(); },
    show(value) { document.visibilityState = value ? "visible" : "hidden"; events.get("visibilitychange")(); },
    status: () => ({ started, rebuilt, completed }),
    classes,
    dispose() {
      cleanup();
      for (const [key, descriptor] of descriptors) {
        if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key];
      }
    },
  };
}

test("the actual mobile intro survives browser bars, keyboard and orientation resize until its normal end", () => {
  const app = scene();
  try {
    app.frame(0); app.frame(16); app.frame(1016);
    assert.equal(app.status().started, 1);
    app.resize(390, 900); app.resize(390, 390); app.resize(844, 390);
    assert.deepEqual(app.status(), { started: 1, rebuilt: 0, completed: 0 });
    app.frame(16 + YEAR_TIMING.split);
    app.frame(16 + YEAR_TIMING.rebuild); assert.equal(app.status().rebuilt, 1);
    app.frame(16 + YEAR_TIMING.assemble); app.frame(16 + YEAR_TIMING.settle);
    app.frame(16 + YEAR_TIMING.end); assert.equal(app.status().completed, 1);
  } finally { app.dispose(); }
});

test("the actual reduced-motion scene waits for the PWA to become visible and presents a readable welcome", () => {
  const app = scene({ reduced: true, visible: false });
  try {
    app.frame(60000); assert.deepEqual(app.status(), { started: 0, rebuilt: 0, completed: 0 });
    app.show(true); app.frame(60016); assert.equal(app.status().started, 0);
    app.frame(60032); assert.deepEqual(app.status(), { started: 1, rebuilt: 1, completed: 0 });
    app.frame(60882); assert.equal(app.status().completed, 0);
    app.frame(60032 + REDUCED_INTRO_DURATION); assert.equal(app.status().completed, 1);
  } finally { app.dispose(); }
});
