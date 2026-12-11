"use client";

import { ScrollArea } from "@repo/design-system/components/ui/scroll-area";
import type * as React from "react";
import { ContentStep } from "@/components/playground/content-step";
import { DesignStep } from "@/components/playground/design-step";
import { DownloadStep } from "@/components/playground/download-step";
import {
  INSPECTOR_ID,
  StepHeader,
  useStepPane,
} from "@/components/playground/step-parts";
import { stepOfPane } from "@/components/playground/steps";
import { usePane } from "@/components/playground/use-pane";
import { useSavedThemes } from "@/components/editor/use-saved-themes";
import type { QRStyle } from "@/types/theme";

export { INSPECTOR_ID };

interface ThemeControlPanelProps {
  styles: QRStyle;
  onChange: (styles: QRStyle) => void;
}

// Radix renders the viewport child as a table, which lets long rows widen
// it; a column at least the panel's height keeps a step's way on at its foot.
const scrollAreaClass =
  "qx-pg-scroll h-full [&_[data-slot=scroll-area-viewport]>div]:!flex [&_[data-slot=scroll-area-viewport]>div]:min-h-full [&_[data-slot=scroll-area-viewport]>div]:flex-col";

/**
 * The panel: the three moves at the top (Content, Design, Download), the
 * open one under them. Every pane of the old rail lives in one of them
 * (components/playground/steps.ts): the styles, each group of controls, Art
 * and Generate in Design; padding and error correction beside the download.
 * The old "Settings" tab URL opens the Logo group, and a link's ?section=
 * the group that holds the section.
 */
const ThemeControlPanel = ({ styles, onChange }: ThemeControlPanelProps) => {
  const { pane, go } = usePane();
  const paneFor = useStepPane();
  // A signed-in person's saved themes load whichever step is open.
  useSavedThemes();

  const step = stepOfPane(pane);
  let body: React.ReactNode;
  if (step === "content") {
    body = <ContentStep onNext={() => go(paneFor("design"))} />;
  } else if (step === "download") {
    body = <DownloadStep onChange={onChange} styles={styles} />;
  } else {
    body = (
      <DesignStep
        onChange={onChange}
        onNext={() => go("export")}
        styles={styles}
      />
    );
  }

  return (
    <section className="qx-pg-insp" data-step={step}>
      <StepHeader />
      <div
        aria-labelledby={`qx-pg-step-${step}`}
        className="qx-pg-ibd"
        id={INSPECTOR_ID}
        role="tabpanel"
      >
        {pane === "ai" ? (
          body
        ) : (
          <ScrollArea className={scrollAreaClass} key={step}>
            {body}
          </ScrollArea>
        )}
      </div>
    </section>
  );
};

export default ThemeControlPanel;
