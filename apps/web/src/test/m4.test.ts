// Documentos m4 (Circuit_macros): detecção, protocolo do worker com o rm4
// REAL e os arquivos servidos, cliente (tempo limite) e diagnósticos.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { expand, ready as readyM4 } from "@strategicprojects/rm4";
import { ready as readyRpic } from "@strategicprojects/rpic";
import { compile } from "@/lib/rpic";
import { detectCircuits, detectM4 } from "@/lib/detect";
import { exportedPic, fitsRender } from "@/lib/m4Export";
import { examples } from "@/lib/examples";
import { CIRCUIT_MACROS_VERSION, loadM4Library } from "@/lib/m4Library";
import { M4Client, type M4WorkerLike } from "@/lib/m4Client";
import { afterExpansion, editorDiagnostics, m4FailureInfo, m4WarningInfo } from "@/lib/m4Diagnostics";
import {
  handleM4Request,
  parseM4Diagnostics,
  type M4Api,
  type M4Library,
  type M4Request,
  type M4Response,
} from "@/lib/m4Protocol";

const require = createRequire(import.meta.url);
const DIR = resolve(process.cwd(), "public/circuit-macros", CIRCUIT_MACROS_VERSION) + "/";

let lib: M4Library;
const api: M4Api = { ensure: async () => lib, expand: (s, o) => expand(s, o) };
const run = (source: string) => handleM4Request({ type: "m4", id: 1, source }, api);

beforeAll(async () => {
  await readyM4(readFileSync(require.resolve("@strategicprojects/rm4/rm4.wasm")));
  await readyRpic(readFileSync(require.resolve("@strategicprojects/rpic/pkg/rpic_wasm_bg.wasm")));
  lib = await loadM4Library("cm/", async (url) => new Response(readFileSync(DIR + url.slice(3))));
});

describe("detectM4", () => {
  it("liga com um inicializador do Circuit_macros no início de uma linha", () => {
    expect(detectM4(".PS\ncct_init\nresistor\n.PE")).toBe(true);
    expect(detectM4(".PS\n  log_init(4)\n.PE")).toBe(true);
    expect(detectM4("threeD_init\n")).toBe(true);
  });

  it("não confunde pic comum com m4", () => {
    expect(detectM4('box "cct_init"')).toBe(false);
    expect(detectM4("cct_init = 2\nbox wid cct_init")).toBe(false);
    expect(detectM4("define cct_init { box }\nx: cct_init")).toBe(false);
    expect(detectM4("define cct_init { box }\ncct_init")).toBe(false);
    expect(detectM4("box; cct_init_x = 1")).toBe(false);
    // a biblioteca NATIVA de circuitos não é m4
    expect(detectM4('.PS\ncopy "circuits"\nresistor((0,0),(1,0))\n.PE')).toBe(false);
    for (const ex of examples.filter((e) => !e.id.startsWith("m4-"))) {
      expect(detectM4(ex.source), ex.id).toBe(false);
    }
  });

  it("o marcador da 1ª linha vence a detecção", () => {
    expect(detectM4("# rpic: m4\ndefine(`b', `box')b")).toBe(true);
    expect(detectM4("# rpic: pic\n.PS\ncct_init\n.PE")).toBe(false);
    expect(detectM4("box\n# rpic: m4")).toBe(false); // só na 1ª linha
  });
});

describe("os arquivos do Circuit_macros", () => {
  it("são os do manifesto, byte a byte, com a licença ao lado", () => {
    const manifest = JSON.parse(readFileSync(DIR + "manifest.json", "utf8")) as {
      files: { name: string; size: number; sha256: string }[];
      m4: string[];
      pic: string[];
    };
    for (const f of manifest.files) {
      const bytes = readFileSync(DIR + f.name);
      expect(bytes.length, f.name).toBe(f.size);
      expect(createHash("sha256").update(bytes).digest("hex"), f.name).toBe(f.sha256);
    }
    const names = manifest.files.map((f) => f.name);
    for (const need of ["Licence.txt", "Copying", "NOTICE.txt", "README", "svg.m4", "libcct.m4", "dpictools.pic"]) {
      expect(names).toContain(need);
    }
    expect(Object.keys(lib.m4).sort()).toEqual([...manifest.m4].sort());
    expect(Object.keys(lib.pic)).toEqual(manifest.pic);
    // libgen.m4 tem um byte 0xA0 solto: tem de chegar ao m4 como está
    expect(lib.m4["libgen.m4"]).toEqual(new Uint8Array(readFileSync(DIR + "libgen.m4")));
    expect(lib.m4["libgen.m4"].includes(0xa0)).toBe(true);
  });
});

