import type { ReactNode } from "react";
import type { SourceWaveform, WaveArg, WaveQuantity } from "@/lib/simWaveform";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { FieldsEditor, type FieldRow } from "./FieldsEditor";

/** Nome legível de cada argumento (o nome SPICE vai ao lado, em mono). */
const LABEL: Readonly<Record<string, MessageKey>> = {
  v1: "sim.wave.v1",
  v2: "sim.wave.v2",
  td: "sim.wave.td",
  tr: "sim.wave.tr",
  tf: "sim.wave.tf",
  pw: "sim.wave.pw",
  per: "sim.wave.per",
  np: "sim.wave.np",
  vo: "sim.wave.vo",
  va: "sim.wave.va",
  freq: "sim.wave.freq",
  theta: "sim.wave.theta",
  phase: "sim.wave.phase",
  td1: "sim.wave.td1",
  tau1: "sim.wave.tau1",
  td2: "sim.wave.td2",
  tau2: "sim.wave.tau2",
  fc: "sim.wave.fc",
  mdi: "sim.wave.mdi",
  fs: "sim.wave.fs",
  phasec: "sim.wave.phasec",
  phases: "sim.wave.phases",
};

/** Chave do rótulo de um argumento (no PWL, `t3`/`v3` = tempo/valor). */
export function waveArgLabel(wave: SourceWaveform, arg: WaveArg): MessageKey {
  if (wave.fn === "pwl") return arg.quantity === "time" ? "sim.wave.pwlT" : "sim.wave.pwlV";
  return LABEL[arg.name] ?? "sim.wave.other";
}

function unitOf(q: WaveQuantity, level: string): string {
  switch (q) {
    case "level":
      return level;
    case "time":
      return "s";
    case "freq":
      return "Hz";
    case "damping":
      return "1/s";
    case "angle":
      return "°";
    default:
      return "";
  }
}

interface WaveformEditorProps {
  wave: SourceWaveform;
  /** Escreve `text` no argumento `index` (no fonte; a sessão reabre). */
  onCommit: (index: number, text: string) => void;
  onClose: () => void;
  /** Posição (px, relativa ao contêiner da figura) no desktop; no celular o
   *  editor é um bottom sheet e ignora isto. */
  anchor: { left: number; top: number } | null;
  /** Só no celular: conteúdo acima dos campos (as medidas, que o sheet cobriria). */
  mobileTop?: ReactNode;
}

/** Editor da forma de onda de uma fonte (`PULSE`, `SIN`, `EXP`, `SFFM`,
 *  `PWL`): um campo por argumento grafado, em notação SPICE (`1u`, `10m`).
 *  Enter ou sair do campo escreve o argumento no fonte; Esc desfaz o que foi
 *  digitado e, de novo, fecha. */
export function WaveformEditor({ wave, onCommit, onClose, anchor, mobileTop }: WaveformEditorProps) {
  const { t } = useI18n();
  const rows: FieldRow[] = wave.args.map((arg: WaveArg) => {
    const name = t(waveArgLabel(wave, arg));
    return {
      key: String(arg.index),
      label: name,
      code: arg.name,
      text: arg.text,
      readOnly: arg.value === null,
      unit: unitOf(arg.quantity, wave.unit),
      ariaLabel: t("sim.wave.field", { name, refdes: wave.refdes }),
      testId: `sim-wave-${arg.name}`,
    };
  });
  return (
    <FieldsEditor
      testId="sim-wave"
      refdes={wave.refdes}
      kind={wave.fn.toUpperCase()}
      rows={rows}
      onCommit={(key, text) => onCommit(Number(key), text)}
      onClose={onClose}
      dialogLabel={t("sim.wave.edit", { refdes: wave.refdes })}
      closeLabel={t("sim.wave.close")}
      roTitle={t("sim.wave.ro")}
      hint={t("sim.wave.hint")}
      anchor={anchor}
      mobileTop={mobileTop}
    />
  );
}
