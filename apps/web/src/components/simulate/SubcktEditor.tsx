import type { ReactNode } from "react";
import type { SubcktInstance } from "@/lib/simSubckt";
import { useI18n } from "@/lib/i18n";
import { FieldsEditor, type FieldRow } from "./FieldsEditor";

interface SubcktEditorProps {
  sub: SubcktInstance;
  /** Escreve `text` no parâmetro `name` (no fonte; a sessão reabre). */
  onCommit: (name: string, text: string) => void;
  onClose: () => void;
  anchor: { left: number; top: number } | null;
  mobileTop?: ReactNode;
}

/** Editor dos parâmetros de uma instância de subcircuito (`sp_diac vbo=8`):
 *  um campo por parâmetro — os escritos na figura e os que a linha `.subckt`
 *  define, estes com o valor padrão até serem editados. */
export function SubcktEditor({ sub, onCommit, onClose, anchor, mobileTop }: SubcktEditorProps) {
  const { t } = useI18n();
  const rows: FieldRow[] = sub.params.map((p) => ({
    key: p.name,
    label: p.name,
    code: p.text === "" ? t("sim.sub.default") : "",
    text: p.text,
    placeholder: p.fallback ?? undefined,
    readOnly: p.readOnly,
    unit: "",
    ariaLabel: t("sim.wave.field", { name: p.name, refdes: sub.refdes }),
    testId: `sim-sub-${p.name}`,
  }));
  return (
    <FieldsEditor
      testId="sim-sub"
      refdes={sub.refdes}
      kind={sub.subckt}
      about={sub.about || undefined}
      rows={rows}
      onCommit={onCommit}
      onClose={onClose}
      dialogLabel={t("sim.sub.edit", { refdes: sub.refdes })}
      closeLabel={t("sim.sub.close")}
      roTitle={t("sim.wave.ro")}
      hint={t("sim.sub.hint")}
      anchor={anchor}
      mobileTop={mobileTop}
    />
  );
}
