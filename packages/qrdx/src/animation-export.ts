// Animated QR export: GIF and Lottie from pixels (every environment with a
// canvas stand-in), WebM and MP4 in a browser with MediaRecorder or WebCodecs.

import type { QRProps } from "../types";
import {
  type AnimationFrameSet,
  type AnimationOptions,
  assertAnimationScans,
  renderAnimationFrames,
} from "./animation";
import { downloadFile } from "./download";
import { GIF_MIME, pixelsToAnimatedGIF } from "./gif";
import { isMP4File, type Mp4Sample, muxAvcMp4 } from "./utils/mp4";
import { encodePNG } from "./utils/png-encode";
import { blobToDataUrl } from "./webp";

export const ANIMATED_GIF_MIME = GIF_MIME;
export const WEBM_MIME = "video/webm";
export const MP4_MIME = "video/mp4";
export const LOTTIE_MIME = "application/json";

export type AnimationExportFormat = "gif" | "webm" | "mp4" | "lottie";

export class AnimationExportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AnimationExportError";
  }
}

const framesOrThrow = async (
  props: QRProps,
  options: AnimationOptions
): Promise<AnimationFrameSet> => {
  const frames = await renderAnimationFrames(props, options);
  await assertAnimationScans(
    { ...props, size: options.size ?? props.size },
    frames
  );
  return frames;
};

const bytesToBase64 = (bytes: Uint8Array): string => {
  let binary = "";
  const chunk = 0x80_00;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
};

/** The animation as a looping GIF `Blob`. */
export async function getQRAsAnimatedGIF(
  props: QRProps,
  options: AnimationOptions
): Promise<Blob> {
  const rendered = await framesOrThrow(props, options);
  const file = await pixelsToAnimatedGIF(
    rendered.frames,
    rendered.delayCs,
    props.value
  );
  return new Blob([file as BlobPart], { type: GIF_MIME });
}

const lottieLayer = (
  index: number,
  width: number,
  height: number
): Record<string, unknown> => ({
  ddd: 0,
  ind: index + 1,
  ty: 2,
  nm: `frame_${index}`,
  refId: `frame_${index}`,
  sr: 1,
  ks: {
    o: { a: 0, k: 100 },
    r: { a: 0, k: 0 },
    p: { a: 0, k: [width / 2, height / 2, 0] },
    a: { a: 0, k: [width / 2, height / 2, 0] },
    s: { a: 0, k: [100, 100, 100] },
  },
  ao: 0,
  ip: index,
  op: index + 1,
  st: index,
  bm: 0,
});

/** The animation as Lottie JSON (PNG frames embedded as data URLs). */
export async function getQRAsLottie(
  props: QRProps,
  options: AnimationOptions
): Promise<Blob> {
  const rendered = await framesOrThrow(props, options);
  const assets: Record<string, unknown>[] = [];
  const layers: Record<string, unknown>[] = [];
  for (let index = 0; index < rendered.frames.length; index++) {
    const frame = rendered.frames[index];
    if (!frame) {
      throw new AnimationExportError("Missing animation frame");
    }
    const png = await encodePNG(frame.data, frame.width, frame.height);
    assets.push({
      id: `frame_${index}`,
      w: rendered.width,
      h: rendered.height,
      u: "",
      p: `data:image/png;base64,${bytesToBase64(png)}`,
      e: 1,
    });
    layers.push(lottieLayer(index, rendered.width, rendered.height));
  }
  const json = {
    v: "5.7.4",
    fr: rendered.fps,
    ip: 0,
    op: rendered.frames.length,
    w: rendered.width,
    h: rendered.height,
    nm: `qrdx-${options.preset}`,
    ddd: 0,
    assets,
    layers,
  };
  return new Blob([JSON.stringify(json)], { type: LOTTIE_MIME });
}

const paintFrame = (
  canvas: HTMLCanvasElement,
  frame: AnimationFrameSet["frames"][number]
): void => {
  const context = canvas.getContext("2d");
  if (!context) {
    throw new AnimationExportError("Could not get canvas context");
  }
  const image = context.createImageData(frame.width, frame.height);
  image.data.set(frame.data);
  context.putImageData(image, 0, 0);
};

const pickMime = (candidates: readonly string[]): string | null => {
  if (typeof MediaRecorder === "undefined") {
    return null;
  }
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return null;
};

const recordWithMediaRecorder = async (
  rendered: AnimationFrameSet,
  mimeType: string
): Promise<Blob> => {
  if (typeof document === "undefined") {
    throw new AnimationExportError("Video export needs a browser canvas");
  }
  const canvas = document.createElement("canvas");
  canvas.width = rendered.width;
  canvas.height = rendered.height;
  const stream =
    typeof canvas.captureStream === "function" ? canvas.captureStream(0) : null;
  if (!stream) {
    canvas.remove();
    throw new AnimationExportError(
      "This browser can't capture a canvas stream"
    );
  }
  const recorder = new MediaRecorder(stream, { mimeType });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) {
      chunks.push(event.data);
    }
  };
  const stopped = new Promise<void>((resolve, reject) => {
    recorder.onstop = () => resolve();
    recorder.onerror = () =>
      reject(new AnimationExportError("MediaRecorder failed"));
  });
  recorder.start();
  const frameMs = 1000 / rendered.fps;
  const track = stream.getVideoTracks()[0] as
    | (MediaStreamTrack & { requestFrame?: () => void })
    | undefined;
  for (const frame of rendered.frames) {
    paintFrame(canvas, frame);
    track?.requestFrame?.();
    await new Promise((resolve) => setTimeout(resolve, frameMs));
  }
  recorder.stop();
  await stopped;
  canvas.remove();
  if (chunks.length < 1) {
    throw new AnimationExportError("Video export produced an empty file");
  }
  return new Blob(chunks, { type: mimeType.split(";")[0] });
};

