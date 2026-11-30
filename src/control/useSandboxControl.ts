import { useCallback, useRef, useState } from "react";
import { INITIAL_STATE, nextControlState, type Effect } from "../../shared/control.mjs";
import type { RemoteState } from "./useSiteControl";

const initial = (): RemoteState => ({ ...INITIAL_STATE, ownerAllowed: false, ownerUntil: 0 });
async function request(operation: string, args: unknown) {
  const result = await fetch("/__ceam_test__/" + operation, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(args),
    signal: AbortSignal.timeout(5000),
  });
  if (!result.ok) throw new Error("Abra a versão local com npm run test:site.");
  return await result.json();
}
export function useSandboxControl() {
  const [state, setState] = useState<RemoteState>(initial);
  const epoch = useRef(0);
  const authorize = useCallback(async (code: string, scope: "launch" | "unlock") => {
    return await request("authorize", { code, scope }) as {
      ok: boolean; effect?: Effect; ticket?: string; message?: string;
    };
  }, []);
  const execute = useCallback(async (ticket: string) => {
    const run = epoch.current;
    const result = await request("execute", { ticket });
    if (run !== epoch.current) throw new Error("Teste reiniciado.");
    if (!result.ok || !result.effect) throw new Error(result.message || "Teste inválido.");
    const effect = result.effect as Effect;
    setState(current => effect === "owner"
      ? { ...current, ownerAllowed: true, ownerUntil: Date.now() + 60000 }
      : { ...nextControlState(current, effect), ownerAllowed: effect === "lock" ? false : current.ownerAllowed, ownerUntil: 0 });
    return effect;
  }, []);
  const reset = useCallback(() => {
    epoch.current++;
    setState(initial());
  }, []);
  const showYear = useCallback((year: 2026 | 2027) => {
    epoch.current++;
    setState({...initial(),year2027:year===2027});
  }, []);
  return { state, ready: true, online: true, authorize, execute, reset, showYear };
}

