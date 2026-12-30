import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";

const info = JSON.parse(readFileSync("Info.json", "utf8"));
if (!/^\d+\.\d+\.\d+$/.test(info.version) || !Number.isInteger(info.ghVersion)) {
  throw new Error("Invalid release metadata in Info.json");
}
for (const script of ["src/index.js", "src/global.js"]) {
  execFileSync(process.execPath, ["--check", script]);
}

mkdirSync("build", { recursive: true });
const staging = mkdtempSync("build/package-");
const archive = `build/polyscript-${info.version}.iinaplgz`;
try {
  mkdirSync(join(staging, "dist/native"), { recursive: true });
  mkdirSync(join(staging, "dist/ui/sidebar"), { recursive: true });
  for (const [source, target] of [
    ["Info.json", "Info.json"],
    ["LICENSE", "LICENSE"],
    ["src/index.js", "dist/index.js"],
    ["src/global.js", "dist/global.js"],
    ["vendor/PolyscriptTTSHelper", "dist/native/PolyscriptTTSHelper"],
    ["src/sidebar/index.html", "dist/ui/sidebar/index.html"],
    ["src/sidebar/index.css", "dist/ui/sidebar/index.css"],
  ]) {
    copyFileSync(source, join(staging, target));
  }
  await build({
    entryPoints: ["src/sidebar/index.js"],
    outfile: join(staging, "dist/ui/sidebar/index.js"),
    bundle: true,
    minify: true,
    legalComments: "eof",
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const temp = resolve(staging, "plugin.iinaplgz");
  execFileSync("zip", ["-qr", temp, "Info.json", "LICENSE", "dist"], { cwd: staging });
  execFileSync("unzip", ["-tq", temp]);
  renameSync(temp, archive);
  console.log(archive);
} finally {
  rmSync(staging, { recursive: true, force: true });
}
