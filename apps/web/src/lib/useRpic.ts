import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ensureRpic, type Anim, type CompileError, type Diagnostic, type Interaction, type ObjectGeometry } from "./rpic";
import { detectSpice, detectTexLabels } from "./detect";
import { compileFigure, dunePreludeLoaded, loadDunePrelude } from "./dunePrelude";
import { solvePicMapping, type PicMapping } from "./picCoords";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useI18n } from "./i18n";

export interface RpicState {
  /** Último SVG compilado com sucesso (mantido durante erros). */
  svg: string;
  animations: Anim[];
  /** Linhas emitidas por `print`. */
  prints: string[];
  /** Avisos do compilador (aceito, mas suspeito — ex.: atributo ignorado). */
  warnings: Diagnostic[];
  /** Erro de compilação atual, ou null quando o código está válido. */
  error: string | null;
  /** Diagnóstico estruturado do erro (posição, kind, hint), quando disponível. */
  errorDiag: Diagnostic | null;
  /** true enquanto o WASM carrega (primeiro uso). */
  loading: boolean;
  /** Tempo da última compilação bem-sucedida, em ms. */
  compileMs: number | null;
  /** Contador incrementado a cada compilação boa (dispara efeitos no preview). */
  version: number;
  /** Geometria por objeto (v0.7.0): bbox + `line/col` no código, alinhado a `s{i}`. */
  objects: ObjectGeometry[];
  /** `animate scroll` no fonte — o preview troca autoplay por scrub (0.8.x). */
  scroll: boolean;
  /** Alvos da diretiva `draggable` (0.10.0) — o preview liga o GSAP Draggable. */
  interactions: Interaction[];
  /** Mapeamento SVG→pic da ÚLTIMA compilação boa, resolvido SOB DEMANDA (faz um
   *  shadow compile com sondas na 1ª chamada por versão; depois é cache). */
  getPicMapping: () => PicMapping | null;
}

export interface RpicOptions {
  circuits: boolean;
  texlabels: boolean;
  /** Arquivos em memória para o `copy` (rpic ≥ 0.20): o `dpictools.pic` de um
   *  fonte m4 expandido. */
  files?: Record<string, string>;
  /** Fonte já expandido pelo m4 (lib/useM4.ts): chega com o debounce feito,
   *  não é `spice = 1` do dune e as posições não são as do editor. */
  expanded?: boolean;
  /** Não compila enquanto true (a 1ª expansão do m4 ainda não chegou). */
  hold?: boolean;
}

const INITIAL: Omit<RpicState, "getPicMapping"> = {
  svg: "",
  animations: [],
  prints: [],
  warnings: [],
  error: null,
  errorDiag: null,
  loading: true,
  compileMs: null,
  version: 0,
  objects: [],
  scroll: false,
  interactions: [],
};

/** Atraso extra antes de EXIBIR um erro ("lazy red"): sucesso aparece na hora,
 *  mas vermelho no meio da digitação só se o erro persistir. */
const ERROR_GRACE_MS = 600;

