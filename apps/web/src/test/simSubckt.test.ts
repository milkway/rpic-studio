// Parâmetros de subcircuito como campos: do fonte m4 do usuário, pelo mapa
// que o dune-sim REAL devolve (rm4 real + libspice), até a edição e a
// simulação do texto novo.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { expand, ready as readyM4 } from "@strategicprojects/rm4";
import { beforeAll, describe, expect, it } from "vitest";
import { ensureDune, extractPic, openDeck, openSession, renderPic, type OverlayMap } from "@/lib/dune";
import { SUBCKTS } from "@/lib/editorHelp";
import { examples } from "@/lib/examples";
import { withLibspice } from "@/lib/libspice";
import { CIRCUIT_MACROS_VERSION, loadM4Library } from "@/lib/m4Library";
import type { M4Library } from "@/lib/m4Protocol";
import { withM4, type SimM4 } from "@/lib/simM4";
import type { SimApi } from "@/lib/simProtocol";
import { applySourceEdit } from "@/lib/simSource";
import { subcktEdit, subcktInstances, subcktOf } from "@/lib/simSubckt";

const require = createRequire(import.meta.url);
const DIR = resolve(process.cwd(), "public/circuit-macros", CIRCUIT_MACROS_VERSION) + "/";
let lib: M4Library;
const m4: SimM4 = { loaded: () => true, expand: (s, o) => expand(s, { ...o, files: lib.m4 }) };
const base: SimApi = { ensure: () => ensureDune(), openSession, renderPic, extractPic, openDeck };
const api = withM4(base, m4);
const source = (id: string) => examples.find((e) => e.id === id)!.source;

/** Abre, roda e devolve o mapa, o netlist e as medidas. */
function run(src: string) {
  const s = api.openSession(src);
  try {
    const r = s.runTyped();
    return {
      map: s.pic!.map as OverlayMap,
      netlist: s.pic!.netlist,
      measures: Object.fromEntries(r.measurements.map((m) => [m.name, m.value ?? NaN])),
    };
  } finally {
    s.free();
  }
}

beforeAll(async () => {
  await readyM4(readFileSync(require.resolve("@strategicprojects/rm4/rm4.wasm")));
  await ensureDune(readFileSync(require.resolve("@strategicprojects/dune-sim/pkg/dune_wasm_bg.wasm")), false);
  lib = withLibspice(await loadM4Library("cm/", async (url) => new Response(readFileSync(DIR + url.slice(3)))));
});

