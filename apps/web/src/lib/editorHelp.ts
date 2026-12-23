// Ajuda do editor para o que uma figura simulável escreve além do pic: as
// macros do `libspice.m4` (dune), os subcircuitos do `libspice.sub`, as
// formas de onda e os cartões do SPICE, as funções de expressão, e os
// elementos do Circuit_macros. Serve à dica ao passar o mouse e ao
// autocompletar (`components/editor/rpicHelp.ts`, `rpicCompletions.ts`).
//
// De onde vem cada parte:
//  - subcircuitos: LIDOS do `libspice.sub` do pacote dune-sim (pinos,
//    parâmetros com os padrões e o comentário que o arquivo traz);
//  - Circuit_macros: `cmHelp.generated.json`, extraído dos comentários do
//    `libcct.m4` servido (`scripts/cm-help.mjs`), em inglês como o original;
//  - o resto é escrito aqui; `editorHelp.test.ts` confere que toda macro
//    pública do `libspice.m4` tem entrada (e nenhuma a mais).
import libspiceSub from "@strategicprojects/dune-sim/libspice.sub?raw";
import cmGenerated from "./cmHelp.generated.json";

export type HelpLocale = "en" | "pt";
type L = { en: string; pt: string };

export type HelpKind = "element" | "libspice" | "subckt" | "wave" | "card" | "function" | "cm";

export interface HelpEntry {
  name: string;
  kind: HelpKind;
  /** Como se escreve. */
  signature: string;
  /** O que é: bilíngue quando escrito aqui, texto do original quando lido. */
  text: L | string;
  /** Argumentos ou parâmetros, na ordem. */
  args?: [name: string, text: L | string][];
  example?: string;
  /** Texto do original, pré-formatado (notas do Circuit_macros). */
  notes?: string;
  url?: string;
}

/** Quais famílias valem para um documento. */
export interface HelpContext {
  /** Fonte m4 (Circuit_macros): macros do libspice e elementos do CM. */
  m4: boolean;
  /** Figura simulável (`spice = 1`): cartões, ondas, funções, subcircuitos. */
  spice: boolean;
  /** A palavra está numa expressão SPICE (entre chaves, ou num cartão)?
   *  Fora dela `log`, `exp`, `sin`… são as funções do PIC, que não são as
   *  mesmas (`log` do pic é base 10). Omitido = sim. */
  inExpr?: boolean;
}

/** As funções aleatórias: só existem no SPICE, valem em qualquer lugar. */
const RANDOM = new Set(["agauss", "gauss", "aunif", "unif", "limit"]);

export const EXPRESSIONS_URL = "https://milkway.github.io/dune/expressions/";

export function localized(text: L | string, locale: HelpLocale): string {
  return typeof text === "string" ? text : text[locale];
}

// ------------------------------------------------- elementos da figura (pic)
// As macros do prelúdio do dune (`spice.pic`): o que uma figura em pic
// marcada `spice = 1` escreve para pôr um elemento. `editorHelp.test.ts`
// confere que toda macro pública do prelúdio tem entrada (e nenhuma a mais).

const DISPLAY: [string, L] = [
  '"text"',
  {
    en: "optional: a text drawn in place of the value",
    pt: "opcional: um texto desenhado no lugar do valor",
  },
];
const TWO_POINTS: [string, L] = [
  "P, N",
  {
    en: "the two ends; P is the first node of the card",
    pt: "as duas pontas; P é o primeiro nó do cartão",
  },
];
const CENTRE: [string, L] = [
  "at",
  { en: "where the symbol's centre goes", pt: "onde fica o centro do símbolo" },
];
const MODEL: [string, L] = [
  "model",
  {
    en: "the name of a .model card, then its parameters",
    pt: "o nome de um cartão .model, depois os parâmetros",
  },
];

function two(
  name: string,
  card: string,
  value: L,
  en: string,
  pt: string,
  example: string,
): HelpEntry {
  return {
    name,
    kind: "element",
    signature: `${card}1: ${name}(P, N, value, "text")`,
    text: {
      en: `${en} The pins are ${card}1.P and ${card}1.N.`,
      pt: `${pt} Os pinos são ${card}1.P e ${card}1.N.`,
    },
    args: [TWO_POINTS, ["value", value], DISPLAY],
    example,
  };
}

function centred(
  name: string,
  card: string,
  pins: string,
  en: string,
  pt: string,
  example: string,
): HelpEntry {
  return {
    name,
    kind: "element",
    signature: `${card}1: ${name}(at, model, "text")`,
    text: {
      en: `${en} The pins are ${pins}, in the order of the card.`,
      pt: `${pt} Os pinos são ${pins}, na ordem do cartão.`,
    },
    args: [CENTRE, MODEL, DISPLAY],
    example,
  };
}

const VALUE: L = { en: "the value, as the card takes it", pt: "o valor, como o cartão o recebe" };
const SOURCE_VALUE: L = {
  en: "DC and AC values or a waveform: DC 5, AC 1, PULSE(…), SIN(…)",
  pt: "valores DC e AC ou uma forma de onda: DC 5, AC 1, PULSE(…), SIN(…)",
};