/** Compila `source` ao vivo (debounce), preservando o último SVG bom em erro. */
export function useRpic(
  source: string,
  { circuits, texlabels, files, expanded = false, hold = false }: RpicOptions,
): RpicState {
  // Um pic já expandido (documento m4) chega junto com os `files` da mesma
  // resposta: compila na hora, sem outro debounce — até um atraso zero
  // deixaria um render com o texto anterior e os arquivos novos.
  // (Atraso zero enquanto expandido: ao SAIR do modo m4, `typed` já é o
  // último pic desenhado, e não um texto de 200 ms atrás — o vazio de antes
  // da expansão apagaria o desenho.)
  const typed = useDebouncedValue(source, expanded ? 0 : 200);
  const debounced = expanded ? source : typed;
  const [state, setState] = useState<Omit<RpicState, "getPicMapping">>(INITIAL);
  const versionRef = useRef(0);
  const errorTimerRef = useRef<number | null>(null);
  // Última compilação BOA (fonte + opções + objetos) — insumo do mapeamento
  // SVG→pic. Resolvido sob demanda (custa um compile extra) e cacheado por versão.
  const lastGoodRef = useRef<{
    source: string;
    circuits: boolean;
    texlabels: boolean;
    prelude: string | null;
    objects: ObjectGeometry[];
    version: number;
  } | null>(null);
  const picMapRef = useRef<{ version: number; map: PicMapping | null } | null>(null);
  const getPicMapping = useCallback((): PicMapping | null => {
    const good = lastGoodRef.current;
    if (!good) return null;
    if (picMapRef.current?.version !== good.version) {
      picMapRef.current = {
        version: good.version,
        map: solvePicMapping(
          good.source,
          { circuits: good.circuits, texlabels: good.texlabels, prelude: good.prelude },
          good.objects,
        ),
      };
    }
    return picMapRef.current.map;
  }, []);
  // Documento inicial já tem TeX? Então carrega o build math direto (sem reload).
  // Capturado no 1º render: `ensureRpic` é idempotente, só a 1ª chamada fixa o build.
  const initialTexRef = useRef(detectTexLabels(source));

  useEffect(() => {
    let cancelled = false;
    ensureRpic(initialTexRef.current)
      .then(() => {
        if (!cancelled) setState((s) => ({ ...s, loading: false }));
      })
      .catch((e) => {
        if (!cancelled) {
          setState((s) => ({ ...s, loading: false, error: `Falha ao carregar o motor: ${e}` }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Fonte `spice = 1` (issue #17): compila com o prelude do dune à frente — a
  // mesma figura do painel SIM. O texto do prelude é um chunk à parte, baixado
  // só aqui; até chegar, o preview espera (sem acusar o erro falso de `vsource`).
  // Se a carga FALHA, o fonte daquele momento cai no `compile` puro (o usuário vê
  // o erro real do rpic, nunca um editor morto) e a próxima edição tenta de novo
  // (`loadDunePrelude` não guarda a rejeição).
  const spice = useMemo(() => !expanded && detectSpice(debounced), [debounced, expanded]);
  const [preludeReady, setPreludeReady] = useState(() => dunePreludeLoaded() !== null);
  const [preludeFailedFor, setPreludeFailedFor] = useState<string | null>(null);
  const { t } = useI18n();
  const tRef = useRef(t);
  tRef.current = t;
  useEffect(() => {
    if (!spice || preludeReady || preludeFailedFor === debounced) return;
    let cancelled = false;
    loadDunePrelude()
      .then(() => {
        if (!cancelled) setPreludeReady(true);
      })
      .catch((e) => {
        if (cancelled) return;
        console.warn("rpic studio: falha ao carregar o prelude do dune", e);
        setPreludeFailedFor(debounced);
        setState((s) => ({
          ...s,
          error: tRef.current("preview.preludeLoadFailed", { error: String(e) }),
          errorDiag: null,
        }));
      });
    return () => {
      cancelled = true;
    };
  }, [spice, preludeReady, preludeFailedFor, debounced]);

  useEffect(() => {
    if (state.loading || hold) return;
    const prelude = spice ? dunePreludeLoaded() : null;
    // espera o prelude (efeito acima) — salvo se a carga falhou p/ ESTE fonte:
    // aí compila sem ele (fallback)
    if (spice && prelude === null && preludeFailedFor !== debounced) return;
    try {
      const t0 = performance.now();
      const bundle = compileFigure(
        debounced,
        files && Object.keys(files).length ? { circuits, texlabels, files } : { circuits, texlabels },
        prelude,
      );
      const compileMs = performance.now() - t0;
      versionRef.current += 1;
      if (errorTimerRef.current !== null) {
        window.clearTimeout(errorTimerRef.current);
        errorTimerRef.current = null;
      }
      lastGoodRef.current = {
        source: debounced,
        circuits,
        texlabels,
        prelude,
        objects: bundle.objects ?? [],
        version: versionRef.current,
      };
      setState((s) => ({
        ...s,
        svg: bundle.svg,
        animations: bundle.animations,
        prints: bundle.diagnostics,
        warnings: bundle.warnings ?? [],
        error: null,
        errorDiag: null,
        compileMs,
        version: versionRef.current,
        objects: bundle.objects ?? [],
        scroll: bundle.scroll ?? false,
        interactions: bundle.interactions ?? [],
      }));
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      const diag = (e as CompileError).errorInfo ?? null;
      // não pisca vermelho a cada tecla: o erro só aparece se persistir
      errorTimerRef.current = window.setTimeout(() => {
        setState((s) => ({ ...s, error: message, errorDiag: diag }));
      }, ERROR_GRACE_MS);
    }
    return () => {
      if (errorTimerRef.current !== null) {
        window.clearTimeout(errorTimerRef.current);
        errorTimerRef.current = null;
      }
    };
  }, [debounced, circuits, texlabels, files, hold, state.loading, spice, preludeReady, preludeFailedFor]);

  return { ...state, getPicMapping };
}
