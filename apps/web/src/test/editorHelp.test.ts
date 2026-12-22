// A ajuda do editor (dica do mouse + autocompletar) contra as fontes dela:
// o `libspice.m4` e o `libspice.sub` do pacote dune-sim e o `libcct.m4`
// servido. Se um deles mudar, o catálogo acusa aqui.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { CompletionContext } from "@codemirror/autocomplete";
import { EditorState } from "@codemirror/state";
import { describe, expect, it } from "vitest";
import { rpicCompletions } from "@/components/editor/rpicCompletions";
import { helpAt, helpDom } from "@/components/editor/rpicHelp";
import { argsOf, insertionOf } from "@/components/editor/ReferencePanel";
import { ELEMENT_ENTRIES, HELP_ENTRIES, LIBSPICE_ENTRIES, SUBCKTS, helpFor, parseSubckts } from "@/lib/editorHelp";
import { examples } from "@/lib/examples";
import { LIBSPICE_M4 } from "@/lib/libspice";
import cmGenerated from "@/lib/cmHelp.generated.json";
import prelude from "virtual:dune-prelude";
// @ts-expect-error script .mjs sem tipos
import { cmVersionDir, extractCmHelp } from "../../scripts/cm-help.mjs";

const diac = examples.find((e) => e.id === "m4-sim-diac")!.source;
const tolerance = examples.find((e) => e.id === "sim-tolerance")!.source;
const M4 = { m4: true, spice: true };

/** A dica com o mouse sobre a 1ª ocorrência de `word` em `source`. */
function hover(source: string, word: string, offset = 1) {
  const state = EditorState.create({ doc: source });
  const at = source.indexOf(word);
  expect(at, word).toBeGreaterThanOrEqual(0);
  return helpAt(state, at + offset);
}

