import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runBatch } from "./commands/batch";
import { runGenerate } from "./commands/generate";

// ─── ANSI ────────────────────────────────────────────────────────────────────
const RESET = "\x1b[0m";
const BOLD = "\x1b[1m";
const DIM = "\x1b[38;5;102m";
const TEXT = "\x1b[38;5;145m";

const GRAYS = [
  "\x1b[38;5;250m",
  "\x1b[38;5;248m",
  "\x1b[38;5;245m",
  "\x1b[38;5;243m",
  "\x1b[38;5;240m",
  "\x1b[38;5;238m",
];

// ─── ASCII Logo ───────────────────────────────────────────────────────────────
const LOGO_LINES = [
  " ██████╗ ██████╗ ██████╗ ██╗  ██╗",
  "██╔═══██╗██╔══██╗██╔══██╗╚██╗██╔╝",
  "██║   ██║██████╔╝██║  ██║ ╚███╔╝ ",
  "██║▄▄ ██║██╔══██╗██║  ██║ ██╔██╗ ",
  "╚██████╔╝██║  ██║██████╔╝██╔╝ ██╗",
  " ╚═══█═╝ ╚═╝  ╚═╝╚═════╝ ╚═╝  ╚═╝",
];

// ─── Version ──────────────────────────────────────────────────────────────────
function getVersion(): string {
  try {
    const pkgPath = join(import.meta.dirname, "..", "package.json");
    const pkg = JSON.parse(readFileSync(pkgPath, "utf-8")) as {
      version: string;
    };
    return pkg.version;
  } catch {
    return "0.0.1";
  }
}

const VERSION = getVersion();

// ─── Banner ───────────────────────────────────────────────────────────────────
function showLogo(): void {
  console.log();
  LOGO_LINES.forEach((line, i) => {
    console.log(`${GRAYS[i] ?? GRAYS[5]}${line}${RESET}`);
  });
}

function showBanner(): void {
  showLogo();
  console.log();
  console.log(`${DIM}QR code generator for developers${RESET}`);
  console.log();
  console.log(
    `  ${DIM}$${RESET} ${TEXT}qrdx generate${RESET}                   ${DIM}Generate a QR code interactively${RESET}`
  );
  console.log(
    `  ${DIM}$${RESET} ${TEXT}qrdx generate${RESET} ${DIM}<url>${RESET}            ${DIM}Generate from URL${RESET}`
  );
  console.log(
    `  ${DIM}$${RESET} ${TEXT}qrdx batch${RESET} ${DIM}<file.csv>${RESET}         ${DIM}A code for every row of a CSV${RESET}`
  );
  console.log();
  console.log(
    `  ${DIM}$${RESET} ${TEXT}qrdx --help${RESET}                     ${DIM}Show all commands and options${RESET}`
  );
  console.log(
    `  ${DIM}$${RESET} ${TEXT}qrdx --version${RESET}                  ${DIM}Show version${RESET}`
  );
  console.log();
  console.log(`  ${DIM}try:${RESET} npx @qrdx/cli generate "https://qrdx.dev"`);
  console.log();
}

