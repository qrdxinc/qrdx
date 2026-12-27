// The 3D scenes' scan score, off the page: the page draws the faced code
// (stage.ts codePixels) and posts its pixels here; this runs qrdx's
// getScanScoreFromPixels on them, the same checks, weights and camera model
// as the playground's score (lib/scan-score/worker.ts decodes frames drawn
// from a design's props; a scene is pixels, so it has a worker of its own).
import {
  getScanScoreFromPixels,
  type QRProps,
  type ScanScoreResult,
} from "qrdx/core";

export type SceneScoreRequest =
  | {
      type: "score";
      id: number;
      props: QRProps;
      pixels: { data: Uint8ClampedArray; height: number; width: number };
    }
  | { type: "cancel"; id: number };

export type SceneScoreResponse =
  | { id: number; result: ScanScoreResult }
  | { id: number; error: { name: string; message: string } };

const running = new Map<number, AbortController>();

addEventListener("message", (event: MessageEvent<SceneScoreRequest>) => {
  const request = event.data;
  if (request.type === "cancel") {
    running.get(request.id)?.abort();
    return;
  }
  const { id, props, pixels } = request;
  const controller = new AbortController();
  running.set(id, controller);
  getScanScoreFromPixels(props, pixels, { signal: controller.signal })
    .then((result) => postMessage({ id, result } satisfies SceneScoreResponse))
    .catch((error: unknown) =>
      postMessage({
        id,
        error: {
          name: error instanceof Error ? error.name : "Error",
          message: error instanceof Error ? error.message : String(error),
        },
      } satisfies SceneScoreResponse),
    )
    .finally(() => running.delete(id));
});
