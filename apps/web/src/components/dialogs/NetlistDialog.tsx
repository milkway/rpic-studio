import { useRef, useState } from "react";
import { Dialog, DialogContent, DialogClose, DialogFooter } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { useI18n } from "@/lib/i18n";
import { drawDeck, type DrawCard, type DrawLayout } from "@/lib/drawClient";

interface NetlistDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** A figura pronta (fonte pic com `spice = 1`): vira o documento. */
  onDrawn: (pic: string) => void;
}

interface Problem {
  message: string;
  cards: DrawCard[];
}

/** Netlist SPICE → figura: cola ou abre um deck, o dune o escreve como
 *  figura pic que extrai de volta ao mesmo circuito, e ela vira o documento. */
export function NetlistDialog({ open, onOpenChange, onDrawn }: NetlistDialogProps) {
  const { t } = useI18n();
  const [deck, setDeck] = useState("");
  const [layout, setLayout] = useState<DrawLayout>("auto");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const draw = async () => {
    setBusy(true);
    setProblem(null);
    setNote(null);
    const out = await drawDeck(deck, layout);
    setBusy(false);
    if (!out.ok) {
      setProblem({
        message: out.kind === "draw" ? t("netlist.cannot") : out.message,
        cards: out.cards,
      });
      return;
    }
    if (out.drawn.subckts !== null) {
      // a figura lê as definições de um arquivo à parte, que o studio não tem
      setNote(t("netlist.subckts"));
      return;
    }
    onDrawn(out.drawn.pic);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={t("netlist.title")}
        description={t("netlist.desc")}
        className="w-[min(94vw,680px)]"
      >
        <textarea
          autoFocus
          value={deck}
          onChange={(e) => setDeck(e.target.value)}
          placeholder={t("netlist.placeholder")}
          spellCheck={false}
          data-testid="netlist-text"
          className="h-56 w-full resize-y rounded-(--radius-sm) border border-(--color-border-strong) bg-(--color-surface) p-3 font-mono text-[13px] leading-5 text-(--color-text) outline-none focus:border-(--color-accent)"
        />
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-(--color-text-body)">
          <input
            ref={file}
            type="file"
            accept=".cir,.sp,.spice,.net,.ckt,.txt,text/plain"
            className="hidden"
            data-testid="netlist-file"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) setDeck(await f.text());
              e.target.value = "";
            }}
          />
          <Button variant="ghost" size="sm" onClick={() => file.current?.click()}>
            {t("netlist.openFile")}
          </Button>
          <label className="ml-auto flex items-center gap-2">
            {t("netlist.layout")}
            <select
              value={layout}
              onChange={(e) => setLayout(e.target.value as DrawLayout)}
              data-testid="netlist-layout"
              className="h-8 rounded-(--radius-sm) border border-(--color-border-strong) bg-(--color-surface) px-2 text-sm text-(--color-text)"
            >
              <option value="auto">{t("netlist.layoutAuto")}</option>
              <option value="wired">{t("netlist.layoutWired")}</option>
              <option value="grid">{t("netlist.layoutGrid")}</option>
            </select>
          </label>
        </div>
        {problem ? (
          <div
            role="alert"
            data-testid="netlist-problem"
            className="mt-3 max-h-40 overflow-y-auto rounded-(--radius-sm) border border-(--color-border-strong) p-3 text-sm text-(--color-text-body)"
          >
            <p className="font-medium text-(--color-text)">{problem.message}</p>
            {problem.cards.length > 0 ? (
              <ul className="mt-1 list-disc pl-5">
                {problem.cards.map((c, i) => (
                  <li key={i}>
                    {c.line !== null ? `${t("netlist.line", { line: String(c.line) })}: ` : ""}
                    {c.text}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
        {note ? (
          <p role="alert" data-testid="netlist-note" className="mt-3 text-sm text-(--color-text-body)">
            {note}
          </p>
        ) : null}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">{t("netlist.cancel")}</Button>
          </DialogClose>
          <Button
            variant="primary"
            onClick={draw}
            disabled={busy || deck.trim() === ""}
            data-testid="netlist-draw"
          >
            {busy ? t("netlist.drawing") : t("netlist.draw")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
