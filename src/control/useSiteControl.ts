import { useCallback, useEffect, useState } from "react";
import { api } from "../../convex/_generated/api";
import { convexClient } from "../convexClient";
import { INITIAL_STATE, type Effect, type SiteState } from "../../shared/control.mjs";
import { deviceId, readLocal, writeLocal } from "./storage";

export type RemoteState = SiteState & { ownerAllowed: boolean; ownerUntil: number };
type Owner = { token: string; expiresAt: number; lockRevision: number };
type CachedState = { state: SiteState; ownerValidated: boolean };
function safeState(input: unknown): SiteState | null {
  const s = input as SiteState | null;
  if (!s || typeof s.year2027 !== "boolean" || typeof s.locked !== "boolean") return null;
  if (![s.revision, s.graduationRevision, s.lockRevision, s.unlockRevision].every(v => Number.isSafeInteger(v) && v >= 0)) return null;
  return s;
}
export function useSiteControl() {
  const [owner, setOwner] = useState<Owner | null>(() => readLocal<Owner | null>("ceam_owner_session", null));
  const [state, setState] = useState<RemoteState>({ ...INITIAL_STATE, ownerAllowed: false, ownerUntil: 0 });
  const [ready, setReady] = useState(false);
  const [online, setOnline] = useState(false);

  useEffect(() => {
    let alive = true;
    let cached = readLocal<CachedState | null>("ceam_control_cache", null);
    const fallback = () => {
      if (!alive) return;
      const value = safeState(cached?.state) ?? { ...INITIAL_STATE };
      const allowed = !!cached?.ownerValidated && !!owner && owner.expiresAt > Date.now() && owner.lockRevision === value.lockRevision;
      setState({ ...value, ownerAllowed: allowed, ownerUntil: allowed ? owner!.expiresAt : 0 });
      setOnline(false);
      setReady(true);
    };
    const timer = window.setTimeout(fallback, 4500);
    const watched = convexClient?.watchQuery(api.siteControl.getState, { ownerToken: owner?.token });
    const update = () => {
      if (!alive) return;
      try {
        const result = watched?.localQueryResult();
        if (!result) return;
        window.clearTimeout(timer);
        setState(result);
        cached = { state: result, ownerValidated: result.ownerAllowed };
        writeLocal("ceam_control_cache", cached);
        setOnline(true);
        setReady(true);
      } catch { window.clearTimeout(timer); fallback(); }
    };
    const unsubscribe = watched?.onUpdate(update);
    update();
    const disconnect = convexClient?.subscribeToConnectionState(connection => {
      if (!connection.isWebSocketConnected) setOnline(false);
      else update();
    });
    if (!convexClient) { window.clearTimeout(timer); fallback(); }
    const browserOnline = () => { if (!navigator.onLine) setOnline(false); };
    window.addEventListener("offline", browserOnline);
    return () => { alive = false; window.clearTimeout(timer); unsubscribe?.(); disconnect?.(); window.removeEventListener("offline", browserOnline); };
  }, [owner?.token]);

  useEffect(() => {
    const listener = (event: StorageEvent) => {
      if (event.key === "ceam_owner_session") setOwner(readLocal<Owner | null>("ceam_owner_session", null));
    };
    window.addEventListener("storage", listener);
    return () => window.removeEventListener("storage", listener);
  }, []);

  useEffect(() => {
    if (!owner) return;
    const delay = Math.max(0, owner.expiresAt - Date.now());
    // Seven-day sessions fit within the browser timer maximum.
    const timer = window.setTimeout(() => { setOwner(null); writeLocal("ceam_owner_session", null); }, delay);
    return () => window.clearTimeout(timer);
  }, [owner]);

  const authorize = useCallback(async (code: string, scope: "launch" | "unlock") => {
    if (!convexClient || !online || !navigator.onLine) throw new Error("Servidor indisponível. Tente novamente quando a conexão voltar.");
    return await convexClient.action(api.siteControl.authorize, { code, scope, deviceId: deviceId() });
  }, [online]);
  const execute = useCallback(async (ticket: string) => {
    if (!convexClient) throw new Error("Servidor não configurado.");
    const result = await convexClient.mutation(api.siteControl.execute, { ticket });
    if (result.ownerToken) {
      const session = { token: result.ownerToken, expiresAt: result.ownerUntil, lockRevision: result.lockRevision };
      writeLocal("ceam_owner_session", session);
      setOwner(session);
    }
    return result.effect as Effect;
  }, []);
  return { state, ready, online, authorize, execute };
}

