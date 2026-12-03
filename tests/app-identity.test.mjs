import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import vm from "node:vm";
import { appIdentity, appManifest, applyBrowserIdentity, refreshManifestLink, MANIFEST_URL } from "../shared/app-identity.mjs";
import { createManifestHandler } from "../server/app-manifest.mjs";

const config = { supabaseUrl: "https://test-project.supabase.co", supabasePublishableKey: "sb_publishable_test" };
function response() {
  return { statusCode: 0, headers: {}, body: null,
    setHeader(name, value) { this.headers[name.toLowerCase()] = value; },
    end(value) { this.body = value; },
  };
}

test("the two years keep one app identity while switching names and icon URLs", () => {
  const old = appManifest(false), next = appManifest(true);
  for (const key of ["id", "scope", "start_url", "display", "orientation"]) assert.equal(old[key], next[key]);
  assert.equal(old.id, "/"); assert.equal(MANIFEST_URL, "/manifest.json");
  assert.equal(old.short_name, "Cal 2001"); assert.equal(next.short_name, "Cal 3001");
  assert.ok(old.icons.every(icon => icon.src.startsWith("/icons/2026/")));
  assert.ok(next.icons.every(icon => icon.src.startsWith("/icons/2027/")));
  assert.notEqual(old.theme_color, next.theme_color);
});

test("install PNGs have the exact declared dimensions and original gold source files are preserved", () => {
  for (const year of [false, true]) for (const icon of appManifest(year).icons) {
    const bytes = readFileSync("public" + icon.src);
    assert.equal(bytes.subarray(1, 4).toString(), "PNG");
    assert.equal(bytes.readUInt32BE(16) + "x" + bytes.readUInt32BE(20), icon.sizes);
  }
  for (const [size, hash] of [[192,"de0f12e86a72313495008bd9bcbdcd7f9e2d7d62f9d8e046c6f636467af20d50"],
    [512,"4ac336fcb356b75192b786aa4d84fc76ad7ccc42dd0aff94b28ee23136088e8f"]])
    assert.equal(createHash("sha256").update(readFileSync("assets/icon-sources/2027/icon-" + size + ".png")).digest("hex"), hash);
});

test("the real manifest handler reads shared state, never an arbitrary year from the visitor", async () => {
  let year2027 = false, requests = [];
  const handler = createManifestHandler({ getConfig: async () => config, fetch: async (url, init) => {
    requests.push({ url, ...init }); return Response.json({ year2027 });
  } });
  const before = response(); await handler({ method: "GET", url: "/manifest.json?year2027=true" }, before);
  assert.equal(before.statusCode, 200); assert.equal(JSON.parse(before.body).name, "Calendário 2001");
  year2027 = true;
  const after = response(); await handler({ method: "GET" }, after);
  assert.equal(JSON.parse(after.body).name, "Calendário 3001");
  assert.match(after.headers["content-type"], /application\/manifest\+json/);
  assert.match(after.headers["cache-control"], /no-store/);
  assert.equal(requests.length, 2);
  assert.equal(requests[0].url, config.supabaseUrl + "/rest/v1/rpc/ceam_control_state");
  assert.equal(requests[0].headers.apikey, config.supabasePublishableKey);
  assert.deepEqual(JSON.parse(requests[0].body), { p_owner_token: null });
  assert.ok(requests.every(request => !request.url.includes("execute") && !request.url.includes("authorize")));
});

test("outages retain the last known logo, and a cold outage does not revert installed apps", async () => {
  let fail = false;
  const handler = createManifestHandler({ getConfig: async () => config, fetch: async () => {
    if (fail) throw new Error("offline"); return Response.json({ year2027: true });
  } });
  const first = response(); await handler({ method: "GET" }, first);
  fail = true;
  const cached = response(); await handler({ method: "GET" }, cached);
  assert.equal(cached.statusCode, 200); assert.equal(JSON.parse(cached.body).short_name, "Cal 3001");
  const cold = createManifestHandler({ getConfig: async () => config, fetch: async () => { throw new Error("offline"); } });
  const unavailable = response(); await cold({ method: "GET" }, unavailable);
  assert.equal(unavailable.statusCode, 503); assert.equal(unavailable.headers["retry-after"], "60");
});

test("the manifest route rejects writes, validates state and bounds server requests", async () => {
  const methods = createManifestHandler({ getConfig: async () => { throw new Error("should not read"); } });
  const blocked = response(); await methods({ method: "POST" }, blocked); assert.equal(blocked.statusCode, 405);
  const wrong = createManifestHandler({ getConfig: async () => config, fetch: async () => Response.json({ year2027: "true" }) });
  const invalid = response(); await wrong({ method: "GET" }, invalid); assert.equal(invalid.statusCode, 503);
  const timeout = createManifestHandler({ getConfig: async () => config, timeoutMs: 20,
    fetch: async (_url, { signal }) => new Promise((_resolve, reject) => signal.addEventListener("abort", () => reject(new Error("timeout")), { once: true })) });
  const limited = response(); await timeout({ method: "GET" }, limited); assert.equal(limited.statusCode, 503);
});

