// Serves one demonstration page and disposable test commands, without workspace access.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { networkInterfaces } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createSandboxCommands } from "./sandbox-commands.mjs";

export function createPhonePreviewServer({ html, hashes }) {
  const page = Buffer.from(html);
  const commands = createSandboxCommands(hashes);
  return createServer(async (request, response) => {
    const send = (status, body, type = "application/json; charset=utf-8", extra = {}) => {
      const bytes = Buffer.isBuffer(body) ? body : Buffer.from(typeof body === "string" ? body : JSON.stringify(body));
      response.writeHead(status, {
        "Content-Type":type, "Content-Length":bytes.length, "Cache-Control":"no-store",
        "X-Content-Type-Options":"nosniff", "Referrer-Policy":"no-referrer", ...extra,
      });
      response.end(request.method === "HEAD" ? undefined : bytes);
    };
    try {
      const pathname = new URL(request.url, "http://localhost").pathname;
      if (["/", "/index.html"].includes(pathname)) {
        if (!["GET", "HEAD"].includes(request.method)) return send(405, {ok:false}, undefined, {Allow:"GET, HEAD"});
        return send(200, page, "text/html; charset=utf-8");
      }
      if (pathname === "/favicon.ico" && request.method === "GET") {
        response.writeHead(204); response.end(); return;
      }
      const operation = {
        "/__ceam_test__/authorize":"authorize", "/__ceam_test__/execute":"execute", "/__ceam_test__/reset":"reset",
      }[pathname];
      if (!operation) return send(404, {ok:false});
      if (request.method !== "POST") return send(405, {ok:false}, undefined, {Allow:"POST"});
      if (request.headers.origin && request.headers.origin !== "http://" + request.headers.host) return send(403, {ok:false});
      let size = 0;
      let oversized = false;
      const chunks = [];
      for await (const chunk of request) {
        size += chunk.length;
        if (size > 4096) { oversized = true; continue; }
        chunks.push(chunk);
      }
      if (oversized) return send(413, {ok:false});
      let args;
      try { args = JSON.parse(Buffer.concat(chunks).toString("utf8")); }
      catch { return send(400, {ok:false}); }
      if (!args || typeof args !== "object" || Array.isArray(args)) return send(400, {ok:false});
      return send(200, commands[operation](args));
    } catch {
      if (!response.headersSent) send(500, {ok:false});
      else response.end();
    }
  });
}

// The packaged entry point contains only public demonstration hashes.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const directory = path.dirname(fileURLToPath(import.meta.url));
  const hashes = typeof __TEST_HASHES__ === "undefined" ? {} : __TEST_HASHES__;
  try {
    const html = await readFile(path.join(directory, "calendario.html"));
    const server = createPhonePreviewServer({ html, hashes });
    const port = 4173;
    server.on("error", error => {
      console.error(error.code === "EADDRINUSE"
        ? "A porta 4173 ja esta em uso. Feche outro teste e abra novamente."
        : "Nao foi possivel iniciar o teste: " + error.message);
      process.exitCode = 1;
    });
    server.listen(port, "0.0.0.0", () => {
      console.log("\nCALENDARIO CEAM - TESTE NO CELULAR\n");
      console.log("Use o Wi-Fi do mesmo roteador do computador. No Chrome do celular, abra:\n");
      const addresses = new Set();
      for (const [name, entries] of Object.entries(networkInterfaces())) {
        if (/virtual|vEthernet|VMware|WSL|VPN|Tailscale|Loopback|Bluetooth/i.test(name)) continue;
        for (const entry of entries ?? []) {
          if (entry.family === "IPv4" && !entry.internal && !entry.address.startsWith("169.254.")) addresses.add(entry.address);
        }
      }
      for (const address of addresses) console.log("  http://" + address + ":" + port + "/");
      if (!addresses.size) console.log("Nao encontrei o endereco da rede. Confira a conexao do computador.");
      console.log("\nNeste computador: http://127.0.0.1:" + port + "/");
      console.log("\nDeixe esta janela aberta enquanto testa. Para encerrar, pressione Ctrl+C.");
      console.log("Dados ficticios. Nenhum comando modifica o site publico.\n");
    });
  } catch (error) {
    console.error("Nao foi possivel abrir calendario.html. Extraia todos os arquivos do ZIP na mesma pasta.");
    process.exitCode = 1;
  }
}
