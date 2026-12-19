// Figuras em m4 na aba Simular: o worker expande com o rm4 REAL (Circuit_macros
// servido + o libspice.m4 do dune) e entrega ao dune-sim REAL com as marcas
// de linha. O que se confere é o que o painel usa: o netlist, a simulação, e
// as posições — todas em termos do documento do usuário.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { expand, ready as readyM4 } from "@strategicprojects/rm4";
import { ready as readyRpic } from "@strategicprojects/rpic";
import { detectM4, detectSpice } from "@/lib/detect";
import { ensureDune, extractPic, openDeck, openSession, renderPic } from "@/lib/dune";
import { examples } from "@/lib/examples";
import { LIBSPICE_M4, LIBSPICE_NAME, withLibspice } from "@/lib/libspice";
import { CIRCUIT_MACROS_VERSION, loadM4Library } from "@/lib/m4Library";
import { handleM4Request, type M4Api, type M4Library } from "@/lib/m4Protocol";
import { compile } from "@/lib/rpic";
import { expandMarked, withM4, type SimM4 } from "@/lib/simM4";
import { SimHost, type SimApi, type SimRequest } from "@/lib/simProtocol";
import { applySourceEdit, valueEdit } from "@/lib/simSource";

const require = createRequire(import.meta.url);
const DIR = resolve(process.cwd(), "public/circuit-macros", CIRCUIT_MACROS_VERSION) + "/";

let lib: M4Library;
let loaded = false;
const m4: SimM4 = {
  loaded: () => loaded,
  expand: (source, options) => expand(source, { ...options, files: lib.m4 }),
};
const base: SimApi = { ensure: () => ensureDune(), openSession, renderPic, extractPic, openDeck };
const api = withM4(base, m4);
const example = examples.find((e) => e.id === "m4-sim-rc")!.source;
const request = (source: string, id = 1): SimRequest => ({ type: "run", id, source }) as SimRequest;

beforeAll(async () => {
  await readyM4(readFileSync(require.resolve("@strategicprojects/rm4/rm4.wasm")));
  await readyRpic(readFileSync(require.resolve("@strategicprojects/rpic/pkg/rpic_wasm_bg.wasm")));
  await ensureDune(readFileSync(require.resolve("@strategicprojects/dune-sim/pkg/dune_wasm_bg.wasm")));
  lib = withLibspice(await loadM4Library("cm/", async (url) => new Response(readFileSync(DIR + url.slice(3)))));
  loaded = true;
});

describe("libspice.m4", () => {
  it("vem do pacote dune-sim como texto e entra na biblioteca do m4", () => {
    expect(LIBSPICE_M4).toContain("define(`spice_elem'");
    expect(new TextDecoder().decode(lib.m4[LIBSPICE_NAME])).toBe(LIBSPICE_M4);
    expect(Object.keys(lib.m4)).toContain("libcct.m4");
  });
});

