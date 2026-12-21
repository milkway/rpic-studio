import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { BookOpen, ChevronDown, CircuitBoard, Copy, Eraser, SlidersHorizontal } from "lucide-react";
import { cn } from "@rpic/design-system";
import { AppShell } from "@/components/app-shell/AppShell";
import { CodePane, type CodePaneHandle } from "@/components/editor/CodePane";
import { explainDiagnostic, explainRawError } from "@/lib/errorInfo";
import { EditorToolbar } from "@/components/editor/EditorToolbar";
import { DiagnosticsPanel } from "@/components/preview/DiagnosticsPanel";
import { PreviewTabs } from "@/components/preview/PreviewTabs";
import { SaveDialog } from "@/components/dialogs/SaveDialog";
import { NetlistDialog } from "@/components/dialogs/NetlistDialog";
import { DefaultsBar } from "@/components/editor/DefaultsBar";
import { CircuitPalette } from "@/components/editor/CircuitPalette";
import { ReferencePanel } from "@/components/editor/ReferencePanel";
import { insertCircuitElement, type CircuitElement } from "@/lib/circuitCatalog";
import { Button } from "@/components/ui/Button";
import {
  DropdownMenu,
  DropdownTrigger,
  DropdownContent,
  DropdownItem,
  DropdownLabel,
} from "@/components/ui/DropdownMenu";
import { Tip } from "@/components/ui/Tooltip";
import { useToast } from "@/components/ui/Toast";
import { copyText } from "@/lib/exports";
import { useRpic } from "@/lib/useRpic";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { decodeShareHash } from "@/lib/share";
import {
  loadCanvasSettings,
  loadDraft,
  loadSettings,
  saveCanvasSettings,
  saveDraft,
  saveSettings,
  type CanvasSettings,
} from "@/lib/storage";
import { bakeAppearance, googleFamilyOf } from "@/lib/appearance";
import { injectCss, readCss } from "@/lib/customCss";
import { CssPanel } from "@/components/editor/CssPanel";
import { useEnsureFont, useEnsureObjectFonts } from "@/hooks/useEnsureFont";
import { examples, WELCOME_SOURCES } from "@/lib/examples";
import { useDiagram, useMe, useUpdateDiagram } from "@/lib/queries";
import { useI18n, type Locale } from "@/lib/i18n";
import { useTheme } from "@/lib/theme";
import { PREFS_EVENT, pushPrefsSoon } from "@/lib/prefs";
import { detectCircuits, detectM4, detectSpice, detectTexLabels } from "@/lib/detect";
import { exportedPic } from "@/lib/m4Export";
import { useM4 } from "@/lib/useM4";
import { afterExpansion, editorDiagnostics, m4FailureInfo, m4WarningInfo } from "@/lib/m4Diagnostics";
import { CIRCUIT_MACROS_VERSION } from "@/lib/m4Library";
import type { ObjectGeometry } from "@/lib/rpic";
import { applySourceEdit, type SourceEdit } from "@/lib/simSource";
import { mathActive, rememberMathPreference } from "@/lib/rpic";

interface DocState {
  source: string;
}

function initialDoc(locale: Locale): DocState & { fromHash: boolean } {
  const shared = decodeShareHash(window.location.hash);
  const draft = loadDraft();
  const source = shared?.source ?? draft?.source ?? WELCOME_SOURCES[locale];
  // Documento inicial já usa $…$? Fixa o build math ANTES do primeiro ready().
  if (detectTexLabels(source)) rememberMathPreference();
  return { source, fromHash: !!shared };
}

// Documento m4: sem geometria por objeto (as posições são do texto expandido)
const NO_OBJECTS: ObjectGeometry[] = [];
const noPicMap = () => null;
const noSourceChange = () => {};

/** Página principal: editor nanquim à esquerda, papel técnico à direita.
 *  Em `/` edita o rascunho local; em `/e/:id` edita um diagrama salvo. */
