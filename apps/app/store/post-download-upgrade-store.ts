import { create } from "zustand";

interface PostDownloadUpgradeStore {
  /** A QR download just succeeded; the host decides whether to show. */
  wanted: boolean;
  offer: () => void;
  clear: () => void;
}

/**
 * Set after a successful QR download or export. The host in providers
 * shows the Free-plan upgrade prompt when the account is eligible.
 */
export const usePostDownloadUpgradeStore = create<PostDownloadUpgradeStore>()(
  (set) => ({
    wanted: false,
    offer: () => set({ wanted: true }),
    clear: () => set({ wanted: false }),
  }),
);

/** Call after a successful QR download. Safe from event handlers. */
export function offerPostDownloadUpgrade(): void {
  usePostDownloadUpgradeStore.getState().offer();
}
