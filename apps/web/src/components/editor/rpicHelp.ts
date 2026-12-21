// Dica ao passar o mouse no editor: a assinatura e a explicação de uma macro
// do libspice, de um subcircuito `sp_`, de uma forma de onda, de um cartão
// SPICE, de uma função de expressão ou de um elemento do Circuit_macros. O
// catálogo está em `lib/editorHelp.ts`; aqui, só a palavra sob o mouse e o
// DOM da dica.
import type { EditorState, Extension } from "@codemirror/state";
import { hoverTooltip } from "@codemirror/view";
import { detectM4, detectSpice } from "@/lib/detect";
import { helpFor, localized, type HelpContext, type HelpEntry, type HelpLocale } from "@/lib/editorHelp";

const KIND: Record<HelpEntry["kind"], { en: string; pt: string }> = {
  element: { en: "figure element · dune", pt: "elemento da figura · dune" },
  libspice: { en: "libspice.m4 · dune", pt: "libspice.m4 · dune" },
  subckt: { en: "subcircuit · libspice.sub", pt: "subcircuito · libspice.sub" },
  wave: { en: "source value", pt: "valor de fonte" },
  card: { en: "SPICE card", pt: "cartão SPICE" },
  function: { en: "expression function", pt: "função de expressão" },
  cm: { en: "Circuit_macros", pt: "Circuit_macros" },
};
const MORE = { en: "Reference", pt: "Referência" };

/** O idioma corrente (o painel o mantém: a dica é criada fora do React). */
let locale: HelpLocale = "en";
export function setHelpLocale(next: HelpLocale): void {
  locale = next;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** O DOM de uma entrada (dica do mouse e painel lateral do autocompletar). */
export function helpDom(entry: HelpEntry, lang: HelpLocale = locale): HTMLElement {
  const root = el("div", "cm-rpic-help");
  root.dataset.help = entry.name;
  root.append(el("div", "cm-rpic-help-kind", KIND[entry.kind][lang]));
  root.append(el("div", "cm-rpic-help-sig", entry.signature));
  const text = localized(entry.text, lang);
  if (text) root.append(el("div", "cm-rpic-help-text", text));
  if (entry.args?.length) {
    const list = el("dl", "cm-rpic-help-args");
    for (const [name, what] of entry.args) {
      list.append(el("dt", "", name), el("dd", "", localized(what, lang)));
    }
    root.append(list);
  }
  if (entry.notes) root.append(el("pre", "cm-rpic-help-notes", entry.notes));
  if (entry.example) root.append(el("pre", "cm-rpic-help-example", entry.example));
  if (entry.url) {
    const link = el("a", "cm-rpic-help-link", `${MORE[lang]} ↗`);
    link.href = entry.url;
    link.target = "_blank";
    link.rel = "noreferrer";
    root.append(link);
  }
  return root;
}

/** O contexto de ajuda de um documento. */
export function helpContext(source: string): HelpContext {
  return { m4: detectM4(source), spice: detectSpice(source) };
}

/** A palavra em `pos` (com o `.` inicial de um cartão) e a entrada dela. */
export function helpAt(state: EditorState, pos: number): { from: number; to: number; entry: HelpEntry } | null {
  const line = state.doc.lineAt(pos);
  const text = line.text;
  let at = pos - line.from;
  if (text[at] === "." && /\w/.test(text[at + 1] ?? "")) at++; // sobre o ponto de `.tran`
  const isWord = (ch: string | undefined) => ch !== undefined && /\w/.test(ch);
  let from = at;
  let to = at;
  while (from > 0 && isWord(text[from - 1])) from--;
  while (to < text.length && isWord(text[to])) to++;
  if (from === to) return null;
  // `.tran` é um cartão só no começo da linha (ou depois da aspa do m4)
  if (text[from - 1] === "." && /^[\s`(]*$/.test(text.slice(0, from - 1))) from--;
  else if (text[from - 1] === ".") return null; // `V1.N`, `1.5`
  const before = text.slice(0, from);
  const inExpr =
    before.lastIndexOf("{") > before.lastIndexOf("}") || /^[\s`(]*\./.test(text) || /spice_cards\(/.test(before);
  const entry = helpFor(text.slice(from, to), { ...helpContext(state.doc.toString()), inExpr });
  return entry ? { from: line.from + from, to: line.from + to, entry } : null;
}

export function rpicHelp(): Extension {
  return hoverTooltip(
    (view, pos) => {
      const hit = helpAt(view.state, pos);
      if (!hit) return null;
      return { pos: hit.from, end: hit.to, above: true, create: () => ({ dom: helpDom(hit.entry) }) };
    },
    { hoverTime: 350 },
  );
}
