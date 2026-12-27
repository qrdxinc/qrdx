// @vitest-environment jsdom
// The video of a scene's turn (components/scene/qr-scenes-record.ts). The
// first recorder gave a one-frame file (16 Dec 2026): it recorded a canvas
// that sat off the page live, and the browser never saw a new frame. This
// one draws each frame at its own time and hands it to the encoder, so what
// is held here is the clip itself: every frame drawn and encoded once, in
// order, at 30 a second, the turn going from the angle to the code and back.
// The stage, the encoder and the muxer are stand-ins (no WebGL or WebCodecs
// in jsdom); the real file is checked with ffprobe in the lane's result.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defaultChoice } from "@/components/scene/catalog";
import {
  recordTurn,
  TURN_VIDEO,
  TURN_VIDEO_FRAMES,
  TURN_VIDEO_SECONDS,
  turnAt,
  videoFormat,
} from "@/components/scene/qr-scenes-record";

const calls = vi.hoisted(() => ({
  chunks: [] as { timestamp: number }[],
  configured: [] as { codec: string; height: number; width: number }[],
  disposed: 0,
  encoded: [] as { duration: number; key: boolean; timestamp: number }[],
  finalized: 0,
  fixed: [] as [number, number][],
  rendered: [] as { time: number; turn: number }[],
  supported: ["avc1.4d001f", "avc1.42001f"] as string[],
  turn: 0,
}));

vi.mock("@/components/scene/scenes", () => ({
  SCENES: { flowers: { id: "flowers" }, tree: { id: "tree" } },
}));

vi.mock("@/components/scene/stage", () => ({
  createStage: () => ({
    dispose: () => {
      calls.disposed += 1;
    },
    fixSize: (width: number, height: number) => {
      calls.fixed.push([width, height]);
    },
    render: (time: number) => {
      calls.rendered.push({ time, turn: calls.turn });
    },
    setTurn: (turn: number) => {
      calls.turn = turn;
    },
  }),
}));

vi.mock("mp4-muxer", () => ({
  ArrayBufferTarget: class {
    buffer = new ArrayBuffer(8);
  },
  Muxer: class {
    target: { buffer: ArrayBuffer };
    constructor(options: { target: { buffer: ArrayBuffer } }) {
      this.target = options.target;
    }
    addVideoChunk(chunk: { timestamp: number }) {
      calls.chunks.push(chunk);
    }
    finalize() {
      calls.finalized += 1;
    }
  },
}));

class FakeFrame {
  closed = false;
  duration: number;
  timestamp: number;
  constructor(_source: unknown, init: { duration: number; timestamp: number }) {
    this.timestamp = init.timestamp;
    this.duration = init.duration;
  }
  close() {
    this.closed = true;
  }
}

class FakeEncoder {
  static isConfigSupported = async (config: { codec: string }) => ({
    supported: calls.supported.includes(config.codec),
  });
  encodeQueueSize = 0;
  state = "unconfigured";
  private readonly output: (chunk: { timestamp: number }, meta: object) => void;
  constructor(init: {
    output: (chunk: { timestamp: number }, meta: object) => void;
  }) {
    this.output = init.output;
  }
  configure(config: { codec: string; height: number; width: number }) {
    this.state = "configured";
    calls.configured.push(config);
  }
  encode(frame: FakeFrame, options: { keyFrame: boolean }) {
    calls.encoded.push({
      duration: frame.duration,
      key: options.keyFrame,
      timestamp: frame.timestamp,
    });
    this.output({ timestamp: frame.timestamp }, {});
  }
  async flush() {
    // Everything went out as it was encoded
  }
  close() {
    this.state = "closed";
  }
}

