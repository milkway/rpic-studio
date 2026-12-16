// Carga do Circuit_macros servido em public/circuit-macros/<versão>/ (ver o
// NOTICE.txt de lá: cópia parcial e INALTERADA, LPPL 1.3c). Os `.m4` vão em
// BYTES (libgen.m4 tem um 0xA0 solto: decodificar como UTF-8 o estragaria);
// os `.pic` em texto, para o `copy` do rpic.
import type { M4Library } from "./m4Protocol";

export const CIRCUIT_MACROS_VERSION = "10.8";

interface Manifest {
  m4: string[];
  pic: string[];
}

export type Fetcher = (url: string) => Promise<Response>;

/** `base` termina em `/` (ex.: `https://host/circuit-macros/10.8/`). */
export async function loadM4Library(base: string, fetcher: Fetcher = (u) => fetch(u)): Promise<M4Library> {
  const get = async (name: string): Promise<Response> => {
    const res = await fetcher(base + name);
    if (!res.ok) throw new Error(`Circuit_macros: ${name}: HTTP ${res.status}`);
    return res;
  };
  const manifest = (await (await get("manifest.json")).json()) as Manifest;
  const lib: M4Library = { m4: {}, pic: {} };
  await Promise.all([
    ...manifest.m4.map(async (name) => {
      lib.m4[name] = new Uint8Array(await (await get(name)).arrayBuffer());
    }),
    ...manifest.pic.map(async (name) => {
      lib.pic[name] = await (await get(name)).text();
    }),
  ]);
  return lib;
}
