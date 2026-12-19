// Wrapper fino sobre o simulador dune (WASM, `@strategicprojects/dune-sim`).
// Espelha `ensureRpic()`: init idempotente, o `.wasm` entra como asset `?url`,
// e uma falha de carga NÃO fica cacheada (nova chamada tenta de novo).
//
// IMPORTANTE: este módulo roda DENTRO do Web Worker (`dune.worker.ts`) — a
// simulação vai até o fim na thread que a chama (o wasm não se interrompe
// sozinho), então só o worker pode ser terminado pelo botão Cancelar. A thread
// principal importa daqui apenas TIPOS e as funções puras (sem tocar o wasm).
import * as dune from "@strategicprojects/dune-sim";
import type {
  Diagnostic as SimDiagnostic,
  EngineOptions,
  ExtractOptions,
  FourierRow,
  Measurement,
  OverlayCanvas,
  OverlayPin,
  OverlayMap,
  PicExtraction,
  PicSimOptions,
  RenderOptions,
  SimError,
  SimOptions,
  TypedPicRun,
  TypedPlot,
  TypedRawfile,
} from "@strategicprojects/dune-sim";
import mathWasmUrl from "@strategicprojects/dune-sim/pkg/dune_wasm_math_bg.wasm?url";
import { detectTexLabels } from "./detect";

let readyPromise: Promise<void> | null = null;

/** Carrega o WASM do dune (idempotente). Browser/worker: o build com
 *  matemática (padrão) — é ele que compõe os rótulos `$…$` na figura da
 *  simulação, como a aba Image; Node/Vitest: os bytes (`readFileSync`) do
 *  build que o teste escolher (`math` diz qual). Falha → limpa o slot p/
 *  re-tentar. */
export function ensureDune(
  input: string | URL | BufferSource = mathWasmUrl,
  math = input === mathWasmUrl,
): Promise<void> {
  if (!readyPromise) {
    readyPromise = dune.ready(input, { math }).catch((e) => {
      readyPromise = null;
      throw e;
    });
  }
  return readyPromise;
}

/** As opções da figura com `texlabels` ligado quando ela tem um rótulo
 *  `$…$` (a mesma detecção da aba Image) e o build carregado compõe
 *  matemática. Extração, sessão e desenho têm de pedir IGUAL: o rótulo
 *  composto muda a página, e o mapa dos terminais é o daquela página. */
function withTex<T extends { texlabels?: boolean }>(source: string, opts?: T): T | undefined {
  if (opts?.texlabels !== undefined || !dune.hasMath() || !detectTexLabels(source)) return opts;
  return { ...(opts as T), texlabels: true };
}

/** Extrai o deck da figura e simula. Colunas em `Float64Array` (complexo =
 *  re,im intercalados; NaN/±inf preservados) em buffers PRÓPRIOS do JS — o
 *  worker os TRANSFERE no `postMessage`, sem cópia. Requer `ensureDune()`. */
export function simulatePic(source: string, opts?: PicSimOptions): PicRun {
  return dune.simulatePicTyped(source, withTex(source, opts));
}

/** O que o worker usa da `Session` do dune-sim (os testes injetam uma falsa). */
export interface SimSession {
  alter(refdes: string, value: number): unknown;
  /** Parâmetro nomeado (ngspice): `dc`, `acmag`, `resistance`… */
  alter(refdes: string, param: string, value: number): unknown;
  param(refdes: string, param?: string): number | Float64Array | null;
  alterable(refdes: string): string[];
  runTyped(): TypedRawfile;
  /** A extração (só numa sessão aberta de figura, `fromPic`). */
  readonly pic: PicExtraction | undefined;
  free(): void;
}

/** Abre uma sessão interativa da figura: extrai e elabora UMA vez; depois
 *  `alter` + `runTyped` re-resolvem (~0,3 ms numa figura RC contra ~12 ms de
 *  `simulatePicTyped` fresco). Lança `SimError` (kind `pic` com a extração,
 *  ou `parse`/`elaborate`…). Requer `ensureDune()`. Libere com `free()`. */
export function openSession(source: string, opts?: PicSimOptions): SimSession {
  return dune.Session.fromPic(source, withTex(source, opts));
}

/** Sessão de um deck SPICE (o netlist da grade de exibição, issue #33): sem
 *  extração (`pic` ausente); os elementos se alteram pelo refdes do deck, os
 *  mesmos da figura. Lança `SimError`. Requer `ensureDune()`. */
export function openDeck(deck: string, opts?: SimOptions): SimSession {
  return dune.Session.fromDeck(deck, opts);
}

/** Só a extração (netlist + mapa), sem simular. Requer `ensureDune()`. */
export function extractPic(source: string, opts?: ExtractOptions): PicExtraction {
  return dune.extractPic(source, withTex(source, opts));
}

/** SVG da figura compilada pelo rpic INTERNO do dune com o prelude — a MESMA
 *  compilação que o `map` do extrator indexa: os `<g id="sN">` batem com
 *  `elements[].shapes`/`nets[].shapes` qualquer que seja o rpic do Studio
 *  (aceita as linhas `.tran`/`.ac`…, que o rpic 0.11 do Studio rejeita).
 *  Lança `SimError` kind `pic` (um diagnóstico `compile`) se o rpic rejeitar. */
export function renderPic(source: string, opts?: RenderOptions): string {
  return dune.renderPic(source, withTex(source, opts));
}

/** Execução/plot com colunas tipadas — o que o painel consome. */
export type PicRun = TypedPicRun;
export type Plot = TypedPlot;

export type {
  EngineOptions,
  ExtractOptions,
  FourierRow,
  Measurement,
  OverlayCanvas,
  OverlayMap,
  OverlayPin,
  PicExtraction,
  PicSimOptions,
  RenderOptions,
  SimDiagnostic,
  SimError,
  SimOptions,
};
