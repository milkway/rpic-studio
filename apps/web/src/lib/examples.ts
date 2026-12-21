// Exemplos curados: do repositório rpic-lang (examples/) e adaptações dos
// diagramas do pikup (box.pe.gov.br/app/pikup) portadas de Pikchr para rpic.
// `circuits` indica que precisa da biblioteca nativa; `tags` vira badges.
// Os exemplos `simulate` (fonte `spice = 1`) vêm de milkway/dune `corpus/pic/`:
// abrem na aba Simular e são simulados um a um em `test/simExamples.test.ts`.
import type { Locale } from "./i18n";

interface Localized {
  en: string;
  pt: string;
}

export type ExampleTag =
  | "basics"
  | "animation"
  | "macros"
  | "extensions"
  | "circuits"
  | "simulate"
  | "flow"
  | "blocks"
  | "graph"
  | "maps";

export const TAG_META: Record<ExampleTag, { label: Localized; dot: string }> = {
  basics: { label: { en: "Basics", pt: "Básico" }, dot: "#64748b" },
  animation: { label: { en: "Animation", pt: "Animação" }, dot: "#d97706" },
  macros: { label: { en: "Macros", pt: "Macros" }, dot: "#7c3aed" },
  extensions: { label: { en: "Extensions", pt: "Extensões" }, dot: "#0f766e" },
  circuits: { label: { en: "Circuits", pt: "Circuitos" }, dot: "#2e7d32" },
  simulate: { label: { en: "Simulation", pt: "Simulação" }, dot: "#b91c1c" },
  flow: { label: { en: "Flowchart", pt: "Fluxograma" }, dot: "#c2410c" },
  blocks: { label: { en: "Block diagram", pt: "Diagrama de blocos" }, dot: "#1d4ed8" },
  graph: { label: { en: "Graph", pt: "Grafo" }, dot: "#be185d" },
  maps: { label: { en: "Maps", pt: "Mapas" }, dot: "#0369a1" },
};

export interface Example {
  id: string;
  title: Localized;
  description: Localized;
  tags: ExampleTag[];
  circuits: boolean;
  source: string;
}

export const WELCOME_SOURCES: Record<Locale, string> = {
  en: `.PS
# welcome to rpic studio — edit and watch the drawing happen
ellipse "idea"
arrow
box "rpic" fill 0.92
arrow
ellipse "diagram"

animate 1st ellipse with "pop" for 0.4
animate 1st arrow with "draw" after 1st ellipse
animate 1st box with "fade" after 1st arrow
animate 2nd arrow with "draw" after 1st box
animate 2nd ellipse with "pop" after 2nd arrow
.PE`,
  pt: `.PS
# bem-vindo ao rpic studio — edite e veja o desenho acontecer
ellipse "ideia"
arrow
box "rpic" fill 0.92
arrow
ellipse "diagrama"

animate 1st ellipse with "pop" for 0.4
animate 1st arrow with "draw" after 1st ellipse
animate 1st box with "fade" after 1st arrow
animate 2nd arrow with "draw" after 1st box
animate 2nd ellipse with "pop" after 2nd arrow
.PE`,
};

