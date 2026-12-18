// Worker da simulação: o dune roda até o fim na thread que o chama, então a
// UI só consegue interromper uma simulação longa TERMINANDO este worker
// (botão Cancelar → `worker.terminate()`; ver lib/simClient.ts). A `Session`
// do dune-sim mora aqui (`SimHost`): re-runs de slider não re-extraem nem
// re-elaboram o circuito.
//
// Documento m4 (Circuit_macros + `libspice.m4`): o rm4 expande AQUI, antes do
// dune (lib/simM4.ts). Ele e a biblioteca só são carregados quando o primeiro
// documento m4 chega.
import { expand, ready } from "@strategicprojects/rm4";
import m4WasmUrl from "@strategicprojects/rm4/rm4.wasm?url";
import { detectM4 } from "./detect";
import { ensureDune, extractPic, openDeck, openSession, renderPic } from "./dune";
import { withLibspice } from "./libspice";
import { CIRCUIT_MACROS_VERSION, loadM4Library } from "./m4Library";
import { withM4, type SimM4 } from "./simM4";
import { SimHost, transferablesOf, type SimRequest, type SimResponse } from "./simProtocol";

// O tsconfig tipa com a lib DOM (não a de worker): só o que usamos do escopo.
const ctx = self as unknown as {
  onmessage: ((e: MessageEvent<SimRequest>) => void) | null;
  postMessage(msg: SimResponse, transfer: Transferable[]): void;
  location: { href: string };
};

let m4Files: Record<string, Uint8Array> | null = null;
let m4Loading: Promise<void> | null = null;

function ensureM4(): Promise<void> {
  m4Loading ??= (async () => {
    const base = new URL(
      `${import.meta.env.BASE_URL}circuit-macros/${CIRCUIT_MACROS_VERSION}/`,
      ctx.location.href,
    ).href;
    const [, lib] = await Promise.all([ready(m4WasmUrl), loadM4Library(base)]);
    m4Files = withLibspice(lib).m4;
  })().catch((e) => {
    m4Loading = null; // a próxima tentativa recarrega
    throw e;
  });
  return m4Loading;
}

const m4: SimM4 = {
  loaded: () => m4Files !== null,
  expand: (source, options) => expand(source, { ...options, files: m4Files ?? {} }),
};

const host = new SimHost(
  withM4(
    {
      ensure: () => ensureDune(),
      openSession,
      renderPic,
      extractPic,
      openDeck,
    },
    m4,
  ),
);

ctx.onmessage = async (e) => {
  if (e.data?.type !== "run") return;
  // falha de carga do m4: a expansão a relata como erro da figura
  if (detectM4(e.data.source)) await ensureM4().catch(() => undefined);
  const res = await host.handle(e.data);
  // colunas tipadas: transfere os buffers (zero cópia) em vez de clonar
  ctx.postMessage(res, transferablesOf(res));
};
