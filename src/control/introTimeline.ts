type Options = {
  request: (callback: (time: number) => void) => number;
  cancel: (frame: number) => void;
  now: () => number;
  isVisible: () => boolean;
  onStart: () => void;
  onFrame: (elapsed: number) => void;
  onPause: () => void;
  onResume: () => void;
};
export const REDUCED_INTRO_DURATION = 2500;

// Count visible time, not time spent opening a PWA in the background. Two frames
// give the browser a paint before recording this person's first introduction.
export function createIntroTimeline(options: Options) {
  const jobs: { time: number; run: () => void }[] = [];
  let frame: number | null = null;
  let previous: number | null = null;
  let elapsed = 0, primed = false, started = false, paused = false, disposed = false;
  const queue = () => {
    if (!disposed && frame === null && options.isVisible()) frame = options.request(tick);
  };
  const pause = () => {
    if (frame !== null) options.cancel(frame);
    frame = null;
    if (started && previous !== null) elapsed += Math.max(0, options.now() - previous);
    previous = null;
    if (!started) primed = false;
    if (started && !paused) { paused = true; options.onPause(); }
  };
  function tick(time: number) {
    frame = null;
    if (disposed) return;
    if (!options.isVisible()) { pause(); return; }
    try {
      if (!started) {
        if (!primed) { primed = true; return; }
        started = true; previous = time;
        options.onStart();
      } else {
        if (previous !== null) elapsed += Math.max(0, time - previous);
        previous = time;
      }
      while (!disposed && jobs[0] && jobs[0].time <= elapsed) jobs.shift()!.run();
      if (!disposed) options.onFrame(elapsed);
    } finally { queue(); }
  }
  return {
    at(time: number, run: () => void) {
      jobs.push({ time, run }); jobs.sort((a, b) => a.time - b.time);
    },
    start: queue,
    visibilityChanged() {
      if (disposed) return;
      if (!options.isVisible()) { pause(); return; }
      if (started && paused) {
        paused = false; previous = options.now(); options.onResume();
      }
      queue();
    },
    dispose() {
      disposed = true;
      if (frame !== null) options.cancel(frame);
      frame = null; jobs.length = 0;
    },
  };
}
