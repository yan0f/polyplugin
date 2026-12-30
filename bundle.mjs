import { buildSync } from "esbuild";

// IINA runs one classic script per player. Tests run the same code in a fresh VM.
export function bundlePlayer() {
  const result = buildSync({
    entryPoints: ["src/index.js"],
    bundle: true,
    write: false,
    format: "esm",
    target: "es2020",
    platform: "neutral",
    charset: "utf8",
    treeShaking: false,
  });
  return result.outputFiles[0].text;
}