export function EditorPage() {
  const { id } = useParams<{ id: string }>();
  const savedMode = !!id;
  const navigate = useNavigate();
  const toast = useToast();
  const { t, locale } = useI18n();
  const { dark } = useTheme();

  const [initial] = useState(() => initialDoc(locale));
  const [doc, setDoc] = useState<DocState>({ source: initial.source });
  // Incrementa a cada TROCA de documento (exemplo, link, diagrama salvo) — não a
  // cada tecla: a aba Mapa abre sozinha p/ fonte geo e o mapa reenquadra.
  const [docEpoch, setDocEpoch] = useState(0);
  const [layout, setLayout] = useState(() => loadSettings().layout);
  const [split, setSplit] = useState(0.42);
  const [saveOpen, setSaveOpen] = useState(false);
  const [netlistOpen, setNetlistOpen] = useState(false);
  const [defaultsOpen, setDefaultsOpen] = useState(false);
  const [canvas, setCanvas] = useState<CanvasSettings>(loadCanvasSettings);
  const containerRef = useRef<HTMLDivElement>(null);
  const narrow = useMediaQuery("(max-width: 1023px)");
  const vertical = narrow || layout === "vertical";

  const { data: me } = useMe();
  const diagram = useDiagram(id);
  const update = useUpdateDiagram();

  // Circuitos e texlabels são 100% automáticos: ligam sozinhos quando o
  // código os usa (macros da biblioteca / rótulos $…$). Sem interruptor —
  // o status aparece na barra de Padrões.
  //
  // Documento m4 (Circuit_macros): o m4 expande num worker (lib/useM4.ts) e o
  // rpic compila o pic EXPANDIDO. A biblioteca nativa de circuitos fica de
  // fora (`resistor(...)` ali é a macro do Circuit_macros), e o que depende
  // das posições do fonte — edição por objeto, paleta, Padrões — desliga.
  const m4 = useMemo(() => detectM4(doc.source), [doc.source]);
  const spiceMarked = useMemo(() => detectSpice(doc.source), [doc.source]);
  const helpCtx = useMemo(() => ({ m4, spice: spiceMarked }), [m4, spiceMarked]);
  const m4s = useM4(doc.source, m4);
  const picSource = m4 ? (m4s.pic ?? "") : doc.source;
  const circuits = useMemo(() => !m4 && detectCircuits(doc.source), [m4, doc.source]);
  const texlabels = useMemo(() => detectTexLabels(picSource), [picSource]);

  const rpic = useRpic(picSource, {
    circuits,
    texlabels,
    files: m4 ? m4s.files : undefined,
    expanded: m4,
    hold: m4 && m4s.pic === null,
  });
  const m4Failure = m4 ? m4s.failure : null;
  // O que SAI do editor num documento m4 (.pic, PNG, PDF): só a expansão do
  // fonte corrente — a anterior fica no preview durante um erro, mas não pode
  // ser baixada com o nome deste documento — e já como documento pic.
  const exportPic = useMemo(
    () => (m4s.pic !== null && m4s.picFor === doc.source ? exportedPic(m4s.pic) : null),
    [m4s.pic, m4s.picFor, doc.source],
  );
  const codeRef = useRef<CodePaneHandle>(null);

  // Carrega a Google Font do canvas (no-op para builtin) e as fontes por-objeto
  // referenciadas no código (`font "…"`), depois assa a do canvas no SVG.
  useEnsureFont(canvas.fontFamily);
  useEnsureObjectFonts(doc.source);
  // Assa a fonte do canvas e injeta o CSS custom do diagrama (`class "…"` do
  // rpic vira estilo real no preview e nos exports .svg/clipboard).
  const bakedSvg = useMemo(
    () => injectCss(bakeAppearance(rpic.svg, canvas.fontFamily), readCss(doc.source)),
    [rpic.svg, canvas.fontFamily, doc.source],
  );

  const changeCanvas = useCallback((next: CanvasSettings) => {
    setCanvas(next);
    saveCanvasSettings(next);
    pushPrefsSoon();
  }, []);

  // Prefs da conta aplicadas ao storage → relê a aparência.
  useEffect(() => {
    const onPrefs = () => setCanvas(loadCanvasSettings());
    window.addEventListener(PREFS_EVENT, onPrefs);
    return () => window.removeEventListener(PREFS_EVENT, onPrefs);
  }, []);

  // Diagnósticos interpretados: posição precisa, texto humano e sugestões.
  // Num documento m4: a falha do m4 vem primeiro (com a linha do fonte, quando
  // o m4 a dá); o que o pic diz é sobre o texto expandido e perde a posição.
  const errorInfo = useMemo(() => {
    if (m4Failure) return m4FailureInfo(m4Failure, t);
    const info = rpic.errorDiag
      ? explainDiagnostic(rpic.errorDiag, picSource, locale, "error")
      : rpic.error
        ? explainRawError(rpic.error, locale)
        : null;
    return info && m4 ? afterExpansion(info, t) : info;
  }, [m4Failure, rpic.error, rpic.errorDiag, picSource, locale, m4, t]);
  const warningInfos = useMemo(() => {
    const pic = rpic.warnings.map((w) => explainDiagnostic(w, picSource, locale, "warning"));
    return m4 ? [...m4s.warnings.map(m4WarningInfo), ...pic.map((i) => afterExpansion(i, t))] : pic;
  }, [rpic.warnings, picSource, locale, m4, m4s.warnings, t]);
  const allDiagnostics = useMemo(
    () => editorDiagnostics(errorInfo ? [errorInfo] : warningInfos, m4),
    [errorInfo, warningInfos, m4],
  );

  // Math digitado com o build lean carregado: a troca de build exige
  // reinicializar o wasm (limite do wasm-bindgen), então recarregamos. Em
  // rascunho é AUTOMÁTICO (o rascunho é persistido antes; ao voltar, o farejador
  // de `$…$` já sobe o build math — ver useRpic/ensureRpic). Em modo salvo NÃO
  // recarregamos sozinhos (perderia edições não salvas) — só avisamos.
  const mathReloadArmed = useRef(false);
  const sourceRef = useRef(doc.source);
  sourceRef.current = doc.source;
  // os rótulos `$…$` de um documento m4 só existem no pic EXPANDIDO
  const picSourceRef = useRef(picSource);
  picSourceRef.current = picSource;
  useEffect(() => {
    if (!texlabels || mathActive() || mathReloadArmed.current) return;
    mathReloadArmed.current = true;
    rememberMathPreference();
    if (savedMode) {
      toast(t("math.reloadHint"));
      return;
    }
    toast(t("math.loadingMath"));
    const id = window.setTimeout(() => {
      // pode ter apagado o $…$ nesse meio-tempo — só recarrega se ainda faz sentido
      if (!detectTexLabels(picSourceRef.current) || mathActive()) return;
      saveDraft(sourceRef.current, detectCircuits(sourceRef.current));
      window.location.reload();
    }, 1200);
    return () => window.clearTimeout(id);
  }, [texlabels, savedMode, toast, t]);

  // Modo salvo: carrega o diagrama no editor quando a query resolve.
  const loadedIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (savedMode && diagram.data && loadedIdRef.current !== diagram.data.id) {
      loadedIdRef.current = diagram.data.id;
      setDoc({ source: diagram.data.source });
      setDocEpoch((n) => n + 1);
    }
    if (!savedMode) loadedIdRef.current = null;
  }, [savedMode, diagram.data]);

  // Diagrama inexistente/sem acesso → volta ao rascunho.
  useEffect(() => {
    if (savedMode && diagram.isError) {
      toast(t("editor.notFound"), "error");
      navigate("/", { replace: true });
    }
  }, [savedMode, diagram.isError, navigate, toast, t]);

  const dirty =
    savedMode && diagram.data ? doc.source !== diagram.data.source : true;

  // Link importado: limpa o fragment para a URL voltar a ser "do usuário".
  useEffect(() => {
    if (initial.fromHash) {
      history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }, [initial.fromHash]);

  // Colar um novo link de compartilhamento com o app aberto também funciona.
  useEffect(() => {
    const onHashChange = () => {
      const shared = decodeShareHash(window.location.hash);
      if (shared) {
        setDoc({ source: shared.source });
        setDocEpoch((n) => n + 1);
        history.replaceState(null, "", window.location.pathname + window.location.search);
        if (savedMode) navigate("/", { replace: true });
      }
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [savedMode, navigate]);

  // Autosave do rascunho — apenas no modo rascunho (não sobrescreve com
  // conteúdo de diagramas salvos).
  const debouncedDoc = useDebouncedValue(doc, 500);
  useEffect(() => {
    if (!savedMode) saveDraft(debouncedDoc.source, detectCircuits(debouncedDoc.source));
  }, [debouncedDoc, savedMode]);

  const save = useCallback(() => {
    if (savedMode && diagram.data) {
      update.mutate(
        {
          id: diagram.data.id,
          title: diagram.data.title,
          source: doc.source,
          circuits,
        },
        {
          onSuccess: () => toast(t("save.saved")),
          onError: () => toast(t("save.error"), "error"),
        },
      );
    } else if (me) {
      setSaveOpen(true);
    }
  }, [savedMode, diagram.data, doc, me, update, toast, t]);

  // Atalho ⌘S / Ctrl+S.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "s") {
        e.preventDefault();
        save();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save]);

  const toggleLayout = useCallback(() => {
    setLayout((l) => {
      const next = l === "horizontal" ? "vertical" : "horizontal";
      saveSettings({ layout: next });
      return next;
    });
    pushPrefsSoon();
  }, []);

  // Prefs da conta aplicadas ao storage → relê o layout.
  useEffect(() => {
    const onPrefs = () => setLayout(loadSettings().layout);
    window.addEventListener(PREFS_EVENT, onPrefs);
    return () => window.removeEventListener(PREFS_EVENT, onPrefs);
  }, []);

  // Divisor arrastável entre os painéis.
  const onDividerPointerDown = useCallback(
    (down: React.PointerEvent) => {
      down.preventDefault();
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const move = (e: PointerEvent) => {
        const frac = vertical
          ? (e.clientY - rect.top) / rect.height
          : (e.clientX - rect.left) / rect.width;
        setSplit(Math.min(Math.max(frac, 0.2), 0.75));
      };
      const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    },
    [vertical],
  );

  const setSource = useCallback((source: string) => setDoc((d) => ({ ...d, source })), []);
  // escrita de volta do Simular: pelo editor (UMA transação — o undo reverte);
  // sem editor montado, direto no documento
  // (devolve se aplicou: `base` tem de ser o texto atual)
  const docSourceRef = useRef(doc.source);
  docSourceRef.current = doc.source;
  const editSource = useCallback((edit: SourceEdit, base: string): boolean => {
    if (codeRef.current) return codeRef.current.applyEdit(edit, base);
    if (docSourceRef.current !== base) return false;
    const next = applySourceEdit(base, edit);
    docSourceRef.current = next;
    setDoc((d) => ({ ...d, source: next }));
    return true;
  }, []);

  // Paleta de circuitos: garante `copy "circuits"` e insere o snippet do
  // elemento escolhido antes de `.PE` (idempotente — ver lib/circuitCatalog).
  const insertCircuit = useCallback((element: CircuitElement) => {
    setDoc((d) => ({ ...d, source: insertCircuitElement(d.source, element) }));
  }, []);

  return (
    <AppShell
      actions={
        <EditorToolbar
          source={doc.source}
          expandedPic={m4 ? exportPic : undefined}
          svg={bakedSvg}
          circuits={circuits}
          texlabels={texlabels}
          googleFont={googleFamilyOf(canvas.fontFamily) ?? undefined}
          layout={layout}
          onToggleLayout={toggleLayout}
          exportName={diagram.data?.title ?? (locale === "pt" ? "diagrama" : "diagram")}
          onSave={savedMode || me ? save : undefined}
          saveDirty={dirty && (savedMode ? !update.isPending : true)}
          diagramId={diagram.data?.id}
          shareSlug={diagram.data?.share_slug}
        />
      }
    >
      <SaveDialog
        source={doc.source}
        circuits={circuits}
        open={saveOpen}
        onOpenChange={setSaveOpen}
      />
      <NetlistDialog
        open={netlistOpen}
        onOpenChange={setNetlistOpen}
        onDrawn={(pic) => {
          setDoc({ source: pic });
          setDocEpoch((n) => n + 1);
          toast(t("netlist.done"));
        }}
      />
      <div
        ref={containerRef}
        className="grid h-full min-h-0"
        style={
          vertical
            ? {
                gridTemplateRows: `minmax(120px, ${split * 100}%) 6px minmax(0, 1fr)`,
                // trava a coluna implícita: sem isso, conteúdo largo (header do
                // preview) ALARGA a página inteira no mobile (scroll do body)
                gridTemplateColumns: "minmax(0, 1fr)",
              }
            : { gridTemplateColumns: `minmax(280px, ${split * 100}%) 6px minmax(0, 1fr)` }
        }
      >
        {/* Painel nanquim: o código */}
        <section className="flex min-h-0 min-w-0 flex-col bg-(--color-ink)">
          {/* Em telas estreitas: título encolhe, rótulos viram só ícone (nos
              menus) e o overflow-x é a rede de segurança — sem ele a lixeira
              (ml-auto) some clipada. */}
          <div className="flex h-10 shrink-0 items-center gap-2 overflow-x-auto border-b border-(--color-ink-border) px-3">
            <span
              className="max-w-44 shrink-0 truncate font-mono text-[11px] tracking-widest text-(--color-ink-muted) uppercase max-sm:max-w-20"
              data-testid="doc-title"
            >
              {savedMode ? (diagram.data?.title ?? "…") : t("editor.draft")}
              {savedMode && dirty && <span className="ml-1 text-(--color-accent)">●</span>}
            </span>
            <DropdownMenu>
              <DropdownTrigger asChild>
                <Button variant="ink-ghost" size="sm" data-testid="examples-menu">
                  <BookOpen size={13} />
                  <span className="max-sm:hidden">{t("editor.examples")}</span>
                  <ChevronDown size={12} />
                </Button>
              </DropdownTrigger>
              <DropdownContent align="start">
                <DropdownLabel>{t("editor.loadExample")}</DropdownLabel>
                {examples.map((ex) => (
                  <DropdownItem key={ex.id} onSelect={() => {
                      setDoc({ source: ex.source });
                      setDocEpoch((n) => n + 1);
                    }}>
                    {ex.title[locale]}
                  </DropdownItem>
                ))}
              </DropdownContent>
            </DropdownMenu>
            <Tip label={t("netlist.tip")}>
              <Button
                variant="ink-ghost"
                size="sm"
                data-testid="netlist-button"
                onClick={() => setNetlistOpen(true)}
                className="shrink-0 whitespace-nowrap"
              >
                <CircuitBoard size={13} />
                <span className="max-sm:hidden">{t("netlist.button")}</span>
              </Button>
            </Tip>
            {m4 ? (
              <Tip label={t("m4.badgeTip")}>
                <span
                  data-testid="m4-badge"
                  className="shrink-0 rounded border border-(--color-ink-border) px-1.5 py-0.5 font-mono text-[11px] text-(--color-ink-muted)"
                >
                  {t("m4.badge", { version: CIRCUIT_MACROS_VERSION })}
                </span>
              </Tip>
            ) : (
              <>
                <Tip label={t("defaults.tip")}>
                  <Button
                    variant="ink-ghost"
                    size="sm"
                    data-testid="defaults-button"
                    onClick={() => setDefaultsOpen((v) => !v)}
                    className={cn(defaultsOpen && "bg-(--color-ink-raised) text-(--color-ink-text)")}
                  >
                    <SlidersHorizontal size={13} />
                    <span className="max-sm:hidden">{t("defaults.button")}</span>
                  </Button>
                </Tip>
                <CircuitPalette onInsert={insertCircuit} />
              </>
            )}
            <ReferencePanel context={helpCtx} onInsert={(text) => codeRef.current?.insert(text)} />
            <CssPanel source={doc.source} onSourceChange={setSource} />
            <div className="ml-auto flex items-center gap-1">
              <Tip label={t("editor.copyCode")}>
                <Button
                  variant="ink-ghost"
                  size="icon-sm"
                  aria-label={t("editor.copyCode")}
                  data-testid="copy-code-button"
                  onClick={async () => {
                    await copyText(doc.source);
                    toast(t("preview.copiedToClipboard"));
                  }}
                >
                  <Copy size={14} />
                </Button>
              </Tip>
              <Tip label={t("editor.clear")}>
                <Button
                  variant="ink-ghost"
                  size="icon-sm"
                  aria-label={t("editor.clear")}
                  onClick={() => setDoc((d) => ({ ...d, source: "" }))}
                >
                  <Eraser size={14} />
                </Button>
              </Tip>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-hidden">
            <CodePane
              ref={codeRef}
              value={doc.source}
              onChange={setSource}
              diagnostics={allDiagnostics}
              dark={dark}
              autoFocus
            />
          </div>
          <DefaultsBar
            open={defaultsOpen && !m4}
            source={doc.source}
            onApply={setSource}
            onClose={() => setDefaultsOpen(false)}
            fontFamily={canvas.fontFamily}
            onFontChange={(fontFamily) => changeCanvas({ ...canvas, fontFamily })}
            circuits={circuits}
            texlabels={texlabels}
          />
          <DiagnosticsPanel
            error={errorInfo}
            warnings={warningInfos}
            prints={rpic.prints}
            onJump={(line, col) => codeRef.current?.focusAt(line, col)}
          />
        </section>

        {/* Divisor arrastável */}
        <div
          role="separator"
          aria-orientation={vertical ? "horizontal" : "vertical"}
          onPointerDown={onDividerPointerDown}
          className={cn(
            "group flex items-center justify-center bg-(--color-border)",
            vertical ? "cursor-row-resize" : "cursor-col-resize",
          )}
        >
          <div
            className={cn(
              "rounded-full bg-(--color-border-strong) transition-colors group-hover:bg-(--color-accent)",
              vertical ? "h-1 w-8" : "h-8 w-1",
            )}
          />
        </div>

        {/* Papel técnico: o diagrama */}
        <section className="min-h-0 min-w-0 bg-(--color-paper)">
          <PreviewTabs
            svg={bakedSvg}
            source={m4 ? picSource : doc.source}
            simSource={m4 ? doc.source : undefined}
            onSimJumpToLine={(line, col) => codeRef.current?.focusAt(line, col ?? 1)}
            circuits={circuits}
            texlabels={texlabels}
            docEpoch={docEpoch}
            animations={rpic.animations}
            version={rpic.version}
            error={m4Failure ? (errorInfo?.friendly ?? rpic.error) : rpic.error}
            loading={rpic.loading}
            compileMs={rpic.compileMs}
            canvas={canvas}
            onCanvasChange={changeCanvas}
            objects={m4 ? NO_OBJECTS : rpic.objects}
            onJumpToLine={(line, col) => {
              if (!m4) codeRef.current?.focusAt(line, col ?? 1);
            }}
            onSourceChange={m4 ? noSourceChange : setSource}
            // só o Simular escreve por aqui, e as posições dele são as do
            // documento também num fonte m4 (o dune lê as marcas de linha)
            onSourceEdit={editSource}
            scroll={rpic.scroll}
            interactions={rpic.interactions}
            getPicMap={m4 ? noPicMap : rpic.getPicMapping}
          />
        </section>
      </div>
    </AppShell>
  );
}
