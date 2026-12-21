// Worker do desenho de netlists: `drawDeck` do dune-sim escreve um deck SPICE
// como figura pic (`spice = 1`) e a confere pela ida e volta antes de
// devolver. Fica fora da thread principal porque carrega o wasm do dune (o
// build SEM matemática: desenhar não compõe rótulos) e porque a conferência
// de um deck grande leva tempo.
import * as dune from "@strategicprojects/dune-sim";
import wasmUrl from "@strategicprojects/dune-sim/pkg/dune_wasm_bg.wasm?url";
import type { DrawRequest, DrawResponse } from "./drawClient";

const ctx = self as unknown as {
  onmessage: ((e: MessageEvent<DrawRequest>) => void) | null;
  postMessage(msg: DrawResponse): void;
};

let ready: Promise<void> | null = null;

function ensure(): Promise<void> {
  ready ??= dune.ready(wasmUrl, { math: false }).catch((e) => {
    ready = null; // a próxima tentativa recarrega
    throw e;
  });
  return ready;
}

ctx.onmessage = async (e) => {
  const { id, deck, layout } = e.data;
  try {
    await ensure();
    ctx.postMessage({ id, ok: true, drawn: dune.drawDeck(deck, { layout }) });
  } catch (err) {
    const e2 = err as Partial<dune.SimError>;
    ctx.postMessage({
      id,
      ok: false,
      kind: e2.kind ?? "internal",
      message: e2.message ?? String(err),
      cards: (e2.diagnostics ?? []).map((d) => ({ line: d.line ?? null, text: d.message })),
    });
  }
};