const ELEMENTS: HelpEntry[] = [
  two("resistor", "R", VALUE, "A resistor.", "Um resistor.", "R1: resistor(A, B, 10k)"),
  two("capacitor", "C", VALUE, "A capacitor.", "Um capacitor.", "C1: capacitor(A, B, 1u)"),
  two("inductor", "L", VALUE, "An inductor.", "Um indutor.", "L1: inductor(A, B, 10m)"),
  two(
    "diode",
    "D",
    { en: "the name of a .model card", pt: "o nome de um cartão .model" },
    "A diode: P is the anode.",
    "Um diodo: P é o anodo.",
    "D1: diode(A, B, DMOD)",
  ),
  two(
    "vsource",
    "V",
    SOURCE_VALUE,
    "A voltage source, the + toward P.",
    "Uma fonte de tensão, o + do lado de P.",
    "V1: vsource(A, (A.x,0), DC 5)",
  ),
  two(
    "acsource",
    "V",
    SOURCE_VALUE,
    "A voltage source drawn with a sine.",
    "Uma fonte de tensão desenhada com uma senoide.",
    "V1: acsource(A, (A.x,0), SIN(0 1 1k))",
  ),
  two(
    "battery",
    "V",
    SOURCE_VALUE,
    "A voltage source drawn as a battery, the long plate toward P.",
    "Uma fonte de tensão desenhada como bateria, a placa longa do lado de P.",
    "V1: battery(A, (A.x,0), DC 9)",
  ),
  two(
    "isource",
    "I",
    SOURCE_VALUE,
    "A current source: the current goes from P to N through it.",
    "Uma fonte de corrente: a corrente vai de P a N por dentro dela.",
    "I1: isource(A, (A.x,0), DC 1m)",
  ),
  {
    name: "vcvs",
    kind: "element",
    signature: "E1: vcvs(P, N, Cp, Cn, gain)",
    text: {
      en: "A voltage source controlled by a voltage. Cp and Cn are drawn as two small terminals with their signs: wire the controlling nodes to them.",
      pt: "Uma fonte de tensão controlada por tensão. Cp e Cn são desenhados como dois pequenos terminais com os sinais: ligue neles os nós de controle.",
    },
    args: [
      TWO_POINTS,
      [
        "Cp, Cn",
        { en: "where the controlling pair is drawn", pt: "onde o par de controle é desenhado" },
      ],
      ["gain", { en: "the gain", pt: "o ganho" }],
    ],
    example: "E1: vcvs(A, (A.x,0), (A.x-0.8,0.7), (A.x-0.8,0.3), 10)",
  },
  {
    name: "vccs",
    kind: "element",
    signature: "G1: vccs(P, N, Cp, Cn, gain)",
    text: {
      en: "A current source controlled by a voltage; the controlling pair as in vcvs.",
      pt: "Uma fonte de corrente controlada por tensão; o par de controle como em vcvs.",
    },
    args: [
      TWO_POINTS,
      [
        "Cp, Cn",
        { en: "where the controlling pair is drawn", pt: "onde o par de controle é desenhado" },
      ],
      ["gain", { en: "the transconductance", pt: "a transcondutância" }],
    ],
    example: "G1: vccs(A, (A.x,0), (A.x-0.8,0.7), (A.x-0.8,0.3), 1m)",
  },
  two(
    "cccs",
    "F",
    {
      en: "the controlling voltage source and the gain: V1 10",
      pt: "a fonte de tensão de controle e o ganho: V1 10",
    },
    "A current source controlled by the current through a voltage source.",
    "Uma fonte de corrente controlada pela corrente de uma fonte de tensão.",
    "F1: cccs(A, (A.x,0), V1 10)",
  ),
  two(
    "ccvs",
    "H",
    {
      en: "the controlling voltage source and the gain: V1 1k",
      pt: "a fonte de tensão de controle e o ganho: V1 1k",
    },
    "A voltage source controlled by the current through a voltage source.",
    "Uma fonte de tensão controlada pela corrente de uma fonte de tensão.",
    "H1: ccvs(A, (A.x,0), V1 1k)",
  ),
  two(
    "bvsource",
    "B",
    { en: "V=expression, as the card takes it", pt: "V=expressão, como o cartão a recebe" },
    "A behavioural voltage source: its voltage is an expression of node voltages and branch currents.",
    "Uma fonte de tensão comportamental: a tensão é uma expressão de tensões de nó e correntes de ramo.",
    "B1: bvsource(A, (A.x,0), V=v(In)*v(In))",
  ),
  two(
    "bisource",
    "B",
    { en: "I=expression, as the card takes it", pt: "I=expressão, como o cartão a recebe" },
    "A behavioural current source: its current is an expression of node voltages and branch currents.",
    "Uma fonte de corrente comportamental: a corrente é uma expressão de tensões de nó e correntes de ramo.",
    "B1: bisource(A, (A.x,0), I=1m*v(In))",
  ),
  {
    name: "coupling",
    kind: "element",
    signature: "K1: coupling(L1, L2, k)",
    text: {
      en: "The mutual inductance of two inductors drawn earlier: an arch between the coils. It has no pins.",
      pt: "A indutância mútua de dois indutores já desenhados: um arco entre as bobinas. Não tem pinos.",
    },
    args: [
      ["L1, L2", { en: "the names of the two inductors", pt: "os nomes dos dois indutores" }],
      ["k", { en: "the coupling coefficient", pt: "o coeficiente de acoplamento" }],
    ],
    example: "K1: coupling(L1, L2, 0.99)",
  },
  {
    name: "switch",
    kind: "element",
    signature: "S1: switch(P, N, model)",
    text: {
      en: "A switch controlled by a voltage. The controlling pair is S1.Cp and S1.Cn, two terminals at the left of the P to N direction.",
      pt: "Uma chave controlada por tensão. O par de controle é S1.Cp e S1.Cn, dois terminais à esquerda do sentido de P para N.",
    },
    args: [
      TWO_POINTS,
      ["model", { en: "the name of a .model card (sw)", pt: "o nome de um cartão .model (sw)" }],
    ],
    example: "S1: switch(A, B, SMOD)",
  },
  {
    name: "cswitch",
    kind: "element",
    signature: "W1: cswitch(P, N, Vctl model)",
    text: {
      en: "A switch controlled by the current through a voltage source.",
      pt: "Uma chave controlada pela corrente de uma fonte de tensão.",
    },
    args: [
      TWO_POINTS,
      [
        "Vctl model",
        {
          en: "the controlling voltage source and the name of a .model card (csw)",
          pt: "a fonte de tensão de controle e o nome de um cartão .model (csw)",
        },
      ],
    ],
    example: "W1: cswitch(A, B, V1 WMOD)",
  },
  centred(
    "npn",
    "Q",
    "Q1.C, Q1.B, Q1.E",
    "An NPN transistor: base at the left, collector up.",
    "Um transistor NPN: base à esquerda, coletor para cima.",
    "Q1: npn((2,1), QMOD)",
  ),
  centred(
    "pnp",
    "Q",
    "Q1.C, Q1.B, Q1.E",
    "A PNP transistor: base at the left, collector up.",
    "Um transistor PNP: base à esquerda, coletor para cima.",
    "Q1: pnp((2,1), QMOD)",
  ),
  centred(
    "npn_m",
    "Q",
    "Q1.C, Q1.B, Q1.E",
    "An NPN transistor mirrored: base at the right, text at the left. The second of a matched pair.",
    "Um transistor NPN espelhado: base à direita, texto à esquerda. O segundo de um par casado.",
    "Q2: npn_m((3,1), QMOD)",
  ),
  centred(
    "pnp_m",
    "Q",
    "Q1.C, Q1.B, Q1.E",
    "A PNP transistor mirrored: base at the right, text at the left.",
    "Um transistor PNP espelhado: base à direita, texto à esquerda.",
    "Q2: pnp_m((3,1), QMOD)",
  ),
  centred(
    "npn4",
    "Q",
    "Q1.C, Q1.B, Q1.E, Q1.S",
    "An NPN transistor with its substrate as a fourth pin.",
    "Um transistor NPN com o substrato como quarto pino.",
    "Q1: npn4((2,1), QMOD)",
  ),
  centred(
    "npn4_m",
    "Q",
    "Q1.C, Q1.B, Q1.E, Q1.S",
    "An NPN transistor with a substrate pin, mirrored: base at the right, substrate and text at the left.",
    "Um transistor NPN com pino de substrato, espelhado: base à direita, substrato e texto à esquerda.",
    "Q2: npn4_m((2,1), QMOD)",
  ),
  centred(
    "pnp4",
    "Q",
    "Q1.C, Q1.B, Q1.E, Q1.S",
    "A PNP transistor with its substrate as a fourth pin.",
    "Um transistor PNP com o substrato como quarto pino.",
    "Q1: pnp4((2,1), QMOD)",
  ),
  centred(
    "pnp4_m",
    "Q",
    "Q1.C, Q1.B, Q1.E, Q1.S",
    "A PNP transistor with a substrate pin, mirrored: base at the right, substrate and text at the left.",
    "Um transistor PNP com pino de substrato, espelhado: base à direita, substrato e texto à esquerda.",
    "Q2: pnp4_m((2,1), QMOD)",
  ),
  centred(
    "nmos",
    "M",
    "M1.D, M1.G, M1.S, M1.B",
    "An NMOS transistor: gate at the left, drain up. The body is drawn tied to the source.",
    "Um transistor NMOS: porta à esquerda, dreno para cima. O corpo é desenhado ligado à fonte.",
    "M1: nmos((2,1), NMOD W=4u L=1u)",
  ),
  centred(
    "pmos",
    "M",
    "M1.D, M1.G, M1.S, M1.B",
    "A PMOS transistor: gate at the left, source up. The body is drawn tied to the source.",
    "Um transistor PMOS: porta à esquerda, fonte para cima. O corpo é desenhado ligado à fonte.",
    "M1: pmos((2,2), PMOD W=8u L=1u)",
  ),
  centred(
    "nmos_m",
    "M",
    "M1.D, M1.G, M1.S, M1.B",
    "An NMOS transistor mirrored: gate at the right, text at the left. The second of a matched pair.",
    "Um transistor NMOS espelhado: porta à direita, texto à esquerda. O segundo de um par casado.",
    "M2: nmos_m((3,1), NMOD W=4u L=1u)",
  ),
  centred(
    "pmos_m",
    "M",
    "M1.D, M1.G, M1.S, M1.B",
    "A PMOS transistor mirrored: gate at the right, text at the left.",
    "Um transistor PMOS espelhado: porta à direita, texto à esquerda.",
    "M2: pmos_m((3,2), PMOD W=8u L=1u)",
  ),
  centred(
    "nmos4",
    "M",
    "M1.D, M1.G, M1.S, M1.B",
    "An NMOS transistor with the body as a pin of its own, at the right.",
    "Um transistor NMOS com o corpo como pino próprio, à direita.",
    "M1: nmos4((2,1), NMOD W=4u L=1u)",
  ),
  centred(
    "nmos4_m",
    "M",
    "M1.D, M1.G, M1.S, M1.B",
    "An NMOS transistor with the body as a pin of its own, mirrored: gate at the right, body at the left.",
    "Um transistor NMOS com o corpo como pino próprio, espelhado: porta à direita, corpo à esquerda.",
    "M2: nmos4_m((2,1), NMOD W=4u L=1u)",
  ),
  centred(
    "pmos4",
    "M",
    "M1.D, M1.G, M1.S, M1.B",
    "A PMOS transistor with the body as a pin of its own, at the right.",
    "Um transistor PMOS com o corpo como pino próprio, à direita.",
    "M1: pmos4((2,2), PMOD W=8u L=1u)",
  ),
  centred(
    "pmos4_m",
    "M",
    "M1.D, M1.G, M1.S, M1.B",
    "A PMOS transistor with the body as a pin of its own, mirrored: gate at the right, body at the left.",
    "Um transistor PMOS com o corpo como pino próprio, espelhado: porta à direita, corpo à esquerda.",
    "M2: pmos4_m((2,2), PMOD W=8u L=1u)",
  ),
  centred(
    "nmos3",
    "M",
    "M1.D, M1.G, M1.S",
    "An N-channel MOSFET of three nodes, with no body pin: the power device of a vdmos model.",
    "Um MOSFET de canal N de três nós, sem pino de corpo: o dispositivo de potência de um modelo vdmos.",
    "M1: nmos3((2,1), PWR)",
  ),
  centred(
    "nmos3_m",
    "M",
    "M1.D, M1.G, M1.S",
    "An N-channel MOSFET of three nodes, mirrored: gate at the right, text at the left.",
    "Um MOSFET de canal N de três nós, espelhado: porta à direita, texto à esquerda.",
    "M2: nmos3_m((2,1), PWR)",
  ),
  centred(
    "pmos3",
    "M",
    "M1.D, M1.G, M1.S",
    "A P-channel MOSFET of three nodes, with no body pin: the power device of a vdmos model.",
    "Um MOSFET de canal P de três nós, sem pino de corpo: o dispositivo de potência de um modelo vdmos.",
    "M1: pmos3((2,2), PWR)",
  ),
  centred(
    "pmos3_m",
    "M",
    "M1.D, M1.G, M1.S",
    "A P-channel MOSFET of three nodes, mirrored: gate at the right, text at the left.",
    "Um MOSFET de canal P de três nós, espelhado: porta à direita, texto à esquerda.",
    "M2: pmos3_m((2,2), PWR)",
  ),
  centred(
    "njfet",
    "J",
    "J1.D, J1.G, J1.S",
    "An N-channel JFET: gate at the left, drain up.",
    "Um JFET de canal N: porta à esquerda, dreno para cima.",
    "J1: njfet((2,1), JMOD)",
  ),
  centred(
    "njfet_m",
    "J",
    "J1.D, J1.G, J1.S",
    "An N-channel JFET mirrored: gate at the right, text at the left.",
    "Um JFET de canal N espelhado: porta à direita, texto à esquerda.",
    "J2: njfet_m((2,1), JMOD)",
  ),
  centred(
    "pjfet",
    "J",
    "J1.D, J1.G, J1.S",
    "A P-channel JFET: gate at the left, drain up.",
    "Um JFET de canal P: porta à esquerda, dreno para cima.",
    "J1: pjfet((2,1), JMOD)",
  ),
  centred(
    "pjfet_m",
    "J",
    "J1.D, J1.G, J1.S",
    "A P-channel JFET mirrored: gate at the right, text at the left.",
    "Um JFET de canal P espelhado: porta à direita, texto à esquerda.",
    "J2: pjfet_m((2,1), JMOD)",
  ),
  centred(
    "nmes",
    "Z",
    "Z1.D, Z1.G, Z1.S",
    "An N-channel MESFET: gate at the left, drain up.",
    "Um MESFET de canal N: porta à esquerda, dreno para cima.",
    "Z1: nmes((2,1), ZMOD)",
  ),
  centred(
    "pmes",
    "Z",
    "Z1.D, Z1.G, Z1.S",
    "A P-channel MESFET: gate at the left, drain up.",
    "Um MESFET de canal P: porta à esquerda, dreno para cima.",
    "Z1: pmes((2,1), ZMOD)",
  ),
  {
    name: "opamp",
    kind: "element",
    signature: 'X1: opamp(at, subckt, "text")',
    text: {
      en: "An operational amplifier as an instance of a subcircuit of three nodes. The pins are X1.Inp, X1.Inm and X1.Out, in the order of the .subckt line.",
      pt: "Um amplificador operacional como instância de um subcircuito de três nós. Os pinos são X1.Inp, X1.Inm e X1.Out, na ordem da linha .subckt.",
    },
    args: [
      CENTRE,
      [
        "subckt",
        { en: "the name of a .subckt with three nodes", pt: "o nome de um .subckt de três nós" },
      ],
      DISPLAY,
    ],
    example: "X1: opamp((2,1), OPAMP)",
  },
  {
    name: "subckt1",
    kind: "element",
    signature: 'X1: subckt1(P1, name, "text")',
    text: {
      en: "An instance of a subcircuit of one node (a load, a termination): a box at the right of its point.",
      pt: "Uma instância de um subcircuito de um nó (uma carga, uma terminação): uma caixa à direita do ponto.",
    },
    args: [
      ["P1", { en: "where the pin is", pt: "onde fica o pino" }],
      [
        "name",
        {
          en: "the name of the .subckt, then its parameters",
          pt: "o nome do .subckt, depois os parâmetros",
        },
      ],
      DISPLAY,
    ],
    example: "X1: subckt1(A, LOAD)",
  },
  ...[2, 3, 4, 5, 6, 7].map((n): HelpEntry => {
    const pins = Array.from({ length: n }, (_, i) => `P${i + 1}`).join(", ");
    return {
      name: `subckt${n}`,
      kind: "element",
      signature: `X1: subckt${n}(${pins}, name, "text")`,
      text: {
        en: `An instance of a subcircuit of ${n} nodes: the box spanned by the points, each pin with its number. The pins are X1.P1 … X1.P${n}, in the order of the .subckt line.`,
        pt: `Uma instância de um subcircuito de ${n} nós: a caixa que os pontos abrangem, cada pino com seu número. Os pinos são X1.P1 … X1.P${n}, na ordem da linha .subckt.`,
      },
      args: [
        [
          pins,
          {
            en: "where the pins are, on the outline of the box",
            pt: "onde ficam os pinos, no contorno da caixa",
          },
        ],
        [
          "name",
          {
            en: "the name of the .subckt, then its parameters",
            pt: "o nome do .subckt, depois os parâmetros",
          },
        ],
        DISPLAY,
      ],
    };
  }),
  {
    name: "tline",
    kind: "element",
    signature: "T1: tline(P1, P2, value)",
    text: {
      en: "A lossless transmission line from P1 to P2. The return of each port leaves the shell near its end: the pins are T1.P1, T1.N1, T1.P2 and T1.N2.",
      pt: "Uma linha de transmissão sem perdas de P1 a P2. O retorno de cada porta sai da blindagem perto da sua ponta: os pinos são T1.P1, T1.N1, T1.P2 e T1.N2.",
    },
    args: [
      ["P1, P2", { en: "the two ends of the signal conductor", pt: "as duas pontas do condutor de sinal" }],
      ["value", { en: "Z0=50 TD=1n", pt: "Z0=50 TD=1n" }],
    ],
    example: "T1: tline(A, B, Z0=50 TD=1n)",
  },
  {
    name: "ltraline",
    kind: "element",
    signature: "O1: ltraline(P1, P2, model)",
    text: {
      en: "A lossy transmission line from P1 to P2 (an O card; named Y1, a Y card). The pins are as in tline.",
      pt: "Uma linha de transmissão com perdas de P1 a P2 (cartão O; com o nome Y1, cartão Y). Os pinos são os de tline.",
    },
    args: [
      ["P1, P2", { en: "the two ends of the signal conductor", pt: "as duas pontas do condutor de sinal" }],
      [
        "model",
        {
          en: "the name of a .model card (ltra, txl)",
          pt: "o nome de um cartão .model (ltra, txl)",
        },
      ],
    ],
    example: "O1: ltraline(A, B, LMOD)",
  },
  {
    name: "urc",
    kind: "element",
    signature: "U1: urc(P1, P2, model)",
    text: {
      en: "A uniform distributed RC line from P1 to P2. The pins are U1.P1, U1.P2 and U1.N1, the node its capacitance goes to.",
      pt: "Uma linha RC distribuída uniforme de P1 a P2. Os pinos são U1.P1, U1.P2 e U1.N1, o nó a que vai a capacitância.",
    },
    args: [
      ["P1, P2", { en: "the two ends of the resistive strip", pt: "as duas pontas da tira resistiva" }],
      [
        "model",
        {
          en: "the name of a .model card (urc) and the length, L=1m",
          pt: "o nome de um cartão .model (urc) e o comprimento, L=1m",
        },
      ],
    ],
    example: "U1: urc(A, B, UMOD L=1m)",
  },
  {
    name: "cpline",
    kind: "element",
    signature: "P1: cpline(P1, P2, model, n)",
    text: {
      en: "Coupled lines over a common reference. The first conductor runs from P1 to P2, the others beside it; the dashed line is the reference. The pins are P1.I1 … In, P1.Ri, P1.O1 … On and P1.Ro.",
      pt: "Linhas acopladas sobre uma referência comum. O primeiro condutor vai de P1 a P2, os outros ao lado; a linha tracejada é a referência. Os pinos são P1.I1 … In, P1.Ri, P1.O1 … On e P1.Ro.",
    },
    args: [
      ["P1, P2", { en: "the two ends of the first conductor", pt: "as duas pontas do primeiro condutor" }],
      ["model", { en: "the name of a .model card (cpl)", pt: "o nome de um cartão .model (cpl)" }],
      ["n", { en: "how many conductors, 1 to 4 (2 when left out)", pt: "quantos condutores, de 1 a 4 (2 se omitido)" }],
    ],
    example: "P1: cpline(A, B, PMOD, 2)",
  },
  {
    name: "ground",
    kind: "element",
    signature: "ground(at)",
    text: {
      en: "The ground symbol: what is wired to its point is node 0.",
      pt: "O símbolo de terra: o que se liga ao ponto dele é o nó 0.",
    },
    args: [["at", { en: "the point that becomes node 0", pt: "o ponto que vira o nó 0" }]],
    example: "ground((1,0))",
  },
];

