import { build } from "esbuild";
import { mkdir } from "node:fs/promises";
await mkdir(".qa", { recursive: true });
await build({ entryPoints: { security: "scripts/sandbox-code-hashes.ts", storage: "src/control/storage.ts", cinematic: "src/control/cinematicGeometry.ts" },
  outdir: ".qa", bundle: true, platform: "node", format: "esm",
  outExtension: { ".js": ".mjs" }, packages: "external", logLevel: "warning" });

