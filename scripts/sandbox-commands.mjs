// Development-server only: no hosted backend, database, account or persistent state.
import { createHash, randomBytes } from "node:crypto";
export function createSandboxCommands(hashes) {
  const tickets = new Map();
  return {
    authorize({ code, scope }) {
      if (typeof code !== "string" || code.length > 64 || !["launch", "unlock"].includes(scope)) return { ok: false };
      const hash = createHash("sha256").update(code.trim().toUpperCase()).digest("hex");
      const allowed = scope === "launch" ? ["graduate", "lock"] : ["unlock", "owner"];
      const effect = allowed.find(effect => hashes[effect] === hash);
      if (!effect) return { ok: false };
      for (const [key, ticket] of tickets) if (ticket.expires <= Date.now()) tickets.delete(key);
      const ticket = randomBytes(32).toString("hex");
      tickets.set(ticket, { effect, expires: Date.now() + 60000 });
      return { ok: true, effect, ticket };
    },
    execute({ ticket }) {
      const command = tickets.get(ticket);
      tickets.delete(ticket);
      if (!command || command.expires <= Date.now()) return { ok: false, message: "Autorização de teste expirada." };
      return { ok: true, effect: command.effect };
    },
    reset() { tickets.clear(); return { ok: true }; },
  };
}

