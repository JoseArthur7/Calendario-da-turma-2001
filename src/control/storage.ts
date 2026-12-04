// Browsers with blocked storage still work for the current visit.
const memory = new Map<string, string>();
export function readLocal<T>(key: string, fallback: T): T {
  let value = memory.get(key);
  try { value = localStorage.getItem(key) ?? value; } catch { /* use this visit's memory */ }
  try {
    return value ? JSON.parse(value) as T : fallback;
  } catch { return fallback; }
}
export function writeLocal(key: string, value: unknown) {
  const encoded = JSON.stringify(value);
  memory.set(key, encoded);
  try { localStorage.setItem(key, encoded); } catch { /* private browsing / quota */ }
}

// The 2027 introduction is once per browser, rather than once per server revision.
// Honor the old completion marker so existing visitors do not watch it again.
export function graduationWasSeen() {
  if (readLocal<unknown>("ceam_seen_year2027", false) === true) return true;
  const previous = readLocal<unknown>("ceam_seen_graduate", 0);
  return typeof previous === "number" && Number.isSafeInteger(previous) && previous > 0;
}
export function rememberGraduation(revision: number) {
  // Save at the first visible playback, without waiting for the animation to end.
  writeLocal("ceam_seen_year2027", true);
  writeLocal("ceam_seen_graduate", revision);
}
export function deviceId() {
  let id = readLocal<string>("ceam_control_device", "");
  if (!/^[a-zA-Z0-9-]{8,80}$/.test(id)) {
    id = crypto.randomUUID();
    writeLocal("ceam_control_device", id);
  }
  return id;
}