// ---------------------------------------------------------------- libspice.m4

const ELEMENT_ARG: L = {
  en: "the Circuit_macros element with its labels, quoted: `resistor(right_ elen_); llabel(,R_1,)'",
  pt: "o elemento do Circuit_macros com os rótulos, entre aspas: `resistor(right_ elen_); llabel(,R_1,)'",
};
const NAME_ARG = (letters: string): L => ({
  en: `the SPICE name; its first letter says what it is (${letters})`,
  pt: `o nome SPICE; a primeira letra diz o que é (${letters})`,
});

const LIBSPICE: HelpEntry[] = [
  {
    name: "spice_elem",
    kind: "libspice",
    signature: "spice_elem(name, value, `element')",
    text: {
      en: "A two-terminal element of the circuit. Its + node (P) is where the stroke starts, N where it ends; the drawing goes on from the far terminal.",
      pt: "Um elemento de dois terminais do circuito. O nó + (P) fica onde o traço começa e N onde termina; o desenho continua do terminal final.",
    },
    args: [
      ["name", NAME_ARG("R, C, L, V, I, D, F, H…")],
      [
        "value",
        {
          en: "the value as the SPICE card takes it: 1k, DC 10, PULSE(0 5 0 1u 1u 1m 2m), a model name, {agauss(1k,50,3)}",
          pt: "o valor como o cartão SPICE o recebe: 1k, DC 10, PULSE(0 5 0 1u 1u 1m 2m), o nome de um modelo, {agauss(1k,50,3)}",
        },
      ],
      ["element", ELEMENT_ARG],
    ],
    example: "spice_elem(R1, 1k, `resistor(right_ elen_); llabel(,R_1,)')",
  },
  {
    name: "spice_rev",
    kind: "libspice",
    signature: "spice_rev(name, value, `element')",
    text: {
      en: "As spice_elem, with the + node (P) at the far terminal. For a source drawn upwards, whose + is where the stroke ends.",
      pt: "Como spice_elem, com o nó + (P) no terminal final. Para uma fonte desenhada para cima, cujo + fica onde o traço termina.",
    },
    args: [
      ["name", NAME_ARG("V, I…")],
      [
        "value",
        {
          en: "DC 10, AC 1, or a waveform: PULSE(…), SIN(…), EXP(…), PWL(…), SFFM(…)",
          pt: "DC 10, AC 1, ou uma forma de onda: PULSE(…), SIN(…), EXP(…), PWL(…), SFFM(…)",
        },
      ],
      ["element", ELEMENT_ARG],
    ],
    example: "spice_rev(V1, DC 10, `source(up_ elen_); llabel(-,v_s,+)')",
  },
  {
    name: "spice_ctl",
    kind: "libspice",
    signature: "spice_ctl(name, value, `element', C+, C-)",
    text: {
      en: "A two-terminal element controlled by a voltage: a source E or G, or a switch S (its value is the model). A source controlled by a current (F, H, W) takes spice_elem, its value naming the V element.",
      pt: "Um elemento de dois terminais controlado por tensão: fonte E ou G, ou chave S (o valor é o modelo). Fonte controlada por corrente (F, H, W) usa spice_elem, com o nome do elemento V no valor.",
    },
    args: [
      ["name", NAME_ARG("E, G, S")],
      ["value", { en: "the gain, or the switch model", pt: "o ganho, ou o modelo da chave" }],
      ["element", ELEMENT_ARG],
      [
        "C+, C-",
        {
          en: "positions of the figure: the + and - of the controlling voltage",
          pt: "posições da figura: o + e o - da tensão de controle",
        },
      ],
    ],
    example: "spice_ctl(E1, 10, `consource(up_ elen_)', Cp, Cn)",
  },
  {
    name: "spice_xfmr",
    kind: "libspice",
    signature: "spice_xfmr(L1, value1, L2, value2, K1, k, `element')",
    text: {
      en: "Two coupled windings: two inductors and their coupling. The primary runs from L1.P to L1.N, the secondary from L2.P to L2.N. It ends at the block, as the transistors do.",
      pt: "Dois enrolamentos acoplados: dois indutores e o acoplamento. O primário vai de L1.P a L1.N, o secundário de L2.P a L2.N. Termina no bloco, como os transistores.",
    },
    args: [
      ["L1, value1", { en: "the primary and its inductance", pt: "o primário e sua indutância" }],
      ["L2, value2", { en: "the secondary and its inductance", pt: "o secundário e sua indutância" }],
      ["K1, k", { en: "the coupling and its coefficient (0 to 1)", pt: "o acoplamento e seu coeficiente (0 a 1)" }],
      ["element", ELEMENT_ARG],
    ],
    example: "spice_xfmr(L1, 10m, L2, 40m, K1, 0.99, `transformer(down_ elen_)')",
  },
  {
    name: "spice_bjt",
    kind: "libspice",
    signature: "spice_bjt(name, model, `element')",
    text: {
      en: "A bipolar transistor (bi_tr and its kin). The terminals are name.C, name.B, name.E; it is placed like the element itself (with .B at …).",
      pt: "Um transistor bipolar (bi_tr e parentes). Os terminais são name.C, name.B, name.E; é posicionado como o próprio elemento (with .B at …).",
    },
    args: [
      ["name", NAME_ARG("Q")],
      ["model", { en: "the name of a .model card (npn or pnp)", pt: "o nome de um cartão .model (npn ou pnp)" }],
      ["element", ELEMENT_ARG],
    ],
    example: "spice_bjt(Q1, qn, `bi_tr(up_)') with .B at Rb.N",
  },
  {
    name: "spice_mos",
    kind: "libspice",
    signature: "spice_mos(name, model, `element')",
    text: {
      en: "A MOSFET (e_fet, d_fet, mosfet) with the bulk tied to the source. Terminals name.D, name.G, name.S.",
      pt: "Um MOSFET (e_fet, d_fet, mosfet) com o substrato ligado à fonte. Terminais name.D, name.G, name.S.",
    },
    args: [
      ["name", NAME_ARG("M")],
      ["model", { en: "the name of a .model card (nmos or pmos)", pt: "o nome de um cartão .model (nmos ou pmos)" }],
      ["element", ELEMENT_ARG],
    ],
    example: "spice_mos(M1, nm, `e_fet(up_)')",
  },
  {
    name: "spice_mos4",
    kind: "libspice",
    signature: "spice_mos4(name, model, `element')",
    text: {
      en: "A MOSFET with its own bulk terminal: D G S B. The element must draw one (B).",
      pt: "Um MOSFET com terminal de substrato próprio: D G S B. O elemento precisa desenhá-lo (B).",
    },
  },
  {
    name: "spice_jfet",
    kind: "libspice",
    signature: "spice_jfet(name, model, `element')",
    text: {
      en: "A JFET (j_fet). Terminals name.D, name.G, name.S.",
      pt: "Um JFET (j_fet). Terminais name.D, name.G, name.S.",
    },
    example: "spice_jfet(J1, jn, `j_fet(up_)')",
  },
  {
    name: "spice_opamp",
    kind: "libspice",
    signature: "spice_opamp(name, subckt, `element', R)",
    text: {
      en: "An operational amplifier (opamp): a subcircuit with the nodes in the order +, -, out. Give R as the fourth argument when the element is drawn with its R option, which swaps the inputs.",
      pt: "Um amplificador operacional (opamp): um subcircuito com os nós na ordem +, -, saída. Passe R como quarto argumento quando o elemento é desenhado com a opção R, que troca as entradas.",
    },
    args: [
      ["name", NAME_ARG("X")],
      ["subckt", { en: "the name of a .subckt with three nodes", pt: "o nome de um .subckt de três nós" }],
      ["element", ELEMENT_ARG],
    ],
    example: "spice_opamp(X1, ideal, `opamp')",
  },
  {
    name: "spice_sub",
    kind: "libspice",
    signature: "spice_sub(name, subckt [param=value …], `element', t1, …, tN)",
    text: {
      en: "A subcircuit with any block element as its drawing. The nodes are name.P1, name.P2…, on the terminals the element names, in the order of the .subckt line (up to sixteen). It ends at the block.",
      pt: "Um subcircuito com qualquer elemento em bloco como desenho. Os nós são name.P1, name.P2…, nos terminais que o elemento nomeia, na ordem da linha .subckt (até dezesseis). Termina no bloco.",
    },
    args: [
      ["name", NAME_ARG("X")],
      [
        "subckt",
        {
          en: "the subcircuit and its parameters: sp_scr, sp_pot r=10k k=0.3. Those of dune start with sp_ and need the card .include libspice.sub",
          pt: "o subcircuito e seus parâmetros: sp_scr, sp_pot r=10k k=0.3. Os do dune começam com sp_ e pedem o cartão .include libspice.sub",
        },
      ],
      ["element", ELEMENT_ARG],
      [
        "t1 … tN",
        {
          en: "the element's terminal labels, one per node of the subcircuit",
          pt: "os rótulos dos terminais do elemento, um por nó do subcircuito",
        },
      ],
    ],
    example: "spice_sub(X1, sp_scr, `thyristor(up_ elen)', A, K, G)",
  },
  {
    name: "spice_sub2",
    kind: "libspice",
    signature: "spice_sub2(name, subckt [param=value …], `element')",
    text: {
      en: "A subcircuit drawn by a two-terminal element (xtal, pvcell, memristor, sbs). The first node is where the stroke starts; the drawing goes on from the far terminal, as with spice_elem.",
      pt: "Um subcircuito desenhado por um elemento de dois terminais (xtal, pvcell, memristor, sbs). O primeiro nó fica onde o traço começa; o desenho continua do terminal final, como em spice_elem.",
    },
    args: [
      ["name", NAME_ARG("X")],
      [
        "subckt",
        {
          en: "the subcircuit and its parameters: sp_diac vbo=8",
          pt: "o subcircuito e seus parâmetros: sp_diac vbo=8",
        },
      ],
      ["element", ELEMENT_ARG],
    ],
    example: "spice_sub2(X1, sp_xtal, `xtal(right_ elen)')",
  },
  {
    name: "spice_subt",
    kind: "libspice",
    signature: "spice_subt(name, subckt, `element', t1, …, tN)",
    text: {
      en: "A subcircuit drawn by a two-terminal element that has more terminals inside its block: scr, scs, thyristor_t. Give T as the label of that block. It is placed from its first terminal to its second; the others are P3 and on.",
      pt: "Um subcircuito desenhado por um elemento de dois terminais que tem mais terminais dentro do bloco: scr, scs, thyristor_t. Dê T como rótulo desse bloco. É posicionado do primeiro terminal ao segundo; os demais são P3 em diante.",
    },
    example: "spice_subt(X1, sp_scr, `scr(down_ elen,,T)', A, K, G)",
  },
  {
    name: "spice_tline",
    kind: "libspice",
    signature: "spice_tline(name, value, `element', return1, return2)",
    text: {
      en: "A transmission line drawn by a two-terminal element (tline, delay). The stroke is the signal conductor, from port 1 to port 2.",
      pt: "Uma linha de transmissão desenhada por um elemento de dois terminais (tline, delay). O traço é o condutor de sinal, da porta 1 à porta 2.",
    },
    args: [
      ["name", NAME_ARG("T, or O with a model")],
      ["value", { en: "Z0=50 TD=1n, or the model of an O line", pt: "Z0=50 TD=1n, ou o modelo de uma linha O" }],
      ["element", ELEMENT_ARG],
      [
        "return1, return2",
        {
          en: "positions of the figure: the return of each port",
          pt: "posições da figura: o retorno de cada porta",
        },
      ],
    ],
    example: "spice_tline(T1, Z0=50 TD=1n, `tline(right_ elen)', Gin, Gout)",
  },
  {
    name: "spice_map",
    kind: "libspice",
    signature: "spice_map(name, value, `element', pin=terminal, …)",
    text: {
      en: "Any element drawn as a block, with each pin of the card on a terminal the element names. The pins are those of the card: P N for R C L V I D, D G S B for M, C B E for Q, D G S for J.",
      pt: "Qualquer elemento desenhado em bloco, com cada pino do cartão num terminal que o elemento nomeia. Os pinos são os do cartão: P N para R C L V I D, D G S B para M, C B E para Q, D G S para J.",
    },
    example: "spice_map(L1, 10m, `relaycoil', P=V1, N=V2)",
  },
  {
    name: "spice_none",
    kind: "libspice",
    signature: "spice_none(`element')",
    text: {
      en: "An element that is drawing only (an antenna, a heat sink): nothing of it is a wire or a node. Without this its lines would be wires and short what they touch.",
      pt: "Um elemento que é só desenho (uma antena, um dissipador): nada dele é fio ou nó. Sem isso as linhas dele seriam fios e curto-circuitariam o que tocam.",
    },
    example: "spice_none(`antenna') with .T.T at Here",
  },
  {
    name: "spice_ground",
    kind: "libspice",
    signature: "spice_ground",
    text: {
      en: "Node 0, with the ground symbol, at the current position. Every circuit needs one.",
      pt: "O nó 0, com o símbolo de terra, na posição atual. Todo circuito precisa de um.",
    },
  },
  {
    name: "spice_cards",
    kind: "libspice",
    signature: "spice_cards(`cards')",
    text: {
      en: "SPICE cards (.model, .tran, .measure, .include…), one a line, quoted. They are left out when the same figure is drawn for LaTeX.",
      pt: "Cartões SPICE (.model, .tran, .measure, .include…), um por linha, entre aspas. Ficam de fora quando a mesma figura é desenhada para LaTeX.",
    },
    example: "spice_cards(`.model qn npn(bf=100)\n.tran 10u 5m')",
  },
];

