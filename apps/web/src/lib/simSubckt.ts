// Parâmetros de uma instância de subcircuito (`X1 … sp_diac vbo=8`) como
// campos editáveis. O dune não altera parâmetro de subcircuito numa sessão
// aberta (um `X` não tem valor principal: fica fora dos sliders), então o
// painel o edita NO FONTE, como a forma de onda de uma fonte: cada campo
// reescreve — ou acrescenta — o seu `nome=valor` no valor da chamada e a
// sessão reabre no texto novo. Puro — sem DOM, sem wasm.
//
// Os parâmetros que a figura não escreve vêm da linha `.subckt` (os do
// `libspice.sub` do dune): aparecem com o valor padrão e passam a ser
// escritos quando editados.
import type { OverlayMap } from "./dune";
import type { SubcktInfo } from "./editorHelp";
import { LITERAL, locate, shiftMap, type SourceEdit } from "./simSource";
import { parseSpiceNumber } from "./simValues";

export interface SubcktParam {
  name: string;
  /** Como escrito no fonte; `""` se a figura não o escreve. */
  text: string;
  /** O padrão da linha `.subckt`; `null` se o subcircuito não é conhecido. */
  fallback: string | null;
  /** Escrito e não literal (variável, expressão): só leitura. */
  readOnly: boolean;
  /** Offsets UTF-16 `[from, to)` do valor no fonte; iguais (o ponto de
   *  inserção) quando não está escrito. */
  from: number;
  to: number;
}

export interface SubcktInstance {
  refdes: string;
  /** O nome do subcircuito (`sp_diac`). */
  subckt: string;
  /** O comentário do arquivo sobre ele, se conhecido. */
  about: string;
  params: SubcktParam[];
}

/** A instância `refdes` (um `X`) com os parâmetros localizados em `source`.
 *  `null`: não é um `X`, o mapa não dá o valor, o span não bate com o texto,
 *  ou não há parâmetro algum (nem escrito, nem na definição). */
export function subcktOf(
  source: string,
  map: OverlayMap,
  refdes: string,
  defs: readonly SubcktInfo[],
): SubcktInstance | null {
  if (refdes[0]?.toUpperCase() !== "X") return null;
  const lower = refdes.toLowerCase();
  const el = map.elements.find((e) => e.refdes.toLowerCase() === lower);
  if (!el?.value) return null;
  const at = locate(source, el.value);
  if (!at) return null;
  const words = [...el.value.text.matchAll(/\S+/g)];
  const head = words[0];
  if (!head || /[="'{}]/.test(head[0])) return null;
  const written = new Map<string, { text: string; from: number; to: number }>();
  for (const w of words.slice(1)) {
    const eq = w[0].indexOf("=");
    // o que não é `nome=valor` (um nó a mais, um texto) não se edita aqui
    if (eq <= 0 || eq === w[0].length - 1) return null;
    const from = at.from + w.index + eq + 1;
    written.set(w[0].slice(0, eq).toLowerCase(), { text: w[0].slice(eq + 1), from, to: at.from + w.index + w[0].length });
  }
  const def = defs.find((d) => d.name.toLowerCase() === head[0].toLowerCase());
  const names = [
    ...(def?.params.map((p) => p.name.toLowerCase()) ?? []),
    ...[...written.keys()].filter((n) => !def?.params.some((p) => p.name.toLowerCase() === n)),
  ];
  if (names.length === 0) return null;
  const params = names.map((name): SubcktParam => {
    const w = written.get(name);
    const fallback = def?.params.find((p) => p.name.toLowerCase() === name)?.value ?? null;
    if (!w) return { name, text: "", fallback, readOnly: false, from: at.to, to: at.to };
    const literal = LITERAL.test(w.text) && parseSpiceNumber(w.text) !== null;
    return { name, text: w.text, fallback, readOnly: !literal, from: w.from, to: w.to };
  });
  return { refdes: el.refdes, subckt: head[0], about: def?.text ?? "", params };
}

/** As instâncias com parâmetros do mapa (na ordem dos elementos). */
export function subcktInstances(source: string, map: OverlayMap, defs: readonly SubcktInfo[]): SubcktInstance[] {
  const out: SubcktInstance[] = [];
  for (const el of map.elements) {
    const s = subcktOf(source, map, el.refdes, defs);
    if (s) out.push(s);
  }
  return out;
}

export type SubcktEditFailure =
  | "no-instance" // o `X` não tem (mais) parâmetros localizáveis neste texto
  | "no-param" // o parâmetro não existe
  | "not-literal" // o valor no fonte não é um número literal
  | "invalid"; // o texto digitado não é um número SPICE

export type SubcktEditResult =
  | { ok: true; edit: SourceEdit; written: string; map: OverlayMap }
  | { ok: false; reason: SubcktEditFailure };

/** (linha, coluna em codepoints), 1-based, de um offset UTF-16. */
function lineColOf(source: string, offset: number): { line: number; col: number } {
  const before = source.slice(0, offset);
  const start = before.lastIndexOf("\n") + 1;
  return { line: before.split("\n").length, col: Array.from(before.slice(start)).length + 1 };
}

/** A edição que dá `text` ao parâmetro `name` de `refdes`: troca o valor
 *  escrito, ou acrescenta ` nome=valor` ao fim do valor da chamada. O `map`
 *  devolvido vale para o texto novo até a próxima execução. */
export function subcktEdit(
  source: string,
  map: OverlayMap,
  refdes: string,
  name: string,
  text: string,
  defs: readonly SubcktInfo[],
): SubcktEditResult {
  const inst = subcktOf(source, map, refdes, defs);
  if (!inst) return { ok: false, reason: "no-instance" };
  const param = inst.params.find((p) => p.name === name.toLowerCase());
  if (!param) return { ok: false, reason: "no-param" };
  if (param.readOnly) return { ok: false, reason: "not-literal" };
  const written = text.trim().replace("−", "-");
  if (!LITERAL.test(written) || parseSpiceNumber(written) === null) return { ok: false, reason: "invalid" };
  const insert = param.text === "" ? ` ${param.name}=${written}` : written;
  const { line, col } = lineColOf(source, param.from);
  return {
    ok: true,
    edit: { from: param.from, to: param.to, insert },
    written,
    map: shiftMap(map, line, col, param.text, insert),
  };
}
