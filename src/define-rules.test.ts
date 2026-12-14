/**
 * Every build flag is read with dot access, declared, and defined: `define` matches `import.meta.env.VITE_X` by its
 * text, so a bracket or cast read, or a flag `define` does not list, ships as a lookup in every build.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "..");
const sources = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) && !name.endsWith(".d.ts") ? [path] : [];
  });

describe("the build flags", () => {
  // The code, without its comments (which name `import.meta.env.VITE_X` to explain the rule).
  const code = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const files = sources(join(root, "src")).map((path) => ({ path, text: code(readFileSync(path, "utf8")) }));
  const config = readFileSync(join(root, "vite.config.ts"), "utf8");
  const declared = readFileSync(join(root, "src/vite-env.d.ts"), "utf8");

  it("are never read through a bracket or a cast of import.meta.env", () => {
    const bad = files.filter((f) => /import\.meta\.env\s*(\[|as\b)/.test(f.text)).map((f) => f.path.slice(root.length + 1));
    expect(bad).toEqual([]);
  });

  it("each one read is declared and in define's list", () => {
    const read = [...new Set(files.flatMap((f) => [...f.text.matchAll(/import\.meta\.env\.(VITE_[A-Z0-9_]+)/g)].map((m) => m[1]!)))].sort();
    expect(read).toContain("VITE_ADMINIUM_LINK_KEY");
    for (const name of read) {
      expect(config, name).toContain(`"${name}"`);
      expect(declared, name).toContain(`readonly ${name}?: string;`);
    }
  });
});
