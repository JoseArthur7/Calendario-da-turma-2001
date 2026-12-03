import { readFile } from "node:fs/promises";
import { createManifestHandler } from "../server/app-manifest.mjs";

export default createManifestHandler({
  async getConfig() {
    const source = await readFile(new URL("../public/lanche-coletivo-config.js", import.meta.url), "utf8");
    // Parse the two public values without evaluating the browser script on the server.
    return {
      supabaseUrl: source.match(/supabaseUrl\s*:\s*["']([^"']+)["']/)?.[1],
      supabasePublishableKey: source.match(/supabasePublishableKey\s*:\s*["']([^"']+)["']/)?.[1],
    };
  },
});
