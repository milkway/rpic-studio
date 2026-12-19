// Rótulos `$…$` na figura da simulação: o build com matemática do dune os
// compõe quando a figura os tem, e extração e desenho pedem igual.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { beforeAll, describe, expect, it } from "vitest";
import { ensureDune, extractPic, openSession, renderPic } from "@/lib/dune";

const require = createRequire(import.meta.url);

const FIG = `.PS
spice = 1
Vin: (0,1.5); Vout: (2.5,1.5)
V1: vsource(Vin, (0,0), DC 5)
R1: resistor(Vin, Vout, 1k)
R2: resistor(Vout, (2.5,0), 1k)
line from V1.N to R2.N
ground((1.25,0))
"$R_1$" above at R1.c + (0,0.15)
.op
.PE
`;

beforeAll(async () => {
  await ensureDune(
    readFileSync(require.resolve("@strategicprojects/dune-sim/pkg/dune_wasm_math_bg.wasm")),
    true,
  );
});

describe("rótulos TeX na figura da simulação", () => {
  it("compõe o rótulo: nenhum cifrão sobra no desenho", () => {
    const svg = renderPic(FIG);
    expect(svg).not.toContain("$");
    expect(renderPic(FIG, { texlabels: false })).toContain("$R_1$");
  });

  it("o mapa da extração é o da página do desenho composto", () => {
    const svg = renderPic(FIG);
    const h = Number(/ height="([0-9.]+)"/.exec(svg)![1]);
    expect(extractPic(FIG).map.canvas.h * 96).toBeCloseTo(h, 3);
    const session = openSession(FIG);
    try {
      expect(session.pic!.map.canvas.h * 96).toBeCloseTo(h, 3);
    } finally {
      session.free();
    }
  });

  it("figura sem `$…$` sai como antes", () => {
    const plain = FIG.replace('"$R_1$"', '"R1"');
    expect(renderPic(plain)).toBe(renderPic(plain, { texlabels: false }));
  });
});
