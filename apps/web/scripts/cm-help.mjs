/* global process, console */
// Ajuda dos elementos do Circuit_macros: a assinatura e as notas que o
// próprio `libcct.m4` traz em comentário antes de cada `define`. Gera
// `src/lib/cmHelp.generated.json`; o teste `cmHelp.test.ts` refaz a extração
// e acusa se o arquivo servido mudou.
//
//   node scripts/cm-help.mjs          # escreve o JSON
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../public/circuit-macros");

/** Os blocos de comentário que começam por `` `nome( `` bem recuado e vão
 *  até a aspa que fecha (`'` no fim de uma linha). */
export function extractCmHelp(text) {
  const defined = new Set([...text.matchAll(/^define\(`([A-Za-z_]\w*)'/gm)].map((m) => m[1]));
  const lines = text.split("\n");
  const out = {};
  for (let i = 0; i < lines.length; i++) {
    const head = /^(\s{10,})`([A-Za-z_]\w*)\(/.exec(lines[i]);
    if (!head || !defined.has(head[2]) || out[head[2]]) continue;
    const block = [];
    let closed = false;
    for (let j = i; j < Math.min(i + 80, lines.length); j++) {
      const line = j === i ? lines[j].replace("`", " ") : lines[j];
      if (/'\s*$/.test(line)) {
        block.push(line.replace(/'\s*$/, ""));
        closed = true;
        break;
      }
      if (/^define\(/.test(line)) break;
      block.push(line);
    }
    if (!closed) continue;
    const indent = Math.min(...block.filter((l) => l.trim()).map((l) => /^\s*/.exec(l)[0].length));
    const body = block.map((l) => l.slice(indent).trimEnd());
    // a assinatura vai até o parêntese que fecha o primeiro
    let depth = 0;
    let end = -1;
    const flat = body.join("\n");
    for (let k = 0; k < flat.length; k++) {
      if (flat[k] === "(") depth++;
      else if (flat[k] === ")" && --depth === 0) {
        end = k;
        break;
      }
    }
    if (end < 0) continue;
    const signature = flat.slice(0, end + 1).replace(/\s+/g, " ").replace(/\( /g, "(").replace(/ \)/g, ")");
    const notes = flat.slice(end + 1).replace(/^\s*\n/, "").trimEnd();
    out[head[2]] = notes ? { signature, notes } : { signature };
  }
  return out;
}

export function cmVersionDir() {
  const versions = readdirSync(ROOT).filter((d) => /^\d/.test(d)).sort();
  return resolve(ROOT, versions.at(-1));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const help = extractCmHelp(readFileSync(resolve(cmVersionDir(), "libcct.m4"), "utf8"));
  const file = resolve(HERE, "../src/lib/cmHelp.generated.json");
  writeFileSync(file, JSON.stringify(help, null, 1) + "\n");
  console.log(`${Object.keys(help).length} elements -> ${file}`);
}
