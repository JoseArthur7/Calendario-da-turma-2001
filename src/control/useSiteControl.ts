import { useCallback, useEffect, useRef, useState } from "react";
import { INITIAL_STATE } from "../../shared/control.mjs";
import { createSupabaseControl, validateRemoteState, type RemoteState } from "../../shared/supabase-control.mjs";
import { createControlSync } from "../../shared/control-sync.mjs";
import { getBackendConfig } from "./backendConfig";
import { deviceId, readLocal, writeLocal } from "./storage";

export type { RemoteState } from "../../shared/supabase-control.mjs";
type Owner = { token: string; expiresAt: number; lockRevision: number };
type CachedState = { state: RemoteState; ownerValidated: boolean };
const backend = createSupabaseControl({ getConfig: getBackendConfig });

export function useSiteControl() {
  const [owner, setOwner] = useState<Owner | null>(() => readLocal<Owner | null>("ceam_owner_session", null));
  const [state, setState] = useState<RemoteState>({ ...INITIAL_STATE, ownerAllowed: false, ownerUntil: 0 });
  const [ready, setReady] = useState(false);
  const [online, setOnline] = useState(false);
  const refresh = useRef<() => void>(() => {});
  const invalidate = useRef<() => void>(() => {});
  const lastRevision = useRef(0);
  const accept = useCallback((value: RemoteState) => {
    if (value.revision < lastRevision.current) return;
    lastRevision.current = value.revision;
    setState(current => JSON.stringify(current) === JSON.stringify(value) ? current : value);
    setOnline(true); setReady(true);
    const cached = { state: value, ownerValidated: value.ownerAllowed };
    // Avoid storage-event ping-pong between tabs that receive the same state.
    if (JSON.stringify(readLocal("ceam_control_cache", null)) !== JSON.stringify(cached))
      writeLocal("ceam_control_cache", cached);
  }, []);

  useEffect(() => {
    let alive = true;
    const fallback = () => {
      if (!alive) return;
      const cached = readLocal<CachedState | null>("ceam_control_cache", null);
      let value: RemoteState = { ...INITIAL_STATE, ownerAllowed: false, ownerUntil: 0 };
      try { if (cached?.state) value = validateRemoteState({ ...cached.state, ownerAllowed: false, ownerUntil: 0 }); } catch { /* Ignore corrupt cache. */ }
      const allowed = !!cached?.ownerValidated && !!owner && owner.expiresAt > Date.now() && owner.lockRevision === value.lockRevision;
      setState({ ...value, ownerAllowed: allowed, ownerUntil: allowed ? owner!.expiresAt : 0 });
      setOnline(false); setReady(true);
    };
    const initialTimer = window.setTimeout(fallback, 4500);
    const sync = createControlSync({
      read: signal => backend.state(owner?.token, signal),
      onState: value => { window.clearTimeout(initialTimer); accept(value); },
      onOffline: () => { window.clearTimeout(initialTimer); fallback(); },
      isOnline: () => navigator.onLine, isHidden: () => document.hidden,
    });
    const wake = () => sync.wake();
    const offline = () => { window.clearTimeout(initialTimer); setOnline(false); fallback(); };
    refresh.current = wake; invalidate.current = () => sync.invalidate();
    window.addEventListener("online", wake); window.addEventListener("offline", offline);
    window.addEventListener("focus", wake); document.addEventListener("visibilitychange", wake);
    return () => {
      alive = false; sync.stop(); window.clearTimeout(initialTimer);
      window.removeEventListener("online", wake); window.removeEventListener("offline", offline);
      window.removeEventListener("focus", wake); document.removeEventListener("visibilitychange", wake);
    };
  }, [owner?.token, accept]);

  useEffect(() => {
    const listener = (event: StorageEvent) => {
      if (event.key === "ceam_owner_session") setOwner(readLocal<Owner | null>("ceam_owner_session", null));
      if (event.key === "ceam_control_cache") refresh.current();
    };
    window.addEventListener("storage", listener);
    return () => window.removeEventListener("storage", listener);
  }, []);
  useEffect(() => {
    if (!owner) return;
    const timer = window.setTimeout(() => {
      setOwner(null); writeLocal("ceam_owner_session", null);
      setState(current => ({ ...current, ownerAllowed: false, ownerUntil: 0 }));
    }, Math.max(0, owner.expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [owner]);

  const authorize = useCallback(async (code: string, scope: "launch" | "unlock") => {
    if (!online || !navigator.onLine) throw new Error("Servidor indisponível. Tente novamente quando a conexão voltar.");
    return await backend.authorize(code, scope, deviceId());
  }, [online]);
  const execute = useCallback(async (ticket: string) => {
    const result = await backend.execute(ticket);
    invalidate.current();
    if (result.ownerToken) {
      const session = { token: result.ownerToken, expiresAt: result.ownerUntil, lockRevision: result.lockRevision };
      writeLocal("ceam_owner_session", session); setOwner(session);
    }
    accept(result.state);
    return result.effect;
  }, [accept]);
  return { state, ready, online, authorize, execute };
}
