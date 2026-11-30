import type { Plugin } from "vite";
import { createSandboxCommands } from "./sandbox-commands.mjs";
import { CODE_HASHES } from "../convex/controlSecurity";
export function sandboxPlugin(): Plugin {
  const commands = createSandboxCommands(Object.fromEntries(
    Object.entries(CODE_HASHES).map(([effect, config]) => [effect, config.fallback]),
  ));
  return {
    name: "ceam-isolated-sandbox",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const route = request.url?.split("?")[0];
        if (!route?.startsWith("/__ceam_test__/")) return next();
        response.setHeader("Content-Type", "application/json; charset=utf-8");
        response.setHeader("Cache-Control", "no-store");
        if (request.method !== "POST") { response.statusCode = 405; response.end(JSON.stringify({ ok: false })); return; }
        const origin = request.headers.origin;
        if (origin && !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) {
          response.statusCode = 403; response.end(JSON.stringify({ ok: false })); return;
        }
        try {
          let body = "";
          for await (const chunk of request) {
            body += chunk.toString();
            if (body.length > 2048) throw new Error("Requisição grande demais");
          }
          const args = JSON.parse(body || "{}");
          const operation = route.slice("/__ceam_test__/".length);
          const result = operation === "authorize" ? commands.authorize(args)
            : operation === "execute" ? commands.execute(args)
            : operation === "reset" ? commands.reset() : { ok: false };
          response.end(JSON.stringify(result));
        } catch {
          response.statusCode = 400;
          response.end(JSON.stringify({ ok: false, message: "Não foi possível executar este teste." }));
        }
      });
    },
  };
}

