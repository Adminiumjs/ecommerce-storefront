/**
 * The demo's own files (its made-up photos, `src/demo/photos/`) ship in the
 * demo build only.
 *
 * Every build reaches `src/demo/` through `main.tsx`'s `import("./demo/boot.tsx")`,
 * a branch the hosted and connected builds fold away. Rollup then drops the
 * demo's code, but a file a module asked for (`import.meta.glob(…, { query:
 * "?url" })`) was already emitted while the graph was read, and would ship in
 * every build with nothing pointing at it. This drops each emitted file of
 * `src/demo/` that no chunk, sheet or page of the build names: all of them in a
 * hosted or connected build, none in the demo's, where the demo's chunk names
 * every one.
 */
import type { OutputBundle } from "rollup";

/** The emitted files of `src/demo/` that nothing else in the bundle names. */
export function orphanDemoAssets(bundle: OutputBundle): string[] {
  const texts = Object.values(bundle).map((item) => (item.type === "chunk" ? item.code : typeof item.source === "string" ? item.source : ""));
  return Object.values(bundle)
    .filter((item) => item.type === "asset" && item.originalFileNames.some((name) => name.replaceAll("\\", "/").includes("src/demo/")))
    .map((item) => item.fileName)
    .filter((fileName) => {
      const base = fileName.split("/").pop() ?? fileName;
      return !texts.some((text) => text.includes(base));
    });
}

export function demoAssetsPlugin() {
  return {
    name: "northline:demo-assets",
    apply: "build" as const,
    generateBundle(_options: unknown, bundle: OutputBundle) {
      for (const fileName of orphanDemoAssets(bundle)) delete bundle[fileName];
    },
  };
}
