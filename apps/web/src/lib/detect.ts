// Detecção automática de recursos a partir do código pic:
// - biblioteca de circuitos: chamada a qualquer macro pública da std
//   (extraídas de rpic/crates/core/src/std/circuits.pic)
// - texlabels: rótulo inteiramente delimitado por $…$ (math TeX)

const CIRCUIT_MACROS = [
  "ac_source",
  "ammeter",
  "and_gate",
  "antenna",
  "battery",
  "bell",
  "buffer",
  "bus",
  "capacitor",
  "chassis_ground",
  "clabel",
  "crystal",
  "current",
  "current_source",
  "diode",
  "ebox",
  "fuse",
  "generator",
  "ground",
  "hop",
  "ic_block",
  "iec_resistor",
  "iecgate",
  "ieee_and",
  "ieee_buf",
  "ieee_or",
  "ieee_xor",
  "inductor",
  "isource",
  "isource_ctrl",
  "lamp",
  "ldr",
  "led",
  "meter",
  "microphone",
  "motor",
  "mux",
  "nand_gate",
  "njfet",
  "nmos",
  "nor_gate",
  "not_gate",
  "npn",
  "ohmmeter",
  "opamp",
  "or_gate",
  "photodiode",
  "phototransistor",
  "pjfet",
  "pmos",
  "pnp",
  "polcap",
  "potentiometer",
  "pushbutton",
  "relay",
  "resistor",
  "schottky",
  "signal_ground",
  "solar_cell",
  "spark_gap",
  "spdt",
  "speaker",
  "switch",
  "terminal",
  "thermistor",
  "thermocouple",
  "tline",
  "transformer",
  "varcap",
  "varind",
  "varistor",
  "vdd",
  "voltage",
  "voltage_source",
  "voltmeter",
  "vsource_ctrl",
  "wire",
  "xnor_gate",
  "xor_gate",
  "zener",
] as const;

const CIRCUIT_CALL = new RegExp(`\\b(?:${CIRCUIT_MACROS.join("|")})\\s*\\(`);
const STRING_RE = /"(?:\\.|[^"\\])*"/g;

/** Remove strings e comentários — evita falso positivo em rótulos e notas. */
function stripStringsAndComments(source: string): string {
  return source.replace(STRING_RE, '""').replace(/#[^\n]*/g, "");
}

/** O código chama alguma macro da biblioteca de circuitos? */
export function detectCircuits(source: string): boolean {
  // um `define nome` próprio do usuário vence a biblioteca; ainda assim,
  // habilitar circuits é inofensivo (a lib só define macros)
  return CIRCUIT_CALL.test(stripStringsAndComments(source));
}

/** Existe rótulo inteiramente delimitado por $…$ (math TeX)? */
export function detectTexLabels(source: string): boolean {
  for (const match of source.matchAll(STRING_RE)) {
    const content = match[0].slice(1, -1).trim();
    if (/^\$[^$]+\$$/.test(content)) return true;
  }
  return false;
}

const SPICE_MARK = /(?:^|;)[ \t]*spice[ \t]*=[ \t]*1(?![\w.])/m;

/** A figura está marcada para simulação (`spice = 1`, convenção do dune)?
 *  Detecção barata, como `detectTexLabels`: ignora strings e comentários; o
 *  extrator do dune é quem decide de verdade (diagnóstico `not-marked`). */
export function detectSpice(source: string): boolean {
  return SPICE_MARK.test(stripStringsAndComments(source));
}

// Registro geográfico (geopic, rpic ≥ 0.14): âncora `geo_lon`/`geo_lat` ou
// pontos de controle `<Label>_lon`/`<Label>_lat` atribuídos no início de uma
// statement — linha, após `;`, ou abrindo um bloco (`[`, `{`, `then`): atribuir
// dentro de bloco é pic legal e as variáveis são globais. Rótulos pic começam
// com maiúscula. (Falso positivo é barato: o painel mostra `no_registration`.)
const GEO_MARK =
  /(?:^|;|\[|\{|\bthen\b)[ \t]*(?:geo_lon|geo_lat|[A-Z][A-Za-z0-9_]*_(?:lon|lat))[ \t]*=(?!=)/m;

/** A fonte é georreferenciada (geopic)? Só então o painel de mapa aparece e o
 *  build geo do wasm é baixado. Ignora strings e comentários; quem decide de
 *  verdade é o `compileGeoJSON` (erro `no_registration`). */
export function detectGeo(source: string): boolean {
  return GEO_MARK.test(stripStringsAndComments(source));
}

// Fonte m4 (Circuit_macros): o texto passa pelo m4 (rm4, num worker) antes
// do pic. Marcador explícito na 1ª linha — `# rpic: m4` liga, `# rpic: pic`
// desliga (`#` é comentário no m4 E no pic) — senão um inicializador do
// Circuit_macros no início de uma linha. Sem parênteses obrigatórios
// (`cct_init` basta); `cct_init = 2` e `define cct_init {…}` são pic comum.
const M4_MARK = /^[ \t]*#[ \t]*rpic:[ \t]*(m4|pic)\b/;
const M4_INIT = /^[ \t]*(?:cct|gen|log|darrow|threeD|sfg)_init\b(?![ \t]*:?=)/m;
// um documento pic que DEFINE uma macro com esse nome não é m4
const PIC_DEFINES_INIT = /^[ \t]*define[ \t]+(?:cct|gen|log|darrow|threeD|sfg)_init\b/m;

/** Marcador de 1ª linha que LIGA o modo m4 (o botão "novo documento m4" o escreve). */
export const M4_MARKER = "# rpic: m4";

/** O documento é m4 (Circuit_macros)? */
export function detectM4(source: string): boolean {
  const first = source.slice(0, source.indexOf("\n") === -1 ? undefined : source.indexOf("\n"));
  const mark = M4_MARK.exec(first);
  if (mark) return mark[1] === "m4";
  return !PIC_DEFINES_INIT.test(source) && M4_INIT.test(source);
}
