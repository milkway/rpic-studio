// Preview de fontes `spice = 1` (issue #17): o rpic do Studio (WASM real) com o
// prelude do dune como unidade nomeada (rpic ≥ 0.17.0) — o texto vem do módulo
// virtual que o vite.config.ts extrai do dune-sim instalado, o MESMO que o
// `renderPic` do dune usa.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { ready } from "@strategicprojects/rpic";
import prelude from "virtual:dune-prelude";
import { compile, type CompileError } from "@/lib/rpic";
import { compileFigure, compileWithPrelude, DUNE_PRELUDE_FILE, loadDunePrelude } from "@/lib/dunePrelude";
import { ensureDune, simulatePic } from "@/lib/dune";
import { explainDiagnostic } from "@/lib/errorInfo";
import { solvePicMapping } from "@/lib/picCoords";
import { DIVIDER_FIGURE, MEASURE_FIGURE, PIN_FIGURE, RC_FIGURE, RLC_FIGURE } from "./fixtures-sim";

/** O prelude como TEXTO dentro da figura: logo depois da linha `.PS` (o rpic
 * 0.20, como o dpic, não lê nada antes dela). Desloca as linhas do usuário
 * de `prelude.split("\n").length`, como a concatenação antiga. */
function afterPS(prelude: string, fig: string): string {
  const [head, ...rest] = fig.split("\n");
  if (!head.startsWith(".PS")) throw new Error("a figura de teste começa por .PS");
  return head + "\n" + prelude + "\n" + rest.join("\n");
}

const require = createRequire(import.meta.url);

beforeAll(async () => {
  await ready(readFileSync(require.resolve("@strategicprojects/rpic/pkg/rpic_wasm_bg.wasm")));
  await ensureDune(readFileSync(require.resolve("@strategicprojects/dune-sim/pkg/dune_wasm_bg.wasm")));
});

const FIGURES = { RC_FIGURE, DIVIDER_FIGURE, RLC_FIGURE, MEASURE_FIGURE, PIN_FIGURE };

const opts = { circuits: true, texlabels: false };
const unmarked = RLC_FIGURE.replace("spice = 1\n", "");

function compileError(fn: () => unknown): CompileError {
  try {
    fn();
  } catch (e) {
    return e as CompileError;
  }
  throw new Error("esperava erro de compilação");
}

