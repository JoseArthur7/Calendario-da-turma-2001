// SERVER ONLY. This file is never imported by src/.
export type ControlEffect = "graduate" | "lock" | "unlock" | "owner";
export async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}
export function randomToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, "0")).join("");
}
export function sameHash(a: string, b: string) {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return result === 0;
}
// Defaults are hashes only; override them in the Convex dashboard.
// Generate replacements with: node scripts/hash-control-code.mjs
export const CODE_HASHES: Record<ControlEffect, { env: string; fallback: string }> = {
  graduate: { env: "CONTROL_GRADUATE_HASH", fallback: "5313e5bf17148de844ff74be3663d47c6e361ca469b30a36337701233c89a15e" },
  lock: { env: "CONTROL_LOCK_HASH", fallback: "65daeb378bdec35d90224389f6e10917bcc0b94c90c489014ba156dd6cbf9350" },
  unlock: { env: "CONTROL_UNLOCK_HASH", fallback: "aacef67b9a4bde7282d60bb5fe28e3835cdb3dc2af17b36bf8e2241b1564e01b" },
  owner: { env: "CONTROL_OWNER_HASH", fallback: "2652bf77b8318b46269e1dbcaf8a6c007527c6b8622595880cd21b2e49ba779c" },
};

