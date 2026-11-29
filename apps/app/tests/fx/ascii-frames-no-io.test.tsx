// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AsciiFrames } from "@/components/fx/ascii-frames";
import still from "@/generated/ascii/footer-timing.still";

// React's act() warns unless this is set in a test environment.
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

describe("AsciiFrames without IntersectionObserver", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
  });

  it("mounts, and asks for its set, when the browser has no IntersectionObserver", async () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    const errors: unknown[] = [];
    const onError = (event: ErrorEvent) => {
      errors.push(event.error);
      event.preventDefault();
    };
    window.addEventListener("error", onError);
    const source = vi.fn(() => new Promise<never>(() => undefined));
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    try {
      await act(async () => {
        root.render(<AsciiFrames source={source} still={still} />);
      });
      expect(errors).toEqual([]);
      expect(source).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener("error", onError);
      await act(async () => root.unmount());
    }
  });
});
