import type { BackendConfig } from "../../shared/supabase-control.mjs";
declare global { interface Window { LANCHE_CONFIG?: BackendConfig } }
let loading: Promise<BackendConfig> | null = null;
// Reuse the exact public configuration already used by Lanche Coletivo.
export function getBackendConfig(): Promise<BackendConfig> {
  if (window.LANCHE_CONFIG) return Promise.resolve(window.LANCHE_CONFIG);
  if (!loading) loading = new Promise<BackendConfig>((resolve, reject) => {
    const script = document.createElement("script");
    const fail = () => { script.remove(); loading = null; reject(new Error("Configuração do site indisponível.")); };
    const timer = window.setTimeout(fail, 4500);
    script.src = "/lanche-coletivo-config.js";
    script.onload = () => {
      window.clearTimeout(timer);
      if (window.LANCHE_CONFIG) resolve(window.LANCHE_CONFIG); else fail();
    };
    script.onerror = () => { window.clearTimeout(timer); fail(); };
    document.head.append(script);
  });
  return loading;
}
