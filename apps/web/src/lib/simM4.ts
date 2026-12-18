// Figuras em m4 na aba Simular (dune issue 25). O painel e o protocolo
// trabalham com o texto DO USUÁRIO (m4): é este módulo, no worker, que
// expande com o rm4 antes de cada chamada ao dune e diz ao dune que a
// entrada traz as marcas `#line` (`synclines`) e qual é o original
// (`origin`). Assim toda posição que o dune devolve — diagnóstico, erro,
// intervalo de um valor — já é uma posição do documento, e o resto do
// Studio (escrita de volta, sliders, adoção de fonte) não muda.
import { detectM4 } from "./detect";
import type { ExtractOptions, PicSimOptions } from "./dune";
import {
  M4_CALL_LIMIT,
  M4_INPUTS,
  M4_MAX_OUTPUT,
  M4_MAX_SOURCE,
  M4_SOURCE_NAME,
  parseM4Diagnostics,
  type M4Expansion,
} from "./m4Protocol";
import type { SimApi } from "./simProtocol";

/** O m4 do worker da simulação: carregado sob demanda, expansão síncrona. */
export interface SimM4 {
  /** O wasm e a biblioteca estão carregados? (`expand` só depois disso) */
  loaded(): boolean;
  expand(
    source: string,
    options: { inputs: string[]; callLimit: number; name: string; synclines: boolean },
  ): M4Expansion;
}

/** Erro no formato que o protocolo já trata como falha da figura (`pic`). */
function figureError(message: string, line: number | null) {
  return {
    kind: "pic",
    message: line === null ? `m4: ${message}` : `${line}:1: m4: ${message}`,
    diagnostics: [
      {
        severity: "error" as const,
        kind: "m4",
        message,
        file: null,
        line,
        column: line === null ? null : 1,
      },
    ],
  };
}

/** O pic expandido COM as marcas `#line`; lança uma falha `pic` se o m4 recusa. */
export function expandMarked(m4: SimM4, source: string): string {
  if (source.length > M4_MAX_SOURCE) throw figureError("the m4 source is too large", null);
  if (!m4.loaded()) throw { kind: "load", message: "m4 is not loaded", diagnostics: [] };
  let run: M4Expansion;
  try {
    run = m4.expand(source, {
      inputs: M4_INPUTS,
      callLimit: M4_CALL_LIMIT,
      name: M4_SOURCE_NAME,
      synclines: true,
    });
  } catch (e) {
    throw figureError(e instanceof Error ? e.message : String(e), null);
  }
  if (run.status !== 0) {
    const diags = parseM4Diagnostics(run.diagnostics);
    const first = diags.find((d) => d.line !== null) ?? diags[0];
    throw figureError(first?.message ?? `m4 failed (status ${run.status})`, first?.line ?? null);
  }
  if (run.output.length > M4_MAX_OUTPUT) throw figureError("the expanded pic is too large", null);
  return run.output;
}

/** `api` que aceita documentos m4: os de pic passam direto. */
export function withM4(api: SimApi, m4: SimM4): SimApi {
  // a mesma figura é pedida várias vezes seguidas (sessão, figura, extração)
  let last: { source: string; marked: string } | null = null;
  const marked = (source: string): string => {
    if (last?.source !== source) last = { source, marked: expandMarked(m4, source) };
    return last.marked;
  };
  const front = <T extends ExtractOptions>(source: string, opts?: T) => ({
    ...opts,
    synclines: true,
    origin: source,
  });
  const extractPic = api.extractPic;
  return {
    ...api,
    openSession: (source, opts) =>
      detectM4(source)
        ? api.openSession(marked(source), front<PicSimOptions>(source, opts))
        : api.openSession(source, opts),
    renderPic: (source) =>
      detectM4(source) ? api.renderPic(marked(source), { synclines: true }) : api.renderPic(source),
    ...(extractPic
      ? {
          extractPic: (source: string, opts?: ExtractOptions) =>
            detectM4(source) ? extractPic(marked(source), front(source, opts)) : extractPic(source, opts),
        }
      : {}),
  };
}
