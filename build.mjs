import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, renameSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";

const info = JSON.parse(readFileSync("Info.json", "utf8"));
if (!/^\d+\.\d+\.\d+$/.test(info.version) || !Number.isInteger(info.ghVersion)) {
  throw new Error("Invalid release metadata in Info.json");
}
for (const script of ["src/index.js", "src/global.js", "src/settings/languages.js", "src/settings/index.js"]) {
  execFileSync(process.execPath, ["--check", script]);
}

mkdirSync("build", { recursive: true });
const staging = mkdtempSync("build/package-");
const archive = `build/polyscript-${info.version}.iinaplgz`;
try {
  mkdirSync(join(staging, "dist/settings"), { recursive: true });
  for (const [source, target] of [
    ["Info.json", "Info.json"],
    ["LICENSE", "LICENSE"],
    ["src/settings/languages.js", "dist/settings/languages.js"],
    ["src/settings/index.js", "dist/settings/index.js"],
    ["src/global.js", "dist/global.js"],
    ["src/settings/index.html", "dist/settings/index.html"],
    ["src/settings/index.css", "dist/settings/index.css"],
  ]) {
    copyFileSync(source, join(staging, target));
  }
  const runtime = ["src/settings/languages.js", "src/index.js"].map(path => readFileSync(path, "utf8")).join("\n");
  writeFileSync(join(staging, info.entry), runtime);
  execFileSync(process.execPath, ["--check", join(staging, info.entry)]);
  const temp = resolve(staging, "plugin.iinaplgz");
  execFileSync("zip", ["-qr", temp, "Info.json", "LICENSE", "dist"], { cwd: staging });
  execFileSync("unzip", ["-tq", temp]);
  renameSync(temp, archive);
  console.log(archive);
} finally {
  rmSync(staging, { recursive: true, force: true });
}