type VideoEncoderCtor = new (init: {
  output: (
    chunk: EncodedVideoChunkLike,
    meta?: { decoderConfig?: { description?: BufferSource } }
  ) => void;
  error: (error: Error) => void;
}) => {
  configure: (config: Record<string, unknown>) => void;
  encode: (frame: unknown, options?: { keyFrame?: boolean }) => void;
  flush: () => Promise<void>;
  close: () => void;
};

interface EncodedVideoChunkLike {
  byteLength: number;
  copyTo: (dest: Uint8Array) => void;
  type: string;
  duration?: number | null;
}

type VideoFrameCtor = new (
  source: CanvasImageSource,
  init?: { timestamp: number; duration?: number }
) => { close: () => void };

const encodeMp4WithWebCodecs = async (
  rendered: AnimationFrameSet
): Promise<Blob> => {
  const globals = globalThis as unknown as {
    VideoEncoder?: VideoEncoderCtor;
    VideoFrame?: VideoFrameCtor;
  };
  const Encoder = globals.VideoEncoder;
  const Frame = globals.VideoFrame;
  if (!(Encoder && Frame) || typeof document === "undefined") {
    throw new AnimationExportError(
      "MP4 export needs WebCodecs or MediaRecorder"
    );
  }
  const canvas = document.createElement("canvas");
  canvas.width = rendered.width;
  canvas.height = rendered.height;
  const samples: Mp4Sample[] = [];
  let description: Uint8Array | null = null;
  const encoder = new Encoder({
    output: (chunk, meta) => {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      samples.push({
        data,
        duration: Math.round(1_000_000 / rendered.fps),
        key: chunk.type === "key",
      });
      const desc = meta?.decoderConfig?.description;
      if (desc && !description) {
        description =
          desc instanceof ArrayBuffer
            ? new Uint8Array(desc)
            : new Uint8Array(
                (desc as ArrayBufferView).buffer,
                (desc as ArrayBufferView).byteOffset,
                (desc as ArrayBufferView).byteLength
              );
      }
    },
    error: (error) => {
      throw error;
    },
  });
  encoder.configure({
    codec: "avc1.42001f",
    width: rendered.width,
    height: rendered.height,
    bitrate: 2_000_000,
    framerate: rendered.fps,
    avc: { format: "avc" },
  });
  const frameDuration = Math.round(1_000_000 / rendered.fps);
  for (let index = 0; index < rendered.frames.length; index++) {
    const frame = rendered.frames[index];
    if (!frame) {
      break;
    }
    paintFrame(canvas, frame);
    const videoFrame = new Frame(canvas, {
      timestamp: index * frameDuration,
      duration: frameDuration,
    });
    encoder.encode(videoFrame, { keyFrame: index % 12 === 0 });
    videoFrame.close();
  }
  await encoder.flush();
  encoder.close();
  canvas.remove();
  if (!(description && samples.length > 0)) {
    throw new AnimationExportError("WebCodecs produced no MP4 samples");
  }
  const file = muxAvcMp4(
    samples,
    description,
    rendered.width,
    rendered.height,
    1_000_000
  );
  if (!isMP4File(file)) {
    throw new AnimationExportError("Could not write an MP4 file");
  }
  return new Blob([file as BlobPart], { type: MP4_MIME });
};

/** The animation as WebM. Transparent pixels are kept when the encoder can. */
export async function getQRAsWebM(
  props: QRProps,
  options: AnimationOptions
): Promise<Blob> {
  const rendered = await framesOrThrow(props, options);
  const mime = pickMime([
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
  ]);
  if (!mime) {
    throw new AnimationExportError(
      "This browser can't record WebM. Download a GIF or Lottie instead."
    );
  }
  return await recordWithMediaRecorder(rendered, mime);
}

/** The animation as MP4 (WebCodecs H.264, or MediaRecorder when it can). */
export async function getQRAsMP4(
  props: QRProps,
  options: AnimationOptions
): Promise<Blob> {
  const rendered = await framesOrThrow(props, options);
  try {
    return await encodeMp4WithWebCodecs(rendered);
  } catch {
    const mime = pickMime(["video/mp4;codecs=avc1", "video/mp4"]);
    if (!mime) {
      throw new AnimationExportError(
        "This browser can't record MP4. Download WebM, GIF or Lottie instead."
      );
    }
    return await recordWithMediaRecorder(rendered, mime);
  }
}

const blobForFormat = async (
  props: QRProps,
  format: AnimationExportFormat,
  options: AnimationOptions
): Promise<{ blob: Blob; extension: string }> => {
  if (format === "gif") {
    return { blob: await getQRAsAnimatedGIF(props, options), extension: "gif" };
  }
  if (format === "webm") {
    return { blob: await getQRAsWebM(props, options), extension: "webm" };
  }
  if (format === "mp4") {
    return {
      blob: await getQRAsMP4(props, options),
      extension: mp4Extension(),
    };
  }
  if (format === "lottie") {
    return { blob: await getQRAsLottie(props, options), extension: "json" };
  }
  throw new RangeError(`Unknown animation format: ${String(format)}`);
};

const mp4Extension = (): string => "mp4";

/** Saves the animation in the chosen format. */
export async function downloadAnimatedQR(
  props: QRProps,
  format: AnimationExportFormat,
  options: AnimationOptions,
  filename?: string
): Promise<void> {
  const { blob, extension } = await blobForFormat(props, format, options);
  const name = filename ?? `qr-code-${options.preset}.${extension}`;
  downloadFile(await blobToDataUrl(blob), name);
}
