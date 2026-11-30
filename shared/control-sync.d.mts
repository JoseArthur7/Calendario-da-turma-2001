import type { RemoteState } from "./supabase-control.mjs";
export function createControlSync(options: {
  read: (signal: AbortSignal) => Promise<RemoteState>;
  onState: (state: RemoteState) => void;
  onOffline: () => void;
  isOnline: () => boolean;
  isHidden: () => boolean;
}): { wake: () => void; invalidate: () => void; stop: () => void };
