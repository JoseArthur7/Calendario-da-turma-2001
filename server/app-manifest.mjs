import { appManifest } from "../shared/app-identity.mjs";

// Uses only the existing public Supabase configuration, never a service-role key.
// An outage keeps the last successful manifest; a cold instance returns 503
// instead of incorrectly telling installed 2027 apps to revert to the old logo.
export function createManifestHandler({ getConfig, fetch: send = globalThis.fetch, timeoutMs = 2500 }) {
  let lastManifest = null;
  return async (request, response) => {
    response.setHeader("Cache-Control", "no-store, max-age=0");
    response.setHeader("X-Content-Type-Options", "nosniff");
    if (!["GET", "HEAD"].includes(request.method)) {
      response.setHeader("Allow", "GET, HEAD"); response.statusCode = 405;
      return response.end();
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    let manifest;
    try {
      const config = await getConfig();
      if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(config?.supabaseUrl ?? "") ||
        !/^sb_publishable_[\w-]+$/.test(config?.supabasePublishableKey ?? "")) throw Error("Invalid public configuration");
      const result = await send(config.supabaseUrl.replace(/\/$/, "") + "/rest/v1/rpc/ceam_control_state", {
        method: "POST", signal: controller.signal, cache: "no-store",
        headers: { "Content-Type": "application/json", apikey: config.supabasePublishableKey },
        body: JSON.stringify({ p_owner_token: null }),
      });
      if (!result.ok) throw Error("State service unavailable");
      const state = await result.json();
      if (typeof state?.year2027 !== "boolean") throw Error("Invalid state");
      manifest = appManifest(state.year2027);
      lastManifest = manifest;
    } catch {
      manifest = lastManifest;
    } finally { clearTimeout(timeout); }
    if (!manifest) {
      response.statusCode = 503; response.setHeader("Retry-After", "60");
      return response.end();
    }
    response.statusCode = 200;
    response.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
    return response.end(request.method === "HEAD" ? undefined : JSON.stringify(manifest));
  };
}
