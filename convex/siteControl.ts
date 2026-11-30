import { v } from "convex/values";
import { action, internalMutation, mutation, query } from "./_generated/server";
import type { QueryCtx, MutationCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import { INITIAL_STATE, nextControlState, ownerSessionValid, type SiteState } from "../shared/control.mjs";
import { CODE_HASHES, randomToken, sameHash, sha256, type ControlEffect } from "./controlSecurity";

const effectValidator = v.union(v.literal("graduate"), v.literal("lock"), v.literal("unlock"), v.literal("owner"));
const stateFields = (doc: SiteState | null): SiteState => doc ? ({
  year2027: doc.year2027, locked: doc.locked, revision: doc.revision,
  graduationRevision: doc.graduationRevision, lockRevision: doc.lockRevision,
  unlockRevision: doc.unlockRevision,
}) : { ...INITIAL_STATE };
async function readState(ctx: QueryCtx | MutationCtx) {
  return await ctx.db.query("siteControl").withIndex("by_key", q => q.eq("key", "global")).unique();
}

export const getState = query({
  args: { ownerToken: v.optional(v.string()) },
  handler: async (ctx, { ownerToken }) => {
    const state = stateFields(await readState(ctx));
    // Token hashes, never bearer tokens, are stored in the database.
    const tokenHash = ownerToken && ownerToken.length === 64 ? await sha256(ownerToken) : null;
    const validSession = tokenHash
      ? await ctx.db.query("siteOwnerSessions").withIndex("by_token", q => q.eq("tokenHash", tokenHash)).unique()
      : null;
    const ownerAllowed = ownerSessionValid(validSession, state, Date.now());
    return { ...state, ownerAllowed, ownerUntil: ownerAllowed ? validSession!.expiresAt : 0 };
  },
});

// Count all attempts, including failures, in a committed transaction.
// Device limits are supplemented by a shared limit to prevent simply rotating device IDs.
export const claimAttempt = internalMutation({
  args: { deviceId: v.string() },
  handler: async (ctx, { deviceId }) => {
    const now = Date.now();
    for (const [key, limit] of [["all", 80], [deviceId, 8]] as const) {
      const doc = await ctx.db.query("siteCodeAttempts").withIndex("by_key", q => q.eq("key", key)).unique();
      const active = !!doc && doc.windowStart + 60000 > now;
      if (active && doc.count >= limit) return false;
    }
    for (const key of ["all", deviceId]) {
      const doc = await ctx.db.query("siteCodeAttempts").withIndex("by_key", q => q.eq("key", key)).unique();
      const active = !!doc && doc.windowStart + 60000 > now;
      const value = { key, count: active ? doc.count + 1 : 1, windowStart: active ? doc.windowStart : now };
      if (doc) await ctx.db.patch(doc._id, value);
      else await ctx.db.insert("siteCodeAttempts", value);
    }
    return true;
  },
});

export const createTicket = internalMutation({
  args: { tokenHash: v.string(), effect: effectValidator },
  handler: async (ctx, { tokenHash, effect }) => {
    const state = stateFields(await readState(ctx));
    // Bounded cleanup keeps expired authorization tickets from accumulating.
    const expired = await ctx.db.query("siteControlTickets").withIndex("by_expiry", q => q.lt("expiresAt", Date.now())).take(50);
    for (const ticket of expired) await ctx.db.delete(ticket._id);
    await ctx.db.insert("siteControlTickets", {
      tokenHash, effect, expiresAt: Date.now() + 60000, expectedRevision: state.revision,
    });
  },
});

// Unrestricted runtime is used for secure random token generation.
export const authorize = action({
  args: { code: v.string(), deviceId: v.string(), scope: v.union(v.literal("launch"), v.literal("unlock")) },
  handler: async (ctx, args): Promise<{ ok: boolean; effect?: ControlEffect; ticket?: string; message?: string }> => {
    if (!/^[a-zA-Z0-9-]{8,80}$/.test(args.deviceId)) return { ok: false, message: "Sessão inválida. Atualize a página." };
    if (!await ctx.runMutation(internal.siteControl.claimAttempt, { deviceId: args.deviceId }))
      return { ok: false, message: "Muitas tentativas. Aguarde um minuto." };
    if (args.code.length > 64) return { ok: false };
    const codeHash = await sha256(args.code.trim().toUpperCase());
    const accepted: ControlEffect[] = args.scope === "launch" ? ["graduate", "lock"] : ["unlock", "owner"];
    const effect = accepted.find(effect => {
      const config = CODE_HASHES[effect];
      return sameHash(codeHash, (process.env[config.env] || config.fallback).toLowerCase());
    });
    if (!effect) return { ok: false };
    const ticket = randomToken();
    await ctx.runMutation(internal.siteControl.createTicket, { tokenHash: await sha256(ticket), effect });
    return { ok: true, effect, ticket };
  },
});

export const execute = mutation({
  args: { ticket: v.string() },
  handler: async (ctx, { ticket }) => {
    if (!/^[a-f0-9]{64}$/.test(ticket)) throw new Error("Autorização inválida.");
    const tokenHash = await sha256(ticket);
    const authorization = await ctx.db.query("siteControlTickets").withIndex("by_token", q => q.eq("tokenHash", tokenHash)).unique();
    if (!authorization || authorization.expiresAt <= Date.now()) throw new Error("Autorização expirada. Digite o código novamente.");
    const doc = await readState(ctx);
    const state = stateFields(doc);
    if (state.revision !== authorization.expectedRevision) throw new Error("O estado mudou. Digite o código novamente.");
    await ctx.db.delete(authorization._id);
    if (authorization.effect === "owner") {
      const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
      await ctx.db.insert("siteOwnerSessions", { tokenHash, expiresAt, lockRevision: state.lockRevision });
      const expired = await ctx.db.query("siteOwnerSessions").withIndex("by_expiry", q => q.lt("expiresAt", Date.now())).take(50);
      for (const session of expired) await ctx.db.delete(session._id);
      return { effect: authorization.effect, ownerToken: ticket, ownerUntil: expiresAt, lockRevision: state.lockRevision };
    }
    const next = nextControlState(state, authorization.effect);
    if (doc) await ctx.db.patch(doc._id, next);
    else await ctx.db.insert("siteControl", { key: "global", ...next });
    return { effect: authorization.effect, ownerToken: null, ownerUntil: 0, lockRevision: next.lockRevision };
  },
});

