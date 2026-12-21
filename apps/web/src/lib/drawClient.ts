// Cliente do worker de desenho (lib/draw.worker.ts): uma netlist SPICE vira
// figura pic. O worker só é criado no primeiro pedido.
import type { DrawnDeck } from "@strategicprojects/dune-sim";

export type DrawLayout = "auto" | "wired" | "grid";

export interface DrawRequest {
  id: number;
  deck: string;
  layout: DrawLayout;
}

/** Um cartão que a figura não leva (`line` = linha dele na netlist). */
export interface DrawCard {
  line: number | null;
  text: string;
}

export type DrawOutcome =
  | { ok: true; drawn: DrawnDeck }
  | { ok: false; kind: string; message: string; cards: DrawCard[] };

export type DrawResponse = DrawOutcome & { id: number };

interface WorkerLike {
  onmessage: ((e: MessageEvent<DrawResponse>) => void) | null;
  onerror: ((e: unknown) => void) | null;
  postMessage(msg: DrawRequest): void;
  terminate(): void;
}

let worker: WorkerLike | null = null;
let nextId = 1;
const waiting = new Map<number, (out: DrawOutcome) => void>();

function fail(message: string): DrawOutcome {
  return { ok: false, kind: "internal", message, cards: [] };
}

function ensureWorker(): WorkerLike {
  if (worker) return worker;
  const w = new Worker(new URL("./draw.worker.ts", import.meta.url), {
    type: "module",
    name: "dune-draw",
  }) as unknown as WorkerLike;
  w.onmessage = (e) => {
    const { id, ...out } = e.data;
    waiting.get(id)?.(out as DrawOutcome);
    waiting.delete(id);
  };
  w.onerror = () => {
    // o worker morreu (falha de carga): quem espera recebe o erro e o
    // próximo pedido cria outro
    for (const done of waiting.values()) done(fail("the drawing worker failed to load"));
    waiting.clear();
    w.terminate();
    worker = null;
  };
  worker = w;
  return w;
}

/** Desenha `deck` como figura pic. Nunca rejeita: falha vem em `ok: false`
 *  (`kind` `draw` = a netlist tem cartões que a figura não leva, em `cards`). */
export function drawDeck(deck: string, layout: DrawLayout = "auto"): Promise<DrawOutcome> {
  return new Promise((resolve) => {
    const id = nextId++;
    waiting.set(id, resolve);
    try {
      ensureWorker().postMessage({ id, deck, layout });
    } catch (e) {
      waiting.delete(id);
      resolve(fail(String(e)));
    }
  });
}