test("the deployed entry point loads the existing public config without environment variables", async () => {
  const previous = globalThis.fetch; let endpoint;
  try {
    globalThis.fetch = async (url) => { endpoint = url; return Response.json({ year2027: false }); };
    const { default: handler } = await import("../api/app-manifest.js?identity-test");
    const result = response(); await handler({ method: "HEAD" }, result);
    assert.equal(result.statusCode, 200); assert.equal(result.body, undefined);
    assert.equal(endpoint, "https://faypzawxasgxaafvjpfk.supabase.co/rest/v1/rpc/ceam_control_state");
  } finally { globalThis.fetch = previous; }
});

function fakeDocument() {
  const children = [];
  const document = { title: "", head: { appendChild(element) { children.push(element); } },
    createElement(tag) {
      return { tag, attributes: {}, setAttribute(name, value) { this.attributes[name] = value; },
        cloneNode() { const node = document.createElement(this.tag); node.attributes = { ...this.attributes }; return node; },
        replaceWith(node) { children.splice(children.indexOf(this), 1, node); } };
    },
    querySelector(selector) {
      const [, tag, attribute, value] = selector.match(/^(\w+)\[(\w+)="([^"]+)"\]$/);
      return children.find(element => element.tag === tag && element.attributes[attribute] === value) ?? null;
    },
  };
  return { document, children };
}
test("browser metadata switches in place and the manifest address is preserved on recheck", () => {
  const { document, children } = fakeDocument();
  const manifest = document.createElement("link"); manifest.setAttribute("rel", "manifest"); manifest.setAttribute("href", MANIFEST_URL);
  document.head.appendChild(manifest);
  applyBrowserIdentity(document, false); const count = children.length;
  applyBrowserIdentity(document, true); applyBrowserIdentity(document, true);
  assert.equal(document.title, "Calendário 3001"); assert.equal(children.length, count);
  assert.equal(document.querySelector('link[rel="icon"]').attributes.href, appIdentity(true).smallIcon);
  assert.equal(document.querySelector('link[rel="apple-touch-icon"]').attributes.href, appIdentity(true).smallIcon);
  refreshManifestLink(document);
  assert.equal(document.querySelector('link[rel="manifest"]').attributes.href, MANIFEST_URL);
  assert.equal(children.length, count);
});

test("the stable manifest URL reaches the API and the static filesystem cannot shadow it", () => {
  const config = JSON.parse(readFileSync("vercel.json", "utf8"));
  assert.deepEqual(config.rewrites, [{ source: "/manifest.json", destination: "/api/app-manifest" }]);
  assert.equal(existsSync("public/manifest.json"), false);
  assert.equal(config.functions["api/app-manifest.js"].includeFiles, "public/lanche-coletivo-config.js");
  assert.deepEqual(JSON.parse(readFileSync("public/manifest-2026.json", "utf8")), appManifest(false));
});

test("background notifications use the server logo and retain gold during an outage or stale-tab message", async () => {
  const events = new Map(), store = new Map(), notices = [];
  let fail = false, background;
  const cache = { put: async (key, value) => store.set(key, value), match: async key => store.get(key)?.clone() };
  const context = {
    importScripts() {}, firebase: { initializeApp() {}, messaging: () => ({ onBackgroundMessage(fn) { background = fn; } }) },
    self: { addEventListener: (name, fn) => events.set(name, fn), clients: { claim() {} }, skipWaiting() {},
      registration: { showNotification: async (title, value) => notices.push({ title, ...value }) } },
    caches: { open: async () => cache, match: cache.match }, Response, AbortSignal,
    fetch: async () => { if (fail) throw new Error("offline"); return Response.json(appManifest(true)); },
  };
  new vm.Script(readFileSync("public/sw.js", "utf8")).runInNewContext(context);
  await background({ notification: { title: "Trabalho novo", body: "Amanhã" } });
  assert.equal(notices.at(-1).icon, appIdentity(true).smallIcon);
  const message = async year2027 => {
    let completion; events.get("message")({ data: { type: "CEAM_APP_IDENTITY", year2027 }, waitUntil(value) { completion = value; } });
    await completion;
  };
  // Even before the next page visit, the successful manifest read is remembered.
  fail = true;
  await background({ notification: {} });
  assert.equal(notices.at(-1).icon, appIdentity(true).smallIcon);
  store.clear();
  await Promise.all([message(true), message(false)]);
  await background({ notification: {} });
  assert.equal(notices.at(-1).icon, appIdentity(true).smallIcon);
  assert.equal(notices.at(-1).title, "Calendário 3001");
});
