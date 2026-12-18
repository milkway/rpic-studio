// Worker do m4 (rm4): a expansão de um fonte alheio (link compartilhado)
// pode demorar ou não terminar — fora da thread principal, o cliente mata o
// worker no tempo limite (ver lib/m4Client.ts).
import { expand, ready } from "@strategicprojects/rm4";
import wasmUrl from "@strategicprojects/rm4/rm4.wasm?url";
import { CIRCUIT_MACROS_VERSION, loadM4Library } from "./m4Library";
import { withLibspice } from "./libspice";
import { handleM4Request, type M4Api, type M4Library, type M4Request, type M4Response } from "./m4Protocol";

// O tsconfig tipa com a lib DOM (não a de worker): só o que usamos do escopo.
const ctx = self as unknown as {
  onmessage: ((e: MessageEvent<M4Request>) => void) | null;
  postMessage(msg: M4Response): void;
  location: { href: string };
};

let loading: Promise<M4Library> | null = null;

const api: M4Api = {
  ensure() {
    loading ??= (async () => {
      const base = new URL(
        `${import.meta.env.BASE_URL}circuit-macros/${CIRCUIT_MACROS_VERSION}/`,
        ctx.location.href,
      ).href;
      const [, lib] = await Promise.all([ready(wasmUrl), loadM4Library(base)]);
      // o `libspice.m4` do dune: uma figura que o inclui desenha no preview
      return withLibspice(lib);
    })().catch((e) => {
      loading = null; // a próxima tentativa recarrega
      throw e;
    });
    return loading;
  },
  expand: (source, options) => expand(source, options),
};

ctx.onmessage = async (e) => {
  if (e.data?.type !== "m4") return;
  ctx.postMessage(await handleM4Request(e.data, api));
};