describe("instância com parâmetro escrito (DIAC)", () => {
  const diac = source("m4-sim-diac");

  it("lê `vbo=8` do fonte, com o comentário do subcircuito", () => {
    const { map } = run(diac);
    const subs = subcktInstances(diac, map, SUBCKTS);
    expect(subs.map((s) => s.refdes)).toEqual(["X1"]);
    const [x1] = subs;
    expect(x1.subckt).toBe("sp_diac");
    expect(x1.about).toContain("DIAC");
    expect(x1.params).toHaveLength(1);
    expect(x1.params[0]).toMatchObject({ name: "vbo", text: "8", fallback: "8", readOnly: false });
    expect(diac.slice(x1.params[0].from, x1.params[0].to)).toBe("8");
    // uma fonte e um resistor não são instâncias
    expect(subcktOf(diac, map, "V1", SUBCKTS)).toBeNull();
    expect(subcktOf(diac, map, "R1", SUBCKTS)).toBeNull();
  });

  it("escrever 12 troca o valor no fonte e a simulação do texto novo dispara mais alto", () => {
    const before = run(diac);
    const r = subcktEdit(diac, before.map, "X1", "vbo", " 12 ", SUBCKTS);
    if (!r.ok) throw new Error(r.reason);
    const next = applySourceEdit(diac, r.edit);
    expect(next).toContain("sp_diac vbo=12,");
    // o mapa devolvido vale para o texto novo
    expect(subcktOf(next, r.map, "X1", SUBCKTS)!.params[0].text).toBe("12");
    const after = run(next);
    expect(after.netlist).toMatch(/^X1 .* sp_diac vbo=12$/m);
    expect(after.measures.top).toBeGreaterThan(before.measures.top + 2);
  });

  it("recusa o que não é número e o que não existe", () => {
    const { map } = run(diac);
    expect(subcktEdit(diac, map, "X1", "vbo", "abc", SUBCKTS)).toEqual({ ok: false, reason: "invalid" });
    expect(subcktEdit(diac, map, "X1", "vbo", "", SUBCKTS)).toEqual({ ok: false, reason: "invalid" });
    expect(subcktEdit(diac, map, "X1", "nope", "1", SUBCKTS)).toEqual({ ok: false, reason: "no-param" });
    expect(subcktEdit(diac, map, "R1", "vbo", "1", SUBCKTS)).toEqual({ ok: false, reason: "no-instance" });
    // fonte mudou desde a execução: os spans são de outro texto
    expect(subcktEdit("\n" + diac, map, "X1", "vbo", "9", SUBCKTS)).toEqual({ ok: false, reason: "no-instance" });
  });

  it("um valor que não é literal fica só para leitura", () => {
    const src = diac.replace("vbo=8", "vbo={vb}").replace(".tran", ".param vb=8\n.tran");
    const { map } = run(src);
    const x1 = subcktOf(src, map, "X1", SUBCKTS)!;
    expect(x1.params[0]).toMatchObject({ text: "{vb}", readOnly: true });
    expect(subcktEdit(src, map, "X1", "vbo", "9", SUBCKTS)).toEqual({ ok: false, reason: "not-literal" });
  });
});

describe("instância sem parâmetro escrito (motor)", () => {
  const motor = source("m4-sim-motor");

  it("oferece os da linha .subckt, com o padrão", () => {
    const { map } = run(motor);
    const x1 = subcktOf(motor, map, "X1", SUBCKTS)!;
    expect(x1.params.map((p) => [p.name, p.text, p.fallback])).toEqual([
      ["r", "", "1"],
      ["l", "", "1m"],
      ["k", "", "50m"],
      ["j", "", "100u"],
      ["b", "", "100u"],
    ]);
  });

  it("editar um acrescenta `nome=valor`; editar outro acrescenta de novo; o primeiro então é trocado", () => {
    const first = run(motor);
    const a = subcktEdit(motor, first.map, "X1", "k", "100m", SUBCKTS);
    if (!a.ok) throw new Error(a.reason);
    const s1 = applySourceEdit(motor, a.edit);
    expect(s1).toContain("sp_motor k=100m,");
    // sem nova execução: o mapa devolvido serve à próxima edição
    const b = subcktEdit(s1, a.map, "X1", "r", "2", SUBCKTS);
    if (!b.ok) throw new Error(b.reason);
    const s2 = applySourceEdit(s1, b.edit);
    expect(s2).toContain("sp_motor k=100m r=2,");
    const c = subcktEdit(s2, b.map, "X1", "k", "25m", SUBCKTS);
    if (!c.ok) throw new Error(c.reason);
    const s3 = applySourceEdit(s2, c.edit);
    expect(s3).toContain("sp_motor k=25m r=2,");
    const after = run(s3);
    expect(after.netlist).toMatch(/^X1 .* sp_motor k=25m r=2$/m);
    // o mapa fresco concorda com o deslocado
    expect(subcktOf(s3, after.map, "X1", SUBCKTS)!.params.map((p) => p.text)).toEqual(["2", "", "25m", "", ""]);
    expect(subcktOf(s3, c.map, "X1", SUBCKTS)!.params.map((p) => p.text)).toEqual(["2", "", "25m", "", ""]);
  });
});

describe("subcircuito sem parâmetros", () => {
  it("o SCR não vira instância editável", () => {
    const scr = source("m4-sim-scr");
    expect(subcktInstances(scr, run(scr).map, SUBCKTS)).toEqual([]);
  });
});