describe("o exemplo m4 simulável", () => {
  it("é m4, está marcado `spice = 1` e desenha no preview", async () => {
    expect(detectM4(example)).toBe(true);
    expect(detectSpice(example)).toBe(true);
    const front: M4Api = { ensure: async () => lib, expand: (s, o) => expand(s, o) };
    const res = await handleM4Request({ type: "m4", id: 1, source: example }, front);
    if (res.type !== "ok") throw new Error(JSON.stringify(res.error));
    expect(res.warnings).toEqual([]);
    const out = compile(res.pic, { files: res.files });
    expect(out.svg).toContain(">R<");
    expect(out.warnings ?? []).toEqual([]);
    // o valor é texto do bloco, mas não se vê (sem tinta)
    const value = /<text[^>]*>1k<\/text>/.exec(out.svg)?.[0] ?? "";
    expect(value).toContain('fill="none"');
  });

  it("extrai o netlist, com as posições no documento do usuário", () => {
    const pic = api.extractPic!(example);
    expect(pic.diagnostics).toEqual([]);
    expect(pic.netlist).toContain("V1 n1 0 PULSE(0 5 0 1u 1u 10m 20m)\nR1 n1 Out 1k\nC1 Out 0 1u\n");
    const lines = example.split("\n");
    for (const el of pic.map.elements) {
      const v = el.value!;
      expect(lines[v.span.line - 1].slice(v.span.col - 1, v.span.end_col - 1), el.refdes).toBe(v.text);
    }
    expect(pic.map.elements.map((e) => e.value!.text)).toEqual(["PULSE(0 5 0 1u 1u 10m 20m)", "1k", "1u"]);
  });

  it("simula pelo protocolo do worker: o tempo de subida é τ·ln 9", async () => {
    const res = await new SimHost(api).handle(request(example));
    if (res.type !== "ok") throw new Error(JSON.stringify(res.error));
    expect(res.run.diagnostics).toEqual([]);
    const m = res.run.measurements.find((x) => x.name === "trise")!;
    expect(m.value!).toBeCloseTo(2.197e-3, 5);
    // a figura é a do dune, com os ids que o mapa indexa
    expect(res.figure && "svg" in res.figure ? res.figure.svg : "").toContain('id="s');
    expect(res.picSource).toBe(example);
    // o mapa da SESSÃO (o que o slider usa para escrever de volta) traz os valores
    expect(res.run.pic.map.elements.map((e) => e.value?.text)).toEqual([
      "PULSE(0 5 0 1u 1u 10m 20m)",
      "1k",
      "1u",
    ]);
  });

  it("um valor novo se escreve de volta no fonte m4 e a simulação muda com ele", async () => {
    const pic = api.extractPic!(example);
    const r = valueEdit(example, pic.map, "R1", "resistance", 2000);
    if (!r.ok) throw new Error(JSON.stringify(r));
    const next = applySourceEdit(example, r.edit);
    expect(next).toMatch(/spice_elem\(R1, 2k, `resistor\(/);
    const res = await new SimHost(api).handle(request(next));
    if (res.type !== "ok") throw new Error(JSON.stringify(res.error));
    const m = res.run.measurements.find((x) => x.name === "trise")!;
    expect(m.value!).toBeCloseTo(2 * 2.197e-3, 4);
  });
});

describe("um elemento sem dispositivo SPICE é um subcircuito do libspice.sub", () => {
  const scr = examples.find((e) => e.id === "m4-sim-scr")!.source;

  it("o tiristor leva os terminais na ordem do .subckt e o arquivo vem do dune", async () => {
    const pic = api.extractPic!(scr);
    expect(pic.diagnostics).toEqual([]);
    expect(pic.netlist).toContain("X1 A 0 Gate sp_scr\n");
    expect(pic.netlist).toContain(".include libspice.sub\n");
    // nenhum arquivo é entregue: o dune acha o seu libspice.sub
    const res = await new SimHost(api).handle(request(scr));
    if (res.type !== "ok") throw new Error(JSON.stringify(res.error));
    expect(res.run.diagnostics).toEqual([]);
    const at = (name: string) => res.run.measurements.find((x) => x.name === name)!.value!;
    expect(at("before")).toBeCloseTo(10, 3); // bloqueia
    expect(at("after")).toBeLessThan(1); // disparou no pulso e continua ligado
  });
});

describe("o motor do libspice.sub", () => {
  const motor = examples.find((e) => e.id === "m4-sim-motor")!.source;

  it("acelera até a velocidade em que a força contraeletromotriz encontra a fonte", async () => {
    const pic = api.extractPic!(motor);
    expect(pic.diagnostics).toEqual([]);
    expect(pic.netlist).toContain("X1 n1 0 sp_motor\n");
    const res = await new SimHost(api).handle(request(motor));
    if (res.type !== "ok") throw new Error(JSON.stringify(res.error));
    expect(res.run.diagnostics).toEqual([]);
    const at = (name: string) => res.run.measurements.find((x) => x.name === name)!.value!;
    // 12 = i r + k w e k i = b w, com os padrões: w tende a 12/0,052 = 230,8
    // (constante de tempo de 38 ms: em 200 ms falta meio por cento)
    expect(at("speed")).toBeGreaterThan(228);
    expect(at("speed")).toBeLessThan(12 / 0.052);
  });
});

describe("falhas do m4 na simulação", () => {
  it("um erro do m4 vira erro da figura, com a linha do documento", () => {
    const bad = ".PS\ncct_init\nspice = 1\ninclude(nothere.m4)\n.PE\n";
    let caught: unknown;
    try {
      expandMarked(m4, bad);
    } catch (e) {
      caught = e;
    }
    expect(caught).toMatchObject({ kind: "pic", diagnostics: [{ kind: "m4", severity: "error", line: 4 }] });
  });

  it("um documento pic passa direto, sem m4", () => {
    const plain = examples.find((e) => e.id === "sim-rc")!.source;
    const never: SimM4 = {
      loaded: () => false,
      expand: () => {
        throw new Error("m4 called for a pic document");
      },
    };
    expect(withM4(base, never).extractPic!(plain).netlist).toContain("R1");
  });
});
