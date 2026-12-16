/* global process, URL, console */
// Writes public/circuit-macros/<version>/manifest.json: every file the
// directory holds, with its size and SHA-256. The files are copied from a
// Circuit_macros distribution UNCHANGED; the manifest lets the tests (and
// anyone) check that against the original.
//   node scripts/circuit-macros-manifest.mjs [version]
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const version = process.argv[2] ?? "10.8";
const dir = fileURLToPath(new URL(`../public/circuit-macros/${version}/`, import.meta.url));
const files = readdirSync(dir)
  .filter((f) => f !== "manifest.json")
  .sort()
  .map((name) => {
    const bytes = readFileSync(dir + name);
    return { name, size: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") };
  });
const manifest = {
  work: "Circuit_macros",
  version,
  licence: "LPPL-1.3c",
  source: "https://ctan.org/pkg/circuit-macros",
  // what the m4 processor may read, and what pic's `copy` may read
  m4: files.map((f) => f.name).filter((n) => n.endsWith(".m4")),
  pic: files.map((f) => f.name).filter((n) => n.endsWith(".pic")),
  files,
};
writeFileSync(dir + "manifest.json", JSON.stringify(manifest, null, 2) + "\n");
console.log(`${files.length} files`);
