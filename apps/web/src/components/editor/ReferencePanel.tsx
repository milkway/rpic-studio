import { useMemo, useState } from "react";
import { BookOpen, CornerDownLeft } from "lucide-react";
import { cn } from "@rpic/design-system";
import { Button } from "@/components/ui/Button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/Popover";
import { Tip } from "@/components/ui/Tooltip";
import { entriesFor, localized, type HelpContext, type HelpEntry, type HelpKind } from "@/lib/editorHelp";
import { useI18n, type MessageKey } from "@/lib/i18n";

interface ReferencePanelProps {
  /** O que vale para o documento (fonte m4, figura simulável). */
  context: HelpContext;
  /** Insere o texto no cursor do editor. */
  onInsert: (text: string) => void;
}

const KIND_KEY: Record<HelpKind, MessageKey> = {
  element: "reference.kind.element",
  libspice: "reference.kind.libspice",
  subckt: "reference.kind.subckt",
  cm: "reference.kind.cm",
  wave: "reference.kind.wave",
  card: "reference.kind.card",
  function: "reference.kind.function",
};
const ORDER: HelpKind[] = ["element", "libspice", "subckt", "cm", "wave", "card", "function"];

/** O que vem depois do nome na lista: os argumentos da chamada. Num elemento
 *  da figura a assinatura começa pelo rótulo (`R1: resistor(P, N, …)`). */
export function argsOf(entry: HelpEntry): string {
  const at = entry.signature.indexOf(entry.name);
  return at < 0 ? "" : entry.signature.slice(at + entry.name.length);
}

/** O que o botão Inserir escreve: o exemplo, se houver; senão a chamada. */
export function insertionOf(entry: HelpEntry): string {
  if (entry.example) return entry.example;
  return entry.signature.includes(`${entry.name}(`) ? `${entry.name}(` : entry.name;
}

/** Referência navegável do que uma figura simulável escreve: as macros do
 *  libspice, os subcircuitos, os elementos do Circuit_macros, formas de onda,
 *  cartões e funções — o mesmo catálogo da dica do mouse, em abas, com busca
 *  e um botão que insere no cursor. */
export function ReferencePanel({ context, onInsert }: ReferencePanelProps) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const entries = useMemo(() => entriesFor(context), [context]);
  const kinds = useMemo(() => ORDER.filter((k) => entries.some((e) => e.kind === k)), [entries]);
  const [tab, setTab] = useState<HelpKind | null>(null);
  const kind = tab && kinds.includes(tab) ? tab : kinds[0];
  const q = query.trim().toLowerCase();
  // com busca, todas as famílias; sem ela, a aba
  const shown = entries.filter((e) =>
    q
      ? e.name.toLowerCase().includes(q) || localized(e.text, locale).toLowerCase().includes(q)
      : e.kind === kind,
  );
  if (kinds.length === 0) return null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tip label={t("reference.tip")}>
        <PopoverTrigger asChild>
          <Button variant="ink-ghost" size="sm" data-testid="reference-button">
            <BookOpen size={13} />
            <span className="max-sm:hidden">{t("reference.button")}</span>
          </Button>
        </PopoverTrigger>
      </Tip>
      <PopoverContent
        className="flex max-h-[min(75vh,36rem)] w-[28rem] max-w-[calc(100vw-0.75rem)] flex-col"
        data-testid="reference-panel"
      >
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.currentTarget.value)}
          placeholder={t("reference.search")}
          aria-label={t("reference.search")}
          spellCheck={false}
          data-testid="reference-search"
          className="h-8 w-full shrink-0 rounded-(--radius-sm) border border-(--color-border-strong) bg-(--color-paper) px-2 text-[13px] text-(--color-text)"
        />
        <div role="tablist" className={cn("mt-2 flex shrink-0 flex-wrap gap-1", q && "opacity-40")}>
          {kinds.map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={!q && k === kind}
              data-testid={`reference-tab-${k}`}
              onClick={() => {
                setTab(k);
                setQuery("");
                setPicked(null);
              }}
              className={cn(
                "cursor-pointer rounded-(--radius-sm) px-2 py-0.5 text-[11.5px]",
                !q && k === kind
                  ? "bg-(--color-accent-soft) font-semibold text-(--color-text)"
                  : "text-(--color-text-muted) hover:text-(--color-text)",
              )}
            >
              {t(KIND_KEY[k])}
              <span className="ml-1 font-mono text-[10px] opacity-70">
                {entries.filter((e) => e.kind === k).length}
              </span>
            </button>
          ))}
        </div>
        <ul className="mt-2 min-h-0 flex-1 overflow-y-auto" data-testid="reference-list">
          {shown.length === 0 && (
            <li className="px-1 py-2 text-[12px] text-(--color-text-muted)">{t("reference.none")}</li>
          )}
          {shown.map((e) => {
            const id = `${e.kind}:${e.name}`;
            const isOpen = picked === id;
            return (
              <li key={id} className="border-b border-(--color-border) last:border-b-0">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  data-testid={`reference-item-${e.name}`}
                  onClick={() => setPicked(isOpen ? null : id)}
                  className="flex w-full cursor-pointer items-baseline gap-2 px-1 py-1 text-left hover:bg-(--color-surface-muted)"
                >
                  <span className="shrink-0 font-mono text-[12px] font-semibold text-(--color-text)">{e.name}</span>
                  <span className="min-w-0 truncate font-mono text-[10.5px] text-(--color-text-muted)">
                    {argsOf(e)}
                  </span>
                </button>
                {isOpen && (
                  <div
                    // a explicação e o botão Inserir ficam à vista ao abrir
                    ref={(node) => node?.scrollIntoView?.({ block: "nearest" })}
                    className="px-1 pb-2 text-[12px] leading-snug text-(--color-text-body)"
                    data-testid="reference-detail"
                  >
                    <p className="font-mono text-[11.5px] break-words text-(--color-text)">{e.signature}</p>
                    <p className="mt-1">{localized(e.text, locale)}</p>
                    {e.args && (
                      <dl className="mt-1.5 grid grid-cols-[max-content_1fr] gap-x-2.5 gap-y-0.5">
                        {e.args.map(([name, what]) => (
                          <div key={name} className="contents">
                            <dt className="font-mono text-[11px] text-(--color-text-muted)">{name}</dt>
                            <dd>{localized(what, locale)}</dd>
                          </div>
                        ))}
                      </dl>
                    )}
                    {e.notes && (
                      <pre className="mt-1.5 max-h-40 overflow-auto rounded-(--radius-sm) border border-(--color-border) p-1.5 font-mono text-[10.5px] whitespace-pre-wrap">
                        {e.notes}
                      </pre>
                    )}
                    {e.example && (
                      <pre className="mt-1.5 rounded-(--radius-sm) border border-(--color-border) p-1.5 font-mono text-[10.5px] break-words whitespace-pre-wrap">
                        {e.example}
                      </pre>
                    )}
                    <div className="mt-1.5 flex items-center gap-3">
                      <Button
                        variant="outline"
                        size="sm"
                        data-testid="reference-insert"
                        onClick={() => {
                          onInsert(insertionOf(e));
                          setOpen(false);
                        }}
                      >
                        <CornerDownLeft size={12} />
                        {t("reference.insert")}
                      </Button>
                      {e.url && (
                        <a
                          href={e.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] text-(--color-text-muted) underline decoration-dotted underline-offset-2 hover:text-(--color-text)"
                        >
                          {t("reference.more")} ↗
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
