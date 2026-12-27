// The 3D scenes' scan score (scene-score-pill.tsx): the faced code as the
// stage draws it (stage.ts codePixels), scored by qrdx's
// getScanScoreFromPixels in a Web Worker (./scene-score-worker.ts), with the
// same checks, weights, camera model and grades as the playground's score.
// Where a worker can't run, it scores on the page. The props it scores
// with are in ./scene-score-props.ts (pure, so the server's scan check of a
// generated scene reads the same ones without this file's worker).

import type { QRProps, ScanScoreResult } from "qrdx/core";
import { type ScorePixels, sceneScoreProps } from "./scene-score-props";
import type {
  SceneScoreRequest,
  SceneScoreResponse,
} from "./scene-score-worker";

export { SCORE_CODE_WIDTH, sceneScoreProps } from "./scene-score-props";

interface Job {
  props: QRProps;
  pixels: ScorePixels;
  resolve: (result: ScanScoreResult) => void;
  reject: (error: unknown) => void;
}

/** Undefined until first used; null once it can't be used. */
let worker: Worker | null | undefined;
let nextId = 1;
const jobs = new Map<number, Job>();

const onPage = async (props: QRProps, pixels: ScorePixels) => {
  const { getScanScoreFromPixels } = await import("qrdx/core");
  return await getScanScoreFromPixels(props, pixels);
};

function giveUp(failed: Worker) {
  if (worker === failed) worker = null;
  failed.terminate();
  for (const [id, job] of jobs) {
    jobs.delete(id);
    onPage(job.props, job.pixels).then(job.resolve, job.reject);
  }
}

function startWorker(): Worker | null {
  if (worker !== undefined) return worker;
  if (typeof Worker === "undefined") {
    worker = null;
    return worker;
  }
  try {
    const started = new Worker(
      new URL("./scene-score-worker.ts", import.meta.url),
      { type: "module", name: "qrdx-scene-score" },
    );
    started.addEventListener(
      "message",
      (event: MessageEvent<SceneScoreResponse>) => {
        const response = event.data;
        const job = jobs.get(response.id);
        if (!job) return;
        jobs.delete(response.id);
        if ("result" in response) job.resolve(response.result);
        else {
          const error = new Error(response.error.message);
          error.name = response.error.name;
          job.reject(error);
        }
      },
    );
    started.addEventListener("error", (event) => {
      event.preventDefault();
      giveUp(started);
    });
    started.addEventListener("messageerror", () => giveUp(started));
    worker = started;
  } catch {
    worker = null;
  }
  return worker;
}

/** The scan score of a scene's faced code, decoded off the page where it can. */
export async function scoreScene(
  pixels: ScorePixels,
  link: string,
  signal?: AbortSignal,
): Promise<ScanScoreResult> {
  const props = sceneScoreProps(pixels, link);
  const target = startWorker();
  if (!target) return await onPage(props, pixels);
  signal?.throwIfAborted();
  return await new Promise<ScanScoreResult>((resolve, reject) => {
    const id = nextId++;
    const onAbort = () => {
      if (!jobs.delete(id)) return;
      target.postMessage({ type: "cancel", id } satisfies SceneScoreRequest);
      reject(signal?.reason);
    };
    const settle =
      <T>(done: (value: T) => void) =>
      (value: T) => {
        signal?.removeEventListener("abort", onAbort);
        done(value);
      };
    jobs.set(id, {
      props,
      pixels,
      resolve: settle(resolve),
      reject: settle(reject),
    });
    signal?.addEventListener("abort", onAbort, { once: true });
    const data = new Uint8ClampedArray(pixels.data);
    target.postMessage(
      {
        type: "score",
        id,
        props,
        pixels: { data, width: pixels.width, height: pixels.height },
      } satisfies SceneScoreRequest,
      [data.buffer],
    );
  });
}
