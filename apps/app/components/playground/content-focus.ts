import { create } from "zustand";

interface ContentFocusStore {
  /** Bumped on each ask, so asking twice focuses twice. */
  nonce: number;
  /** Why the field was asked for: Download pressed on the sample shows a line saying so. */
  reason: "download" | null;
  ask: (reason?: "download") => void;
  settle: () => void;
}

/**
 * Asks the Content step to focus its first field: the stage's sample prompt
 * and Download on the sample (there's nothing of the visitor's to download
 * yet) send people there with the field ready to type in.
 */
export const useContentFocusStore = create<ContentFocusStore>()((set) => ({
  nonce: 0,
  reason: null,
  ask: (reason) =>
    set((state) => ({ nonce: state.nonce + 1, reason: reason ?? null })),
  settle: () => set({ reason: null }),
}));
