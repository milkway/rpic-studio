// Diagnósticos de um documento m4 no formato do editor (`ErrorInfo`). Só o
// que o m4 diz do fonte do USUÁRIO tem linha; o que o pic diz depois da
// expansão fala do texto expandido — vira mensagem sem linha (o editor não
// sublinha nada: a posição não é dele).
import type { ErrorInfo } from "./errorInfo";
import type { MessageKey } from "./i18n";
import type { M4Diag, M4Failure } from "./m4Protocol";

type T = (key: MessageKey, params?: Record<string, string>) => string;

function info(severity: ErrorInfo["severity"], friendly: string, line: number | null, raw: string): ErrorInfo {
  return { severity, line, col: line === null ? null : 1, tokenLength: null, friendly, suggestion: null, raw };
}

/** A falha da expansão como erro do editor. */
export function m4FailureInfo(f: M4Failure, t: T): ErrorInfo {
  switch (f.kind) {
    case "m4":
      return info("error", `m4: ${f.message}`, f.line, f.diagnostics.map((d) => d.message).join("\n"));
    case "timeout":
      return info("error", t("m4.timeout"), null, f.message);
    case "limit":
      return info("error", t("m4.tooLarge"), null, f.message);
    default:
      return info("error", t("m4.loadFailed", { error: f.message }), null, f.message);
  }
}

/** Um aviso do m4 (expansão que deu certo). */
export function m4WarningInfo(d: M4Diag): ErrorInfo {
  return info("warning", `m4: ${d.message}`, d.line, d.message);
}

/** Um diagnóstico do pic sobre o texto EXPANDIDO: perde a posição (que não é
 *  do editor) e a ganha no texto. */
export function afterExpansion(i: ErrorInfo, t: T): ErrorInfo {
  const message = i.suggestion ? `${i.friendly} ${i.suggestion}` : i.friendly;
  return {
    ...i,
    line: null,
    col: null,
    tokenLength: null,
    suggestion: null,
    friendly:
      i.line === null
        ? t("m4.afterExpansionNoLine", { message })
        : t("m4.afterExpansion", { n: String(i.line), message }),
  };
}

/** O que o editor pode sublinhar: num documento m4, só o que tem linha. */
export function editorDiagnostics(infos: ErrorInfo[], m4: boolean): ErrorInfo[] {
  return m4 ? infos.filter((i) => i.line !== null) : infos;
}