// ------------------------------------------------------------- libspice.sub

export interface SubcktInfo {
  name: string;
  pins: string[];
  params: { name: string; value: string }[];
  text: string;
}

/** As linhas `.subckt` de um arquivo, com o comentário `*` logo acima. */
export function parseSubckts(text: string): SubcktInfo[] {
  const lines = text.split("\n");
  const out: SubcktInfo[] = [];
  lines.forEach((line, i) => {
    const m = /^\.subckt\s+(\S+)\s*(.*)$/i.exec(line);
    if (!m) return;
    const words = m[2].trim().split(/\s+/).filter(Boolean);
    const pins = words.filter((w) => !w.includes("="));
    const params = words
      .filter((w) => w.includes("="))
      .map((w) => ({ name: w.slice(0, w.indexOf("=")), value: w.slice(w.indexOf("=") + 1) }));
    const comment: string[] = [];
    for (let j = i - 1; j >= 0 && lines[j].startsWith("*"); j--) comment.unshift(lines[j].replace(/^\*\s?/, ""));
    out.push({ name: m[1], pins, params, text: comment.join(" ").replace(/\s+/g, " ").trim() });
  });
  return out;
}

export const SUBCKTS: SubcktInfo[] = parseSubckts(libspiceSub);

const SUBCKT_ENTRIES: HelpEntry[] = SUBCKTS.map((s) => ({
  name: s.name,
  kind: "subckt",
  signature: [s.name, ...s.params.map((p) => `${p.name}=${p.value}`)].join(" "),
  text: s.text,
  args: [
    [
      s.pins.join(" "),
      { en: "the nodes, in this order", pt: "os nós, nesta ordem" },
    ],
    ...s.params.map((p): [string, L] => [
      p.name,
      { en: `parameter, ${p.value} when not written`, pt: `parâmetro, ${p.value} quando não escrito` },
    ]),
  ],
}));

