import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createSupabaseControl, validateRemoteState } from "../shared/supabase-control.mjs";
import { createControlSync } from "../shared/control-sync.mjs";
import { INITIAL_STATE } from "../shared/control.mjs";
import { CODE_HASHES } from "../.qa/security.mjs";

const config = { supabaseUrl: "https://test-project.supabase.co", supabasePublishableKey: "sb_publishable_test" };
const state = { ...INITIAL_STATE, ownerAllowed: false, ownerUntil: 0 };
const token = "a".repeat(64);
const respond = value => new Response(JSON.stringify(value), { headers: { "Content-Type": "application/json" } });

test("two visitors query the shared RPC, and only the owner sends their bearer token", async () => {
  const calls = [];
  const backend = createSupabaseControl({ getConfig: async () => config, fetch: async (url, init) => {
    calls.push({ url, ...init, args: JSON.parse(init.body) });
    return respond({ ...state, year2027: true, revision: 1, graduationRevision: 1 });
  } });
  assert.equal((await backend.state()).year2027, true);
  assert.equal((await backend.state(token)).year2027, true);
  assert.equal(calls[0].url, config.supabaseUrl + "/rest/v1/rpc/ceam_control_state");
  assert.deepEqual(calls[0].args, { p_owner_token: null });
  assert.deepEqual(calls[1].args, { p_owner_token: token });
  assert.equal(calls[0].method, "POST");
  assert.equal(calls[0].cache, "no-store");
  assert.equal(calls[0].headers.apikey, config.supabasePublishableKey);
  assert.equal(calls[0].headers.Authorization, undefined); // Publishable keys are not JWTs.
  assert.ok(!calls[1].url.includes(token));
});

test("authorizing a code never invokes execute; the ticket is submitted only after arming", async () => {
  const calls = [];
  const backend = createSupabaseControl({ getConfig: async () => config, fetch: async (url, init) => {
    calls.push({ url, args: JSON.parse(init.body) });
    return respond(url.endsWith("authorize") ? { ok: true, effect: "graduate", ticket: token }
      : { ok: true, effect: "graduate", state: { ...state, year2027: true, revision: 1, graduationRevision: 1 } });
  } });
  const a = await backend.authorize("2027", "launch", "test-device");
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].args, { p_code: "2027", p_scope: "launch", p_device_id: "test-device" });
  const result = await backend.execute(a.ticket);
  assert.equal(result.state.year2027, true);
  assert.deepEqual(calls[1].args, { p_ticket: token });
});

test("RPC failures and malformed authorization cannot fabricate a local activation", async () => {
  const client = (reply, status = 200) => createSupabaseControl({ getConfig: async () => config,
    fetch: async () => new Response(JSON.stringify(reply), { status }) });
  await assert.rejects(client({}, 404).state(), /instalado no Supabase/);
  await assert.rejects(client({}, 503).state(), /consultar/);
  await assert.rejects(client({ ...state, revision: -1 }).state(), /inválida/);
  await assert.rejects(client({ ok: true, effect: "owner", ticket: token }).authorize("2027", "launch", "test-device"), /inválida/);
  await assert.rejects(client({ ok: true, effect: "graduate", ticket: "forged" }).authorize("2027", "launch", "test-device"), /inválida/);
  await assert.rejects(client({ ok: false, message: "Autorização expirada" }).execute(token), /expirada/);
  assert.equal(INITIAL_STATE.year2027, false);
});

test("owner RPC response must contain a valid separate session and expiry", async () => {
  const reply = { ok: true, effect: "owner", ownerToken: token, ownerUntil: Date.now() + 10000, lockRevision: 1,
    state: { ...state, revision: 1, lockRevision: 1, locked: true, ownerAllowed: true, ownerUntil: 0 } };
  const backend = createSupabaseControl({ getConfig: async () => config, fetch: async () => respond(reply) });
  await assert.rejects(backend.execute(token), /inválida/);
  reply.state.ownerUntil = reply.ownerUntil;
  assert.equal((await backend.execute(token)).state.ownerAllowed, true);
  reply.ownerToken = "not-a-token";
  await assert.rejects(backend.execute(token), /inválida/);
});

