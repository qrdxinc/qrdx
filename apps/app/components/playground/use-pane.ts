"use client";

import { useEffect } from "react";
import { useControlsTabFromUrl } from "@/lib/hooks/use-controls-tab-from-url";
import { usePlaygroundFocusStore } from "@/store/playground-focus-store";
import {
  type DesignPane,
  type Pane,
  paneOfSection,
  paneOfTab,
  tabOfPane,
  useDesignPaneStore,
} from "./panes";

/**
 * The pane the rail and the inspector show, from ?tab= and the design
 * pane, and the way to change it. A link's ?section= (the focus store)
 * opens the pane that holds the section.
 */
export function usePane() {
  const { tab, handleSetTab, aiAvailable } = useControlsTabFromUrl();
  const designPane = useDesignPaneStore((state) => state.pane);
  const setDesignPane = useDesignPaneStore((state) => state.setPane);
  const focusSection = usePlaygroundFocusStore((state) => state.section);
  const setFocusSection = usePlaygroundFocusStore((state) => state.setSection);

  useEffect(() => {
    if (focusSection) setDesignPane(paneOfSection(focusSection));
  }, [focusSection, setDesignPane]);

  const pane = paneOfTab(
    tab,
    focusSection ? paneOfSection(focusSection) : designPane,
  );

  const go = (next: Pane) => {
    setFocusSection(null);
    if (tabOfPane(next) === "customisations") {
      setDesignPane(next as DesignPane);
    }
    handleSetTab(tabOfPane(next));
  };

  return { pane, go, aiAvailable, focusSection };
}

/** Opens the Content pane: the canvas's first row (components/qr-preview-panel.tsx). */
export function useOpenContent() {
  const { go } = usePane();
  return () => go("content");
}
