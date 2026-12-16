// Cliente do worker m4 (thread principal). Um worker vivo (o wasm e a
// biblioteca carregam uma vez); os pedidos são independentes (o preview e
// as miniaturas compartilham o cliente) e cada um tem seu tempo limite. No
// estouro, o worker é MORTO — um m4 em laço não devolve o controle — e todos
// os pedidos pendentes falham com `timeout`; o próximo pedido cria outro.
import type { M4Request, M4Response } from "./m4Protocol";

/** O subconjunto de `Worker` que usamos (os testes injetam um falso). */
export interface M4WorkerLike {
  postMessage(msg: M4Request): void;
  terminate(): void;
  onmessage: ((e: MessageEvent<M4Response>) => void) | null;
  onerror: ((e: ErrorEvent) => void) | null;
}

export type M4WorkerFactory = () => M4WorkerLike;

/** Worker real — o `new URL(…, import.meta.url)` literal é o que o Vite empacota. */
export const defaultM4WorkerFactory: M4WorkerFactory = () =>
  new Worker(new URL("./m4.worker.ts", import.meta.url), {
    type: "module",
    name: "rpic-m4",
  }) as unknown as M4WorkerLike;

/** Tempo por pedido, contado do envio (inclui a 1ª carga do wasm + biblioteca). */
export const M4_TIMEOUT_MS = 15_000;

interface Waiter {
  resolve: (r: M4Response) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class M4Client {
  private worker: M4WorkerLike | null = null;
  private seq = 0;
  private waiting = new Map<number, Waiter>();

  constructor(
    private readonly factory: M4WorkerFactory = defaultM4WorkerFactory,
    private readonly timeoutMs = M4_TIMEOUT_MS,
  ) {}

  /** Expande `source`. Nunca rejeita: falhas vêm como `{ type: "error" }`. */
  run(source: string): Promise<M4Response> {
    const worker = this.ensureWorker();
    const id = ++this.seq;
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.failAll((wid) => ({
          type: "error",
          id: wid,
          error: { kind: "timeout", message: "m4 did not finish in time" },
        }));
      }, this.timeoutMs);
      this.waiting.set(id, { resolve, timer });
      worker.postMessage({ type: "m4", id, source });
    });
  }

  dispose(): void {
    this.failAll((id) => ({
      type: "error",
      id,
      error: { kind: "other", message: "m4 worker disposed" },
    }));
  }

  /** Mata o worker e responde a todos os pendentes. */
  private failAll(make: (id: number) => M4Response): void {
    if (this.worker) {
      this.worker.onmessage = null;
      this.worker.onerror = null;
      this.worker.terminate();
      this.worker = null;
    }
    const pending = [...this.waiting];
    this.waiting.clear();
    for (const [id, w] of pending) {
      clearTimeout(w.timer);
      w.resolve(make(id));
    }
  }

  private ensureWorker(): M4WorkerLike {
    if (this.worker) return this.worker;
    const w = this.factory();
    w.onmessage = (e) => {
      const waiter = this.waiting.get(e.data?.id);
      if (!waiter) return;
      this.waiting.delete(e.data.id);
      clearTimeout(waiter.timer);
      waiter.resolve(e.data);
    };
    w.onerror = (e) => {
      // falha fora do protocolo (ex.: o módulo do worker não carregou)
      this.failAll((id) => ({
        type: "error",
        id,
        error: { kind: "other", message: e.message || "m4 worker failed" },
      }));
    };
    this.worker = w;
    return w;
  }
}

let shared: M4Client | null = null;

/** O cliente do app (preview e miniaturas): um worker só. */
export function sharedM4Client(): M4Client {
  shared ??= new M4Client();
  return shared;
}
