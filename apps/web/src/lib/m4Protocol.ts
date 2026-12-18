// Protocolo PURO do worker m4 (testável sem Worker): fonte m4 → pic.
// O m4 é o rm4 (`@strategicprojects/rm4`, wasm sem imports: não lê disco
// nem executa nada); a biblioteca é o Circuit_macros servido como asset
// estático (public/circuit-macros/<versão>/, arquivos INALTERADOS — ver o
// NOTICE.txt de lá).

export interface M4Request {
  type: "m4";
  id: number;
  source: string;
}

/** Uma linha de diagnóstico do m4. `line` só quando é do fonte do usuário. */
export interface M4Diag {
  message: string;
  line: number | null;
}

export type M4Failure =
  /** o m4 recusou o fonte (status ≠ 0, ou recursão sem fim) */
  | { kind: "m4"; message: string; line: number | null; diagnostics: M4Diag[] }
  /** fonte ou saída grandes demais */
  | { kind: "limit"; message: string }
  /** passou do tempo: o worker foi morto */
  | { kind: "timeout"; message: string }
  /** falha de carga (wasm, biblioteca) ou qualquer outra coisa */
  | { kind: "other"; message: string };

export interface M4Ok {
  type: "ok";
  id: number;
  /** o pic expandido */
  pic: string;
  /** o que o m4 reportou sem falhar */
  warnings: M4Diag[];
  /** arquivos para o `copy` do pic (`compile(…, { files })`): só quando o
   *  pic expandido tem algum `copy "…"` */
  files: Record<string, string>;
  ms: number;
}

export interface M4Err {
  type: "error";
  id: number;
  error: M4Failure;
}

export type M4Response = M4Ok | M4Err;

/** A biblioteca carregada: o que o m4 pode ler e o que o `copy` pode ler. */
export interface M4Library {
  m4: Record<string, Uint8Array>;
  pic: Record<string, string>;
}

export interface M4Expansion {
  output: string;
  diagnostics: string;
  status: number;
}

export interface M4Api {
  /** carrega o wasm e a biblioteca (idempotente) */
  ensure(): Promise<M4Library>;
  expand(
    source: string,
    options: { files: Record<string, Uint8Array>; inputs: string[]; callLimit: number; name: string },
  ): M4Expansion;
}

/** Como o m4 chama o fonte do usuário nas mensagens. */
export const M4_SOURCE_NAME = "source";
/** Lido antes do fonte: o back end SVG do Circuit_macros (dpic -v). */
export const M4_INPUTS = ["svg.m4"];
/** Teto de chamadas de macro: os exemplos do Circuit_macros ficam bem abaixo. */
export const M4_CALL_LIMIT = 5_000_000;
/** Fonte e saída máximos (o `/render` da API aceita 256 KiB). */
export const M4_MAX_SOURCE = 256 * 1024;
export const M4_MAX_OUTPUT = 2 * 1024 * 1024;

const DIAG = /^m4:([^:\n]*):(\d+): ?(.*)$/;

/** Separa o stderr do m4 em linhas; só as do fonte do usuário ganham `line`. */
export function parseM4Diagnostics(stderr: string): M4Diag[] {
  const out: M4Diag[] = [];
  for (const raw of stderr.split("\n")) {
    const text = raw.trimEnd();
    if (!text) continue;
    const m = DIAG.exec(text);
    if (m && m[1] === M4_SOURCE_NAME) out.push({ message: m[3], line: Number(m[2]) });
    else out.push({ message: text.replace(/^m4: ?/, ""), line: null });
  }
  return out;
}


export async function handleM4Request(req: M4Request, api: M4Api): Promise<M4Response> {
  const fail = (error: M4Failure): M4Err => ({ type: "error", id: req.id, error });
  if (req.source.length > M4_MAX_SOURCE) {
    return fail({ kind: "limit", message: "the m4 source is too large" });
  }
  let lib: M4Library;
  try {
    lib = await api.ensure();
  } catch (e) {
    return fail({ kind: "other", message: e instanceof Error ? e.message : String(e) });
  }
  const t0 = performance.now();
  let run: M4Expansion;
  try {
    run = api.expand(req.source, {
      files: lib.m4,
      inputs: M4_INPUTS,
      callLimit: M4_CALL_LIMIT,
      name: M4_SOURCE_NAME,
    });
  } catch (e) {
    // rm4 < 0.1.2 lança quando a recursão estoura a pilha do JS
    const message = e instanceof Error ? e.message : String(e);
    return fail({ kind: "m4", message, line: null, diagnostics: [{ message, line: null }] });
  }
  const diagnostics = parseM4Diagnostics(run.diagnostics);
  if (run.status !== 0) {
    const first = diagnostics.find((d) => d.line !== null) ?? diagnostics[0];
    return fail({
      kind: "m4",
      message: first?.message ?? `m4 failed (status ${run.status})`,
      line: first?.line ?? null,
      diagnostics,
    });
  }
  if (run.output.length > M4_MAX_OUTPUT) {
    return fail({ kind: "limit", message: "the expanded pic is too large" });
  }
  return {
    type: "ok",
    id: req.id,
    pic: run.output,
    warnings: diagnostics,
    // a biblioteca pic é pequena (dpictools.pic, 24 KiB): vai sempre, em
    // vez de adivinhar por regex se o pic expandido tem um `copy`
    files: lib.pic,
    ms: performance.now() - t0,
  };
}
