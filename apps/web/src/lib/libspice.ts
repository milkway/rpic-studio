// `libspice.m4` do dune: o arquivo m4 que uma figura do Circuit_macros inclui
// (`include(libspice.m4)`) para dizer quais dos seus elementos são elementos
// SPICE (`spice_elem(R1, 1k, `resistor(right_ elen_)')`). Vem do pacote
// dune-sim como TEXTO, sem carregar o wasm do simulador: o worker do m4 e o
// da simulação o entregam ao rm4 como um arquivo a mais da biblioteca.
import text from "@strategicprojects/dune-sim/libspice.m4?raw";
import type { M4Library } from "./m4Protocol";

export const LIBSPICE_NAME = "libspice.m4";
export const LIBSPICE_M4: string = text;

/** A biblioteca com o `libspice.m4` (a do Circuit_macros não o tem). */
export function withLibspice(lib: M4Library): M4Library {
  return { ...lib, m4: { ...lib.m4, [LIBSPICE_NAME]: new TextEncoder().encode(LIBSPICE_M4) } };
}