describe("prelude do dune no preview (issue #17)", () => {
  it("o módulo virtual traz o prelude com as macros de elemento", async () => {
    expect(prelude).toMatch(/define vsource\b/);
    expect(prelude).toMatch(/define isource\b/);
    expect(await loadDunePrelude()).toBe(prelude);
  });

  it("RLC marcada spice compila sem erro e desenha os grupos dos elementos", () => {
    const b = compileWithPrelude(RLC_FIGURE, prelude, opts);
    expect(b.warnings).toEqual([]);
    expect(b.svg).toContain("<svg");
    expect(b.svg).toMatch(/<g id="s0"/);
    expect(b.objects.length).toBeGreaterThan(10);
    // os ids dos grupos batem com o bundle: um <g id="sN"> por objeto
    for (const o of b.objects) expect(b.svg).toContain(`id="${o.id}"`);
  });

  it("posições ficam no referencial do usuário (objects, places, passthrough)", () => {
    const b = compileWithPrelude(RLC_FIGURE, prelude, opts);
    const user = b.objects.filter((o) => o.file == null);
    expect(user.length).toBeGreaterThan(0);
    const lines = RLC_FIGURE.split("\n").length;
    for (const o of user) expect(o.line!).toBeLessThanOrEqual(lines);
    // o `line from (3,0) to (0,0)` (linha 9) é um objeto do usuário
    expect(user.some((o) => o.line === 9 && o.kind === "path")).toBe(true);
    // nada fica apontando para dentro do prelude sem o rótulo de arquivo
    for (const o of b.objects) if (o.line && o.line > lines) expect(o.file).toBeTruthy();
    const In = b.places!.find((p) => p.label === "In")!;
    expect(In).toMatchObject({ line: 4, col: 1 });
    expect(b.passthrough!.map((p) => [p.text, p.line])).toEqual([[".ac dec 50 10 100k", 13]]);
  });

  it("objetos dos elementos são atribuídos à linha da CHAMADA do usuário (inspetor)", () => {
    const b = compileWithPrelude(RLC_FIGURE, prelude, opts);
    const visible = b.objects.filter((o) => o.bbox && o.bbox.w + o.bbox.h > 0);
    // nada visível fica preso ao prelude/circuits: tudo é clicável no inspetor
    expect(visible.filter((o) => o.file)).toEqual([]);
    const linesOf = (re: RegExp) => {
      const n = RLC_FIGURE.split("\n").findIndex((l) => re.test(l)) + 1;
      return visible.filter((o) => o.line === n);
    };
    for (const [re, col] of [
      [/^V1: vsource/, 5],
      [/^L1: inductor/, 5],
      [/^C1: capacitor/, 5],
      [/^R1: resistor/, 5],
      [/^ground\(/, 1],
    ] as const) {
      const objs = linesOf(re);
      expect(objs.length, String(re)).toBeGreaterThan(1); // traços + rótulo de valor
      for (const o of objs) expect(o.col, String(re)).toBe(col);
    }
    // o SVG é o mesmo com ou sem a `scene` pedida (só lemos os blocos dela)
    expect(b.svg).toBe(compile(afterPS(prelude, RLC_FIGURE), { circuits: true }).svg);
    expect(b.scene).toBeUndefined();
  });

  it("figura só de elementos: o mapeamento de coordenadas acha âncora", () => {
    const only = ".PS\nspice = 1\nR1: resistor((0,0), (1,0), 1k)\n.PE\n";
    const b = compileWithPrelude(only, prelude, opts);
    expect(b.objects.some((o) => o.bbox && !o.file)).toBe(true);
    expect(solvePicMapping(only, { ...opts, prelude }, b.objects)).not.toBeNull();
  });

  it("erro do usuário sai no referencial do usuário (mensagem e errorInfo)", () => {
    const broken = RLC_FIGURE.replace("C1: capacitor(A, Out, 1u)", "C1: capacitor(A, Out 1u)");
    const err = compileError(() => compileWithPrelude(broken, prelude, opts));
    expect(err.errorInfo).toMatchObject({ line: 7, file: null });
    expect(err.message).toMatch(/^7:\d+:/);
  });

  it("erro dentro do prelude ganha o arquivo sintético (fora do editor)", () => {
    const err = compileError(() => compileWithPrelude(".PS\nV1: vsource()\n.PE\n", prelude, opts));
    const d = err.errorInfo!;
    expect(d.file).toBe(DUNE_PRELUDE_FILE);
    expect(d.line!).toBeLessThanOrEqual(prelude.split("\n").length);
    expect(err.message.startsWith(`${DUNE_PRELUDE_FILE}:${d.line}:`)).toBe(true);
    const info = explainDiagnostic(d, "", "pt");
    expect(info.line).toBeNull();
    expect(info.friendly).toContain("prelúdio do dune");
  });

  it("erro semântico sem prefixo na mensagem: errorInfo no referencial do usuário", () => {
    const err = compileError(() => compileWithPrelude(".PS\nR1: resistor(A,B)\n.PE\n", prelude, opts));
    expect(err.errorInfo).toMatchObject({ kind: "unknown_label", line: 2, col: 14, file: null });
  });

  it("sem `spice = 1` o comportamento é o de antes: o rpic rejeita `vsource`", () => {
    const err = compileError(() => compileFigure(unmarked, opts, null));
    expect(err.errorInfo).toMatchObject({ line: 4, col: 12, file: null });
    // caminho não-spice = `compile` puro, byte a byte
    const plain = 'box "a"; arrow; box "b"';
    expect(compileFigure(plain, opts, null)).toEqual(compile(plain, opts));
  });

  it("o mapeamento SVG→pic (shadow compile) também usa o prelude", () => {
    const b = compileWithPrelude(RLC_FIGURE, prelude, opts);
    expect(solvePicMapping(RLC_FIGURE, { ...opts, prelude }, b.objects)).not.toBeNull();
    expect(solvePicMapping(RLC_FIGURE, opts, b.objects)).toBeNull();
  });

  // rpic 0.17.0: o prelude virou unidade nomeada; antes o Studio compilava
  // `prelude + "\n" + fonte` e re-baseava as posições. O desenho tem de sair
  // byte a byte igual, e os ids `sN` têm de bater com o `map` do dune.
  // rpic 0.20.0: nada antes do `.PS` é lido (como no dpic), então a referência
  // de texto põe o prelude logo DEPOIS do `.PS` (`afterPS`).
  it.each(Object.entries(FIGURES))("%s: SVG idêntico ao da concatenação e ids do map do dune", (_name, fig) => {
    const b = compileWithPrelude(fig, prelude, opts);
    const legacy = compile(afterPS(prelude, fig), { circuits: true });
    expect(b.svg).toBe(legacy.svg);
    expect(b.objects.map((o) => [o.id, o.kind, o.bbox])).toEqual(
      legacy.objects.map((o) => [o.id, o.kind, o.bbox]),
    );
    // posições: as do usuário são as da concatenação menos o prelude
    const offset = prelude.split("\n").length;
    const native = compile(fig, { circuits: true, preludes: [{ name: DUNE_PRELUDE_FILE, text: prelude }] });
    legacy.objects.forEach((o, i) => {
      if (o.file == null && o.line! > offset) expect(native.objects[i]).toMatchObject({ line: o.line! - offset, col: o.col });
    });
    const ids = new Set([...b.svg.matchAll(/<g id="(s\d+)"/g)].map((m) => m[1]));
    const { map } = simulatePic(fig).pic;
    const shapes = [
      ...map.elements.flatMap((e) => Array.from({ length: e.shapes.end - e.shapes.start }, (_, k) => e.shapes.start + k)),
      ...map.nets.flatMap((n) => n.shapes),
    ];
    expect(shapes.length).toBeGreaterThan(0);
    for (const n of shapes) expect(ids.has(`s${n}`)).toBe(true);
    // nenhum objeto aponta para uma linha que a fonte do usuário não tem
    const lines = fig.split("\n").length;
    for (const o of b.objects) if (o.file == null && o.line != null) expect(o.line).toBeLessThanOrEqual(lines);
  });

  it("fonte longa: o rótulo de valor (string `$1` do prelude) tem `file` e vai à chamada", () => {
    // rpic 0.17.1: a string com `$n` substituído guarda o `file` do prelude —
    // numa fonte mais longa que o prelude ela não cai numa linha do usuário
    const long = RLC_FIGURE.replace(".PS\n", ".PS\n" + "# ---\n".repeat(150));
    const native = compile(long, { circuits: true, preludes: [{ name: DUNE_PRELUDE_FILE, text: prelude }] });
    const labels = native.objects.filter((o) => o.kind === "text" && o.file === DUNE_PRELUDE_FILE);
    expect(labels.length).toBeGreaterThan(0);
    const b = compileWithPrelude(long, prelude, opts);
    const vLine = long.split("\n").findIndex((l) => /^V1: vsource/.test(l)) + 1;
    const v1 = b.objects.filter((o) => o.line === vLine);
    expect(v1.some((o) => o.kind === "text")).toBe(true);
    // as linhas 2..151 são só comentário: nenhum objeto pode apontar para elas
    const stray = b.objects.filter((o) => o.file == null && o.line! > 1 && o.line! <= 151);
    expect(stray).toEqual([]);
  });

  it("macro do usuário que embrulha `vsource`: o rótulo `$1` tem `file` e vai ao bloco `V1`", () => {
    const src = ".PS\nspice = 1\nA: (0,1); B: (0,0)\ndefine myV { vsource($1, $2, 5V) }\nV1: myV(A,B)\n.PE\n";
    const native = compile(src, {
      circuits: true,
      scene: true,
      preludes: [{ name: DUNE_PRELUDE_FILE, text: prelude }],
    });
    const label = native.objects.find((o) => o.kind === "text");
    expect(label).toMatchObject({ file: DUNE_PRELUDE_FILE });
    const b = compileWithPrelude(src, prelude, opts);
    const attributed = b.objects.find((o) => o.id === label!.id)!;
    expect(attributed).toMatchObject({ line: 5, col: 5 });
    expect(attributed.file).toBeUndefined();
    // nada visível fica fora da fonte do usuário
    const visible = b.objects.filter((o) => o.bbox && o.bbox.w + o.bbox.h > 0);
    expect(visible.filter((o) => o.file)).toEqual([]);
  });

  it("nome de prelude inválido vira `invalid_options` sem posição no editor", () => {
    const err = compileError(() => compile("box", { preludes: [{ name: "circuits", text: "" }] }));
    expect(err.errorInfo).toMatchObject({ kind: "invalid_options", line: null, file: null });
    const info = explainDiagnostic(err.errorInfo!, "box", "pt");
    expect(info.line).toBeNull();
    expect(info.friendly).toMatch(/opções/);
  });
});
