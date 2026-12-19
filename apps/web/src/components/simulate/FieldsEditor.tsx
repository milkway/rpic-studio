import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@rpic/design-system";
import { LITERAL } from "@/lib/simSource";
import { parseSpiceNumber } from "@/lib/simValues";
import { Button } from "@/components/ui/Button";

/** Um campo: um número SPICE que mora no fonte. */
export interface FieldRow {
  key: string;
  /** Nome legível (1ª coluna). */
  label: string;
  /** Marca em mono ao lado (o nome SPICE do argumento, "default"…). */
  code: string;
  /** Como está no fonte; `""` = não escrito (o campo mostra `placeholder`). */
  text: string;
  placeholder?: string;
  readOnly: boolean;
  unit: string;
  ariaLabel: string;
  testId: string;
}

const valid = (text: string) => {
  const s = text.trim().replace("−", "-");
  return LITERAL.test(s) && parseSpiceNumber(s) !== null;
};

interface FieldsEditorProps {
  /** Prefixo dos test ids (`sim-wave`, `sim-sub`). */
  testId: string;
  refdes: string;
  /** O que o elemento é, ao lado do nome (`PULSE`, `sp_diac`). */
  kind: string;
  /** Uma frase sobre ele, sob o título. */
  about?: string;
  rows: FieldRow[];
  /** Escreve `text` no campo `key` (no fonte; a sessão reabre). */
  onCommit: (key: string, text: string) => void;
  onClose: () => void;
  dialogLabel: string;
  closeLabel: string;
  roTitle: string;
  hint: string;
  /** Posição (px, relativa ao contêiner da figura) no desktop; no celular o
   *  editor é um bottom sheet e ignora isto. */
  anchor: { left: number; top: number } | null;
  /** Só no celular: conteúdo acima dos campos (as medidas, que o sheet cobriria). */
  mobileTop?: ReactNode;
}

/** Editor de campos de um elemento que não tem um valor só (a forma de onda
 *  de uma fonte, os parâmetros de um subcircuito): um campo por número, em
 *  notação SPICE (`1u`, `10m`). Enter ou sair do campo escreve no fonte; Esc
 *  desfaz o que foi digitado e, de novo, fecha. */
export function FieldsEditor({
  testId,
  refdes,
  kind,
  about,
  rows,
  onCommit,
  onClose,
  dialogLabel,
  closeLabel,
  roTitle,
  hint,
  anchor,
  mobileTop,
}: FieldsEditorProps) {
  const firstRef = useRef<HTMLInputElement>(null);
  /** Texto em edição por campo (ausente = o do fonte). */
  const [drafts, setDrafts] = useState<Readonly<Record<string, string>>>({});

  // abre com o foco no 1º campo editável
  useEffect(() => {
    firstRef.current?.focus({ preventScroll: true });
    firstRef.current?.select();
  }, [refdes]);

  const setDraft = (key: string, text: string | null) =>
    setDrafts((cur) => {
      const next = { ...cur };
      if (text === null) delete next[key];
      else next[key] = text;
      return next;
    });
  const commit = (row: FieldRow) => {
    const draft = drafts[row.key];
    if (draft === undefined) return;
    if (!valid(draft)) return; // fica vermelho, nada é escrito
    setDraft(row.key, null);
    if (draft.trim() !== row.text) onCommit(row.key, draft);
  };

  const style = anchor
    ? ({ "--sl-left": `${anchor.left}px`, "--sl-top": `${anchor.top}px` } as CSSProperties)
    : undefined;
  const firstEditable = rows.find((r) => !r.readOnly)?.key;

  return (
    <div
      role="dialog"
      aria-label={dialogLabel}
      data-testid={testId}
      data-refdes={refdes}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          onClose();
        }
      }}
      style={style}
      className={cn(
        "z-40 border-(--color-border) bg-(--color-surface) shadow-(--shadow-pop)",
        // celular: bottom sheet fixo na base da tela
        "fixed inset-x-0 bottom-0 max-h-[70dvh] overflow-y-auto rounded-t-(--radius-md) border-t px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]",
        // desktop: ancorado sob o elemento clicado
        "sm:absolute sm:inset-x-auto sm:bottom-auto sm:max-h-none sm:w-80 sm:rounded-(--radius-md) sm:border sm:px-3 sm:pt-2.5 sm:pb-2.5",
        anchor ? "sm:top-(--sl-top) sm:left-(--sl-left)" : "sm:top-2 sm:left-2",
      )}
    >
      {mobileTop && <div className="mb-2 sm:hidden">{mobileTop}</div>}
      <div className="flex min-w-0 items-center gap-2">
        <span className="font-mono text-[12.5px] font-semibold text-(--color-text)">{refdes}</span>
        <span className="truncate font-mono text-[11px] text-(--color-text-muted)" data-testid={`${testId}-fn`}>
          {kind}
        </span>
        <Button
          variant="ghost"
          size="icon-sm"
          className="ml-auto"
          aria-label={closeLabel}
          onClick={onClose}
          data-testid={`${testId}-close`}
        >
          <X size={13} />
        </Button>
      </div>
      {about && (
        <p className="mt-1 text-[11px] leading-snug text-(--color-text-muted)" data-testid={`${testId}-about`}>
          {about}
        </p>
      )}

      <div className="mt-1.5 grid grid-cols-[minmax(0,1fr)_auto_auto_1.75rem] items-center gap-x-2 gap-y-1">
        {rows.map((row) => {
          const draft = drafts[row.key];
          const invalid = draft !== undefined && draft.trim() !== row.text && !valid(draft);
          return (
            <div key={row.key} className="contents" data-testid={`${testId}-row`}>
              <span className="truncate text-[12px] text-(--color-text-body)">{row.label}</span>
              <span className="font-mono text-[10.5px] text-(--color-text-muted) uppercase">{row.code}</span>
              <input
                ref={row.key === firstEditable ? firstRef : undefined}
                type="text"
                inputMode="decimal"
                spellCheck={false}
                readOnly={row.readOnly}
                title={row.readOnly ? roTitle : undefined}
                aria-label={row.ariaLabel}
                aria-invalid={invalid || undefined}
                value={draft ?? row.text}
                placeholder={row.placeholder}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => setDraft(row.key, e.currentTarget.value)}
                onBlur={() => {
                  commit(row);
                  setDraft(row.key, null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    commit(row);
                  } else if (e.key === "Escape" && draft !== undefined) {
                    e.stopPropagation();
                    setDraft(row.key, null);
                  }
                }}
                className={cn(
                  "h-7 w-20 rounded-(--radius-sm) border bg-(--color-paper) px-1.5 text-right font-mono text-[12px] text-(--color-text) tabular-nums",
                  invalid ? "border-(--color-danger)" : "border-(--color-border-strong)",
                  row.readOnly && "cursor-not-allowed opacity-60",
                )}
                data-testid={row.testId}
              />
              <span className="font-mono text-[11px] text-(--color-text-muted)">{row.unit}</span>
            </div>
          );
        })}
      </div>

      <p className="mt-2 text-[10px] leading-tight text-(--color-text-muted) max-sm:hidden">{hint}</p>
    </div>
  );
}
