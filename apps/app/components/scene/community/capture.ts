"use client";

import { CANONICAL_ORIGIN } from "@repo/config";
import {
  SCENE_CARD_PICTURE_MAX_BYTES,
  SCENE_CARD_PICTURE_PX,
} from "@/lib/community/scene-items";
import type { SceneChoice } from "../catalog";
import type { SceneDefinition } from "../scenes/types";

// A community card's picture (lib/community/scene-pictures.ts checks and
// stores it): the scene at an angle, square, drawn on a canvas of its own
// with QRdx's address in its code, never the publisher's link (the page's
// canvas is left alone). WebP where the browser makes one, else JPEG.

const blobOf = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

/**
 * The picture of `choice` (`scene` when it isn't the built-in scene the
 * choice names: a generated one), SCENE_CARD_PICTURE_PX square. Throws when
 * the browser can't draw or encode it.
 */
export async function captureScenePicture({
  choice,
  scene,
}: {
  choice: SceneChoice;
  scene?: SceneDefinition;
}): Promise<Blob> {
  const [{ createStage }, { SCENES }] = await Promise.all([
    import("../stage"),
    import("../scenes"),
  ]);
  const size = SCENE_CARD_PICTURE_PX;
  const canvas = document.createElement("canvas");
  // Laid out (a stage measures its canvas) but out of sight
  Object.assign(canvas.style, {
    position: "fixed",
    left: "-10000px",
    top: "0",
    width: `${size}px`,
    height: `${size}px`,
  });
  document.body.appendChild(canvas);
  const stage = createStage(canvas, {
    choice,
    link: CANONICAL_ORIGIN,
    motion: false,
    quality: "high",
    scene: scene ?? SCENES[choice.scene],
  });
  try {
    stage.fixSize(size, size);
    stage.setTurn(0);
    stage.render(0);
    for (const [type, quality] of [
      ["image/webp", 0.84],
      ["image/jpeg", 0.86],
      ["image/jpeg", 0.72],
    ] as const) {
      const blob = await blobOf(canvas, type, quality);
      // A browser without a WebP encoder answers with a PNG
      if (
        blob &&
        blob.type === type &&
        blob.size <= SCENE_CARD_PICTURE_MAX_BYTES
      ) {
        return blob;
      }
    }
    throw new Error("The scene's picture couldn't be made small enough");
  } finally {
    stage.dispose();
    canvas.remove();
  }
}
