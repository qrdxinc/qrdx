import { existsSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runCli, runCliOutput } from "./test-utils.js";

const tmp = (name: string) => join(tmpdir(), `qrdx-test-${name}`);

const cleanups: string[] = [];
afterEach(() => {
  for (const f of cleanups.splice(0)) {
    if (existsSync(f)) {
      rmSync(f);
    }
  }
});

describe("generate command", () => {
  describe("non-interactive mode (stdin not a TTY)", () => {
    it("exits 0 with a value", () => {
      const out = tmp("ni-value.svg");
      cleanups.push(out);
      const { exitCode } = runCli(["generate", "https://qrdx.dev", "-o", out]);
      expect(exitCode).toBe(0);
    });

    it("exits 1 with no value", () => {
      const { exitCode, stdout, stderr } = runCli(["generate"]);
      expect(exitCode).toBe(1);
      expect(stdout + stderr).toContain("No data to encode");
    });

    it("gen alias works", () => {
      const out = tmp("gen-alias.svg");
      cleanups.push(out);
      const { exitCode } = runCli(["gen", "https://qrdx.dev", "-o", out]);
      expect(exitCode).toBe(0);
    });

    it("g alias works", () => {
      const out = tmp("g-alias.svg");
      cleanups.push(out);
      const { exitCode } = runCli(["g", "https://qrdx.dev", "-o", out]);
      expect(exitCode).toBe(0);
    });
  });

  describe("SVG file output", () => {
    it("creates a valid SVG file", () => {
      const out = tmp("output.svg");
      cleanups.push(out);
      const { exitCode } = runCli(["generate", "https://qrdx.dev", "-o", out]);
      expect(exitCode).toBe(0);
      expect(existsSync(out)).toBe(true);
    });

    it("SVG file starts with <?xml", () => {
      const out = tmp("output2.svg");
      cleanups.push(out);
      runCli(["generate", "https://qrdx.dev", "-o", out]);
      const content = readFileSync(out, "utf-8");
      expect(content).toMatch(/^<\?xml/);
      expect(content).toContain("<svg");
      expect(content).toContain("</svg>");
    });

    it("respects --size flag in SVG dimensions", () => {
      const out = tmp("sized.svg");
      cleanups.push(out);
      runCli(["generate", "https://qrdx.dev", "-o", out, "--size", "256"]);
      const content = readFileSync(out, "utf-8");
      expect(content).toContain('width="256"');
      expect(content).toContain('height="256"');
    });

    it("--output long flag works", () => {
      const out = tmp("long-flag.svg");
      cleanups.push(out);
      const { exitCode } = runCli([
        "generate",
        "https://qrdx.dev",
        "--output",
        out,
      ]);
      expect(exitCode).toBe(0);
      expect(existsSync(out)).toBe(true);
    });
  });

  describe("PNG file output", () => {
    it("creates a PNG file", () => {
      const out = tmp("output.png");
      cleanups.push(out);
      const { exitCode } = runCli(["generate", "https://qrdx.dev", "-o", out]);
      expect(exitCode).toBe(0);
      expect(existsSync(out)).toBe(true);
    });

    it("PNG file has valid magic bytes", () => {
      const out = tmp("magic.png");
      cleanups.push(out);
      runCli(["generate", "https://qrdx.dev", "-o", out]);
      const buf = readFileSync(out);
      expect(buf[0]).toBe(0x89);
      expect(buf[1]).toBe(0x50);
      expect(buf[2]).toBe(0x4e);
      expect(buf[3]).toBe(0x47);
    });
  });

  describe("WebP file output", () => {
    it("-o file.webp writes WebP", () => {
      const out = tmp("output.webp");
      cleanups.push(out);
      const { exitCode } = runCli(["generate", "https://qrdx.dev", "-o", out]);
      expect(exitCode).toBe(0);
      const buf = readFileSync(out);
      expect(buf.toString("latin1", 0, 4)).toBe("RIFF");
      expect(buf.toString("latin1", 8, 12)).toBe("WEBP");
    });

    it("--format webp applies to a file name without an extension", () => {
      const out = tmp("cli-noext-webp");
      cleanups.push(out);
      const { exitCode } = runCli([
        "generate",
        "https://qrdx.dev",
        "--format",
        "webp",
        "-o",
        out,
      ]);
      expect(exitCode).toBe(0);
      expect(readFileSync(out).toString("latin1", 8, 12)).toBe("WEBP");
    });

    it("caps the WebP size like PNG", () => {
      const out = tmp("too-big.webp");
      cleanups.push(out);
      const { exitCode, stdout, stderr } = runCli([
        "generate",
        "https://qrdx.dev",
        "--size",
        "20000",
        "-o",
        out,
      ]);
      expect(exitCode).toBe(1);
      expect(stdout + stderr).toContain("WebP output is at most 10000 px");
      expect(existsSync(out)).toBe(false);
    });
  });

  describe("TIFF file output", () => {
    it("-o file.tif and file.tiff write an RGBA TIFF", () => {
      for (const name of ["output.tif", "output.tiff"]) {
        const out = tmp(name);
        cleanups.push(out);
        const { exitCode } = runCli([
          "generate",
          "https://qrdx.dev",
          "--size",
          "300",
          "-o",
          out,
        ]);
        expect(exitCode).toBe(0);
        const buf = readFileSync(out);
        expect(buf.toString("latin1", 0, 4)).toBe("II*\0");
      }
    });

    it("--format tiff-cmyk writes CMYK to a .tif file", () => {
      const out = tmp("output-cmyk.tif");
      cleanups.push(out);
      const { exitCode } = runCli([
        "generate",
        "https://qrdx.dev",
        "--format",
        "tiff-cmyk",
        "-o",
        out,
      ]);
      expect(exitCode).toBe(0);
      // PhotometricInterpretation 5 (separated): find tag 262 in the IFD
      const buf = readFileSync(out);
      const ifd = buf.readUInt32LE(4);
      const photometric = Array.from(
        { length: buf.readUInt16LE(ifd) },
        (_, i) => ifd + 2 + i * 12
      ).find((entry) => buf.readUInt16LE(entry) === 262);
      expect(photometric && buf.readUInt16LE(photometric + 8)).toBe(5);
    });

    it("refuses --format tiff-cmyk with a .png file name", () => {
      const { exitCode, stdout, stderr } = runCli([
        "generate",
        "https://qrdx.dev",
        "--format",
        "tiff-cmyk",
        "-o",
        tmp("wrong.png"),
      ]);
      expect(exitCode).toBe(1);
      expect(stdout + stderr).toContain("Use a .tif file name");
    });

    it("caps the TIFF size like PNG", () => {
      const out = tmp("too-big.tif");
      cleanups.push(out);
      const { exitCode, stdout, stderr } = runCli([
        "generate",
        "https://qrdx.dev",
        "--size",
        "20000",
        "-o",
        out,
      ]);
      expect(exitCode).toBe(1);
      expect(stdout + stderr).toContain("TIFF output is at most 10000 px");
      expect(existsSync(out)).toBe(false);
    });
  });

  describe("BMP file output", () => {
    it("-o file.bmp writes a 24-bit BMP", () => {
      const out = tmp("output.bmp");
      cleanups.push(out);
      const { exitCode } = runCli([
        "generate",
        "https://qrdx.dev",
        "--size",
        "300",
        "-o",
        out,
      ]);
      expect(exitCode).toBe(0);
      const buf = readFileSync(out);
      expect(buf.toString("latin1", 0, 2)).toBe("BM");
      expect(buf.readUInt32LE(2)).toBe(buf.length);
      expect(buf.readInt32LE(18)).toBe(300);
      expect(buf.readUInt16LE(28)).toBe(24);
    });

    it("--format bmp applies to a file name without an extension", () => {
      const out = tmp("cli-noext-bmp");
      cleanups.push(out);
      const { exitCode } = runCli([
        "generate",
        "https://qrdx.dev",
        "--format",
        "bmp",
        "-o",
        out,
      ]);
      expect(exitCode).toBe(0);
      expect(readFileSync(out).toString("latin1", 0, 2)).toBe("BM");
    });

    it("caps the BMP size like PNG", () => {
      const out = tmp("too-big.bmp");
      cleanups.push(out);
      const { exitCode, stdout, stderr } = runCli([
        "generate",
        "https://qrdx.dev",
        "--size",
        "20000",
        "-o",
        out,
      ]);
      expect(exitCode).toBe(1);
      expect(stdout + stderr).toContain("BMP output is at most 10000 px");
      expect(existsSync(out)).toBe(false);
    });
  });

  describe("GIF file output", () => {
    it("-o file.gif writes a GIF of the size asked for", () => {
      const out = tmp("output.gif");
      cleanups.push(out);
      const { exitCode } = runCli([
        "generate",
        "https://qrdx.dev",
        "--size",
        "300",
        "-o",
        out,
      ]);
      expect(exitCode).toBe(0);
      const buf = readFileSync(out);
      expect(buf.toString("latin1", 0, 6)).toBe("GIF89a");
      expect(buf.readUInt16LE(6)).toBe(300);
      expect(buf.readUInt16LE(8)).toBe(300);
      expect(buf.at(-1)).toBe(0x3b);
    });

    it("--format gif applies to a file name without an extension", () => {
      const out = tmp("cli-noext-gif");
      cleanups.push(out);
      const { exitCode } = runCli([
        "generate",
        "https://qrdx.dev",
        "--format",
        "gif",
        "-o",
        out,
      ]);
      expect(exitCode).toBe(0);
      expect(readFileSync(out).toString("latin1", 0, 3)).toBe("GIF");
    });

    it("caps the GIF size like PNG", () => {
      const out = tmp("too-big.gif");
      cleanups.push(out);
      const { exitCode, stdout, stderr } = runCli([
        "generate",
        "https://qrdx.dev",
        "--size",
        "20000",
        "-o",
        out,
      ]);
      expect(exitCode).toBe(1);
      expect(stdout + stderr).toContain("GIF output is at most 10000 px");
      expect(existsSync(out)).toBe(false);
    });
  });

  describe("ICO file output", () => {
    it("-o file.ico writes a favicon with 16, 32, 48 and 256 px images", () => {
      const out = tmp("output.ico");
      cleanups.push(out);
      const { exitCode } = runCli(["generate", "https://qrdx.dev", "-o", out]);
      expect(exitCode).toBe(0);
      const buf = readFileSync(out);
      expect(buf.readUInt16LE(0)).toBe(0);
      expect(buf.readUInt16LE(2)).toBe(1);
      const count = buf.readUInt16LE(4);
      expect(count).toBe(4);
      const sizes = Array.from(
        { length: count },
        (_, index) => buf[6 + 16 * index] || 256
      );
      expect(sizes).toEqual([16, 32, 48, 256]);
    });

    it("--format ico applies to a file name without an extension", () => {
      const out = tmp("cli-noext-ico");
      cleanups.push(out);
      const { exitCode } = runCli([
        "generate",
        "https://qrdx.dev",
        "--format",
        "ico",
        "-o",
        out,
      ]);
      expect(exitCode).toBe(0);
      expect(readFileSync(out).readUInt16LE(2)).toBe(1);
    });

    it("ignores --size, so a huge one is no error", () => {
      const out = tmp("size-ignored.ico");
      cleanups.push(out);
      const { exitCode } = runCli([
        "generate",
        "https://qrdx.dev",
        "--size",
        "20000",
        "-o",
        out,
      ]);
      expect(exitCode).toBe(0);
      expect(existsSync(out)).toBe(true);
    });

    it("the saved line names the icon's sizes, not --size", () => {
      const out = tmp("saved-line.ico");
      cleanups.push(out);
      const { exitCode, stdout } = runCli([
        "generate",
        "https://qrdx.dev",
        "--size",
        "300",
        "-o",
        out,
      ]);
      expect(exitCode).toBe(0);
      expect(stdout).toContain("(16, 32, 48 and 256 px)");
      expect(stdout).not.toMatch(/\d+×\d+/);
      expect(stdout).not.toContain("frame was left out");
    });

    it("says the frame was left out, and the saved line has no frame size", () => {
      const out = tmp("framed.ico");
      cleanups.push(out);
      const { exitCode, stdout } = runCli([
        "generate",
        "https://qrdx.dev",
        "--frame",
        "speech-bubble",
        "-o",
        out,
      ]);
      expect(exitCode).toBe(0);
      expect(stdout).toContain("(16, 32, 48 and 256 px)");
      expect(stdout).toContain(
        "An ICO holds the code alone, so the frame was left out."
      );
      expect(readFileSync(out).readUInt16LE(4)).toBe(4);
    });
  });

  describe("flags", () => {
    it("--level flag is accepted", () => {
      const out = tmp("flag-level.svg");
      cleanups.push(out);
      const { exitCode } = runCli([
        "generate",
        "https://qrdx.dev",
        "-l",
        "H",
        "-o",
        out,
      ]);
      expect(exitCode).toBe(0);
    });

    it("--body flag is accepted", () => {
      const out = tmp("flag-body.svg");
      cleanups.push(out);
      const { exitCode } = runCli([
        "generate",
        "https://qrdx.dev",
        "--body",
        "circle",
        "-o",
        out,
      ]);
      expect(exitCode).toBe(0);
    });

    it("--eye flag is accepted", () => {
      const out = tmp("flag-eye.svg");
      cleanups.push(out);
      const { exitCode } = runCli([
        "generate",
        "https://qrdx.dev",
        "--eye",
        "gear",
        "-o",
        out,
      ]);
      expect(exitCode).toBe(0);
    });

    it("--finish draws the finish", () => {
      const flat = tmp("flag-finish-flat.svg");
      cleanups.push(flat);
      const base = ["generate", "https://qrdx.dev", "--body", "rounded"];
      expect(runCli([...base, "-o", flat]).exitCode).toBe(0);
      const flatSvg = readFileSync(flat, "utf-8");
      for (const finish of ["gloss", "clay", "keycap", "studs", "blocks"]) {
        const out = tmp(`flag-finish-${finish}.svg`);
        cleanups.push(out);
        const { exitCode } = runCli([...base, "--finish", finish, "-o", out]);
        expect(exitCode, finish).toBe(0);
        // A finish adds its shades: the file is no longer the flat one
        expect(readFileSync(out, "utf-8"), finish).not.toBe(flatSvg);
      }
      const explicit = tmp("flag-finish-explicit-flat.svg");
      cleanups.push(explicit);
      runCli([...base, "--finish", "flat", "-o", explicit]);
      expect(readFileSync(explicit, "utf-8")).toBe(flatSvg);
      // Seven CLI runs: about a second each on a busy CI runner, past
      // vitest's 5 s default (timed out on PR #1002)
    }, 60_000);

    it("--dot flag is accepted", () => {
      const out = tmp("flag-dot.svg");
      cleanups.push(out);
      const { exitCode } = runCli([
        "generate",
        "https://qrdx.dev",
        "--dot",
        "flower",
        "-o",
        out,
      ]);
      expect(exitCode).toBe(0);
    });

    it("--fg and --bg flags are accepted", () => {
      const out = tmp("flag-fgbg.svg");
      cleanups.push(out);
      const { exitCode } = runCli([
        "generate",
        "https://qrdx.dev",
        "--fg",
        "#1a1a1a",
        "--bg",
        "#f5f5f5",
        "-o",
        out,
      ]);
      expect(exitCode).toBe(0);
    });

    it("--margin flag is accepted", () => {
      const out = tmp("flag-margin.svg");
      cleanups.push(out);
      const { exitCode } = runCli([
        "generate",
        "https://qrdx.dev",
        "--margin",
        "4",
        "-o",
        out,
      ]);
      expect(exitCode).toBe(0);
    });

    it("all customization flags together produce a valid SVG", () => {
      const out = tmp("all-flags.svg");
      cleanups.push(out);
      const { exitCode } = runCli([
        "generate",
        "https://qrdx.dev",
        "--body",
        "circle",
        "--eye",
        "rounded",
        "--dot",
        "circle",
        "--fg",
        "#000000",
        "--bg",
        "#ffffff",
        "--level",
        "Q",
        "--margin",
        "2",
        "--size",
        "512",
        "-o",
        out,
      ]);
      expect(exitCode).toBe(0);
      expect(existsSync(out)).toBe(true);
    });
  });

  describe("flag validation", () => {
    const invalid: [string, string[], string][] = [
      ["--level", ["--level", "X"], 'Invalid --level "X"'],
      ["--body", ["--body", "blob"], 'Invalid --body "blob"'],
      ["--eye", ["--eye", "blob"], 'Invalid --eye "blob"'],
      ["--dot", ["--dot", "blob"], 'Invalid --dot "blob"'],
      ["--size", ["--size", "abc"], 'Invalid --size "abc"'],
      ["--margin", ["--margin", "-1"], 'Invalid --margin "-1"'],
      ["--fg", ["--fg", '{"type":"linear"'], "Invalid gradient JSON"],
      ["--bg", ["--bg", '{"type":"linear","stops":[]}'], "Invalid gradient"],
      ["-o", ["-o", "qr.jpg"], 'Unsupported output format ".jpg"'],
      ["--format", ["--format", "heic"], 'Invalid --format "heic"'],
      ["--frame", ["--frame", "banner"], 'Invalid --frame "banner"'],
      [
        "--frame-text",
        ["--frame-text", "This label is far too long!"],
        "Use 24 characters or fewer",
      ],
      [
        "--frame-color",
        ["--frame-color", "red"],
        'Invalid --frame-color "red"',
      ],
      [
        "--frame-text-color",
        ["--frame-text-color", "#12"],
        'Invalid --frame-text-color "#12"',
      ],
      ["unknown", ["--colour", "red"], 'Unknown option "--colour"'],
    ];

    for (const [name, flags, message] of invalid) {
      it(`rejects a bad ${name} value`, () => {
        const out = tmp(`invalid-${name.replace(/-/g, "")}.svg`);
        cleanups.push(out);
        const { exitCode, stdout, stderr } = runCli([
          "generate",
          "https://qrdx.dev",
          "-o",
          out,
          ...flags,
        ]);
        expect(exitCode).toBe(1);
        expect(stdout + stderr).toContain(message);
        expect(existsSync(out)).toBe(false);
      });
    }

    it("accepts a lowercase --level", () => {
      const out = tmp("level-lower.svg");
      cleanups.push(out);
      const { exitCode } = runCli([
        "generate",
        "https://qrdx.dev",
        "-l",
        "h",
        "-o",
        out,
      ]);
      expect(exitCode).toBe(0);
    });
  });

  describe("EPS output", () => {
    it("-o file.eps writes vector EPS", () => {
      const out = tmp("cli.eps");
      cleanups.push(out);
      const { exitCode } = runCli(["generate", "https://qrdx.dev", "-o", out]);
      expect(exitCode).toBe(0);
      const eps = readFileSync(out, "utf-8");
      expect(eps.startsWith("%!PS-Adobe-3.0 EPSF-3.0")).toBe(true);
      expect(eps).toContain("%%BoundingBox: 0 0 512 512");
    });

    it("--format eps applies to a file name without an extension", () => {
      const out = tmp("cli-noext");
      cleanups.push(out);
      const { exitCode } = runCli([
        "generate",
        "https://qrdx.dev",
        "--format",
        "eps",
        "--size",
        "100",
        "-o",
        out,
      ]);
      expect(exitCode).toBe(0);
      expect(readFileSync(out, "utf-8")).toContain(
        "%%BoundingBox: 0 0 100 100"
      );
    });

    it("rejects --format that contradicts the file extension", () => {
      const out = tmp("cli-mismatch.png");
      cleanups.push(out);
      const { exitCode, stdout, stderr } = runCli([
        "generate",
        "https://qrdx.dev",
        "--format",
        "eps",
        "-o",
        out,
      ]);
      expect(exitCode).toBe(1);
      expect(stdout + stderr).toContain("--format eps does not match");
      expect(existsSync(out)).toBe(false);
    });
  });

  describe("frames", () => {
    it("--frame wraps the code in a labelled frame", () => {
      const out = tmp("frame.svg");
      cleanups.push(out);
      const { exitCode } = runCli([
        "generate",
        "https://qrdx.dev",
        "--frame",
        "banner-bottom",
        "--size",
        "300",
        "-o",
        out,
      ]);
      expect(exitCode).toBe(0);
      const content = readFileSync(out, "utf-8");
      expect(content).toContain('data-qrdx-frame="banner-bottom"');
      expect(content).toContain(">Scan me</text>");
      // The frame adds space around the 300px code.
      const width = Number(content.match(/<svg[^>]*\swidth="([\d.]+)"/)?.[1]);
      const height = Number(content.match(/<svg[^>]*\sheight="([\d.]+)"/)?.[1]);
      expect(width).toBeGreaterThan(300);
      expect(height).toBeGreaterThan(width);
    });

    it("frame text and colors imply a bottom banner", () => {
      const out = tmp("frame-implied.svg");
      cleanups.push(out);
      const { exitCode } = runCli([
        "generate",
        "https://qrdx.dev",
        "--frame-text",
        "Order here",
        "--frame-color",
        "#ff0000",
        "--frame-text-color",
        "#ffff00",
        "-o",
        out,
      ]);
      expect(exitCode).toBe(0);
      const content = readFileSync(out, "utf-8");
      expect(content).toContain('data-qrdx-frame="banner-bottom"');
      expect(content).toContain(">Order here</text>");
      expect(content).toContain('fill="#ff0000"');
      expect(content).toContain('fill="#ffff00"');
    });

    it('--frame-text "" hides the label', () => {
      const out = tmp("frame-no-text.svg");
      cleanups.push(out);
      runCli([
        "generate",
        "https://qrdx.dev",
        "--frame",
        "border",
        "--frame-text",
        "",
        "-o",
        out,
      ]);
      const content = readFileSync(out, "utf-8");
      expect(content).toContain('data-qrdx-frame="border"');
      expect(content).not.toContain("<text");
    });

    it("--frame none renders a plain code", () => {
      const out = tmp("frame-none.svg");
      cleanups.push(out);
      runCli(["generate", "https://qrdx.dev", "--frame", "none", "-o", out]);
      expect(readFileSync(out, "utf-8")).not.toContain("data-qrdx-frame");
    });

    it("framed PNG keeps the frame proportions", () => {
      const out = tmp("frame.png");
      cleanups.push(out);
      const { exitCode, stdout } = runCli([
        "generate",
        "https://qrdx.dev",
        "--frame",
        "speech-bubble",
        "--size",
        "300",
        "-o",
        out,
      ]);
      expect(exitCode).toBe(0);
      const buf = readFileSync(out);
      // PNG IHDR: width and height are big-endian at bytes 16 and 20.
      const width = buf.readUInt32BE(16);
      const height = buf.readUInt32BE(20);
      expect(width).toBeGreaterThan(300);
      expect(height).toBeGreaterThan(width);
      expect(stdout).toContain(`${width}×${height}`);
    });
  });

  describe("success output", () => {
    it("prints saved path and size when -o is provided", () => {
      const out = tmp("success-msg.svg");
      cleanups.push(out);
      const output = runCliOutput(["generate", "https://qrdx.dev", "-o", out]);
      expect(output).toContain(out);
      expect(output).toMatch(/\d+×\d+/);
    });
  });
});
