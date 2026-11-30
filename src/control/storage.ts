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
export function deviceId() {
  let id = readLocal<string>("ceam_control_device", "");
  if (!/^[a-zA-Z0-9-]{8,80}$/.test(id)) {
    id = crypto.randomUUID();
    writeLocal("ceam_control_device", id);
  }
  return id;
}