// ------------------------------------------------------------ formas de onda

const WAVES: HelpEntry[] = [
  {
    name: "PULSE",
    kind: "wave",
    signature: "PULSE(v1 v2 td tr tf pw per np)",
    text: {
      en: "A pulse train: from v1 to v2 and back. Only v1 and v2 are required.",
      pt: "Um trem de pulsos: de v1 a v2 e de volta. Só v1 e v2 são obrigatórios.",
    },
    args: [
      ["v1, v2", { en: "initial and pulsed value", pt: "valor inicial e valor do pulso" }],
      ["td", { en: "delay before the first edge", pt: "atraso antes da primeira borda" }],
      ["tr, tf", { en: "rise and fall time", pt: "tempo de subida e de descida" }],
      ["pw", { en: "width at v2", pt: "largura em v2" }],
      ["per", { en: "period", pt: "período" }],
      ["np", { en: "number of pulses; left out, they never stop", pt: "número de pulsos; omitido, não param" }],
    ],
    example: "PULSE(0 5 1m 1u 1u 2m 4m)",
  },
  {
    name: "SIN",
    kind: "wave",
    signature: "SIN(vo va freq td theta phase)",
    text: {
      en: "A sine: vo + va·sin(2π·freq·(t − td) + phase), damped by exp(−(t − td)·theta).",
      pt: "Uma senoide: vo + va·sin(2π·freq·(t − td) + phase), amortecida por exp(−(t − td)·theta).",
    },
    args: [
      ["vo, va", { en: "offset and amplitude", pt: "deslocamento e amplitude" }],
      ["freq", { en: "frequency, Hz", pt: "frequência, Hz" }],
      ["td", { en: "delay", pt: "atraso" }],
      ["theta", { en: "damping, 1/s", pt: "amortecimento, 1/s" }],
      ["phase", { en: "phase, degrees", pt: "fase, graus" }],
    ],
    example: "SIN(0 1 1k)",
  },
  {
    name: "EXP",
    kind: "wave",
    signature: "EXP(v1 v2 td1 tau1 td2 tau2)",
    text: {
      en: "An exponential pulse: rises from v1 towards v2 from td1 with time constant tau1, falls back from td2 with tau2.",
      pt: "Um pulso exponencial: sobe de v1 rumo a v2 a partir de td1 com constante de tempo tau1, e volta a partir de td2 com tau2.",
    },
    example: "EXP(0 5 1m 0.2m 3m 0.5m)",
  },
  {
    name: "PWL",
    kind: "wave",
    signature: "PWL(t1 v1 t2 v2 …)",
    text: {
      en: "Straight lines through the points (time, value). Before the first point the value is v1; after the last it holds.",
      pt: "Segmentos de reta pelos pontos (tempo, valor). Antes do primeiro ponto o valor é v1; depois do último, mantém-se.",
    },
    example: "PWL(0 0 10m 20 20m 0 30m -20)",
  },
  {
    name: "SFFM",
    kind: "wave",
    signature: "SFFM(vo va fc mdi fs phasec phases)",
    text: {
      en: "A frequency-modulated sine: carrier fc, modulation index mdi, signal frequency fs.",
      pt: "Uma senoide modulada em frequência: portadora fc, índice de modulação mdi, frequência do sinal fs.",
    },
    example: "SFFM(0 1 10k 5 1k)",
  },
  {
    name: "DC",
    kind: "wave",
    signature: "DC value",
    text: {
      en: "The constant value of a source: what the operating point and a .dc sweep use.",
      pt: "O valor constante de uma fonte: o que o ponto de operação e a varredura .dc usam.",
    },
    example: "DC 10",
  },
  {
    name: "AC",
    kind: "wave",
    signature: "AC magnitude [phase]",
    text: {
      en: "The small-signal magnitude (and phase, degrees) of a source: what an .ac analysis uses.",
      pt: "A magnitude de pequenos sinais (e a fase, em graus) de uma fonte: o que a análise .ac usa.",
    },
    example: "DC 0 AC 1",
  },
];