function showHelp(): void {
  showLogo();
  console.log(`
${BOLD}Usage:${RESET} qrdx <command> [options]

${BOLD}Commands:${RESET}
  generate, gen, g    Generate a QR code (fully interactive or via flags)
  batch, b            A static QR code for every row of a CSV file

${BOLD}Generate Options:${RESET}
  <data>              URL or text to encode (positional)
  -o, --output        Output file path (.svg, .png, .webp, .gif, .bmp, .ico, .tif or .eps)
  --format            Output format when the file name has no extension:
                        ${DIM}svg, png, webp, gif, bmp, ico, tiff, tiff-cmyk, eps${RESET}  ${DIM}(WebP is lossless; GIF is${RESET}
                        ${DIM}256 colors, refused if it would stop scanning; BMP is${RESET}
                        ${DIM}24-bit, transparent = white; ICO is a favicon with 16, 32, 48${RESET}
                        ${DIM}and 256 px, --size doesn't apply; TIFF is 300 dpi, tiff-cmyk${RESET}
                        ${DIM}is CMYK for print; EPS is vector,${RESET}
                        ${DIM}--size = width in points)${RESET}
  -l, --level         Error correction: L, M, Q, H  ${DIM}(default: Q)${RESET}
  --body              Body dot pattern, e.g.:
                        ${DIM}square, rounded, circle, circle-large, liquid,${RESET}
                        ${DIM}classy, classy-rounded, leaf, hexagon, star, heart${RESET}
  --eye               Corner eye pattern, e.g.:
                        ${DIM}square, rounded, extra-rounded, gear, leaf, drop,${RESET}
                        ${DIM}squircle, octagon, shield, petal${RESET}
  --dot               Corner dot pattern, e.g.:
                        ${DIM}square, rounded, circle, leaf, drop, squircle,${RESET}
                        ${DIM}octagon, flower, heart, plus, dots${RESET}
                        ${DIM}All options: https://qrdx.dev/docs/styles?ref=cli${RESET}
  --finish            Dot and eye finish: flat, gloss, clay, keycap, studs, blocks  ${DIM}(default: flat)${RESET}
  --fg                Foreground color — hex, JSON gradient or JSON palette  ${DIM}(default: #000000)${RESET}
  --bg                Background color — hex or JSON gradient  ${DIM}(default: #ffffff)${RESET}
  --eye-color         Corner eye color — hex or JSON gradient  ${DIM}(default: matches --fg)${RESET}
  --dot-color         Corner dot color — hex or JSON gradient  ${DIM}(default: matches --fg)${RESET}
  --logo              Logo URL for center image (use with --level H)
  --no-logo           Skip the logo prompt in interactive mode
  --margin            Quiet zone margin in modules  ${DIM}(default: 0)${RESET}
  --size              Output pixel size for SVG/PNG/WebP/GIF/BMP/TIFF  ${DIM}(default: 512)${RESET}
  --frame             Call-to-action frame (adds space around the code), e.g.:
                        ${DIM}none, banner-bottom, banner-top, rounded-border,${RESET}
                        ${DIM}speech-bubble, polaroid, phone, ticket, sticker${RESET}
                        ${DIM}All frames: https://qrdx.dev/docs/styles?ref=cli${RESET}
  --frame-text        Frame label, up to 24 characters  ${DIM}(default: Scan me; "" hides it)${RESET}
  --frame-color       Frame color — hex  ${DIM}(default: #000000)${RESET}
  --frame-text-color  Frame label color — hex  ${DIM}(default: white on banners)${RESET}
                        ${DIM}Frame text/colors without --frame use banner-bottom${RESET}

${BOLD}Batch Options:${RESET}  ${DIM}qrdx batch <file.csv> [options]${RESET}
  -o, --out           Folder for the codes  ${DIM}(default: qr-codes)${RESET}
  --format            svg, png, webp, gif, bmp, ico, tiff, tiff-cmyk or eps
                        ${DIM}(default: svg; all but SVG and EPS need sharp)${RESET}
  --value-column      Column with each code's content, by name or number
                        ${DIM}(default: value, url, link, data, content, text or qr; else the first)${RESET}
  --name-column       Column with file names, by name or number
                        ${DIM}(default: file name, name, label, id, title or sku; else qr-00001, ...)${RESET}
  --no-header         The first row is a code, not column names
  --jobs              Codes rendered at a time  ${DIM}(default: 4 for SVG, 8 otherwise)${RESET}
  Every style option above applies to all codes. Rows that fail are listed
  in errors.csv in the output folder. No row limit; nothing is uploaded.

${BOLD}Gradient Colors:${RESET}
  Pass a JSON object to --fg / --bg / --eye-color / --dot-color for gradients:
  ${DIM}Linear:  '{"type":"linear","stops":[{"color":"#f00","offset":0},{"color":"#00f","offset":100}],"angle":45}'${RESET}
  ${DIM}Radial:  '{"type":"radial","stops":[{"color":"#f00","offset":0},{"color":"#00f","offset":100}]}'${RESET}
  ${DIM}Angular: '{"type":"angular","stops":[{"color":"#f00","offset":0},{"color":"#00f","offset":100}],"angle":0}'${RESET}

${BOLD}Palette (several colors across the dots, --fg only):${RESET}
  ${DIM}'{"type":"palette","colors":["#1d4ed8","#b91c1c","#065f46","#6d28d9"],"mode":"groups","seed":0}'${RESET}
  ${DIM}mode: groups (runs of joined dots), modules (each dot), rows (bands), tones (soft patches)${RESET}

${BOLD}Global Options:${RESET}
  --help, -h          Show this help message
  --version, -v       Show version number

${BOLD}Examples:${RESET}
  ${DIM}$${RESET} qrdx generate
  ${DIM}$${RESET} qrdx generate "https://qrdx.dev"
  ${DIM}$${RESET} qrdx generate "https://qrdx.dev" -o qr.svg
  ${DIM}$${RESET} qrdx generate "https://qrdx.dev" -o qr.png --body circle --eye gear --dot flower
  ${DIM}$${RESET} qrdx generate "https://qrdx.dev" -o qr.eps --size 144
  ${DIM}$${RESET} qrdx generate "https://qrdx.dev" --fg "#ff0000" --bg "#ffffff" --size 1024
  ${DIM}$${RESET} qrdx generate "https://qrdx.dev" --logo "https://qrdx.dev/logo.png" --level H -o branded.svg
  ${DIM}$${RESET} qrdx generate "https://qrdx.dev" --frame arrow -o arrow.svg
  ${DIM}$${RESET} qrdx generate "https://qrdx.dev" --frame pumpkin --body circle --eye gear -o pumpkin.svg
  ${DIM}$${RESET} qrdx generate "https://qrdx.dev" --frame banner-bottom --frame-text "Scan for the menu" -o menu.png
  ${DIM}$${RESET} qrdx batch products.csv -o codes --format png --size 1024 --body circle
  ${DIM}$${RESET} qrdx generate "https://qrdx.dev" --fg '{"type":"linear","stops":[{"color":"#6366f1","offset":0},{"color":"#ec4899","offset":100}],"angle":135}' -o gradient.svg

  Visit ${TEXT}https://qrdx.dev/?ref=cli${RESET} for more.
`);
}

// ─── Main ─────────────────────────────────────────────────────────────────────
async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    showBanner();
    return;
  }

  const command = args[0];
  const restArgs = args.slice(1);
  const generateMeta = {
    help: showHelp,
    version: () => console.log(VERSION),
    start: () => {
      showLogo();
      console.log();
    },
  };

  switch (command) {
    case "generate":
    case "gen":
    case "g":
      await runGenerate(restArgs, generateMeta);
      break;

    case "batch":
    case "b":
      await runBatch(restArgs, generateMeta);
      break;

    case "--help":
    case "-h":
    case "help":
      showHelp();
      break;

    case "--version":
    case "-v":
      console.log(VERSION);
      break;

    default:
      // If it looks like a URL or plain text, treat as implicit generate
      if (command.startsWith("-")) {
        console.error(`Unknown command: ${command}`);
        console.error(`Run ${BOLD}qrdx --help${RESET} for usage.`);
        process.exitCode = 1;
      } else {
        await runGenerate(args, generateMeta);
      }
  }
}

main().catch((err: unknown) => {
  const msg = err instanceof Error ? err.message : String(err);
  console.error(`\x1b[38;5;203m✗ ${msg}${RESET}`);
  process.exit(1);
});
