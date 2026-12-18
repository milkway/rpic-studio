// O pic expandido de um documento m4, pronto para SAIR do editor: o arquivo
// `.pic` que se baixa e o que o `/render` da API recebe (PNG/PDF). Lá não há
// m4.

/** Corpo máximo do `/render` (apps/api: 256 KiB), com folga para o JSON. */
export const RENDER_MAX_BYTES = 240 * 1024;

const M4_FIRST_LINE = /^([ \t]*#[ \t]*rpic:[ \t]*)m4\b/;

/** O pic expandido como documento PIC: o marcador `# rpic: m4` da 1ª linha
 *  (o rm4 o preserva) vira `# rpic: pic` — senão, colado de volta no Studio,
 *  o texto já expandido passaria pelo m4 outra vez. O `copy "…dpictools.pic"`
 *  que o Circuit_macros escreve fica: o navegador e a API têm o arquivo. */
export function exportedPic(pic: string): string {
  return pic.replace(M4_FIRST_LINE, "$1pic");
}

/** O texto cabe no `/render` da API? (em bytes UTF-8) */
export function fitsRender(source: string): boolean {
  return new TextEncoder().encode(source).length <= RENDER_MAX_BYTES;
}