describe("m4 → pic (rm4 real + Circuit_macros)", () => {
  it("o exemplo embarcado expande e o rpic desenha o circuito", async () => {
    const ex = examples.find((e) => e.id === "m4-lowpass")!;
    expect(detectM4(ex.source)).toBe(true);
    const res = await run(ex.source);
    if (res.type !== "ok") throw new Error(JSON.stringify(res.error));
    expect(res.warnings).toEqual([]);
    expect(res.pic).not.toMatch(/^cct_init$/m);
    const out = compile(res.pic, { files: res.files });
    // a geometria do circuito, não só "um SVG": 2 resistores em zigue-zague,
    // a fonte (círculo) e os 4 rótulos
    expect(out.svg).toContain(">load<");
    expect(out.svg).toContain(">R<");
    expect((out.objects ?? []).length).toBeGreaterThan(30);
    expect(out.warnings ?? []).toEqual([]);
  });

  it("um fonte que copia o dpictools.pic compila com os arquivos da resposta", async () => {
    const res = await run(".PS\ngen_init\nNeedDpicTools\nbox\n.PE\n");
    if (res.type !== "ok") throw new Error(JSON.stringify(res.error));
    expect(res.pic).toMatch(/copy "[^"]*dpictools\.pic"/);
    expect(Object.keys(res.files)).toEqual(["dpictools.pic"]);
    expect(compile(res.pic, { files: res.files }).svg).toContain("<svg");
    // sem os arquivos, o wasm recusa o copy
    expect(() => compile(res.pic)).toThrow(/include policy/);
    // a biblioteca pic vai sempre: um `copy` dentro de um bloco também acha
    const plain = await run("define(`b', `box')b\n");
    expect(plain.type === "ok" && Object.keys(plain.files)).toEqual(["dpictools.pic"]);
    const inBlock = await run('[copy "dpictools.pic"; box]\n');
    if (inBlock.type !== "ok") throw new Error(JSON.stringify(inBlock.error));
    expect(compile(inBlock.pic, { files: inBlock.files }).svg).toContain("<svg");
  });

  it("o pic exportado é um documento pic, e a API tem o mesmo dpictools.pic", async () => {
    const res = await run("# rpic: m4\n.PS\ngen_init\nNeedDpicTools\nbox\n.PE\n");
    if (res.type !== "ok") throw new Error(JSON.stringify(res.error));
    const out = exportedPic(res.pic);
    expect(compile(out, { files: res.files }).svg).toBe(compile(res.pic, { files: res.files }).svg);
    // colado de volta no Studio, é pic: não passa pelo m4 outra vez
    expect(out.startsWith("# rpic: pic")).toBe(true);
    expect(detectM4(out)).toBe(false);
    expect(detectM4(res.pic)).toBe(true);
    // o PDF sai da API, que compila com a SUA cópia do arquivo
    const api = readFileSync(DIR + "../../../../api/src/assets/dpictools.pic", "utf8");
    expect(api).toBe(res.files["dpictools.pic"]);
    expect(fitsRender("box")).toBe(true);
    expect(fitsRender("é".repeat(130 * 1024))).toBe(false); // 260 KiB em UTF-8
  });

  it("erro do m4: mensagem e linha do fonte do usuário", async () => {
    const res = await run(".PS\ncct_init\ninclude(`nope.m4')\n.PE\n");
    expect(res.type).toBe("error");
    if (res.type !== "error" || res.error.kind !== "m4") throw new Error("esperava erro de m4");
    expect(res.error.line).toBe(3);
    expect(res.error.message).toMatch(/nope\.m4/);
  });

  it("recursão sem fim e laço são erros, e o próximo pedido funciona", async () => {
    const deep = await run("define(`f', `f(f($1))')f(x)\n");
    expect(deep.type).toBe("error");
    const ok = await run("define(`b', `box')b\n");
    expect(ok.type === "ok" && ok.pic.trim().endsWith("box")).toBe(true);
  });

  it("o m4 não lê nada além da biblioteca e não executa nada", async () => {
    const res = await run("syscmd(`echo hi')esyscmd(`echo hi')include(`/etc/passwd')box\n");
    if (res.type === "ok") expect(res.pic).not.toMatch(/hi|root:/);
    else expect(res.error.kind).toBe("m4");
  });

  it("fonte grande demais é recusado sem rodar", async () => {
    const res = await run("x".repeat(300 * 1024));
    expect(res.type === "error" && res.error.kind).toBe("limit");
  });

  it("parseM4Diagnostics: só o fonte do usuário ganha linha", () => {
    expect(
      parseM4Diagnostics("m4:source:4: Warning: excess arguments\nm4:libcct.m4:10: oops\nm4: stack overflow\n"),
    ).toEqual([
      { message: "Warning: excess arguments", line: 4 },
      { message: "libcct.m4:10: oops", line: null },
      { message: "stack overflow", line: null },
    ]);
  });
});

