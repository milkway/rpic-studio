import { useEffect, useRef, useState } from "react";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { sharedM4Client, type M4Client } from "./m4Client";
import type { M4Diag, M4Failure } from "./m4Protocol";

export interface M4State {
  /** pic da ÚLTIMA expansão boa (mantido durante erros), ou null antes dela. */
  pic: string | null;
  /** fonte m4 que gerou `pic`. */
  picFor: string | null;
  /** arquivos para o `copy` do pic expandido. */
  files: Record<string, string>;
  /** o que o m4 reportou na última expansão boa. */
  warnings: M4Diag[];
  /** falha da expansão do fonte CORRENTE, ou null. */
  failure: M4Failure | null;
  /** true enquanto o fonte corrente ainda não tem resposta. */
  pending: boolean;
}

const IDLE: M4State = { pic: null, picFor: null, files: {}, warnings: [], failure: null, pending: false };

/** Mesmo debounce do `useRpic`. */
const DEBOUNCE_MS = 200;

/** Expande `source` (m4) ao vivo no worker. Com `enabled` falso não faz nada
 *  (nem cria o worker) e devolve o estado vazio. */
export function useM4(source: string, enabled: boolean, client?: M4Client): M4State {
  const debounced = useDebouncedValue(source, DEBOUNCE_MS);
  const [state, setState] = useState<M4State>(IDLE);
  const answeredRef = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled) {
      answeredRef.current = null;
      setState(IDLE);
      return;
    }
    // ao ENTRAR no modo m4 o debounce ainda guarda o texto anterior (pic
    // comum) por um instante: só expande o que é o fonte corrente
    if (debounced !== source) return;
    if (answeredRef.current === debounced) return;
    let live = true;
    setState((s) => ({ ...s, pending: true }));
    void (client ?? sharedM4Client()).run(debounced).then((res) => {
      if (!live) return; // a edição já andou
      if (res.type === "ok") {
        answeredRef.current = debounced;
        setState({
          pic: res.pic,
          picFor: debounced,
          files: res.files,
          warnings: res.warnings,
          failure: null,
          pending: false,
        });
      } else {
        // carga/tempo: deixa re-tentar na próxima edição; erro de m4 é resposta
        answeredRef.current = res.error.kind === "m4" || res.error.kind === "limit" ? debounced : null;
        setState((s) => ({ ...s, failure: res.error, pending: false }));
      }
    });
    return () => {
      live = false;
    };
  }, [debounced, source, enabled, client]);

  return enabled ? state : IDLE;
}