// ------------------------------------------------------------------- cartões

const CARDS: HelpEntry[] = [
  {
    name: ".tran",
    kind: "card",
    signature: ".tran tstep tstop [tstart] [uic]",
    text: {
      en: "Transient analysis: the circuit in time, from 0 to tstop. tstep is the printing step; results before tstart are not kept; uic starts from the .ic values instead of the operating point.",
      pt: "Análise transiente: o circuito no tempo, de 0 a tstop. tstep é o passo de saída; resultados antes de tstart não são guardados; uic parte dos valores de .ic em vez do ponto de operação.",
    },
    example: ".tran 10u 5m",
  },
  {
    name: ".ac",
    kind: "card",
    signature: ".ac dec|oct|lin n fstart fstop",
    text: {
      en: "Small-signal frequency sweep (a Bode plot). n points per decade or octave, or n points in all with lin. A source needs an AC magnitude.",
      pt: "Varredura em frequência de pequenos sinais (diagrama de Bode). n pontos por década ou oitava, ou n pontos no total com lin. Uma fonte precisa de magnitude AC.",
    },
    example: ".ac dec 10 1 100k",
  },
  {
    name: ".dc",
    kind: "card",
    signature: ".dc source start stop step",
    text: {
      en: "Sweeps the DC value of a source and solves the operating point at each step.",
      pt: "Varre o valor DC de uma fonte e resolve o ponto de operação a cada passo.",
    },
    example: ".dc V1 0 5 0.1",
  },
  {
    name: ".op",
    kind: "card",
    signature: ".op",
    text: { en: "The DC operating point.", pt: "O ponto de operação DC." },
  },
  {
    name: ".tf",
    kind: "card",
    signature: ".tf output source",
    text: {
      en: "The DC small-signal transfer function from a source to an output, with the input and output resistances.",
      pt: "A função de transferência DC de pequenos sinais de uma fonte até uma saída, com as resistências de entrada e de saída.",
    },
    example: ".tf v(Out) V1",
  },
  {
    name: ".noise",
    kind: "card",
    signature: ".noise v(output) source dec|oct|lin n fstart fstop",
    text: {
      en: "Noise analysis: the noise at an output, referred to a source, over frequency.",
      pt: "Análise de ruído: o ruído numa saída, referido a uma fonte, ao longo da frequência.",
    },
    example: ".noise v(Out) V1 dec 10 1 100k",
  },
  {
    name: ".measure",
    kind: "card",
    signature: ".measure tran|ac|dc name …",
    text: {
      en: "A number taken from a run: MAX, MIN, AVG, RMS, PP, INTEG of a vector, a value by FIND … AT= or WHEN, or the time from TRIG to TARG. Shown under Measurements.",
      pt: "Um número tirado de uma simulação: MAX, MIN, AVG, RMS, PP, INTEG de um vetor, um valor por FIND … AT= ou WHEN, ou o tempo de TRIG a TARG. Aparece em Measurements.",
    },
    example: ".measure tran trise TRIG v(Out) VAL=0.5 RISE=1 TARG v(Out) VAL=4.5 RISE=1",
  },
  {
    name: ".four",
    kind: "card",
    signature: ".four freq vector …",
    text: {
      en: "Fourier analysis of the last period of a transient run: the harmonics of freq and the total harmonic distortion.",
      pt: "Análise de Fourier do último período de um transiente: as harmônicas de freq e a distorção harmônica total.",
    },
    example: ".four 60 v(Vout)",
  },
  {
    name: ".save",
    kind: "card",
    signature: ".save vector …",
    text: {
      en: "The vectors the plot opens with. Without it the plot opens with the top-level vectors.",
      pt: "Os vetores com que o gráfico abre. Sem ele o gráfico abre com os vetores do nível de cima.",
    },
    example: ".save v(Out) i(V1)",
  },
  {
    name: ".ic",
    kind: "card",
    signature: ".ic v(node)=value …",
    text: {
      en: "Initial conditions for a transient: node voltages at t = 0.",
      pt: "Condições iniciais de um transiente: tensões dos nós em t = 0.",
    },
    example: ".ic v(Out)=0",
  },
  {
    name: ".nodeset",
    kind: "card",
    signature: ".nodeset v(node)=value …",
    text: {
      en: "A first guess for the operating point, for a circuit with more than one (a latch, an oscillator).",
      pt: "Um palpite inicial para o ponto de operação, para um circuito com mais de um (um latch, um oscilador).",
    },
    example: ".nodeset v(Out)=5",
  },
  {
    name: ".options",
    kind: "card",
    signature: ".options name=value …",
    text: {
      en: "Simulator options: tolerances (reltol, abstol), temperature, and seed=N, which draws the random functions.",
      pt: "Opções do simulador: tolerâncias (reltol, abstol), temperatura, e seed=N, que sorteia as funções aleatórias.",
    },
    example: ".options seed=7",
    url: EXPRESSIONS_URL + "#seed",
  },
  {
    name: ".param",
    kind: "card",
    signature: ".param name=expression …",
    text: {
      en: "A named value, used between braces: {name}.",
      pt: "Um valor com nome, usado entre chaves: {name}.",
    },
    example: ".param vdd=5 rtop={10k*(1-ratio)}",
    url: EXPRESSIONS_URL,
  },
  {
    name: ".func",
    kind: "card",
    signature: ".func name(args) {expression}",
    text: { en: "A function of your own for expressions.", pt: "Uma função sua para as expressões." },
    example: ".func par(a,b) {a*b/(a+b)}",
    url: EXPRESSIONS_URL,
  },
  {
    name: ".include",
    kind: "card",
    signature: ".include file",
    text: {
      en: "Reads cards from a file. libspice.sub is dune's own: the sp_ subcircuits.",
      pt: "Lê cartões de um arquivo. libspice.sub é o do dune: os subcircuitos sp_.",
    },
    example: ".include libspice.sub",
  },
  {
    name: ".model",
    kind: "card",
    signature: ".model name type(param=value …)",
    text: {
      en: "The parameters of a device: d, npn, pnp, nmos, pmos, njf, pjf, sw, csw…",
      pt: "Os parâmetros de um dispositivo: d, npn, pnp, nmos, pmos, njf, pjf, sw, csw…",
    },
    example: ".model qn npn(bf=100)",
  },
  {
    name: ".temp",
    kind: "card",
    signature: ".temp celsius",
    text: { en: "The temperature of the circuit.", pt: "A temperatura do circuito." },
    example: ".temp 50",
  },
];

