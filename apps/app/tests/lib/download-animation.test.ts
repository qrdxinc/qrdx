import { describe, expect, it } from "vitest";
import { animationFilename } from "@/components/editor/action-bar/download-animation";

describe("animationFilename", () => {
  it("names GIF, WebM, MP4 and Lottie files after the preset", () => {
    expect(animationFilename("cta-pulse", "gif")).toBe("qr-code-cta-pulse.gif");
    expect(animationFilename("tv-lower-third", "webm")).toBe(
      "qr-code-tv-lower-third.webm",
    );
    expect(animationFilename("module-wave", "mp4")).toBe(
      "qr-code-module-wave.mp4",
    );
    expect(animationFilename("gradient-shimmer", "lottie")).toBe(
      "qr-code-gradient-shimmer.json",
    );
  });
});