export const examples: Example[] = [
  {
    id: "welcome",
    title: { en: "Welcome (animated)", pt: "Boas-vindas (animado)" },
    description: {
      en: "Basic primitives with the animate extension — rpic's calling card.",
      pt: "Primitivas básicas com a extensão animate — o cartão de visita do rpic.",
    },
    tags: ["basics", "animation"],
    circuits: false,
    source: WELCOME_SOURCES.en,
  },
  {
    id: "dataflow",
    title: { en: "Data flow (slide · move · loop)", pt: "Fluxo de dados (slide · move · laço)" },
    description: {
      en: "The 0.8 effects: boxes slide in, a token travels along the wire, the source pulses forever.",
      pt: "Os efeitos da 0.8: as caixas entram deslizando, um token viaja pelo fio e a origem pulsa sem parar.",
    },
    tags: ["animation", "extensions"],
    circuits: false,
    source: `.PS
margin = 0.25
Src: box "source" fit fill 0.95
arrow right 1.9
Dst: box "sink" fit fill 0.95
Tok: dot at 1st arrow.start rad 0.08 colored "crimson"
animate Src with "slide" from left for 0.5
animate Dst with "slide" from right for 0.5 after Src
animate 1st arrow with "draw" for 0.7 after Dst
animate Tok with "move" along 1st arrow for 1.2 after 1st arrow repeat -1
animate Src with "highlight" to "crimson" for 0.6 repeat -1 yoyo
.PE`,
  },
  {
    id: "morph",
    title: { en: "Morph (box ⇄ circle)", pt: "Morph (caixa ⇄ círculo)" },
    description: {
      en: "The morph effect tweens one shape's outline into another's, looping with yoyo.",
      pt: "O efeito morph transforma o contorno de uma forma no de outra, em laço com yoyo.",
    },
    tags: ["animation", "extensions"],
    circuits: false,
    source: `.PS
margin = 0.25
B: circle rad 0.45 at (1.2,0)
A: box wid 0.8 ht 0.8 "shape" fit at (1.2,0)
animate A with "morph" into B for 1.2 repeat -1 yoyo ease "power1.inOut"
.PE`,
  },
  {
    id: "textreveal",
    title: { en: "Text reveals (type · scramble · wiggle)", pt: "Textos revelados (type · scramble · wiggle)" },
    description: {
      en: "The 0.10 effects: a caption types itself out, a transmission decodes, the box shakes for attention.",
      pt: "Os efeitos da 0.10: uma legenda se digita sozinha, uma transmissão é decodificada e a caixa balança pedindo atenção.",
    },
    tags: ["animation", "extensions"],
    circuits: false,
    source: `.PS
margin = 0.3
B: box "release notes" fit fill 0.95
T1: "typed one letter at a time" at B.s - (0, 0.45)
T2: "DECODING TRANSMISSION" at B.n + (0, 0.45)
animate B with "draw" from 0% to 60% for 0.8
animate T1 with "type" for 1.2 after B
animate T2 with "scramble" by "01" for 1.4 after T1
animate B with "wiggle" wiggles 8 after T2
.PE`,
  },
  {
    id: "draggable",
    title: { en: "Draggable (interactive)", pt: "Arrastável (interativo)" },
    description: {
      en: "The draggable directive makes a shape grabbable in the preview — with momentum, confined to the field's box.",
      pt: "A diretiva draggable deixa a forma agarrável no preview — com inércia, confinada à caixa do campo.",
    },
    tags: ["animation", "extensions"],
    circuits: false,
    source: `.PS
margin = 0.3
Field: box wid 2.6 ht 1.7 fill 0.98
Chip: box "drag me" fit fill 0.9 rad 0.06 at Field.c
draggable Chip inertia bounds Field
.PE`,
  },
  {
    id: "pipeline",
    title: { en: "Kernighan's pipeline", pt: "Pipeline do Kernighan" },
    description: {
      en: "The classic diagram from the original pic paper (1982).",
      pt: "O diagrama clássico do paper original do pic (1982).",
    },
    tags: ["basics"],
    circuits: false,
    source: `.PS
ellipse "document"
arrow
box "PIC"
arrow
box "TBL/EQN" "(optional)" dashed
arrow
box "TROFF"
arrow
ellipse "typesetter"
.PE`,
  },
  {
    id: "triagem",
    title: { en: "Triage flow (health care)", pt: "Fluxo de triagem (saúde)" },
    description: {
      en: "Patient intake with risk classification and color-coded deadlines — adapted from pikup.",
      pt: "Acolhimento com classificação de risco e prazos por cor — adaptado do pikup.",
    },
    tags: ["flow"],
    circuits: false,
    source: `.PS
# Fluxo de acolhimento com classificação de risco (adaptado do pikup)
boxht = 0.32
B1: box "Chegada" rad 0.16 wid 1.8 shaded "#e2efe3"
arrow down 0.3 from B1.s - (0.62,0)
B2: box "Espontânea" rad 0.05 wid 1.05
arrow down 0.3 from B1.s + (0.62,0)
B3: box "Regulação" rad 0.05 wid 1.05
line from B2.s down 0.3 then right 0.62
line from B3.s down 0.3 then left 0.62
A: box "Acolhimento" rad 0.05 wid 1.3 with .n at (B1.x, B2.s.y - 0.3)
arrow down 0.25 from A.s
S: box "Sinais Vitais" "Téc. de Enfermagem" rad 0.1 ht 0.5 wid 1.6
arrow down 0.25 from S.s
C: box "Classificação de Risco" "Enfermeiro" rad 0.1 ht 0.5 wid 1.9
line -> from C.s down 0.15 then left 1.1 then down 0.2
box "até 10 min" wid 0.95 shaded "#f16913" outlined "none"
arrow from C.s down 0.35
box "até 60 min" wid 0.95 shaded "#ffd320" outlined "none"
line -> from C.s down 0.15 then right 1.1 then down 0.2
box "até 120 min" wid 0.95 shaded "#74c476" outlined "none"
.PE`,
  },
  {
    id: "redeneural",
    title: { en: "Audio classifier", pt: "Classificador de áudio" },
    description: {
      en: "Microphone, band-pass filters and a neural network — adapted from pikup.",
      pt: "Microfone, filtros passa-faixa e rede neural — adaptado do pikup.",
    },
    tags: ["blocks"],
    circuits: false,
    source: `.PS
# Classificador de áudio com rede neural (adaptado do pikup)
d = 1
B1: box "Microfone"
L1: line from B1.e right d/2
L2: arrow up d/3.2 then right d/2
L3: arrow from L1.end down d/3.2 then right d/2
B2: box "Filtro PF" "em f₀" with .w at L2.end
B3: box "Filtro PF" "em f₁" with .w at L3.end
L4: arrow from B2.e right d/2 then down d/3.2 then right d/2
L5: arrow from B3.e right d/2 then up d/3.2 then right d/2
B4: box "Rede" "Neural" shaded "#83CAFF" with .w at (L4.end.x, B1.y)
.PE`,
  },
  {
    id: "sensores",
    title: { en: "Alarm system", pt: "Sistema de alarme" },
    description: {
      en: "Sensors, FSK/FM links and a neural network fan-out — adapted from pikup.",
      pt: "Sensores, enlaces FSK/FM e rede neural com saídas — adaptado do pikup.",
    },
    tags: ["blocks"],
    circuits: false,
    source: `.PS
# Sistema de alarme com sensores e rede neural (adaptado do pikup)
d = 0.75
B1: box "Agente" "Externo"
arrow from B1.s down d/4 then left 1.5*d then down d/4
B2: box "Sensores" "Digitais"
arrow from B1.s down d/4 then right 1.5*d then down d/4
B3: box "Sensores" "Analógicos"
arrow from B2.s down d/2
B4: box "Transmissor" "FSK"
arrow from B3.s down d/2
B5: box "Transmissor" "FM"
arrow from B4.s down d/2
B6: box "Receptor" "FSK"
arrow from B5.s down d/2
B7: box "Receptor" "FM"
L7: line from B6.s down d/2 then right 3.9*d
L8: line from B7.s down d/4 then right 0.9*d
B8: box "Rede" "Neural" shaded "#83CAFF" with .w at 0.5 between L7.end and L8.end
arrow from B8.e right d
B9: box "Controle" "de Acesso"
arrow from B8.e + (0, boxht/6) right d/2 then up d then right d/2
B10: box "Alarme"
arrow from B8.e - (0, boxht/6) right d/2 then down d then right d/2
B11: box "Anúncio"
.PE`,
  },
  {
    id: "receptoram",
    title: { en: "AM receiver", pt: "Receptor AM" },
    description: {
      en: "Signal-processing blocks with a feedback loop — adapted from pikup.",
      pt: "Blocos de processamento de sinal com realimentação — adaptado do pikup.",
    },
    tags: ["blocks"],
    circuits: false,
    source: `.PS
# Receptor AM com realimentação (adaptado do pikup)
margin = 0.18
d = 0.75
L1: arrow right d/2
"RF " rjust at L1.w - (0.05,0)
C1: circle rad d/4 with .w at L1.e
"+" at C1.c
L2: arrow from C1.e right d/2
B1: box "A" wid d ht 3*d/4
L3: arrow right d
B2: box "Detetor de" "envelope" wid d ht 3*d/4 with .w at L3.e
L4: arrow from L3.c down d then left d/2
B4: box "B" wid d ht 3*d/4
line -> from B4.w left (B4.w.x - C1.x) then to C1.s
L5: arrow from B2.e right d/2
"BF" ljust at L5.end + (0.05,0)
L6: line <- from B1.n up d/2
B3: box "oscilador" ht d/2 wid 3*d/4
.PE`,
  },
  {
    id: "hexagonos",
    title: { en: "Hexagonal cells", pt: "Células hexagonais" },
    description: {
      en: "A macro drawing hexagons with square-root trigonometry — adapted from pikup.",
      pt: "Macro que desenha hexágonos com trigonometria — adaptado do pikup.",
    },
    tags: ["macros"],
    circuits: false,
    source: `.PS
# Células hexagonais com macro e trigonometria (adaptado do pikup)
d = 1
define cell {
  move to ($2, $3)
  A: line up d*sqrt(3)/2 right d/2
  line right d
  C: line down d*sqrt(3)/2 right d/2
  line down d*sqrt(3)/2 left d/2
  line left d
  line up d*sqrt(3)/2 left d/2
  $1 at A.start + (d, 0)
  move to C.end
}
j = d*sqrt(3)/2
i = d/2
cell("", 0, 0)
d = d * 0.5
cell("", 0, 0)
cell("", 3*i/2, j/2)
cell("", 3*i/2, -j/2)
"colmeia" at (2*i, -j - 0.22)
.PE`,
  },
  {
    id: "commits",
    title: { en: "Commit graph", pt: "Grafo de commits" },
    description: {
      en: "Trunk and branches, the classic from pikchr.org — adapted to rpic.",
      pt: "Trunk e branches, o clássico do pikchr.org — adaptado para rpic.",
    },
    tags: ["graph"],
    circuits: false,
    source: `.PS
# Grafo de commits com branch (clássico do pikchr.org)
linewid = linewid * 0.5
circlerad = 0.18
C0: circle "C₀"
arrow
C1: circle "C₁"
arrow
C2: circle "C₂"
arrow
C4: circle "C₄"
arrow
C6: circle "C₆"
C3: circle "C₃" at C2 + (0.55, 0.55)
arrow
C5: circle "C₅"
arrow from C2 to C3 chop
P3: circle "C₃'" at C6 + (0.55, 0.55)
arrow from P3.e right
P5: circle "C₅'"
arrow from C6 to P3 chop
T: box ht 0.55 wid (P5.e.x - C0.w.x) + 0.3 with .w at C0.w - (0.15, 0) fill 0.96 behind C0
"trunk" ljust at T.sw + (0.08, -0.14)
X1: box dashed ht 0.55 wid (C5.e.x - C3.w.x) + 0.3 with .w at C3.w - (0.15, 0)
"branch" at X1.n + (0, 0.14)
X2: box dashed ht 0.55 wid (P5.e.x - P3.w.x) + 0.3 with .w at P3.w - (0.15, 0)
"branch" at X2.n + (0, 0.14)
.PE`,
  },
  {
    id: "control",
    title: { en: "Macros and loops", pt: "Macros e laços" },
    description: {
      en: "define, for and sprintf generating a chain of nodes.",
      pt: "define, for e sprintf gerando uma cadeia de nós.",
    },
    tags: ["basics", "macros"],
    circuits: false,
    source: `.PS
define node { circle rad 0.18 $1 }
node("A")
for i = 1 to 4 do { arrow wid 0.4; node(sprintf("%g", i)) }
.PE`,
  },
  {
    id: "brace",
    title: { en: "Annotation braces", pt: "Chaves de anotação" },
    description: {
      en: "The brace extension grouping blocks with labels.",
      pt: "A extensão brace agrupando blocos com rótulos.",
    },
    tags: ["extensions"],
    circuits: false,
    source: `.PS
right
gap = .16
A: box "parse" at (0,0)
B: box "eval" at (1.35,0)
C: box "svg" at (2.7,0)
brace from A.nw + (0,gap) to C.ne + (0,gap) up "front end" wid .18 thick 1.8
brace from A.sw - (0,gap) to C.se - (0,gap) down "regression tests" wid .18 thick 1.8 bracepos .6
.PE`,
  },
  {
    id: "classes",
    title: { en: "CSS classes (pulsing)", pt: "Classes CSS (pulsando)" },
    description: {
      en: "The class extension + the diagram's CSS: color the services and make a box pulse. Edit the CSS block below (or the {} CSS button).",
      pt: "A extensão class + o CSS do diagrama: colore os serviços e faz um box pulsar. Edite o bloco CSS abaixo (ou o botão {} CSS).",
    },
    tags: ["extensions"],
    circuits: false,
    source: `.PS
right; boxwid = 0.8; boxht = 0.5
Q: box "queue" class "svc"
arrow class "flow"
W: box "worker" class "svc pulse"
arrow class "flow"
D: box "done" class "svc ok"
.PE
# ── css (rpic studio) ──
# @keyframes pulse { 0%, 100% { opacity: 1 } 50% { opacity: .3 } }
# .svc rect { fill: #eef3ff; stroke: #4372e0; stroke-width: 1.4 }
# .ok rect { fill: #d9f0df; stroke: #3aa564 }
# .flow path { stroke: #4372e0; stroke-width: 1.6 }
# .flow polygon { fill: #4372e0 }
# .pulse { animation: pulse 1.2s ease-in-out infinite }
# ───────────────────────`,
  },
  {
    id: "links",
    title: { en: "Clickable links", pt: "Links clicáveis" },
    description: {
      en: "The link extension (0.11) wraps a shape in an SVG hyperlink — click it in the exported SVG. Inline or as a statement.",
      pt: "A extensão link (0.11) embrulha a forma num hyperlink SVG — clicável no SVG exportado. Inline ou como statement.",
    },
    tags: ["extensions"],
    circuits: false,
    source: `.PS
right; boxwid = 1; boxht = 0.5
Site: box "rpic.dev" link "https://rpic.dev" shaded "mintcream" outlined "seagreen"
arrow
Docs: box "docs" shaded "mintcream" outlined "seagreen"
link Docs "https://rpic.dev/docs"
"click a box (in the exported SVG)" at Site.s - (0, 0.4) ljust
.PE`,
  },
  {
    id: "hatch",
    title: { en: "Hatching and fills", pt: "Hachuras e preenchimento" },
    description: {
      en: "hatch, crosshatch, angles and colors — technical-drawing textures.",
      pt: "hatch, crosshatch, ângulos e cores — texturas de desenho técnico.",
    },
    tags: ["extensions"],
    circuits: false,
    source: `.PS
boxwid = 0.78
boxht = 0.52

A: box "hatch" hatch
move right 1.05
B: box "crosshatch" crosshatch hatchsep 0.05 hatchwid 1.1
move right 1.05
C: circle "angle" "30" diam 0.58 hatch hatchangle 30 hatchcolor blue

move down 0.9
move left 2.1
D: ellipse "fill" "+ hatch" fill 0.92 hatch hatchangle -35 hatchsep 0.045
move right 1.25
line right 0.85 then up 0.52 then left 0.85 then down 0.52 \\
  crosshatch hatchangle 45 hatchsep 0.045 hatchwid 0.9 hatchcolor red
"path" at last line.c
.PE`,
  },
  {
    id: "palette",
    title: { en: "Colour variables (palette)", pt: "Cores em variáveis (paleta)" },
    description: {
      en: "rpic 0.9: hold colours in variables and compute tints with expressions — one palette drives the figure.",
      pt: "rpic 0.9: guarde cores em variáveis e calcule tons com expressões — uma paleta guia a figura toda.",
    },
    tags: ["extensions"],
    circuits: false,
    source: `.PS
# define the palette once, reuse it everywhere
accent = 0x1b5e20
mist   = 0xdce8dc

boxwid = 0.8; boxht = 0.52
A: box "accent" outlined accent
move right 1.05
B: box "mist" shaded mist outlined accent
move right 1.05
C: circle "tint" rad 0.3 shaded (mist + 0x101010) outlined accent

arrow from A.e to B.w thin
arrow from B.e to C.w thin
"thin arrows" at B.s + (0, -0.4)
.PE`,
  },
  {
    id: "rlc",
    title: { en: "RLC circuit", pt: "Circuito RLC" },
    description: {
      en: "Battery, resistor, capacitor and inductor from the circuit library.",
      pt: "Bateria, resistor, capacitor e indutor da biblioteca de circuitos.",
    },
    tags: ["circuits"],
    circuits: true,
    source: `.PS
SW: (0,0)
NW: (0,1.4)
NE: (2.6,1.4)
SE: (2.6,0)
battery(SW, NW)
resistor(NW, NE)
capacitor(NE, SE)
inductor(SE, SW)
dot at NW; dot at NE; dot at SE; dot at SW
.PE`,
  },
  {
    id: "logic",
    title: { en: "Logic gates", pt: "Portas lógicas" },
    description: {
      en: "AND, OR, XOR and NAND from the circuit library.",
      pt: "AND, OR, XOR e NAND da biblioteca de circuitos.",
    },
    tags: ["circuits"],
    circuits: true,
    source: `.PS
margin = 0.08
G1: (0,0)
G2: (1.4,0)
G3: (2.8,0)
G4: (4.2,0)
and_gate(G1)
or_gate(G2)
xor_gate(G3)
nand_gate(G4)
"AND" at G1 - (0,0.55)
"OR" at G2 - (0,0.55)
"XOR" at G3 - (0,0.55)
"NAND" at G4 - (0,0.55)
.PE`,
  },
  {
    id: "flashlight",
    title: { en: "Flashlight (full circuit)", pt: "Lanterna (circuito completo)" },
    description: {
      en: "Fuse, switch, lamp and current direction, with labels.",
      pt: "Fusível, chave, lâmpada e sentido de corrente com rótulos.",
    },
    tags: ["circuits"],
    circuits: true,
    source: `.PS
margin = 0.08
SW:(0,0)
NW:(0,1.4)
TA:(1.2,1.4)
TB:(2.1,1.4)
NE:(3.2,1.4)
SE:(3.2,0)
battery(SW,NW)
fuse(NW,TA)
switch(TA,TB)
wire(TB,NE)
lamp(NE,SE)
wire(SE,SW)
current(SW,NW)
clabel((-0.5,0.7),"9V")
clabel((0.65,1.66),"F1")
clabel((3.7,0.7),"L1")
.PE`,
  },
  {
    id: "m4-lowpass",
    title: { en: "Circuit_macros source (m4)", pt: "Fonte do Circuit_macros (m4)" },
    description: {
      en: "A low-pass filter written with Dwight Aplevich's Circuit_macros: m4 runs in the browser, then pic draws.",
      pt: "Um filtro passa-baixas escrito com o Circuit_macros de Dwight Aplevich: o m4 roda no navegador, depois o pic desenha.",
    },
    tags: ["circuits", "macros"],
    circuits: false,
    source: `.PS
# A Circuit_macros source: m4 expands it, then pic draws it.
# The elements follow the current direction: up_, right_, down_.
cct_init
elen = 0.75
Origin: Here
source(up_ elen, AC); llabel(-,v,+)
resistor(right_ elen); llabel(,R,)
dot
{ capacitor(down_ to (Here,Origin)); rlabel(,C,); dot }
line right_ elen*2/3
resistor(down_ Here.y-Origin.y); rlabel(,load,)
line to Origin
.PE`,
  },
  {
    id: "sim-rc",
    title: { en: "RC step response (simulate)", pt: "Resposta ao degrau RC (simular)" },
    description: {
      en: "A 0 → 5 V step into an RC low-pass: transient analysis with a .measure of the rise time.",
      pt: "Degrau de 0 → 5 V num passa-baixas RC: análise transiente com .measure do tempo de subida.",
    },
    tags: ["circuits", "simulate"],
    circuits: true,
    source: `.PS
# RC low-pass driven by a 0 -> 5 V step; tau = R1*C1 = 1 ms.
spice = 1
Vin: (0,1.5); Vout: (2.5,1.5)
V1: vsource(Vin, (0,0), PULSE(0 5 0 1u 1u 10m 20m), "G₁")
R1: resistor(Vin, Vout, 1k)
C1: capacitor(Vout, (2.5,0), 1u)
line from V1.N to C1.N
ground((1.25,0))
dot at Vin; dot at Vout
"in" above at Vin + (0,0.05)
"out" above at Vout + (0,0.05)
.tran 20u 5m
.measure tran trise TRIG v(Vout) VAL=0.5 RISE=1 TARG v(Vout) VAL=4.5 RISE=1
.PE`,
  },
  {
    id: "sim-rlc",
    title: { en: "RLC resonance (simulate)", pt: "Ressonância RLC (simular)" },
    description: {
      en: "Series RLC under an AC sweep: the peak at f0 = 1.59 kHz with Q = 5.",
      pt: "RLC série numa varredura AC: o pico em f0 = 1,59 kHz com Q = 5.",
    },
    tags: ["circuits", "simulate"],
    circuits: true,
    source: `.PS
# Series RLC driven by a 1 V AC source, output across C1:
# f0 = 1/(2 pi sqrt(L1 C1)) = 1.59 kHz, Q = sqrt(L1/C1)/R1 = 5.
spice = 1
Vin: (0,1.5); Vout: (3,1.5)
V1: vsource(Vin, (0,0), AC 1)
R1: resistor(Vin, (1.5,1.5), 20)
L1: inductor(R1.N, Vout, 10m)
C1: capacitor(Vout, (3,0), 1u)
line from V1.N to C1.N
ground((1.5,0))
dot at Vout
"out" above at Vout + (0,0.05)
.ac dec 20 100 100k
.PE`,
  },
  {
    id: "sim-rectifier",
    title: { en: "Half-wave rectifier (simulate)", pt: "Retificador de meia onda (simular)" },
    description: {
      en: "A diode and a reservoir capacitor turn a 60 Hz sine into rippled DC; .four lists the ripple's harmonics.",
      pt: "Um diodo e um capacitor de filtro transformam uma senoide de 60 Hz em CC com ondulação; o .four lista os harmônicos dela.",
    },
    tags: ["circuits", "simulate"],
    circuits: true,
    source: `.PS
# Half-wave rectifier with a reservoir capacitor: 10 V 60 Hz sine,
# load R1 || C1 (tau = 100 ms >> 16.7 ms period).
spice = 1
Vout: (1.75,1.5)
V1: acsource((0,1.5), (0,0), SIN(0 10 60))
D1: diode(V1.P, Vout, DMOD)
C1: capacitor(Vout, (1.75,0), 100u)
R1: resistor((3,1.5), (3,0), 1k)
line from Vout to R1.P
line from V1.N to R1.N
ground((0.9,0))
dot at Vout; dot at C1.N
"out" above at Vout + (0,0.05)
.model DMOD D(IS=1e-14 RS=0.5)
.tran 0.1m 50m
.four 60 v(Vout)
.PE`,
  },
  {
    id: "sim-bjt-amp",
    title: { en: "BJT amplifier (simulate)", pt: "Amplificador BJT (simular)" },
    description: {
      en: "Common-emitter stage: operating point and a 1 kHz transient, gain about −4.5.",
      pt: "Estágio emissor comum: ponto de operação e transiente de 1 kHz, ganho de cerca de −4,5.",
    },
    tags: ["circuits", "simulate"],
    circuits: true,
    source: `.PS
# Common-emitter amplifier: divider bias R1/R2, collector load R3,
# emitter degeneration R4 (gain ~ -R3/R4), input coupled through C1.
spice = 1
Q1: npn((3,1.5), QN, "T₁")
Vb:   (2,1.5)
Vcc:  (5,3.5)
Vin:  (1,1.5)
Vout: (3.16,2.4)

V2: acsource((0.3,1.5), (0.3,0), SIN(0 10m 1k), "G₁")
C1: capacitor(Vin, Vb, 10u)
R1: resistor((2,3.5), Vb, 47k)
R2: resistor(Vb, (2,0), 10k)
R3: resistor((3.16,3.5), Vout, 4.7k)
R4: resistor(Q1.E, (3.16,0), 1k)
V1: vsource(Vcc, (5,0), DC 12, "VCC")

line from V2.P to C1.P
line from C1.N to Q1.B
line from R3.N to Q1.C
line from R3.N to (4.1,2.4); circle rad 0.04 at (4.14,2.4)
"out" ljust at (4.2,2.4)
line from R1.P to V1.P
line from V2.N to V1.N
dot at R1.N; dot at R3.P; dot at R2.N; dot at R4.N; dot at R3.N
ground((3.9,0))
.model QN NPN(IS=1e-14 BF=100 VAF=100)
.op
.tran 10u 3m
.PE`,
  },
  {
    id: "sim-cmos-inverter",
    title: { en: "CMOS inverter (simulate)", pt: "Inversor CMOS (simular)" },
    description: {
      en: "A PMOS/NMOS pair driving 1 pF: the output switches rail to rail.",
      pt: "Um par PMOS/NMOS acionando 1 pF: a saída chaveia de trilho a trilho.",
    },
    tags: ["circuits", "simulate"],
    circuits: true,
    source: `.PS
# CMOS inverter (MOS1) driving 1 pF: a 0 -> 5 V input pulse flips the
# output rail to rail; no static current in either state.
spice = 1
M2: pmos((2,2.1), PMOD W=8u L=1u, "T₂")
M1: nmos((2,0.9), NMOD W=4u L=1u, "T₁")
Vin:  (1.2,1.5)
Vout: (M1.D.x,1.5)
Vdd:  (M2.S.x,2.7)

V1: vsource((0.3,1.5), (0.3,0), PULSE(0 5 5n 1n 1n 20n 50n), "G₁")
V2: vsource((6.2,2.7), (6.2,0), DC 5, "VDD")
C1: capacitor((4.2,1.5), (4.2,0), 1p)
line from M2.D to M1.D
line from M1.G to (Vin.x,M1.G.y) then to (Vin.x,M2.G.y) then to M2.G
line from V1.P to Vin
line from Vout to C1.P
line from M2.S to Vdd then to V2.P
line from M1.S to (M1.S.x,0)
line from V1.N to V2.N
dot at Vin; dot at Vout; dot at C1.P; dot at (M1.S.x,0); dot at C1.N
"in" above at (0.75,1.55)
line from C1.P to (4.8,1.5); circle rad 0.04 at (4.84,1.5)
"out" above at (4.84,1.55)
ground((1.2,0))
.model NMOD NMOS(LEVEL=1 VTO=0.7 KP=110u LAMBDA=0.04)
.model PMOD PMOS(LEVEL=1 VTO=-0.7 KP=50u LAMBDA=0.05)
.tran 0.1n 60n
.PE`,
  },
  {
    id: "sim-tolerance",
    title: { en: "Component tolerances (simulate)", pt: "Tolerância dos componentes (simular)" },
    description: {
      en: "An RC with 5 % and 10 % parts: Draw picks a Monte Carlo sample and the rise time moves with it.",
      pt: "Um RC com peças de 5 % e 10 %: Sortear tira uma amostra de Monte Carlo e o tempo de subida muda com ela.",
    },
    tags: ["circuits", "simulate"],
    circuits: true,
    source: `.PS
# RC low-pass with toleranced parts: R1 = 1k +/- 5 %, C1 = 1u +/- 10 %
# (3 sigma). Without a seed the random functions return the nominal value;
# "Draw" in the Simulate tab picks a seed, i.e. one Monte Carlo sample.
spice = 1
Vin: (0,1.5); Vout: (2.5,1.5)
V1: vsource(Vin, (0,0), PULSE(0 5 0 1u 1u 10m 20m), "G₁")
R1: resistor(Vin, Vout, {agauss(1k,50,3)})
C1: capacitor(Vout, (2.5,0), {agauss(1u,0.1u,3)})
line from V1.N to C1.N
ground((1.25,0))
dot at Vin; dot at Vout
"in" above at Vin + (0,0.05)
"out" above at Vout + (0,0.05)
.tran 20u 5m
.measure tran trise TRIG v(Vout) VAL=0.5 RISE=1 TARG v(Vout) VAL=4.5 RISE=1
.PE`,
  },
  {
    id: "sim-behavioural",
    title: {
      en: "B card: absolute value (simulate)",
      pt: "Cartão B: valor absoluto (simular)",
    },
    description: {
      en: "A B source whose voltage is an expression of a node voltage, abs(v(In)), then smoothed by an RC.",
      pt: "Uma fonte B cuja tensão é uma expressão de uma tensão de nó, abs(v(In)), depois alisada por um RC.",
    },
    tags: ["circuits", "simulate"],
    circuits: true,
    source: `.PS
# An ideal full-wave rectifier with a behavioural source (a B card): the
# voltage of B1 is an expression of the node voltages, here the absolute
# value of the input. R2 and C1 smooth it.
spice = 1
In:   (0.5,1.6)
Rect: (4.4,1.6)
Out:  (6.2,1.6)

V1: acsource(In, (In.x,0), SIN(0 5 60))
R1: resistor((1.9,1.6), (1.9,0), 10k)
B1: bvsource(Rect, (Rect.x,0), V=abs(v(In)))
R2: resistor(Rect, Out, 1k)
C1: capacitor(Out, (Out.x,0), 10u)
line from In to R1.P
line from V1.N to C1.N
dot at R1.N; dot at B1.N
"In" above at In + (0,0.05)
"Out" above at Out + (0,0.05)
ground((In.x,0))
.tran 0.1m 50m
.PE`,
  },
  {
    id: "m4-sim-rc",
    title: { en: "Circuit_macros figure that simulates (m4)", pt: "Figura do Circuit_macros que simula (m4)" },
    description: {
      en: "The RC step response drawn with Circuit_macros: libspice.m4 says which elements are SPICE elements, and the Simulate tab runs it.",
      pt: "A resposta ao degrau RC desenhada com o Circuit_macros: o libspice.m4 diz quais elementos são elementos SPICE, e a aba Simular a executa.",
    },
    tags: ["circuits", "macros", "simulate"],
    circuits: false,
    source: `.PS
# A Circuit_macros figure that simulates. libspice.m4 (from dune) wraps an
# element: its SPICE name, its value, then the element as Circuit_macros
# draws it. spice_rev puts the + of the source at the end of its stroke.
cct_init
include(libspice.m4)
spice = 1
elen = 0.75
spice_rev(V1, \`PULSE(0 5 0 1u 1u 10m 20m)', \`source(up_ elen); llabel(-,v,+)')
spice_elem(R1, 1k, \`resistor(right_ elen*1.5); llabel(,R,)')
Out: Here
spice_elem(C1, 1u, \`capacitor(down_ elen); rlabel(,C,)')
line to V1.N
spice_ground
spice_cards(\`.tran 20u 5m
.measure tran trise TRIG v(Out) VAL=0.5 RISE=1 TARG v(Out) VAL=4.5 RISE=1')
.PE`,
  },
  {
    id: "m4-sim-scr",
    title: { en: "Thyristor that latches (m4, subcircuit)", pt: "Tiristor que trava (m4, subcircuito)" },
    description: {
      en: "A Circuit_macros thyristor as a subcircuit of dune's libspice.sub: the gate pulse fires it and it stays on. The Simulate tab runs it.",
      pt: "Um tiristor do Circuit_macros como subcircuito do libspice.sub do dune: o pulso no gate o dispara e ele continua ligado. A aba Simular o executa.",
    },
    tags: ["circuits", "macros", "simulate"],
    circuits: false,
    source: `.PS
# An element SPICE has no device for is a subcircuit. spice_sub takes the
# element and the terminals it names, in the order of the .subckt line
# (anode, cathode, gate); libspice.sub, from dune, has the body.
cct_init
include(libspice.m4)
spice = 1
elen = 0.75
spice_rev(V1, DC 10, \`source(up_ elen); llabel(-,$v_s$,+)')
spice_elem(R1, 100, \`resistor(right_ elen); llabel(,$R_1$,)')
A: Here
spice_sub(X1, sp_scr, \`thyristor(down_ elen)', A, K, G) with .P1 at A
line from X1.P2 to (X1.P2.x, V1.N.y) then to V1.N
spice_ground
line from X1.P3 right_ elen/4
Gate: Here
spice_elem(R2, 1k, \`resistor(right_ elen); llabel(,$R_2$,)')
drop = Here.y - V1.N.y
spice_elem(V2, \`PULSE(0 5 1m 1u 1u 1m 1)', \`source(down_ drop); llabel(+,$v_g$,-)')
spice_ground
spice_cards(\`.include libspice.sub
.tran 10u 4m
.measure tran before FIND v(A) AT=0.5m
.measure tran after FIND v(A) AT=3.5m')
.PE`,
  },
  {
    id: "m4-sim-motor",
    title: { en: "DC motor running up (m4, subcircuit)", pt: "Motor CC acelerando (m4, subcircuito)" },
    description: {
      en: "A Circuit_macros motor as the sp_motor subcircuit of dune's libspice.sub: armature and mechanics, with the speed as the voltage of an inner node.",
      pt: "Um motor do Circuit_macros como o subcircuito sp_motor do libspice.sub do dune: armadura e mecânica, com a velocidade como a tensão de um nó interno.",
    },
    tags: ["circuits", "macros", "simulate"],
    circuits: false,
    source: `.PS
# A motor has no SPICE device: sp_motor (dune's libspice.sub) models the
# armature (r, l), the constant k, the inertia j and the friction b. Its
# speed, in rad/s, is the voltage of the inner node x1.w; .save names what
# the plot opens with.
cct_init
include(libspice.m4)
spice = 1
elen = 0.75
spice_rev(V1, \`PULSE(0 12 0 1u 1u 1 2)', \`source(up_ elen); llabel(-,$v_s$,+)')
line right_ elen
spice_sub2(X1, sp_motor, \`ttmotor(down_ elen)')
line to V1.N
spice_ground
spice_cards(\`.include libspice.sub
.tran 1m 200m
.save v(x1.w) i(V1)
.measure tran speed FIND v(x1.w) AT=200m
.measure tran current FIND i(V1) AT=200m')
.PE`,
  },
  {
    id: "m4-sim-diac",
    title: { en: "DIAC breaking over both ways (m4, subcircuit)", pt: "DIAC disparando nos dois sentidos (m4, subcircuito)" },
    description: {
      en: "A Circuit_macros sbs as the sp_diac subcircuit: it blocks up to vbo = 8 V in either direction, then holds about a volt.",
      pt: "Um sbs do Circuit_macros como o subcircuito sp_diac: bloqueia até vbo = 8 V nos dois sentidos e depois segura cerca de um volt.",
    },
    tags: ["circuits", "macros", "simulate"],
    circuits: false,
    source: `.PS
# A DIAC has no SPICE device: sp_diac (dune's libspice.sub) is two latches
# back to back. The source ramps to +20 V and then to -20 V; the output
# follows it up to the breakover voltage vbo and collapses, either way.
cct_init
include(libspice.m4)
spice = 1
elen = 0.75
spice_rev(V1, PWL(0 0 10m 20 20m 0 30m -20), \`source(up_ elen); llabel(-,$v_s$,+)')
spice_elem(R1, 1k, \`resistor(right_ elen); llabel(,$R_1$,)')
Out: Here
spice_sub2(X1, sp_diac vbo=8, \`sbs(down_ elen)')
line to V1.N
spice_ground
spice_cards(\`.include libspice.sub
.tran 10u 30m
.measure tran top MAX v(Out)
.measure tran bottom MIN v(Out)')
.PE`,
  },
  {
    id: "m4-sim-ujt",
    title: { en: "Unijunction relaxation oscillator (m4, subcircuit)", pt: "Oscilador de relaxação com unijunção (m4, subcircuito)" },
    description: {
      en: "A Circuit_macros ujt as the sp_ujt subcircuit: the capacitor charges through R1 to the firing point and the emitter discharges it, again and again.",
      pt: "Um ujt do Circuit_macros como o subcircuito sp_ujt: o capacitor carrega por R1 até o ponto de disparo e o emissor o descarrega, repetidamente.",
    },
    tags: ["circuits", "macros", "simulate"],
    circuits: false,
    source: `.PS
# A unijunction transistor has no SPICE device: sp_ujt (dune's libspice.sub)
# is a behavioural model. C1 charges through R1; at the peak point the
# emitter conducts and empties it into R3. Change R1 or C1 to move the period.
cct_init
include(libspice.m4)
spice = 1
elen = 0.75
spice_sub(X1, sp_ujt, \`ujt(up_ elen)', E, B1, B2)
line from X1.P3 up_ elen/4
spice_elem(R2, 100, \`resistor(up_ elen); rlabel(,$R_2$,)')
Top: Here
line from X1.P2 down_ elen/4
spice_elem(R3, 47, \`resistor(down_ elen); llabel(,$R_3$,)')
gy = Here.y
spice_ground
line from X1.P1 left_ elen
Em: Here
drop = Here.y - gy
spice_elem(C1, 100n, \`capacitor(down_ drop); rlabel(,$C_1$,)')
spice_ground
move to Em
rise = Top.y - Here.y
spice_elem(R1, 10k, \`resistor(up_ rise); llabel(,$R_1$,)')
line to Top
line right_ elen
drop = Here.y - gy
spice_elem(V1, DC 12, \`source(down_ drop); llabel(+,$V_s$,-)')
spice_ground
spice_cards(\`.include libspice.sub
.ic v(Em)=0
.tran 5u 10m uic
.measure tran peak MAX v(Em) FROM=5m TO=10m
.measure tran valley MIN v(Em) FROM=5m TO=10m')
.PE`,
  },
  {
    id: "m4-sim-adcdac",
    title: { en: "Eight bits there and back: ADC into DAC (m4, subcircuits)", pt: "Oito bits de ida e volta: ADC e DAC (m4, subcircuitos)" },
    description: {
      en: "A Circuit_macros adc and dac as sp_adc8 and sp_dac8, ten pins each: the output follows the input in steps of 1/256 of the reference.",
      pt: "Um adc e um dac do Circuit_macros como sp_adc8 e sp_dac8, dez pinos cada: a saída acompanha a entrada em degraus de 1/256 da referência.",
    },
    tags: ["circuits", "macros", "simulate"],
    circuits: false,
    source: `.PS
# Converters have no SPICE device: sp_adc8 and sp_dac8 (dune's libspice.sub)
# take the input, the reference and eight bits. The sweep runs the input over
# a quarter of a volt in fine steps: the output climbs a staircase whose step
# is the reference over 256 (8 V / 256 = 31.25 mV). .save names what the plot
# opens with; the other nodes are a click away.
cct_init
include(libspice.m4)
spice = 1
elen = 0.75
spice_sub(X1, sp_adc8, \`adc(,elen*1.5,1,1,8)', In1, N1, Out1, Out2, Out3, Out4, Out5, Out6, Out7, Out8)
spice_sub(X2, sp_dac8, \`dac(,elen*1.5,8,1,1)', In1, In2, In3, In4, In5, In6, In7, In8, N1, Out1) with .T.NW at X1.T.NE + (elen, 0)
line from X1.P3 to X2.P1
line from X1.P4 to X2.P2
line from X1.P5 to X2.P3
line from X1.P6 to X2.P4
line from X1.P7 to X2.P5
line from X1.P8 to X2.P6
line from X1.P9 to X2.P7
line from X1.P10 to X2.P8
line from X1.P1 left_ elen/2
In: Here
spice_elem(V1, DC 0, \`source(down_ elen); rlabel(+,$v_i$,-)')
gy = Here.y
spice_ground
line from X1.P2 up_ elen/2
Ref: Here
line to (X2.P9.x, Here.y) then to X2.P9
line from Ref left_ elen*2.5
drop = Here.y - gy
spice_elem(V2, DC 8, \`source(down_ drop); rlabel(+,$V_r$,-)')
spice_ground
line from X2.P10 right_ elen/2
Out: Here
drop = Here.y - gy
spice_elem(R1, 10k, \`resistor(down_ drop); llabel(,$R_1$,)')
spice_ground
spice_cards(\`.include libspice.sub
.dc V1 4 4.25 1m
.save v(In) v(Out)')
.PE`,
  },
  {
    id: "m4-sim-scs",
    title: { en: "Silicon controlled switch fired by its anode gate (m4, subcircuit)", pt: "Chave controlada de silício disparada pelo gate de anodo (m4, subcircuito)" },
    description: {
      en: "A Circuit_macros scs written as a two-terminal element with its gates inside the block (spice_subt), as the sp_scs subcircuit: a pulse that pulls the anode gate down turns it on.",
      pt: "Um scs do Circuit_macros escrito como elemento de dois terminais com os gates dentro do bloco (spice_subt), como o subcircuito sp_scs: um pulso que puxa o gate de anodo para baixo o liga.",
    },
    tags: ["circuits", "macros", "simulate"],
    circuits: false,
    source: `.PS
# scs(down_ elen,,T) is a two-terminal element that keeps its gates inside:
# spice_subt names the terminals of the subcircuit (anode, cathode, gate,
# anode gate) and leaves the drawing on its path. Before the pulse the switch
# blocks 10 V; after it, it stays on with under a volt across it.
cct_init
include(libspice.m4)
spice = 1
elen = 0.75
spice_rev(V1, DC 10, \`source(up_ elen); llabel(-,$v_s$,+)')
spice_elem(R1, 100, \`resistor(right_ elen*1.75); llabel(,$R_1$,)')
A: Here
spice_subt(X1, sp_scs, \`scs(down_ elen,,T)', A, K, G, Ga)
line to V1.N
spice_ground
line from X1.P4 right_ elen/4
spice_elem(R2, 1k, \`resistor(right_ elen); llabel(,$R_2$,)')
drop = Here.y - V1.N.y
spice_elem(V2, PULSE(10 5 1m 1u 1u 1m 1), \`source(down_ drop); llabel(+,$v_g$,-)')
spice_ground
line from X1.P3 left_ elen/2
spice_elem(R3, 1k, \`resistor(down_ X1.P3.y - V1.N.y); rlabel(,$R_3$,)')
spice_cards(\`.include libspice.sub
.tran 10u 4m
.measure tran before FIND v(A) AT=0.5m
.measure tran after FIND v(A) AT=3.5m')
.PE`,
  },
  {
    id: "geo-callout",
    title: { en: "Map: callout", pt: "Mapa: chamada" },
    description: {
      en: "A declared anchor (geo_lon/geo_lat) and geo_scale pin the drawing to Recife's Marco Zero — open the Map tab.",
      pt: "Uma âncora declarada (geo_lon/geo_lat) e geo_scale prendem o desenho ao Marco Zero do Recife — abra a aba Mapa.",
    },
    tags: ["maps"],
    circuits: false,
    // rpic-lang examples/geo/callout.pic
    source: `# A callout pinned to one place.
#
# geo_lon/geo_lat place the pic origin (0,0) on the Earth — here Recife's
# Marco Zero — and geo_scale says how many metres one inch of the drawing is.
# Everything else is ordinary pic; \`rpic --geojson callout.pic\` turns it into
# a FeatureCollection whose dot sits at the anchor and whose box and arrow
# are polygons/lines a few hundred metres north-east of it. The box carries
# class "screen": a map consumer may keep it screen-anchored.
geo_lon = -34.8711
geo_lat = -8.0631
geo_scale = 400          # metres per inch

dot at (0, 0) rad 0.04
B: box "Marco Zero" "Recife" wid 1.3 ht 0.5 at (1.4, 0.9) fill 0.95 class "screen"
arrow from B.sw to (0.06, 0.06) thick 1.2`,
  },
  {
    id: "geo-arrow",
    title: { en: "Map: arrow between features", pt: "Mapa: seta entre lugares" },
    description: {
      en: "Two control points (Recife_lon/_lat, Olinda_lon/_lat) fix scale and bearing on their own.",
      pt: "Dois pontos de controle (Recife_lon/_lat, Olinda_lon/_lat) fixam escala e rumo sozinhos.",
    },
    tags: ["maps"],
    circuits: false,
    // rpic-lang examples/geo/arrow-between-features.pic
    source: `# An arrow between two named features.
#
# Each feature is a pic place with its coordinates as <Label>_lon/_lat.
# Two such control points fix the whole registration — scale and bearing are
# derived from where Recife and Olinda sit on the canvas versus on the Earth —
# so nothing else about the map needs declaring. Draw in any convenient units:
# the geodesic distance between the two (≈ 6.3 km) is what the GeoJSON gets.
Recife: (0, 0)
Recife_lon = -34.8711
Recife_lat = -8.0631
Olinda: (0.6, 1.6)
Olinda_lon = -34.8553
Olinda_lat = -8.0089

dot at Recife rad 0.04
dot at Olinda rad 0.04
arrow from Recife to Olinda thick 1.5 color "firebrick"
"Recife" below at Recife + (0, -0.05)
"Olinda" above at Olinda + (0, 0.05)
"6.3 km" ljust at 0.5 <Recife, Olinda> + (0.1, 0)`,
  },
  {
    id: "geo-radius",
    title: { en: "Map: geodesic radius", pt: "Mapa: raio geodésico" },
    description: {
      en: "geo_scale = 1000 makes a circle of radius 2 a true 2 km circle on the ellipsoid.",
      pt: "geo_scale = 1000 faz do círculo de raio 2 um círculo de 2 km de verdade no elipsoide.",
    },
    tags: ["maps"],
    circuits: false,
    // rpic-lang examples/geo/radius.pic
    source: `# A geodesic radius.
#
# With geo_scale = 1000 (one inch = one kilometre) the circle of radius 2 is a
# 2 km circle around the anchor. Because the plane is densified before the
# points go to longitude/latitude, every vertex of the polygon is 2 000 m from
# the centre along the ellipsoid — not a circle in degree space.
geo_lon = -34.8711
geo_lat = -8.0631
geo_scale = 1000         # metres per inch

C: circle rad 2 at (0, 0) dashed fill 0.97
dot at C.c rad 0.04
line from C.c to C.e thin
"2 km" above at 0.5 <C.c, C.e>`,
  },
  {
    id: "geo-site-plan",
    title: { en: "Map: site plan by two corners", pt: "Mapa: planta por dois cantos" },
    description: {
      en: "A sketch in metres registered by two surveyed corners — rotated to true north by the fit.",
      pt: "Um croqui em metros registrado por dois cantos medidos — girado ao norte verdadeiro pelo ajuste.",
    },
    tags: ["maps"],
    circuits: false,
    // rpic-lang examples/geo/two-control-points.pic
    source: `# Registering a sketch by two surveyed corners.
#
# A site plan drawn in metres (scale = 10 puts ten pic units in one inch),
# oriented however was convenient on paper. Two corners whose coordinates were
# surveyed, A and B, register the drawing: scale and bearing come out of the
# fit, so the plan lands on the map rotated to true north on its own.
scale = 10
margin = 2.5             # canvas margin so the corner labels are not clipped

A: (0, 0)
A_lon = -34.8716
A_lat = -8.0608
B: (40, 25)
B_lon = -34.87155
B_lat = -8.06030

Yard: box wid 40 ht 25 with .sw at A
Shed: box "shed" wid 12 ht 8 with .sw at A + (3, 3) fill 0.85
Tank: circle "tank" rad 4 at A + (30, 17) fill 0.9
line from Shed.e to Tank.w dashed
dot at A rad 0.4
dot at B rad 0.4
"A" at A + (-1.5, -1.5)
"B" at B + (1.5, 1.5)`,
  },
];

export function findExample(id: string): Example | undefined {
  return examples.find((e) => e.id === id);
}
