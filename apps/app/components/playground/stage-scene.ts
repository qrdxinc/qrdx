import { create } from "zustand";

/**
 * What the stage shows the code on: plain, or a flat drawing of where it
 * gets printed or shown. Only the picture around the code changes: the
 * code is the editor's own, and nothing here reaches a download.
 */
export const STAGE_SCENES = [
  "plain",
  "tent",
  "poster",
  "card",
  "phone",
] as const;
export type StageScene = (typeof STAGE_SCENES)[number];

interface StageSceneStore {
  scene: StageScene;
  setScene: (scene: StageScene) => void;
}

/** In memory: a reload shows the plain code again. */
export const useStageSceneStore = create<StageSceneStore>()((set) => ({
  scene: "plain",
  setScene: (scene) => set({ scene }),
}));