// ------------------------------------------------------------------- funções

const fn = (name: string, signature: string, en: string, pt: string, anchor = "functions"): HelpEntry => ({
  name,
  kind: "function",
  signature,
  text: { en, pt },
  url: `${EXPRESSIONS_URL}#${anchor}`,
});

const FUNCTIONS: HelpEntry[] = [
  fn(
    "agauss",
    "agauss(nominal, variation, sigma)",
    "Gaussian with an absolute variation: nominal + variation/sigma · N(0,1). agauss(1k,50,3) is 1 kΩ ± 50 Ω at 3 σ. Without a seed it gives the nominal value.",
    "Gaussiana com variação absoluta: nominal + variação/sigma · N(0,1). agauss(1k,50,3) é 1 kΩ ± 50 Ω a 3 σ. Sem semente devolve o valor nominal.",
    "random",
  ),
  fn(
    "gauss",
    "gauss(nominal, relative, sigma)",
    "Gaussian with a relative variation: nominal · (1 + relative/sigma · N(0,1)). gauss(1k,0.05,3) is 1 kΩ ± 5 % at 3 σ.",
    "Gaussiana com variação relativa: nominal · (1 + relativa/sigma · N(0,1)). gauss(1k,0.05,3) é 1 kΩ ± 5 % a 3 σ.",
    "random",
  ),
  fn(
    "aunif",
    "aunif(nominal, variation)",
    "Uniform between nominal − variation and nominal + variation.",
    "Uniforme entre nominal − variação e nominal + variação.",
    "random",
  ),
  fn(
    "unif",
    "unif(nominal, relative)",
    "Uniform between nominal · (1 − relative) and nominal · (1 + relative).",
    "Uniforme entre nominal · (1 − relativa) e nominal · (1 + relativa).",
    "random",
  ),
  fn(
    "limit",
    "limit(nominal, variation)",
    "One of the two ends, nominal − variation or nominal + variation, each with probability ½.",
    "Um dos dois extremos, nominal − variação ou nominal + variação, cada um com probabilidade ½.",
    "random",
  ),
  fn("sqrt", "sqrt(x)", "Square root.", "Raiz quadrada."),
  fn("abs", "abs(x)", "Magnitude.", "Módulo."),
  fn("sqr", "sqr(x)", "x·x.", "x·x."),
  fn("exp", "exp(x)", "e to the x.", "e elevado a x."),
  fn("ln", "ln(x)", "Natural logarithm.", "Logaritmo natural."),
  fn("log", "log(x)", "Natural logarithm, as ln.", "Logaritmo natural, como ln."),
  fn("log10", "log10(x)", "Logarithm to base 10.", "Logaritmo na base 10."),
  fn("sin", "sin(x)", "Sine, x in radians.", "Seno, x em radianos."),
  fn("cos", "cos(x)", "Cosine, x in radians.", "Cosseno, x em radianos."),
  fn("tan", "tan(x)", "Tangent, x in radians.", "Tangente, x em radianos."),
  fn("floor", "floor(x)", "The integer below.", "O inteiro abaixo."),
  fn("ceil", "ceil(x)", "The integer above.", "O inteiro acima."),
  fn("int", "int(x)", "Towards zero: int(-2.7) is -2.", "Rumo a zero: int(-2.7) é -2."),
  fn(
    "nint",
    "nint(x)",
    "The nearest integer, a half to the even one: nint(2.5) is 2.",
    "O inteiro mais próximo, a metade para o par: nint(2.5) é 2.",
  ),
  fn("sgn", "sgn(x)", "-1, 0 or 1.", "-1, 0 ou 1."),
  fn("min", "min(a, b)", "The smaller.", "O menor."),
  fn("max", "max(a, b)", "The larger.", "O maior."),
  fn("pow", "pow(a, b)", "a to the b, as C's pow: pow(-2,3) is -8.", "a elevado a b, como o pow do C: pow(-2,3) é -8."),
  fn("pwr", "pwr(a, b)", "|a| to the b: pwr(-2,3) is 8, as ^.", "|a| elevado a b: pwr(-2,3) é 8, como ^."),
  fn("ternary_fcn", "ternary_fcn(c, a, b)", "a if c is not zero, else b.", "a se c não é zero, senão b."),
];