test("pending RPC reads can be cancelled and have a bounded timeout", async () => {
  const fetch = (_url, { signal }) => new Promise((_resolve, reject) => {
    const abort = () => reject(new Error("aborted"));
    if (signal.aborted) abort(); else signal.addEventListener("abort", abort, { once: true });
  });
  const backend = createSupabaseControl({ getConfig: async () => config, fetch, timeoutMs: 20 });
  await assert.rejects(backend.state(), /aborted/);
  const controller = new AbortController(); controller.abort();
  await assert.rejects(backend.state(undefined, controller.signal), /aborted/);
});

test("private server configuration cannot be passed as a browser API key", async () => {
  const backend = createSupabaseControl({ getConfig: async () => ({ ...config, supabasePublishableKey: "sb_secret_no" }),
    fetch: async () => { throw new Error("should not send"); } });
  await assert.rejects(backend.state(), /Configuração/);
  assert.throws(() => validateRemoteState({ ...state, lockRevision: 4 }), /inválida/);
});

const settle = () => new Promise(resolve => setImmediate(resolve));
function syncFixture() {
  const jobs = [], reads = [], seen = [];
  let hidden = false, online = true, offline = 0;
  const sync = createControlSync({
    read: signal => new Promise((resolve, reject) => reads.push({ resolve, reject, signal })),
    onState: value => seen.push(value), onOffline: () => offline++,
    isHidden: () => hidden, isOnline: () => online,
    schedule: (fn, delay) => { const job = { fn, delay, cancelled: false }; jobs.push(job); return job; },
    cancel: job => { if (job) job.cancelled = true; },
  });
  return { sync, reads, jobs, seen, offline: () => offline,
    hide: () => { hidden = true; }, disconnect: () => { online = false; } };
}
test("synchronization serializes reads and slows hidden tabs without a render loop", async () => {
  const f = syncFixture();
  f.sync.wake(); f.sync.wake(); assert.equal(f.reads.length, 1);
  f.reads[0].resolve(state); await settle();
  assert.equal(f.seen.length, 1); assert.equal(f.jobs[0].delay, 4000);
  f.hide(); f.jobs[0].fn();
  f.reads[1].resolve(state); await settle();
  assert.equal(f.jobs[1].delay, 30000);
  f.sync.stop(); assert.equal(f.jobs[1].cancelled, true);
});
test("a command or unmount invalidates older in-flight state, including late failures", async () => {
  const f = syncFixture();
  f.sync.invalidate(); assert.equal(f.reads[0].signal.aborted, true);
  f.reads[0].resolve(state); await settle(); assert.equal(f.seen.length, 0);
  f.jobs[0].fn(); f.sync.stop();
  f.reads[1].reject(new Error("late")); await settle();
  assert.equal(f.offline(), 0); assert.equal(f.jobs.length, 1);
});
test("temporary server failures retain the last successful state and continue polling", async () => {
  const f = syncFixture();
  f.reads[0].resolve({ ...state, locked: true, revision: 1, lockRevision: 1 }); await settle();
  f.jobs[0].fn(); f.reads[1].reject(new Error("offline")); await settle();
  assert.equal(f.offline(), 1); assert.equal(f.seen.at(-1).locked, true);
  assert.equal(f.jobs.length, 2);
  f.disconnect(); f.jobs[1].fn(); assert.equal(f.offline(), 2);
  f.sync.stop();
});

test("SQL installation is transactional, preserves custom codes and includes real rollback-only handler tests", () => {
  const sql = readFileSync("supabase/site-control.sql", "utf8");
  assert.match(sql, /begin;/); assert.match(sql, /commit;/);
  for (const { fallback } of Object.values(CODE_HASHES)) assert.ok(sql.includes(fallback));
  for (const table of ["control_state", "control_codes", "control_attempts", "control_tickets", "owner_sessions"])
    assert.ok(sql.includes("alter table ceam_private." + table + " enable row level security"));
  assert.match(sql, /revoke all on schema ceam_private from public, anon, authenticated/);
  assert.match(sql, /security definer set search_path = ''/);
  assert.match(sql, /on conflict do nothing/);
  assert.match(sql, /CEAM_TESTS_OK_ROLLBACK/);
  assert.match(sql, /exception when sqlstate 'ZC001'/);
  assert.ok(!sql.includes("public.lanche"));
});
