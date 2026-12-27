// A short video of a scene's turn (at an angle, facing you, and back), made
// in the browser for the share sheet. Every frame is drawn at its own time
// on a canvas of its own and handed to the browser's H.264 encoder
// (WebCodecs), then written to an MP4 (mp4-muxer): the clip has exactly
// `fps × seconds` frames however fast the device draws. (The first version
// recorded the canvas live with MediaRecorder and gave a one-frame file:
// a canvas off the page isn't composited, so the recorder saw no new
// frames.) Where the browser has no H.264 encoder the sheet hides the option.
import type { SceneChoice } from "./catalog";
import type { SceneDefinition } from "./scenes/types";

/** The clip: 720 px square, 30 fps. */
export const TURN_VIDEO = {
  fps: 30,
  size: 720,
  /** A moment at an angle, the swing, the code held, the swing back, a moment */
  hold: { angled: 0.5, faced: 1.3, tail: 0.4 },
  swing: 1.1,
  bitrate: 4_500_000,
} as const;

/** The clip's length in seconds. */
export const TURN_VIDEO_SECONDS =
  TURN_VIDEO.hold.angled +
  TURN_VIDEO.swing +
  TURN_VIDEO.hold.faced +
  TURN_VIDEO.swing +
  TURN_VIDEO.hold.tail;

/** The clip's frame count. */
export const TURN_VIDEO_FRAMES = Math.round(
  TURN_VIDEO_SECONDS * TURN_VIDEO.fps,
);

export interface VideoFormat {
  /** The encoder's codec string */
  codec: string;
  extension: "mp4";
  label: "MP4";
  type: "video/mp4";
}

/** H.264 profiles tried, best first (High, Main, Baseline; level 3.1 covers 720 px at 30). */
const CODECS = ["avc1.64001f", "avc1.4d001f", "avc1.42001f"] as const;

const encoderConfig = (codec: string, size: number): VideoEncoderConfig => ({
  codec,
  width: size,
  height: size,
  bitrate: TURN_VIDEO.bitrate,
  framerate: TURN_VIDEO.fps,
  avc: { format: "avc" },
});

/** The format this browser can encode the clip in, or null if it can't. */
export async function videoFormat(
  size: number = TURN_VIDEO.size,
): Promise<VideoFormat | null> {
  if (
    typeof VideoEncoder === "undefined" ||
    typeof VideoFrame === "undefined"
  ) {
    return null;
  }
  for (const codec of CODECS) {
    try {
      const { supported } = await VideoEncoder.isConfigSupported(
        encoderConfig(codec, size),
      );
      if (supported) {
        return { codec, extension: "mp4", label: "MP4", type: "video/mp4" };
      }
    } catch {
      // Not this profile
    }
  }
  return null;
}

const ease = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/**
 * The turn at `seconds` into the clip: 0 at an angle, eased to 1 (facing
 * you), held, and eased back to 0, so the clip loops.
 */
export function turnAt(seconds: number): number {
  const { hold, swing } = TURN_VIDEO;
  const there = clamp01((seconds - hold.angled) / swing);
  const back = clamp01((seconds - hold.angled - swing - hold.faced) / swing);
  return ease(there) - ease(back);
}

/** A task's worth of pause, so the page stays responsive between frames. */
const breathe = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/**
 * Makes the clip of the scene turning to face you and back, `size` px
 * square, on a canvas of its own (the page's canvas is left alone).
 * `onProgress` hears 0 to 1 as frames are drawn. `scene` is the scene to
 * draw when it isn't the built-in one `choice` names (a generated scene).
 */
export async function recordTurn({
  choice,
  link,
  onProgress,
  scene,
  size = TURN_VIDEO.size,
}: {
  choice: SceneChoice;
  link: string;
  onProgress?: (done: number) => void;
  scene?: SceneDefinition;
  size?: number;
}): Promise<{
  blob: Blob;
  format: VideoFormat;
  frames: number;
  seconds: number;
}> {
  const format = await videoFormat(size);
  if (!format) {
    throw new Error("This browser can't encode a video");
  }
  const [{ createStage }, { SCENES }, { ArrayBufferTarget, Muxer }] =
    await Promise.all([
      import("./stage"),
      import("./scenes"),
      import("mp4-muxer"),
    ]);
  const { fps } = TURN_VIDEO;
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
    link,
    motion: true,
    scene: scene ?? SCENES[choice.scene],
  });
  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    video: { codec: "avc", width: size, height: size, frameRate: fps },
    fastStart: "in-memory",
  });
  let failure: unknown = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (error) => {
      failure = error;
    },
  });
  try {
    stage.fixSize(size, size);
    encoder.configure(encoderConfig(format.codec, size));
    const frameMicros = 1_000_000 / fps;
    for (let index = 0; index < TURN_VIDEO_FRAMES; index++) {
      if (failure) throw failure;
      const seconds = index / fps;
      stage.setTurn(turnAt(seconds));
      stage.render(seconds);
      const frame = new VideoFrame(canvas, {
        timestamp: Math.round(index * frameMicros),
        duration: Math.round(frameMicros),
      });
      // A key frame each second, so the clip seeks and loops cleanly
      encoder.encode(frame, { keyFrame: index % fps === 0 });
      frame.close();
      onProgress?.((index + 1) / TURN_VIDEO_FRAMES);
      // Wait for the encoder when it falls behind, and let the page breathe
      while (encoder.encodeQueueSize > 4 && !failure) {
        await breathe();
      }
      if (index % 4 === 3) {
        await breathe();
      }
    }
    await encoder.flush();
    if (failure) throw failure;
    muxer.finalize();
    return {
      blob: new Blob([muxer.target.buffer], { type: format.type }),
      format,
      frames: TURN_VIDEO_FRAMES,
      seconds: TURN_VIDEO_SECONDS,
    };
  } finally {
    if (encoder.state !== "closed") encoder.close();
    stage.dispose();
    canvas.remove();
  }
}
