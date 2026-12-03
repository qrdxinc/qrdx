// The add-on's panel: what the code holds, how it looks (a style or a saved
// QRdx theme), its scan score, and inserting it into the document as vector
// shapes or a PNG. Everything Adobe Express provides comes through `host`
// (host.ts), so the same panel runs in the local harness.

import { type QRCodeProps, QRCodeSVG, type ScanScoreResult } from "qrdx";
import { memo, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  buildPayload,
  CONTENT_TYPES,
  type ContentFields,
  type ContentType,
} from "../core/content";
import {
  clampInsertSize,
  DEFAULT_INSERT_SIZE,
  type DesignChoice,
  designLevel,
  designMarkup,
  designProps,
  type InsertPlan,
  MAX_INSERT_SIZE,
  MIN_INSERT_SIZE,
  planInsert,
  pngScale,
} from "../core/design";
import {
  buildQRProps,
  checkColors,
  DEFAULT_STYLE,
  effectiveColors,
  PRESETS,
  type QRStyle,
  type StylePreset,
  sanitizeStyle,
} from "../core/presets";
import {
  CREATE_API_KEY_URL,
  isApiKeyFormat,
  listThemes,
  type SavedTheme,
  ThemesError,
  themeProps,
} from "../core/themes";
import { svgSize, vectorToSvg } from "../core/vector";
import { drawSame } from "./compare";
import { ContentFieldsForm } from "./fields";
import type { Host } from "./host";
import { inlineImage, renderPng, renderPngDataUrl, scanScore } from "./render";

const THUMB_VALUE = "https://qrdx.dev";
const THUMB_SIZE = 48;
const SCAN_DELAY_MS = 400;
/** The drag preview's code width: twice the 184 px the panel shows */
const DRAG_PREVIEW_PIXELS = 368;

/** What the panel remembers between opens, by storage key. */
export const STORAGE = {
  contentType: "contentType",
  style: "style",
  size: "size",
  source: "designSource",
  themeId: "themeId",
  apiKey: "apiKey",
} as const;

type Source = "style" | "theme";

type ThemesState =
  | { status: "none" }
  | { status: "loading" }
  | { status: "ready"; themes: SavedTheme[] }
  | { status: "error"; message: string; badKey: boolean };

type LogoState = { src: string } | { error: string };

type DrawingResult =
  | {
      ok: true;
      props: QRCodeProps;
      markup: string;
      /** The code's size on the page, frame included */
      box: { width: number; height: number };
      plan: InsertPlan;
    }
  | { ok: false; error: string };

type VectorCheck =
  | { status: "checking"; key: string }
  | { status: "same"; key: string }
  | { status: "different"; key: string }
  | { status: "error"; key: string; message: string };

type ScanState =
  | { status: "idle" }
  | { status: "checking" }
  | { status: "done"; result: ScanScoreResult }
  | { status: "error"; message: string };

/** A score, with the drawing it scored */
type ScoredState =
  | { status: "idle" }
  | { status: "done"; result: ScanScoreResult; props: QRCodeProps }
  | { status: "error"; message: string; props: QRCodeProps };

const GRADE_LABELS: Record<ScanScoreResult["grade"], string> = {
  great: "Great",
  ok: "OK",
  risky: "Risky",
  fails: "Won't scan",
};

/** The QRdx logo this add-on ships, for themes that show it. */
function bundledLogo(): string {
  return new URL("logo.png", document.baseURI).href;
}

