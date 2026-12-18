import {
  Columns2,
  Download,
  FileCode2,
  FileImage,
  FileText,
  FileType2,
  ImageDown,
  Rows2,
  Save,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Tip } from "@/components/ui/Tooltip";
import {
  DropdownMenu,
  DropdownTrigger,
  DropdownContent,
  DropdownItem,
  DropdownLabel,
  DropdownSeparator,
} from "@/components/ui/DropdownMenu";
import { useToast } from "@/components/ui/Toast";
import { useI18n } from "@/lib/i18n";
import {
  copyDiagramToClipboard,
  downloadPdf,
  downloadPic,
  downloadPng,
  downloadSvg,
} from "@/lib/exports";
import { fitsRender } from "@/lib/m4Export";
import { ShareDialog } from "@/components/dialogs/ShareDialog";

interface EditorToolbarProps {
  source: string;
  /** Documento m4: o pic expandido (o que o PNG/PDF da API e o `.pic`
   *  recebem; a API não tem m4). `null` enquanto não há expansão boa. Ausente
   *  = documento pic comum. */
  expandedPic?: string | null;
  svg: string;
  circuits: boolean;
  texlabels: boolean;
  /** Google Font escolhida no studio (casa no PNG/PDF), se houver. */
  googleFont?: string;
  layout: "horizontal" | "vertical";
  onToggleLayout: () => void;
  /** Nome do arquivo dos exports (título do diagrama salvo, se houver). */
  exportName?: string;
  /** Botão Salvar: presente quando o usuário pode salvar. */
  onSave?: () => void;
  saveDirty?: boolean;
  /** Diagrama salvo (habilita link curto no ShareDialog). */
  diagramId?: string;
  shareSlug?: string | null;
}

/** Ações da topbar na página do editor: salvar, exportar, layout, compartilhar. */
export function EditorToolbar({
  source,
  expandedPic,
  svg,
  circuits,
  texlabels,
  googleFont,
  layout,
  onToggleLayout,
  exportName = "diagrama",
  onSave,
  saveDirty,
  diagramId,
  shareSlug,
}: EditorToolbarProps) {
  const toast = useToast();
  const { t } = useI18n();
  const renderOpts = { circuits, texlabels, googleFont };
  const m4 = expandedPic !== undefined;
  /** o que a API renderiza: o pic (num documento m4, o expandido) */
  const renderSource = m4 ? expandedPic : source;

  return (
    <>
      {onSave && (
        <Tip label={t("toolbar.saveTip")}>
          <Button
            variant={saveDirty ? "primary" : "ghost"}
            size="sm"
            onClick={onSave}
            data-testid="save-button"
          >
            <Save size={14} />
            <span className="max-sm:hidden">{t("toolbar.save")}</span>
          </Button>
        </Tip>
      )}

      <DropdownMenu>
        <Tip label={t("toolbar.exportTip")}>
          <DropdownTrigger asChild>
            <Button variant="ghost" size="sm" data-testid="export-button">
              <Download size={14} />
              <span className="max-sm:hidden">{t("toolbar.export")}</span>
            </Button>
          </DropdownTrigger>
        </Tip>
        <DropdownContent>
          <DropdownLabel>{t("toolbar.download")}</DropdownLabel>
          {m4 ? (
            <>
              <DropdownItem
                onSelect={() => downloadPic(source, exportName, "m4")}
                data-testid="export-m4"
              >
                <FileText size={15} /> {t("toolbar.sourceM4")}
              </DropdownItem>
              <DropdownItem
                disabled={renderSource === null}
                onSelect={() => renderSource !== null && downloadPic(renderSource, exportName)}
                data-testid="export-pic"
              >
                <FileText size={15} /> {t("toolbar.expandedPic")}
              </DropdownItem>
            </>
          ) : (
            <DropdownItem onSelect={() => downloadPic(source, exportName)} data-testid="export-pic">
              <FileText size={15} /> {t("toolbar.sourcePic")}
            </DropdownItem>
          )}
          <DropdownItem onSelect={() => downloadSvg(svg, exportName)} data-testid="export-svg">
            <FileCode2 size={15} /> {t("toolbar.vectorSvg")}
          </DropdownItem>
          <DropdownItem
            disabled={renderSource === null}
            onSelect={() =>
              renderSource !== null &&
              downloadPng(renderSource, svg, exportName, renderOpts).catch(() =>
                toast(t("toast.pngError"), "error"),
              )
            }
          >
            <FileImage size={15} /> {t("toolbar.imagePng")}
          </DropdownItem>
          <DropdownItem
            data-testid="export-pdf"
            disabled={renderSource === null}
            onSelect={() => {
              if (renderSource === null) return;
              // o PDF só sai da API, e ela recusa corpos grandes (413)
              if (!fitsRender(renderSource)) {
                toast(t("toast.pdfTooLarge"), "error");
                return;
              }
              downloadPdf(renderSource, exportName, renderOpts).catch(() =>
                toast(t("toast.pdfError"), "error"),
              );
            }}
          >
            <FileType2 size={15} /> {t("toolbar.filePdf")}
          </DropdownItem>
          <DropdownSeparator />
          <DropdownLabel>{t("toolbar.copySection")}</DropdownLabel>
          <DropdownItem
            onSelect={async () => {
              try {
                const kind = await copyDiagramToClipboard(svg);
                toast(kind === "png" ? t("toast.imageCopied") : t("toast.svgCopiedText"));
              } catch {
                toast(t("toast.copyError"), "error");
              }
            }}
          >
            <ImageDown size={15} /> {t("toolbar.copyImage")}
          </DropdownItem>
        </DropdownContent>
      </DropdownMenu>

      <Tip label={layout === "horizontal" ? t("toolbar.layoutStack") : t("toolbar.layoutSideBySide")}>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onToggleLayout}
          aria-label={t("toolbar.layoutAria")}
          className="max-lg:hidden"
        >
          {layout === "horizontal" ? <Rows2 size={15} /> : <Columns2 size={15} />}
        </Button>
      </Tip>

      <ShareDialog
        source={source}
        circuits={circuits}
        diagramId={diagramId}
        shareSlug={shareSlug}
      />
    </>
  );
}