describe("catálogo", () => {
  it("toda macro pública do libspice.m4 tem entrada, e nenhuma a mais", () => {
    const defined = [...LIBSPICE_M4.matchAll(/^define\(`(spice_[a-z0-9]+)'/gm)].map((m) => m[1]).sort();
    expect(LIBSPICE_ENTRIES.map((e) => e.name).sort()).toEqual(defined);
    for (const e of LIBSPICE_ENTRIES) expect(e.signature.startsWith(e.name), e.name).toBe(true);
  });

  it("toda macro pública do prelúdio do dune tem entrada, e nenhuma a mais", () => {
    const defined = [...prelude.matchAll(/^define ([a-z][a-z0-9_]*) /gm)].map((m) => m[1]).sort();
    expect(defined).toContain("nmos3");
    expect(defined).toContain("npn_m");
    expect(ELEMENT_ENTRIES.map((e) => e.name).sort()).toEqual(defined);
    for (const e of ELEMENT_ENTRIES) expect(e.signature.includes(`${e.name}(`), e.name).toBe(true);
  });

  it("a lista da Referência mostra os argumentos depois do nome, com ou sem rótulo", () => {
    const pic = { m4: false, spice: true };
    expect(argsOf(helpFor("resistor", pic)!)).toBe('(P, N, value, "text")');
    expect(argsOf(helpFor("PULSE", pic)!)).toBe("(v1 v2 td tr tf pw per np)");
    expect(argsOf(helpFor(".tran", pic)!)).not.toContain("tran");
    expect(insertionOf(helpFor("subckt3", pic)!)).toBe("subckt3(");
  });

  it("um elemento da figura vale na figura em pic, não na fonte m4", () => {
    const pic = { m4: false, spice: true };
    expect(helpFor("nmos3", pic)?.kind).toBe("element");
    expect(helpFor("bvsource", pic)?.signature).toBe('B1: bvsource(P, N, value, "text")');
    expect(helpFor("resistor", M4)?.kind).toBe("cm");
    expect(helpFor("nmos3", M4)).toBeNull();
    expect(helpFor("resistor", { m4: false, spice: false })).toBeNull();
  });

  it("lê do libspice.sub os pinos, os parâmetros e o comentário", () => {
    expect(SUBCKTS.length).toBeGreaterThanOrEqual(31);
    const diacSub = SUBCKTS.find((s) => s.name === "sp_diac")!;
    expect(diacSub.pins).toEqual(["p1", "p2"]);
    expect(diacSub.params).toEqual([{ name: "vbo", value: "8" }]);
    expect(diacSub.text.length).toBeGreaterThan(20);
    for (const s of SUBCKTS) expect(s.text, s.name).not.toBe("");
    expect(parseSubckts("* A thing.\n.subckt x a b r=1k\n.ends\n")).toEqual([
      { name: "x", pins: ["a", "b"], params: [{ name: "r", value: "1k" }], text: "A thing." },
    ]);
  });

  it("os elementos do Circuit_macros são os do libcct.m4 servido", () => {
    const fresh = extractCmHelp(readFileSync(resolve(cmVersionDir(), "libcct.m4"), "utf8"));
    expect(cmGenerated).toEqual(fresh); // senão: node scripts/cm-help.mjs
    expect(fresh.resistor.signature).toBe("resistor(linespec, cycles, chars, cycle wid)");
  });

  it("não tem nome repetido dentro de uma família", () => {
    const seen = new Set<string>();
    for (const e of HELP_ENTRIES) {
      const key = `${e.kind}:${e.name}`;
      expect(seen.has(key), key).toBe(false);
      seen.add(key);
    }
  });
});

describe("helpFor", () => {
  it("só vale numa figura simulável ou num fonte m4", () => {
    expect(helpFor("spice_elem", { m4: false, spice: true })).toBeNull();
    expect(helpFor("resistor", { m4: false, spice: true })?.kind).toBe("element");
    expect(helpFor("PULSE", { m4: false, spice: false })).toBeNull();
    expect(helpFor("PULSE", { m4: false, spice: true })?.kind).toBe("wave");
  });

  it("cartões e formas de onda não distinguem maiúsculas; SIN/sin sim", () => {
    expect(helpFor(".TRAN", M4)?.name).toBe(".tran");
    expect(helpFor(".meas", M4)?.name).toBe(".measure");
    expect(helpFor("pwl", M4)?.name).toBe("PWL");
    expect(helpFor("SIN", M4)?.kind).toBe("wave");
    expect(helpFor("sin", M4)?.kind).toBe("function");
  });

  it("fora de uma expressão SPICE, log/exp são do pic; agauss vale sempre", () => {
    expect(helpFor("log", { ...M4, inExpr: false })).toBeNull();
    expect(helpFor("exp", { ...M4, inExpr: false })).toBeNull();
    expect(helpFor("agauss", { ...M4, inExpr: false })?.url).toContain("#random");
  });
});

describe("dica ao passar o mouse", () => {
  it("explica o que o exemplo do DIAC escreve", () => {
    expect(hover(diac, "spice_rev(")?.entry.name).toBe("spice_rev");
    expect(hover(diac, "spice_sub2(")?.entry.name).toBe("spice_sub2");
    expect(hover(diac, "PWL(")?.entry.name).toBe("PWL");
    expect(hover(diac, "sp_diac vbo")?.entry.kind).toBe("subckt");
    expect(hover(diac, "sbs(")?.entry.kind).toBe("cm");
    expect(hover(diac, "source(up_")?.entry.signature).toContain("source(linespec");
    expect(hover(diac, ".tran")?.entry.name).toBe(".tran");
    expect(hover(diac, ".tran", 0)?.entry.name).toBe(".tran");
    expect(hover(diac, ".measure tran top", 3)?.entry.name).toBe(".measure");
    expect(hover(diac, "spice_ground")?.entry.name).toBe("spice_ground");
  });

  it("não inventa ajuda: `V1.N`, um número, uma palavra qualquer", () => {
    expect(hover(diac, "V1.N", 3)).toBeNull(); // o `N`
    expect(hover(diac, "breakover")).toBeNull();
    expect(hover(diac, "10m 20", 0)).toBeNull();
  });

  it("num fonte pic com spice = 1: a função aleatória, o cartão e o resistor do prelúdio", () => {
    expect(hover(tolerance, "agauss(1k")?.entry.name).toBe("agauss");
    expect(hover(tolerance, ".tran")?.entry.name).toBe(".tran");
    expect(hover(tolerance, "resistor(")?.entry.kind).toBe("element");
  });

  it("num desenho comum não há dica", () => {
    expect(hover('.PS\nbox "PULSE"\nx = sin(1)\n.PE\n', "PULSE")).toBeNull();
    expect(hover('.PS\nbox "PULSE"\nx = sin(1)\n.PE\n', "sin")).toBeNull();
  });

  it("o DOM traz a assinatura, os argumentos e o exemplo, no idioma pedido", () => {
    const entry = hover(diac, "spice_sub2(")!.entry;
    const en = helpDom(entry, "en");
    expect(en.querySelector(".cm-rpic-help-sig")!.textContent).toBe("spice_sub2(name, subckt [param=value …], `element')");
    expect(en.querySelectorAll("dt")).toHaveLength(3);
    expect(en.querySelector(".cm-rpic-help-example")!.textContent).toContain("sp_xtal");
    expect(helpDom(entry, "pt").textContent).toContain("subcircuito");
    const link = helpDom(helpFor("agauss", M4)!, "en").querySelector("a")!;
    expect(link.href).toBe("https://milkway.github.io/dune/expressions/#random");
    const sbs = helpDom(hover(diac, "source(up_")!.entry, "en");
    expect(sbs.querySelector(".cm-rpic-help-notes")!.textContent).toContain("AC = AC source");
  });
});

describe("autocompletar", () => {
  const labels = (doc: string, typed: string) => {
    const text = doc.replace(".PE", `${typed}\n.PE`);
    const pos = text.indexOf(`${typed}\n.PE`) + typed.length;
    const res = rpicCompletions(new CompletionContext(EditorState.create({ doc: text }), pos, false));
    return (res?.options ?? []).map((o) => o.label);
  };

  it("num fonte m4 oferece as macros, os subcircuitos e os cartões", () => {
    const got = labels(diac, "spice_");
    for (const name of ["spice_elem", "spice_sub2", "sp_diac", "PULSE", ".tran", "agauss", "resistor"]) {
      expect(got, name).toContain(name);
    }
  });

  it("num pic com spice = 1 não oferece as macros do m4", () => {
    const got = labels(tolerance, "sp");
    expect(got).toContain("sp_motor");
    expect(got).toContain(".measure");
    expect(got).not.toContain("spice_elem");
  });

  it("num desenho comum nada muda", () => {
    const got = labels('.PS\nbox "a"\n.PE\n', "sp");
    expect(got).not.toContain("sp_motor");
    expect(got).toContain("box");
  });
});