function svgDataUrl(markup: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isContentType(value: unknown): value is ContentType {
  return CONTENT_TYPES.some((type) => type.id === value);
}

function useDebounced<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

const PresetThumb = memo(function PresetThumb({
  preset,
}: {
  preset: StylePreset;
}) {
  return (
    <QRCodeSVG
      {...buildQRProps(THUMB_VALUE, { ...DEFAULT_STYLE, presetId: preset.id })}
      aria-hidden="true"
      focusable="false"
      size={THUMB_SIZE}
    />
  );
});

const ThemeThumb = memo(function ThemeThumb({ theme }: { theme: SavedTheme }) {
  // Drawn to a string here, not with <QRCodeSVG>: a theme saved by a newer
  // editor can hold a style this add-on's qrdx can't draw, and qrdx throws
  // while drawing. Inside a render that would take the whole panel down,
  // on every open; here it costs one thumbnail.
  const markup = useMemo(() => {
    try {
      // Thumbnails leave logos out: they'd each load an image for 48 pixels.
      return designMarkup({
        ...themeProps(THUMB_VALUE, theme.style),
        hideLogo: true,
        size: THUMB_SIZE,
      });
    } catch (error) {
      console.error(`[QRdx] Couldn't draw the theme "${theme.name}"`, error);
      return null;
    }
  }, [theme]);
  if (!markup) return <span aria-hidden="true" className="thumb-missing" />;
  return (
    <img
      alt=""
      height={THUMB_SIZE}
      src={svgDataUrl(markup)}
      width={THUMB_SIZE}
    />
  );
});

function StylePicker({
  style,
  onChange,
}: {
  style: QRStyle;
  onChange: (style: QRStyle) => void;
}) {
  const colors = effectiveColors(style);
  const contrast = checkColors(style);
  const hasOverrides = Boolean(style.fgColor || style.bgColor);
  return (
    <>
      <fieldset className="field">
        <legend className="sr-only">Style</legend>
        <div className="tiles">
          {PRESETS.map((preset) => (
            <label className="tile" key={preset.id} title={preset.label}>
              <input
                checked={style.presetId === preset.id}
                className="sr-only"
                name="preset"
                onChange={() =>
                  onChange({
                    presetId: preset.id,
                    fgColor: null,
                    bgColor: null,
                  })
                }
                type="radio"
                value={preset.id}
              />
              <PresetThumb preset={preset} />
              <span className="tile-label">{preset.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="field">
        <legend>Colors</legend>
        <div className="colors">
          <label className="color">
            <input
              onChange={(event) =>
                onChange({ ...style, fgColor: event.target.value })
              }
              type="color"
              value={colors.fg}
            />
            Code
          </label>
          <label className="color">
            <input
              onChange={(event) =>
                onChange({ ...style, bgColor: event.target.value })
              }
              type="color"
              value={colors.bg}
            />
            Background
          </label>
          {hasOverrides && (
            <button
              className="button quiet"
              onClick={() =>
                onChange({ ...style, fgColor: null, bgColor: null })
              }
              type="button"
            >
              Reset
            </button>
          )}
        </div>
        {contrast.lowContrast ? (
          <p className="hint" data-tone="warning">
            Low contrast ({contrast.contrast.toFixed(1)}:1). Some phones may not
            scan this code.
          </p>
        ) : (
          contrast.lightOnDark && (
            <p className="hint">
              Light on dark: phone cameras read it, some older scanner apps
              don't.
            </p>
          )
        )}
      </fieldset>
    </>
  );
}

function ThemePicker({
  apiKey,
  themes,
  themeId,
  onConnect,
  onForget,
  onRefresh,
  onPick,
}: {
  apiKey: string | null;
  themes: ThemesState;
  themeId: string | null;
  onConnect: (key: string) => void;
  onForget: () => void;
  onRefresh: () => void;
  onPick: (id: string) => void;
}) {
  const keyId = useId();
  const keyHintId = useId();
  const [draft, setDraft] = useState("");
  const draftLooksWrong = draft.trim() !== "" && !isApiKeyFormat(draft);

  if (!apiKey) {
    return (
      <form
        className="field"
        onSubmit={(event) => {
          event.preventDefault();
          if (isApiKeyFormat(draft)) onConnect(draft.trim());
        }}
      >
        <p className="hint">
          Use a design you saved in QRdx. Connect with a QRdx API key that can
          read themes (a Read only key can). The key stays in this add-on's
          storage in your browser and is sent only to api.qrdx.dev.
        </p>
        <label htmlFor={keyId}>QRdx API key</label>
        <input
          aria-describedby={keyHintId}
          aria-invalid={draftLooksWrong || undefined}
          autoComplete="off"
          id={keyId}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="qrdx_…"
          spellCheck={false}
          type="password"
          value={draft}
        />
        <p
          className="hint"
          data-tone={draftLooksWrong ? "error" : undefined}
          id={keyHintId}
        >
          {draftLooksWrong ? (
            "QRdx API keys start with qrdx_ and have 45 characters."
          ) : (
            <>
              No key yet?{" "}
              <a href={CREATE_API_KEY_URL} rel="noopener" target="_blank">
                Create one on qrdx.dev
              </a>
              .
            </>
          )}
        </p>
        <button
          className="button"
          disabled={!isApiKeyFormat(draft)}
          type="submit"
        >
          Connect
        </button>
      </form>
    );
  }

  return (
    <div className="field">
      {themes.status === "loading" && (
        <p className="hint">Loading your themes…</p>
      )}
      {themes.status === "error" && (
        <p className="hint" data-tone="error" role="alert">
          {themes.message}
        </p>
      )}
      {themes.status === "ready" && themes.themes.length === 0 && (
        <p className="hint">
          This account has no saved themes yet. Save a design as a theme in the
          QRdx editor, then refresh.
        </p>
      )}
      {themes.status === "ready" && themes.themes.length > 0 && (
        <fieldset className="field">
          <legend className="sr-only">Saved themes</legend>
          <div className="tiles">
            {themes.themes.map((theme) => (
              <label className="tile" key={theme.id} title={theme.name}>
                <input
                  checked={themeId === theme.id}
                  className="sr-only"
                  name="theme"
                  onChange={() => onPick(theme.id)}
                  type="radio"
                  value={theme.id}
                />
                <ThemeThumb theme={theme} />
                <span className="tile-label">{theme.name}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="row">
        <button
          className="button quiet"
          disabled={themes.status === "loading"}
          onClick={onRefresh}
          type="button"
        >
          Refresh
        </button>
        <button className="button quiet" onClick={onForget} type="button">
          {themes.status === "error" && themes.badKey
            ? "Use another key"
            : "Forget key"}
        </button>
      </div>
    </div>
  );
}

function ScanScore({ scan }: { scan: ScanState }) {
  if (scan.status === "idle") return null;
  if (scan.status === "checking") {
    return (
      <p aria-live="polite" className="scan" data-grade="checking">
        Checking how well it scans…
      </p>
    );
  }
  if (scan.status === "error") {
    return (
      <p className="hint" data-tone="error" role="alert">
        Couldn't check how well it scans: {scan.message}
      </p>
    );
  }
  const { result } = scan;
  // Failures first; a check marked "warning" is a caution, shown milder
  const shown = [
    ...result.checks.filter((check) => !(check.passed || check.skipped)),
    ...result.checks.filter(
      (check) => check.passed && check.severity === "warning"
    ),
  ];
  return (
    <div aria-live="polite" className="scan-block">
      <p className="scan" data-grade={result.grade}>
        <strong>Scan score {result.score}</strong>
        <span>{GRADE_LABELS[result.grade]}</span>
      </p>
      {shown.length > 0 && (
        <ul className="checks">
          {shown.map((check) => (
            <li
              data-tone={check.severity === "warning" ? "warning" : "error"}
              key={check.id}
            >
              {check.message}
              {check.fix && <span className="fix">{check.fix}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function App({ host }: { host: Host }) {
  const [theme, setTheme] = useState(host.theme);
  const [loaded, setLoaded] = useState(false);
  const [type, setType] = useState<ContentType>("url");
  const [fields, setFields] = useState<ContentFields>({});
  const [edited, setEdited] = useState(false);
  const [source, setSource] = useState<Source>("style");
  const [style, setStyle] = useState<QRStyle>(DEFAULT_STYLE);
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [themes, setThemes] = useState<ThemesState>({ status: "none" });
  const [themeId, setThemeId] = useState<string | null>(null);
  const [sizeText, setSizeText] = useState(String(DEFAULT_INSERT_SIZE));
  const [logos, setLogos] = useState<Record<string, LogoState>>({});
  const [vectorCheck, setVectorCheck] = useState<VectorCheck | null>(null);
  const [scored, setScored] = useState<ScoredState>({ status: "idle" });
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);
  const previewRef = useRef<HTMLImageElement>(null);
  const typeId = useId();
  const sizeId = useId();
  const sizeHintId = useId();

  useEffect(() => {
    host.onThemeChange(setTheme);
  }, [host]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  // Settings from last time (never the content itself: it may be a password)
  useEffect(() => {
    let cancelled = false;
    async function load() {
      const read = async (key: string) => {
        try {
          return await host.storage.get(key);
        } catch (error) {
          console.error(`[QRdx] Couldn't read "${key}" from storage`, error);
        }
      };
      const [
        storedType,
        storedStyle,
        storedSize,
        storedSource,
        storedTheme,
        storedKey,
      ] = await Promise.all([
        read(STORAGE.contentType),
        read(STORAGE.style),
        read(STORAGE.size),
        read(STORAGE.source),
        read(STORAGE.themeId),
        read(STORAGE.apiKey),
      ]);
      if (cancelled) return;
      if (isContentType(storedType)) setType(storedType);
      if (storedStyle) setStyle(sanitizeStyle(storedStyle));
      if (typeof storedSize === "number") {
        setSizeText(String(clampInsertSize(storedSize)));
      }
      if (storedSource === "theme") setSource("theme");
      if (typeof storedTheme === "string") setThemeId(storedTheme);
      if (typeof storedKey === "string" && isApiKeyFormat(storedKey)) {
        setApiKey(storedKey);
      }
      setLoaded(true);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [host]);

  const size = useMemo(() => {
    const value = Number(sizeText);
    return Number.isInteger(value) &&
      value >= MIN_INSERT_SIZE &&
      value <= MAX_INSERT_SIZE
      ? value
      : null;
  }, [sizeText]);

  useEffect(() => {
    if (!loaded) return;
    const save = (key: string, value: unknown) =>
      host.storage.set(key, value).catch((error: unknown) => {
        console.error(`[QRdx] Couldn't save "${key}"`, error);
      });
    save(STORAGE.contentType, type);
    save(STORAGE.style, style);
    save(STORAGE.source, source);
    if (size !== null) save(STORAGE.size, size);
    if (themeId) save(STORAGE.themeId, themeId);
  }, [host, loaded, type, style, source, size, themeId]);

  // Saved themes, whenever there's a key
  const [themesVersion, setThemesVersion] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: themesVersion is the Refresh button's way to load them again
  useEffect(() => {
    if (!apiKey) {
      setThemes({ status: "none" });
      return;
    }
    let cancelled = false;
    setThemes({ status: "loading" });
    listThemes(apiKey).then(
      (list) => {
        if (!cancelled) setThemes({ status: "ready", themes: list });
      },
      (error: unknown) => {
        if (cancelled) return;
        console.error("[QRdx] Couldn't load saved themes", error);
        setThemes({
          status: "error",
          message: errorText(error),
          badKey:
            error instanceof ThemesError &&
            (error.kind === "key" || error.kind === "scope"),
        });
      }
    );
    return () => {
      cancelled = true;
    };
  }, [apiKey, themesVersion]);

  const savedTheme =
    themes.status === "ready"
      ? (themes.themes.find((item) => item.id === themeId) ?? null)
      : null;
  const choice = useMemo((): DesignChoice | null => {
    if (source === "style") return { kind: "preset", style };
    return savedTheme ? { kind: "theme", theme: savedTheme } : null;
  }, [source, style, savedTheme]);

  const payload = useMemo(
    () => (choice ? buildPayload(type, fields, designLevel(choice)) : null),
    [type, fields, choice]
  );

  // The logo the design shows, copied into the page (or why it can't be)
  const logoUrl = useMemo(() => {
    if (choice?.kind !== "theme" || !choice.theme.style.showLogo) return null;
    return choice.theme.style.customLogo ?? bundledLogo();
  }, [choice]);
  const logo = logoUrl ? logos[logoUrl] : undefined;
  const logoRequests = useRef(new Set<string>());
  useEffect(() => {
    if (!logoUrl || logoRequests.current.has(logoUrl)) return;
    logoRequests.current.add(logoUrl);
    inlineImage(logoUrl).then(
      (src) => setLogos((current) => ({ ...current, [logoUrl]: { src } })),
      (error: unknown) => {
        console.error("[QRdx] Couldn't load the theme's logo", error);
        setLogos((current) => ({
          ...current,
          [logoUrl]: { error: errorText(error) },
        }));
      }
    );
  }, [logoUrl]);
  const logoPending = Boolean(logoUrl && !logo);

  const drawing = useMemo((): DrawingResult | null => {
    if (!(choice && payload?.ok && size !== null) || logoPending) return null;
    try {
      const props = designProps(payload.data, choice, size);
      if (logo && "src" in logo) props.logo = logo.src;
      if (logo && "error" in logo) props.hideLogo = true;
      const markup = designMarkup(props);
      const box = svgSize(markup);
      if (!box) throw new Error("qrdx drew a code without a size.");
      return { ok: true, props, markup, box, plan: planInsert(markup) };
    } catch (error) {
      console.error("[QRdx] Couldn't draw the code", error);
      return { ok: false, error: errorText(error) };
    }
  }, [choice, payload, size, logo, logoPending]);
  const ready = drawing?.ok ? drawing : null;
  const drawError = drawing && !drawing.ok ? drawing.error : null;

  // "Added to the page…" is about the code that was added, not a new one
  const drawnMarkup = ready?.markup;
  useEffect(() => {
    if (drawnMarkup) setStatus(null);
  }, [drawnMarkup]);

  // Check the vector copy against the drawing before offering it
  useEffect(() => {
    if (ready?.plan.format !== "vector") {
      setVectorCheck(null);
      return;
    }
    const key = ready.markup;
    let cancelled = false;
    setVectorCheck({ status: "checking", key });
    drawSame(
      ready.markup,
      vectorToSvg(ready.plan.art),
      ready.box.height / ready.box.width
    ).then(
      ({ same, differing }) => {
        if (cancelled) return;
        if (!same) {
          console.warn(
            `[QRdx] The vector copy differs from the drawing in ${(differing * 100).toFixed(2)}% of pixels; inserting a PNG.`
          );
        }
        setVectorCheck({ status: same ? "same" : "different", key });
      },
      (error: unknown) => {
        if (cancelled) return;
        console.error("[QRdx] Couldn't check the vector copy", error);
        setVectorCheck({ status: "error", key, message: errorText(error) });
      }
    );
    return () => {
      cancelled = true;
    };
  }, [ready]);

  // The scan score, once the design settles
  const scanProps = useDebounced(ready?.props ?? null, SCAN_DELAY_MS);
  useEffect(() => {
    if (!scanProps) return;
    let cancelled = false;
    scanScore(scanProps).then(
      (result) => {
        if (!cancelled) setScored({ status: "done", result, props: scanProps });
      },
      (error: unknown) => {
        if (cancelled) return;
        console.error("[QRdx] Couldn't score the code", error);
        setScored({
          status: "error",
          message: errorText(error),
          props: scanProps,
        });
      }
    );
    return () => {
      cancelled = true;
    };
  }, [scanProps]);
  // Only a score of the drawing on screen is shown; until then, it's checking
  let scan: ScanState = { status: "idle" };
  if (ready) {
    scan =
      scored.status !== "idle" && scored.props === ready.props
        ? scored
        : { status: "checking" };
  }

  // Dragging the preview onto the page adds a PNG at the chosen size
  const dragRef = useRef(ready);
  dragRef.current = ready;
  const canDrag = Boolean(ready);

  // The image under the pointer while dragging. Adobe Express couldn't use
  // the SVG preview ("Error fetching the preview"); its own samples pass a
  // PNG, so the drag shows a PNG of the code, drawn when the code changes.
  const dragPreviewRef = useRef<string | null>(null);
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    renderPngDataUrl(ready.props, DRAG_PREVIEW_PIXELS).then(
      (url) => {
        if (!cancelled) dragPreviewRef.current = url;
      },
      (error: unknown) => {
        console.error("[QRdx] Couldn't draw the drag preview", error);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [ready]);

  useEffect(() => {
    const element = previewRef.current;
    if (!(element && canDrag)) return;
    try {
      return host.enableDrag(element, {
        // The newest PNG preview; QRdx's logo until the first one is drawn
        preview: () =>
          new URL(dragPreviewRef.current ?? "logo.png", document.baseURI),
        png: async () => {
          try {
            const current = dragRef.current;
            if (!current) throw new Error("There's no code to drag.");
            const png = await renderPng(current.props, current.props.size ?? 0);
            return png.blob;
          } catch (error) {
            console.error("[QRdx] Couldn't draw the dragged code", error);
            setStatus({
              tone: "error",
              text: `Couldn't add the code to the page: ${errorText(error)}`,
            });
            throw error;
          }
        },
        onCancel: (reason) => {
          console.warn(
            "[QRdx] Adobe Express didn't add the dragged code",
            reason
          );
          setStatus({
            tone: "error",
            text: `The dragged code wasn't added: ${reason}`,
          });
        },
      });
    } catch (error) {
      console.error("[QRdx] Couldn't turn on drag and drop", error);
    }
  }, [host, canDrag]);

  const checkKey = ready?.markup;
  const vectorState =
    ready?.plan.format === "vector" && vectorCheck?.key === checkKey
      ? vectorCheck
      : null;
  const format: "vector" | "png" | "checking" | null = ready
    ? ready.plan.format === "png"
      ? "png"
      : !vectorState || vectorState.status === "checking"
        ? "checking"
        : vectorState.status === "same"
          ? "vector"
          : "png"
    : null;
  const pngReason = ready
    ? ready.plan.format === "png"
      ? ready.plan.reason
      : vectorState?.status === "different"
        ? "Its vector copy didn't match the preview exactly."
        : vectorState?.status === "error"
          ? `The vector copy couldn't be checked (${vectorState.message}).`
          : null
    : null;
  const layerCount =
    ready?.plan.format === "vector" ? ready.plan.art.layers.length : 0;
  const pngPixels = ready
    ? Math.round(ready.box.width * pngScale(ready.box.width))
    : 0;
  const designSize =
    ready?.props.frame && Math.round(ready.box.width) !== ready.props.size
      ? `${Math.round(ready.box.width)} × ${Math.round(ready.box.height)}`
      : null;

  async function insert() {
    if (!ready || format === "checking" || format === null || busy) return;
    setBusy(true);
    setStatus(null);
    try {
      if (format === "vector" && ready.plan.format === "vector") {
        await host.insertVector(ready.plan.art);
        setStatus({
          tone: "success",
          text: "Added to the page as vector shapes.",
        });
      } else {
        const scale = pngScale(ready.box.width);
        const png = await renderPng(
          ready.props,
          Math.round((ready.props.size ?? 0) * scale)
        );
        await host.insertImage(
          png.blob,
          ready.box.width,
          (ready.box.width * png.height) / png.width
        );
        setStatus({ tone: "success", text: "Added to the page as a PNG." });
      }
    } catch (error) {
      console.error("[QRdx] Couldn't add the code to the page", error);
      setStatus({
        tone: "error",
        text: `Couldn't add the code to the page: ${errorText(error)}`,
      });
    } finally {
      setBusy(false);
    }
  }

  const problem =
    payload && !payload.ok && edited
      ? { field: payload.field, message: payload.message }
      : null;

  let previewMessage = "Fill in the details above to see your code.";
  if (!choice) previewMessage = "Pick a saved theme to see your code.";
  else if (payload && !payload.ok && edited) previewMessage = payload.message;
  else if (size === null) previewMessage = "Enter a size to see your code.";
  else if (logoPending) previewMessage = "Loading the theme's logo…";
  // A theme that won't draw was most likely saved by a newer editor; the
  // engine's own words are in the console
  else if (drawError && choice.kind === "theme") {
    previewMessage =
      "This theme uses something this version of the add-on can't draw yet. Pick another theme, or a style.";
  } else if (drawError) {
    previewMessage = `Couldn't draw this code: ${drawError}`;
  }

  return (
    <main className="app">
      <section aria-labelledby={typeId} className="section">
        <div className="field">
          <label htmlFor={typeId}>QR code for</label>
          <select
            id={typeId}
            onChange={(event) => {
              if (isContentType(event.target.value)) {
                setType(event.target.value);
                setEdited(false);
                setStatus(null);
              }
            }}
            value={type}
          >
            {CONTENT_TYPES.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <ContentFieldsForm
          fields={fields}
          onChange={(patch) => {
            setFields((current) => ({ ...current, ...patch }));
            setEdited(true);
            setStatus(null);
          }}
          problem={problem}
          type={type}
        />
        {problem?.field === "type" && (
          <p className="hint" data-tone="error">
            {problem.message}
          </p>
        )}
      </section>

      <section aria-label="Preview" className="section">
        <div className="preview">
          {ready ? (
            // Left draggable: Adobe Express starts a drag to the page from
            // the image's own drag (with draggable={false}, nothing landed)
            <img
              alt={payload?.ok ? payload.description : "QR code"}
              ref={previewRef}
              src={svgDataUrl(ready.markup)}
            />
          ) : (
            <p
              className="preview-empty"
              data-tone={drawError ? "error" : undefined}
            >
              {previewMessage}
            </p>
          )}
        </div>
        <ScanScore scan={scan} />
        {logo && "error" in logo && (
          <p className="hint" data-tone="warning" role="alert">
            {logo.error} The code is drawn without its logo.
          </p>
        )}
      </section>

      <section aria-label="Design" className="section">
        <div aria-label="Design" className="tabs" role="tablist">
          <button
            aria-selected={source === "style"}
            className="tab"
            onClick={() => setSource("style")}
            role="tab"
            type="button"
          >
            Styles
          </button>
          <button
            aria-selected={source === "theme"}
            className="tab"
            onClick={() => setSource("theme")}
            role="tab"
            type="button"
          >
            Saved themes
          </button>
        </div>
        {source === "style" ? (
          <StylePicker onChange={setStyle} style={style} />
        ) : (
          <ThemePicker
            apiKey={apiKey}
            onConnect={(key) => {
              setApiKey(key);
              host.storage.set(STORAGE.apiKey, key).catch((error: unknown) => {
                console.error("[QRdx] Couldn't save the API key", error);
              });
            }}
            onForget={() => {
              setApiKey(null);
              setThemeId(null);
              host.storage.remove(STORAGE.apiKey).catch((error: unknown) => {
                console.error("[QRdx] Couldn't forget the API key", error);
              });
              host.storage.remove(STORAGE.themeId).catch(() => undefined);
            }}
            onPick={setThemeId}
            onRefresh={() => setThemesVersion((version) => version + 1)}
            themeId={themeId}
            themes={themes}
          />
        )}
      </section>

      <footer className="footer">
        <div className="field">
          <label htmlFor={sizeId}>Code size on the page</label>
          <input
            aria-describedby={sizeHintId}
            aria-invalid={size === null || undefined}
            id={sizeId}
            inputMode="numeric"
            max={MAX_INSERT_SIZE}
            min={MIN_INSERT_SIZE}
            onChange={(event) => setSizeText(event.target.value)}
            step={1}
            type="number"
            value={sizeText}
          />
          {size === null && (
            <p className="hint" data-tone="error" id={sizeHintId}>
              Enter a whole number from {MIN_INSERT_SIZE} to {MAX_INSERT_SIZE}.
            </p>
          )}
          {/* A frame draws around the code, so the design is bigger than it */}
          {size !== null && designSize && (
            <p className="hint" id={sizeHintId}>
              With its frame, the design goes in {designSize}.
            </p>
          )}
        </div>
        {format && (
          <p className="format" data-format={format}>
            {format === "checking" && "Checking the vector copy…"}
            {format === "vector" &&
              `Goes in as vector shapes (${layerCount} ${layerCount === 1 ? "color" : "colors"}), sharp at any size.`}
            {format === "png" &&
              `Goes in as a PNG, ${pngPixels} px across. ${pngReason ?? ""}`}
          </p>
        )}
        <button
          className="button primary"
          disabled={!ready || format === "checking" || busy}
          onClick={insert}
          type="button"
        >
          {busy ? "Adding…" : "Add to page"}
        </button>
        {ready && (
          <p className="hint">
            Or drag the preview onto the page (that adds a PNG).
          </p>
        )}
        {status && (
          <p
            className="hint"
            data-tone={status.tone}
            role={status.tone === "error" ? "alert" : "status"}
          >
            {status.text}
          </p>
        )}
      </footer>
    </main>
  );
}