// ------------------------------------------------------------- Circuit_macros

interface CmGenerated {
  signature: string;
  notes?: string;
}

const CM_TEXT: L = {
  en: "Circuit_macros element (libcct.m4).",
  pt: "Elemento do Circuit_macros (libcct.m4).",
};

/** O que o `libcct.m4` documenta de outro jeito (ou junto de outra macro). */
const CM_EXTRA: HelpEntry[] = [
  ...["scs", "sus", "sbs"].map(
    (name): HelpEntry => ({
      name,
      kind: "cm",
      signature: `${name}(linespec, [R][E], label)`,
      text: {
        en: `A thyristor (${name.toUpperCase()}) placed as a two-terminal element, as scr; argument 3 labels its [ ] block.`,
        pt: `Um tiristor (${name.toUpperCase()}) posicionado como elemento de dois terminais, como scr; o argumento 3 rotula o bloco [ ].`,
      },
    }),
  ),
  {
    name: "bi_tr",
    kind: "cm",
    signature: "bi_tr(linespec, L|R, P, E)",
    text: {
      en: "Bipolar transistor, terminals E, B, C. Arg 2: base to the left or right of the direction; arg 3: P for pnp; arg 4: E for the envelope.",
      pt: "Transistor bipolar, terminais E, B, C. Arg 2: base à esquerda ou à direita da direção; arg 3: P para pnp; arg 4: E para o envelope.",
    },
  },
  ...(
    [
      ["j_fet", "j_fet(linespec, R, P, E)", "JFET"],
      ["e_fet", "e_fet(linespec, R, P, E|S)", "Enhancement-mode MOSFET"],
      ["d_fet", "d_fet(linespec, R, P, E|S)", "Depletion-mode MOSFET"],
    ] as const
  ).map(
    ([name, signature, what]): HelpEntry => ({
      name,
      kind: "cm",
      signature,
      text: {
        en: `${what}, terminals S, D, G. Arg 2: G pin to the right of the direction; arg 3: P-channel (default N); arg 4: envelope or simplified.`,
        pt: `${what}, terminais S, D, G. Arg 2: pino G à direita da direção; arg 3: canal P (padrão N); arg 4: envelope ou simplificado.`,
      },
    }),
  ),
  ...(
    [
      ["llabel", "left"],
      ["rlabel", "right"],
      ["clabel", "centre"],
    ] as const
  ).map(
    ([name, side]): HelpEntry => ({
      name,
      kind: "cm",
      signature: `${name}(label, label, label, relative position, block name)`,
      text: {
        en: `Labels at the start, centre and end of the last [ ] block, on the ${side} of the current direction. They are treated as math, and copied literally if double quoted.`,
        pt: `Rótulos no início, no centro e no fim do último bloco [ ], ${side === "left" ? "à esquerda" : side === "right" ? "à direita" : "no centro"} da direção atual. São tratados como matemática, e copiados literalmente entre aspas duplas.`,
      },
    }),
  ),
  {
    name: "dot",
    kind: "cm",
    signature: "dot(at location, radius|keys, fill)",
    text: { en: "A filled dot (a junction).", pt: "Um ponto cheio (uma junção)." },
  },
  {
    name: "cct_init",
    kind: "cm",
    signature: "cct_init",
    text: {
      en: "Starts a Circuit_macros figure: loads the element library and its defaults. First line after .PS.",
      pt: "Inicia uma figura do Circuit_macros: carrega a biblioteca de elementos e seus padrões. Primeira linha depois de .PS.",
    },
  },
  {
    name: "elen_",
    kind: "cm",
    signature: "elen_",
    text: {
      en: "The default element length, 1.5 × dimen_.",
      pt: "O comprimento padrão de um elemento, 1,5 × dimen_.",
    },
  },
  {
    name: "dimen_",
    kind: "cm",
    signature: "dimen_",
    text: {
      en: "The unit of element body size (linewid by default).",
      pt: "A unidade de tamanho do corpo dos elementos (linewid por padrão).",
    },
  },
];

const CM_ENTRIES: HelpEntry[] = [
  ...Object.entries(cmGenerated as Record<string, CmGenerated>)
    // as macros internas (`m4…`, terminadas em `_`) não são para a figura
    .filter(([name]) => !/^m4|_$/.test(name))
    .map(
      ([name, g]): HelpEntry => ({
        name,
        kind: "cm",
        signature: g.signature,
        text: CM_TEXT,
        notes: g.notes,
      }),
    ),
  ...CM_EXTRA,
];

// -------------------------------------------------------------------- consulta

export const LIBSPICE_ENTRIES = LIBSPICE;
export const ELEMENT_ENTRIES = ELEMENTS;
export const HELP_ENTRIES: HelpEntry[] = [...ELEMENTS, ...LIBSPICE, ...SUBCKT_ENTRIES, ...WAVES, ...CARDS, ...FUNCTIONS, ...CM_ENTRIES];

const BY_KIND = (kind: HelpKind) => new Map(HELP_ENTRIES.filter((e) => e.kind === kind).map((e) => [e.name, e]));
const elements = BY_KIND("element");
const libspice = BY_KIND("libspice");
const subckt = BY_KIND("subckt");
const cm = BY_KIND("cm");
const waves = BY_KIND("wave");
const cards = BY_KIND("card");
const functions = BY_KIND("function");
const CARD_ALIAS: Record<string, string> = { ".meas": ".measure", ".fourier": ".four", ".option": ".options", ".inc": ".include" };

/** As famílias que valem no contexto. */
export function entriesFor(ctx: HelpContext): HelpEntry[] {
  return HELP_ENTRIES.filter((e) => {
    if (e.kind === "libspice" || e.kind === "cm") return ctx.m4;
    // numa fonte m4 `resistor`, `diode`… são os do Circuit_macros
    if (e.kind === "element") return ctx.spice && !ctx.m4;
    return ctx.spice || ctx.m4;
  });
}

/** A entrada de uma palavra do documento, ou `null`. Macros do m4 e
 *  subcircuitos casam como escritos; cartões e formas de onda não distinguem
 *  maiúsculas. `SIN`/`EXP` em maiúsculas são as formas de onda; em minúsculas,
 *  as funções. */
export function helpFor(word: string, ctx: HelpContext): HelpEntry | null {
  if (ctx.m4) {
    const hit = libspice.get(word) ?? cm.get(word);
    if (hit) return hit;
  }
  if (!ctx.spice && !ctx.m4) return null;
  const lower = word.toLowerCase();
  if (word.startsWith(".")) return cards.get(CARD_ALIAS[lower] ?? lower) ?? null;
  const sub = subckt.get(word);
  if (sub) return sub;
  if (ctx.spice && !ctx.m4) {
    const element = elements.get(word);
    if (element) return element;
  }
  const fnHit = ctx.inExpr === false && !RANDOM.has(word) ? undefined : functions.get(word);
  const wave = waves.get(word.toUpperCase());
  // `sin`/`exp` em minúsculas são as funções (ou, fora de expressão, do pic)
  if (wave && (!functions.has(word) || word === word.toUpperCase())) return wave;
  return fnHit ?? null;
}