describe("M4Client", () => {
  class FakeWorker implements M4WorkerLike {
    onmessage: ((e: MessageEvent<M4Response>) => void) | null = null;
    onerror: ((e: ErrorEvent) => void) | null = null;
    sent: M4Request[] = [];
    terminated = false;
    postMessage(msg: M4Request) {
      this.sent.push(msg);
    }
    terminate() {
      this.terminated = true;
    }
    answer(id: number, pic: string) {
      this.onmessage?.({ data: { type: "ok", id, pic, warnings: [], files: {}, ms: 1 } } as unknown as MessageEvent<M4Response>);
    }
  }

  it("pedidos independentes: cada um recebe a sua resposta, em qualquer ordem", async () => {
    const workers: FakeWorker[] = [];
    const client = new M4Client(() => (workers.push(new FakeWorker()), workers.at(-1)!));
    const a = client.run("a");
    const b = client.run("b");
    expect(workers).toHaveLength(1);
    workers[0].answer(2, "B");
    workers[0].answer(1, "A");
    expect(await a).toMatchObject({ type: "ok", pic: "A" });
    expect(await b).toMatchObject({ type: "ok", pic: "B" });
  });

  it("no tempo limite mata o worker, falha os pendentes e o próximo pedido cria outro", async () => {
    vi.useFakeTimers();
    try {
      const workers: FakeWorker[] = [];
      const client = new M4Client(() => (workers.push(new FakeWorker()), workers.at(-1)!), 1000);
      const a = client.run("laço");
      const b = client.run("fila");
      vi.advanceTimersByTime(1001);
      expect(await a).toMatchObject({ type: "error", error: { kind: "timeout" } });
      expect(await b).toMatchObject({ type: "error", error: { kind: "timeout" } });
      expect(workers[0].terminated).toBe(true);
      const c = client.run("de novo");
      expect(workers).toHaveLength(2);
      workers[1].answer(workers[1].sent[0].id, "ok");
      expect(await c).toMatchObject({ type: "ok", pic: "ok" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("falha do worker fora do protocolo vira erro `other`", async () => {
    const w = new FakeWorker();
    const client = new M4Client(() => w);
    const a = client.run("a");
    w.onerror?.({ message: "boom" } as ErrorEvent);
    expect(await a).toMatchObject({ type: "error", error: { kind: "other", message: "boom" } });
  });
});

describe("diagnósticos de um documento m4", () => {
  const t = (key: string, p?: Record<string, string>) => `${key}${p ? JSON.stringify(p) : ""}`;

  it("o editor só sublinha o que tem linha do fonte", () => {
    const failure = m4FailureInfo(
      { kind: "m4", message: "cannot open `x'", line: 3, diagnostics: [{ message: "cannot open `x'", line: 3 }] },
      t,
    );
    expect(failure).toMatchObject({ severity: "error", line: 3, friendly: "m4: cannot open `x'" });
    const timeout = m4FailureInfo({ kind: "timeout", message: "late" }, t);
    expect(timeout.line).toBeNull();
    const pic = afterExpansion(
      { severity: "error", line: 812, col: 4, tokenLength: 3, friendly: "bad", suggestion: "try x", raw: "r" },
      t,
    );
    expect(pic).toMatchObject({ line: null, col: null, tokenLength: null, suggestion: null });
    expect(pic.friendly).toContain("812");
    expect(pic.friendly).toContain("bad try x");
    const warn = m4WarningInfo({ message: "Warning: excess arguments", line: 2 });
    expect(editorDiagnostics([failure, timeout, pic, warn], true)).toEqual([failure, warn]);
    // num documento pic nada muda (linha nula continua indo ao editor)
    expect(editorDiagnostics([timeout], false)).toEqual([timeout]);
  });

  it("a biblioteca nativa não é ligada pelos nomes do Circuit_macros num documento m4", () => {
    // `resistor(` casaria detectCircuits; a página só o consulta fora do modo m4
    const src = ".PS\ncct_init\nresistor(right_ elen_)\n.PE";
    expect(detectM4(src)).toBe(true);
    expect(detectCircuits(src)).toBe(true);
  });
});
