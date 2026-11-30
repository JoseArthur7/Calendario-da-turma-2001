import { build } from "esbuild";
import { mkdir } from "node:fs/promises";
await mkdir(".qa", { recursive: true });
await build({ entryPoints: { control: "convex/siteControl.ts", security: "convex/controlSecurity.ts", storage: "src/control/storage.ts", cinematic: "src/control/cinematicGeometry.ts" },
  outdir: ".qa", bundle: true, platform: "node", format: "esm",
  outExtension: { ".js": ".mjs" }, packages: "external", logLevel: "warning" });