beforeEach(() => {
  calls.chunks = [];
  calls.configured = [];
  calls.disposed = 0;
  calls.encoded = [];
  calls.finalized = 0;
  calls.fixed = [];
  calls.rendered = [];
  calls.supported = ["avc1.4d001f", "avc1.42001f"];
  vi.stubGlobal("VideoEncoder", FakeEncoder);
  vi.stubGlobal("VideoFrame", FakeFrame);
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

describe("the turn's timeline", () => {
  it("starts at an angle, faces you in the middle and ends at an angle, so it loops", () => {
    expect(turnAt(0)).toBe(0);
    expect(turnAt(TURN_VIDEO.hold.angled)).toBe(0);
    const faced = TURN_VIDEO.hold.angled + TURN_VIDEO.swing;
    expect(turnAt(faced)).toBe(1);
    expect(turnAt(faced + TURN_VIDEO.hold.faced)).toBe(1);
    expect(turnAt(TURN_VIDEO_SECONDS)).toBe(0);
    // Half way through each swing it's half turned
    expect(turnAt(TURN_VIDEO.hold.angled + TURN_VIDEO.swing / 2)).toBeCloseTo(
      0.5,
      5,
    );
    expect(
      turnAt(faced + TURN_VIDEO.hold.faced + TURN_VIDEO.swing / 2),
    ).toBeCloseTo(0.5, 5);
  });

  it("never jumps: no frame moves the turn by more than a swing's steepest step", () => {
    let last = turnAt(0);
    for (let index = 1; index <= TURN_VIDEO_FRAMES; index++) {
      const turn = turnAt(index / TURN_VIDEO.fps);
      expect(turn).toBeGreaterThanOrEqual(0);
      expect(turn).toBeLessThanOrEqual(1);
      // The cubic's steepest slope is 3 turns per swing
      expect(Math.abs(turn - last)).toBeLessThanOrEqual(
        3 / (TURN_VIDEO.swing * TURN_VIDEO.fps) + 1e-9,
      );
      last = turn;
    }
  });

  it("is a few seconds at a size a phone plays and a chat app takes", () => {
    expect(TURN_VIDEO_SECONDS).toBeGreaterThanOrEqual(3);
    expect(TURN_VIDEO_SECONDS).toBeLessThanOrEqual(6);
    expect(TURN_VIDEO_FRAMES).toBe(
      Math.round(TURN_VIDEO_SECONDS * TURN_VIDEO.fps),
    );
    expect(TURN_VIDEO.size).toBeLessThanOrEqual(1080);
    // H.264 wants even sides
    expect(TURN_VIDEO.size % 2).toBe(0);
  });
});

describe("recording the turn", () => {
  it("encodes every frame once, in order, with the whole turn in them", async () => {
    const progress: number[] = [];
    const result = await recordTurn({
      choice: defaultChoice("flowers"),
      link: "https://qrdx.dev",
      onProgress: (done) => progress.push(done),
    });
    expect(result.frames).toBe(TURN_VIDEO_FRAMES);
    expect(result.seconds).toBe(TURN_VIDEO_SECONDS);
    expect(result.blob.type).toBe("video/mp4");
    // The best profile this "browser" has
    expect(result.format.codec).toBe("avc1.4d001f");
    expect(calls.configured).toHaveLength(1);
    expect(calls.configured[0]).toMatchObject({
      codec: "avc1.4d001f",
      width: TURN_VIDEO.size,
      height: TURN_VIDEO.size,
    });
    expect(calls.fixed).toEqual([[TURN_VIDEO.size, TURN_VIDEO.size]]);

    // Not one frame: all of them, drawn then encoded, one for one
    expect(calls.rendered).toHaveLength(TURN_VIDEO_FRAMES);
    expect(calls.encoded).toHaveLength(TURN_VIDEO_FRAMES);
    expect(calls.chunks).toHaveLength(TURN_VIDEO_FRAMES);
    const step = 1_000_000 / TURN_VIDEO.fps;
    for (const [index, frame] of calls.encoded.entries()) {
      expect(frame.timestamp).toBe(Math.round(index * step));
      expect(frame.key).toBe(index % TURN_VIDEO.fps === 0);
      expect(calls.rendered[index]?.time).toBeCloseTo(
        index / TURN_VIDEO.fps,
        9,
      );
      expect(calls.rendered[index]?.turn).toBe(turnAt(index / TURN_VIDEO.fps));
    }
    // At an angle, then the code facing you, then at an angle again
    const turns = calls.rendered.map((frame) => frame.turn);
    expect(turns[0]).toBe(0);
    expect(Math.max(...turns)).toBe(1);
    expect(turns.filter((turn) => turn === 1).length).toBeGreaterThan(
      TURN_VIDEO.fps,
    );
    expect(turns.at(-1)).toBeLessThan(0.001);
    expect(turns.indexOf(1)).toBeGreaterThan(0);

    expect(progress.at(-1)).toBe(1);
    expect(calls.finalized).toBe(1);
    // Its stage and its canvas are gone afterwards
    expect(calls.disposed).toBe(1);
    expect(document.querySelectorAll("canvas")).toHaveLength(0);
  });

  it("says no where the browser can't encode H.264, and cleans up after a failure", async () => {
    calls.supported = [];
    expect(await videoFormat()).toBeNull();
    await expect(
      recordTurn({
        choice: defaultChoice("flowers"),
        link: "https://qrdx.dev",
      }),
    ).rejects.toThrow("can't encode");
    expect(document.querySelectorAll("canvas")).toHaveLength(0);

    vi.stubGlobal("VideoEncoder", undefined);
    expect(await videoFormat()).toBeNull();

    // An encoder that fails mid-way: the error comes out, nothing is left behind
    calls.supported = ["avc1.42001f"];
    class Failing extends FakeEncoder {
      private readonly fail: (error: Error) => void;
      private count = 0;
      constructor(init: {
        error: (error: Error) => void;
        output: (chunk: { timestamp: number }, meta: object) => void;
      }) {
        super(init);
        this.fail = init.error;
      }
      encode(frame: FakeFrame, options: { keyFrame: boolean }) {
        this.count += 1;
        if (this.count === 5) this.fail(new Error("encoder lost"));
        else super.encode(frame, options);
      }
    }
    vi.stubGlobal("VideoEncoder", Failing);
    calls.disposed = 0;
    await expect(
      recordTurn({
        choice: defaultChoice("flowers"),
        link: "https://qrdx.dev",
      }),
    ).rejects.toThrow("encoder lost");
    expect(calls.disposed).toBe(1);
    expect(calls.finalized).toBe(0);
    expect(document.querySelectorAll("canvas")).toHaveLength(0);
  });
});
