// Small REST client; no SDK or authentication session is needed for these scoped RPCs.
export function validateRemoteState(value) {
  if (!value || typeof value.year2027 !== "boolean" || typeof value.locked !== "boolean" ||
    typeof value.ownerAllowed !== "boolean") throw new Error("Resposta inválida do controle do site.");
  const keys = ["revision", "graduationRevision", "lockRevision", "unlockRevision", "ownerUntil"];
  if (!keys.every(key => Number.isSafeInteger(value[key]) && value[key] >= 0) ||
    ["graduationRevision", "lockRevision", "unlockRevision"].some(key => value[key] > value.revision) ||
    (value.ownerAllowed && !value.ownerUntil)) throw new Error("Resposta inválida do controle do site.");
  return Object.fromEntries(["year2027", "locked", "ownerAllowed", ...keys].map(key => [key, value[key]]));
}

export function createSupabaseControl({ getConfig, fetch: send = globalThis.fetch, timeoutMs = 4500 }) {
  async function rpc(name, args, signal) {
    const config = await getConfig();
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(config?.supabaseUrl ?? "") ||
      !/^sb_publishable_[\w-]+$/.test(config?.supabasePublishableKey ?? ""))
      throw new Error("Configuração do Supabase indisponível.");
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal?.addEventListener("abort", abort, { once: true });
    if (signal?.aborted) controller.abort();
    const timer = setTimeout(abort, timeoutMs);
    try {
      const response = await send(config.supabaseUrl.replace(/\/$/, "") + "/rest/v1/rpc/" + name, {
        method: "POST", cache: "no-store", signal: controller.signal,
        headers: { "Content-Type": "application/json", apikey: config.supabasePublishableKey },
        body: JSON.stringify(args),
      });
      if (!response.ok) throw new Error(response.status === 404
        ? "Controle ainda não instalado no Supabase. Execute o arquivo SQL de configuração."
        : "Não foi possível consultar o controle do site. Tente novamente.");
      return await response.json();
    } finally {
      clearTimeout(timer); signal?.removeEventListener("abort", abort);
    }
  }
  return {
    async state(ownerToken, signal) {
      return validateRemoteState(await rpc("ceam_control_state", { p_owner_token: ownerToken ?? null }, signal));
    },
    async authorize(code, scope, deviceId) {
      const result = await rpc("ceam_control_authorize", { p_code: code, p_scope: scope, p_device_id: deviceId });
      if (!result || typeof result.ok !== "boolean") throw new Error("Resposta inválida do servidor.");
      if (result.ok && (!/^[a-f0-9]{64}$/.test(result.ticket ?? "") ||
        !(scope === "launch" ? ["graduate", "lock"] : ["unlock", "owner"]).includes(result.effect)))
        throw new Error("Autorização inválida do servidor.");
      return result;
    },
    async execute(ticket) {
      const result = await rpc("ceam_control_execute", { p_ticket: ticket });
      if (!result?.ok) throw new Error(result?.message || "Autorização expirada. Digite o código novamente.");
      if (!["graduate", "lock", "unlock", "owner"].includes(result.effect)) throw new Error("Comando inválido do servidor.");
      result.state = validateRemoteState(result.state);
      if (result.effect === "owner" && (!/^[a-f0-9]{64}$/.test(result.ownerToken ?? "") || !result.state.ownerAllowed ||
        result.ownerUntil !== result.state.ownerUntil || result.lockRevision !== result.state.lockRevision))
        throw new Error("Sessão inválida do servidor.");
      return result;
    },
  };
}
