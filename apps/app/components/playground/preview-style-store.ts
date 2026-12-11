import { create } from "zustand";
import type { QRStyle } from "@/types/theme";

interface PreviewStyleStore {
  /** A style shown on the stage while the pointer rests on its preset, not applied. */
  style: Partial<QRStyle> | null;
  /** The preset it comes from, so leaving one tile doesn't clear the next one's preview. */
  presetId: string | null;
  show: (presetId: string, style: Partial<QRStyle>) => void;
  clear: (presetId?: string) => void;
}

/**
 * The Design step's hover preview (fine pointers only): the stage draws this
 * look until the pointer leaves the tile or it's clicked (which applies it).
 * Nothing here reaches the editor's store, a download or the history.
 */
export const usePreviewStyleStore = create<PreviewStyleStore>()((set) => ({
  style: null,
  presetId: null,
  show: (presetId, style) => set({ presetId, style }),
  clear: (presetId) =>
    set((state) =>
      presetId && state.presetId !== presetId
        ? state
        : { presetId: null, style: null },
    ),
}));
