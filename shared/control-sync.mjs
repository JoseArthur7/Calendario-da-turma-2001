// Poll only after the previous request finishes. Commands invalidate older in-flight reads.
export function createControlSync({ read, onState, onOffline, isOnline, isHidden,
  schedule = setTimeout, cancel = clearTimeout }) {
  let alive = true, running = false, timer, controller, generation = 0;
  async function sync() {
    if (!alive || running) return;
    cancel(timer);
    if (!isOnline()) { onOffline(); return; }
    running = true;
    const version = generation;
    controller = new AbortController();
    try {
      const value = await read(controller.signal);
      if (alive && version === generation) onState(value);
    } catch {
      if (alive && version === generation) onOffline();
    } finally {
      running = false;
      if (alive) timer = schedule(() => void sync(), isHidden() ? 30000 : 4000);
    }
  }
  const handle = {
    wake() { if (!isHidden()) void sync(); },
    invalidate() { generation++; controller?.abort(); },
    stop() { alive = false; generation++; cancel(timer); controller?.abort(); },
  };
  void sync();
  return handle;
}
