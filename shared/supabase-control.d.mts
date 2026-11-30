import type { Effect, SiteState } from "./control.mjs";
export type RemoteState = SiteState & { ownerAllowed: boolean; ownerUntil: number };
export type BackendConfig = { supabaseUrl: string; supabasePublishableKey: string };
type Authorization = { ok: boolean; effect?: Effect; ticket?: string; message?: string };
type Execution = { effect: Effect; ownerToken: string | null; ownerUntil: number; lockRevision: number; state: RemoteState };
export function validateRemoteState(value: unknown): RemoteState;
export function createSupabaseControl(options: {
  getConfig: () => Promise<BackendConfig>;
  fetch?: typeof fetch;
  timeoutMs?: number;
}): {
  state: (ownerToken?: string, signal?: AbortSignal) => Promise<RemoteState>;
  authorize: (code: string, scope: "launch" | "unlock", deviceId: string) => Promise<Authorization>;
  execute: (ticket: string) => Promise<Execution>;
};
