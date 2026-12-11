"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { ArrowRight2, Import, Printer } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { PRESET_SIZES } from "qrdx";
import { useDownloadAction } from "@/components/editor/action-bar/download-button";
import { useDownloadDialogStore } from "@/components/editor/action-bar/download-dialog-store";
import { SaveButton } from "@/components/editor/action-bar/save-button";
import { ShareButton } from "@/components/editor/action-bar/share-button";
import { FlatSectionsContext } from "@/components/editor/control-section";
import { DesignControls } from "@/components/editor/control-sections/design-controls";
import { useAIQRGenerationCore } from "@/lib/hooks/use-ai-qr-generation-core";
import { useDialogActions } from "@/lib/hooks/use-dialog-actions";
import { useMounted } from "@/lib/hooks/use-mounted";
import { usePreferencesStore } from "@/store/preferences-store";
import type { QRStyle } from "@/types/theme";
import { PANE_SECTIONS } from "./panes";

type Format = ReturnType<
  typeof usePreferencesStore.getState
>["downloadOptions"]["format"];
type SizePreset = ReturnType<
  typeof usePreferencesStore.getState
>["downloadOptions"]["sizePreset"];

/** The formats most people want, one click each; the dialog has the rest. */
const QUICK_FORMATS: readonly { id: Format; label: string }[] = [
  { id: "png", label: "PNG" },
  { id: "svg", label: "SVG" },
  { id: "pdf", label: "PDF" },
];
const VECTOR: readonly Format[] = ["svg", "eps"];
// The dialog's presets, by their names (editor.actionBar.downloadDialog.sizePresets)
const SIZES = [
  "small",
  "medium",
  "large",
  "xlarge",
  "3xl",
] as const satisfies readonly Exclude<SizePreset, "custom">[];

/**
 * Step 3: getting the file. The format and size (the download dialog's own
 * choices, remembered in this browser), the print-ready file, how it prints
 * and scans (padding, error correction), then Download, with Save and Share
 * beside it.
 */
export function DownloadStep({
  styles,
  onChange,
}: {
  styles: QRStyle;
  onChange: (styles: QRStyle) => void;
}) {
  const t = useTranslations("editor.playground.download");
  const dl = useTranslations("editor.actionBar.downloadDialog");
  const { downloadOptions, updateDownloadOption } = usePreferencesStore();
  const setDialogOpen = useDownloadDialogStore((state) => state.setOpen);
  const setRequest = useDownloadDialogStore((state) => state.setRequest);
  const { label, run } = useDownloadAction();
  const { isCreatingTheme, handleSaveClick, handleShareClick } =
    useDialogActions();
  const { isGenerating } = useAIQRGenerationCore();
  const mounted = useMounted();
  const format = downloadOptions.format;
  const formats = QUICK_FORMATS.some((item) => item.id === format)
    ? QUICK_FORMATS
    : [...QUICK_FORMATS, { id: format, label: format.toUpperCase() }];

  const openDialog = (tab: "image" | "print") => {
    setRequest({ tab });
    setDialogOpen(true);
  };

  return (
    <div className="qx-pg-step">
      <div className="qx-pg-step-body">
        <h2 className="qx-pg-h">{t("heading")}</h2>

        <div className="qx-pg-field">
          <p className="qx-pg-label" id="qx-pg-format">
            {dl("format")}
          </p>
          <div aria-labelledby="qx-pg-format" className="qx-pg-seg" role="group">
            {formats.map((item) => (
              <button
                aria-pressed={item.id === format}
                key={item.id}
                onClick={() => updateDownloadOption("format", item.id)}
                type="button"
              >
                {item.label}
              </button>
            ))}
            <button onClick={() => openDialog("image")} type="button">
              {dl("moreFormats")}
            </button>
          </div>
          <p className="qx-pg-meta">{dl(`formatHints.${format}`)}</p>
        </div>

        {!VECTOR.includes(format) && (
          <div className="qx-pg-field">
            <p className="qx-pg-label" id="qx-pg-size">
              {dl("size")}
            </p>
            <div aria-labelledby="qx-pg-size" className="qx-pg-seg" role="group">
              {SIZES.map((id) => (
                <button
                  aria-pressed={downloadOptions.sizePreset === id}
                  key={id}
                  onClick={() => updateDownloadOption("sizePreset", id)}
                  title={`${PRESET_SIZES[id]?.width} ${dl("px")}`}
                  type="button"
                >
                  {dl(`sizePresets.${id}`)}
                </button>
              ))}
            </div>
            <p className="qx-pg-meta">
              {downloadOptions.sizePreset === "custom"
                ? dl("custom")
                : `${PRESET_SIZES[downloadOptions.sizePreset]?.width} × ${
                    PRESET_SIZES[downloadOptions.sizePreset]?.height
                  } ${dl("px")}`}
            </p>
          </div>
        )}

        <button
          className="qx-pg-row"
          onClick={() => openDialog("print")}
          type="button"
        >
          <Printer aria-hidden className="qx-pg-row-icon" />
          <span className="qx-pg-row-tx">
            <b>{dl("printReady")}</b>
            <span>{dl("vectorPdfOrEpsAt")}</span>
          </span>
          <ArrowRight2 aria-hidden className="qx-pg-row-go rtl:-scale-x-100" />
        </button>

        <div className="qx-pg-groups">
          <p className="qx-pg-sub">{t("printAndScan")}</p>
          <FlatSectionsContext.Provider value={true}>
            <DesignControls
              onChange={onChange}
              only={PANE_SECTIONS.export}
              styles={styles}
            />
          </FlatSectionsContext.Provider>
        </div>
      </div>

      <div className="qx-pg-foot qx-pg-foot-dl">
        <div className="qx-pg-foot-quietacts">
          <SaveButton
            disabled={!mounted || isGenerating}
            isSaving={isCreatingTheme}
            labelled
            onClick={() => handleSaveClick()}
          />
          <ShareButton
            disabled={!mounted || isGenerating}
            labelled
            onClick={() => handleShareClick()}
          />
        </div>
        <Button className="qx-pg-dl-big" onClick={run} size="lg" type="button">
          <Import aria-hidden className="size-4" />
          {label}
        </Button>
      </div>
    </div>
  );
}
