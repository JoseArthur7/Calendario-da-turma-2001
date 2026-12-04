import { build } from "esbuild";
import { mkdir } from "node:fs/promises";
await mkdir(".qa", { recursive: true });
await build({ entryPoints: { security: "scripts/sandbox-code-hashes.ts", storage: "src/control/storage.ts", cinematic: "src/control/cinematicGeometry.ts", introTimeline: "src/control/introTimeline.ts" },
  outdir: ".qa", bundle: true, platform: "node", format: "esm",
  outExtension: { ".js": ".mjs" }, packages: "external", logLevel: "warning" });

// Execute the real scene with a small fake browser, including mobile resize and
// visibility events. No test hooks or mock modules enter the production build.
await build({ entryPoints: { yearTransitionScene: "src/control/YearTransition.tsx" },
  outdir: ".qa", bundle: true, platform: "node", format: "esm", jsx: "automatic", loader: { ".css": "empty" },
  outExtension: { ".js": ".mjs" }, packages: "external", logLevel: "warning",
  plugins: [{ name: "scene-test-hooks", setup(builder) {
    builder.onResolve({ filter: /^react$/ }, () => ({ path: "hooks", namespace: "scene-test" }));
    builder.onLoad({ filter: /.*/, namespace: "scene-test" }, () => ({ contents:
      "export const useRef = value => globalThis.__ceamSceneTest.useRef(value); export const useEffect = effect => globalThis.__ceamSceneTest.useEffect(effect);" }));
  } }],
});

