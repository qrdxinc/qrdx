"use client";

import { toast } from "@repo/design-system";
import { Button } from "@repo/design-system/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@repo/design-system/components/ui/dialog";
import { cn } from "@repo/design-system/lib/utils";
import {
  Code1,
  Copy,
  Import,
  Link21,
  People,
  Share,
  TickCircle,
  Video,
} from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { type RefObject, useEffect, useState } from "react";
import { SCENE_PICTURE_SIZE } from "@/lib/scene-link";
import { soundEvent } from "@/lib/sound/emit";
import type { SceneChoice } from "./catalog";
import { generatedDefinition } from "./generate/generated-scenes";
import {
  TURN_VIDEO,
  TURN_VIDEO_SECONDS,
  type VideoFormat,
  videoFormat,
} from "./qr-scenes-record";
import type { SceneViewHandle } from "./qr-scenes-view";

// The page's one Share sheet: every way to take the scene away, each with a
// preview, what you get and its size. Everything is made in the browser.

const LARGE = SCENE_PICTURE_SIZE * 2;
const CODE_SIZE = 1024;

const loadCode = () => import("./qr-scenes-code");

/** A data URL's size in bytes, as "about 1.2 MB" text. */
function bytesOf(url: string | null): number | null {
  if (!url) return null;
  const comma = url.indexOf(",");
  return Math.round(((url.length - comma - 1) * 3) / 4);
}
const readable = (bytes: number) =>
  bytes > 1_000_000
    ? `${(bytes / 1_000_000).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1000))} KB`;

export function ShareSheet({
  canShare,
  choice,
  copied,
  drawnLink,
  embedCode,
  onCopy,
  onOpenChange,
  onPublish,
  onShare,
  open,
  view,
}: {
  canShare: boolean;
  choice: SceneChoice;
  copied: boolean;
  drawnLink: string;
  /** The iframe snippet for this scene, or null where there is no embed */
  embedCode: string | null;
  onCopy: () => void;
  onOpenChange: (open: boolean) => void;
  /** "Publish to community": the scene in its look, never the link */
  onPublish?: () => void;
  onShare: () => void;
  open: boolean;
  view: RefObject<SceneViewHandle | null>;
}) {
  const t = useTranslations("qrScenes.tool");
  const s = useTranslations("qrScenes.share");
  const c = useTranslations("qrScenes.community");
  const [faced, setFaced] = useState<string | null>(null);
  const [angled, setAngled] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [codeCopied, setCodeCopied] = useState(false);
  // The video of the turn, only where this browser can encode it (asked
  // once the sheet opens; null hides the row)
  const [format, setFormat] = useState<VideoFormat | null>(null);
  const [recorded, setRecorded] = useState(0);
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    videoFormat()
      .then((found) => {
        if (!cancelled) setFormat(found);
      })
      .catch(() => setFormat(null));
    return () => {
      cancelled = true;
    };
  }, [open]);

  // The previews are the real pictures, made when the sheet opens
  useEffect(() => {
    if (!open) return;
    setFaced(view.current?.snapshot(SCENE_PICTURE_SIZE, 1) ?? null);
    setAngled(view.current?.snapshot(SCENE_PICTURE_SIZE, 0) ?? null);
    let cancelled = false;
    loadCode()
      .then(({ getQRCodeDataUrl, plainCodeProps }) =>
        getQRCodeDataUrl(plainCodeProps(drawnLink), "png", {
          width: 256,
          height: 256,
        }),
      )
      .then((url) => {
        if (!cancelled) setCode(url);
      })
      .catch(() => setCode(null));
    return () => {
      cancelled = true;
    };
  }, [open, view, drawnLink]);

  const save = async (
    job: string,
    make: () => Promise<{ url: string; name: string }>,
  ) => {
    if (busy) return;
    setBusy(job);
    try {
      const { downloadFile } = await loadCode();
      const { url, name } = await make();
      downloadFile(url, name);
      soundEvent("download");
    } catch (error) {
      console.error("qr-scenes: download failed", error);
      toast.error(job === "video" ? s("videoFailed") : t("downloadFailed"));
    } finally {
      setBusy(null);
    }
  };
  // A generated scene's files carry its id (the built-in scene's otherwise)
  const name = (what: string, extension: string) =>
    `qrdx-scene-${choice.gen ?? choice.scene}-${what}.${extension}`;
  const picture = (
    turn: number,
    size: number,
    what: string,
    ready: string | null,
  ) =>
    save(`${what}-${size}`, async () => {
      const url =
        size === SCENE_PICTURE_SIZE && ready
          ? ready
          : view.current?.snapshot(size, turn);
      if (!url) throw new Error("The scene isn't drawn yet");
      return { url, name: name(`${what}-${size}`, "png") };
    });
  const plain = (kind: "png" | "svg") =>
    save(kind, async () => {
      const { getQRCodeDataUrl, plainCodeProps } = await loadCode();
      const url = await getQRCodeDataUrl(plainCodeProps(drawnLink), kind, {
        width: CODE_SIZE,
        height: CODE_SIZE,
      });
      return { url, name: `qrdx-scene-code.${kind}` };
    });
  const video = () =>
    save("video", async () => {
      const { recordTurn } = await import("./qr-scenes-record");
      setRecorded(0);
      // A generated scene records the picture the page shows (its safety level)
      const scene = choice.gen
        ? await generatedDefinition(choice.gen, choice.safety ?? 0)
        : undefined;
      if (scene === null)
        throw new Error("The generated scene can't be loaded");
      const { blob, format: used } = await recordTurn({
        choice,
        link: drawnLink,
        scene,
        onProgress: (done) => setRecorded(Math.round(done * 100)),
      });
      const url = URL.createObjectURL(blob);
      // The download has started by then; the clip's memory goes back
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      return { url, name: name("turn", used.extension) };
    });
  const copyEmbed = async () => {
    if (!embedCode) return;
    try {
      await navigator.clipboard.writeText(embedCode);
      soundEvent("copy");
      setCodeCopied(true);
      setTimeout(() => setCodeCopied(false), 1600);
    } catch {
      toast.error(t("copyFailed"));
    }
  };
  const size = (url: string | null) => {
    const bytes = bytesOf(url);
    return bytes ? s("fileSize", { size: readable(bytes) }) : "";
  };

  // On a phone a row's buttons go under its text, in line with it (past the
  // 3.5 rem thumbnail and the gap); side by side from the sm width up
  const row =
    "flex flex-wrap items-center gap-x-3 gap-y-2 border-t py-3 first:border-t-0 sm:flex-nowrap";
  const thumb =
    "bg-muted grid size-14 shrink-0 place-items-center overflow-hidden border object-cover [&>svg]:size-5";
  const what = "min-w-0 flex-1 space-y-0.5";
  const note = "text-muted-foreground block text-xs leading-snug";
  const actions =
    "flex w-full shrink-0 flex-wrap gap-1.5 ps-[4.25rem] sm:w-auto sm:justify-end sm:ps-0";

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{s("title")}</DialogTitle>
          <DialogDescription>{s("intro")}</DialogDescription>
        </DialogHeader>
        <ul>
          <li className={row}>
            <span aria-hidden className={thumb}>
              <Link21 />
            </span>
            <div className={what}>
              <p className="text-sm font-medium">{s("link")}</p>
              <span className={note}>{s("linkNote")}</span>
            </div>
            <div className={actions}>
              <Button
                onClick={onCopy}
                size="sm"
                type="button"
                variant="outline"
              >
                {copied ? (
                  <TickCircle className="size-4" />
                ) : (
                  <Copy className="size-4" />
                )}
                {copied ? t("copied") : t("copyLink")}
              </Button>
              {canShare && (
                <Button
                  onClick={onShare}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  <Share className="size-4" />
                  {t("shareDevice")}
                </Button>
              )}
            </div>
          </li>
          <li className={row}>
            {faced ? (
              <img alt="" className={thumb} src={faced} />
            ) : (
              <span aria-hidden className={thumb} />
            )}
            <div className={what}>
              <p className="text-sm font-medium">{s("faced")}</p>
              <span className={note}>
                {s("facedNote", { size: SCENE_PICTURE_SIZE })} {size(faced)}
              </span>
            </div>
            <div className={actions}>
              <Button
                aria-busy={busy === `faced-${SCENE_PICTURE_SIZE}` || undefined}
                onClick={() => picture(1, SCENE_PICTURE_SIZE, "faced", faced)}
                size="sm"
                type="button"
              >
                <Import className="size-4" />
                {s("larger", { size: SCENE_PICTURE_SIZE })}
              </Button>
              <Button
                aria-busy={busy === `faced-${LARGE}` || undefined}
                onClick={() => picture(1, LARGE, "faced", null)}
                size="sm"
                type="button"
                variant="outline"
              >
                {s("larger", { size: LARGE })}
              </Button>
            </div>
          </li>
          <li className={row}>
            {angled ? (
              <img alt="" className={thumb} src={angled} />
            ) : (
              <span aria-hidden className={thumb} />
            )}
            <div className={what}>
              <p className="text-sm font-medium">{s("angled")}</p>
              <span className={note}>
                {s("angledNote", { size: SCENE_PICTURE_SIZE })} {size(angled)}
              </span>
            </div>
            <div className={actions}>
              <Button
                aria-busy={busy === `angled-${SCENE_PICTURE_SIZE}` || undefined}
                onClick={() => picture(0, SCENE_PICTURE_SIZE, "angled", angled)}
                size="sm"
                type="button"
                variant="outline"
              >
                {s("download")}
              </Button>
            </div>
          </li>
          {format && (
            <li className={row}>
              <span aria-hidden className={thumb}>
                <Video />
              </span>
              <div className={what}>
                <p className="text-sm font-medium">{s("video")}</p>
                <span className={note}>
                  {busy === "video"
                    ? `${s("recording")} ${recorded} %`
                    : s("videoNote", {
                        format: format.label,
                        size: TURN_VIDEO.size,
                        seconds: Math.round(TURN_VIDEO_SECONDS),
                      })}
                </span>
              </div>
              <div className={actions}>
                <Button
                  aria-busy={busy === "video" || undefined}
                  disabled={busy === "video"}
                  onClick={video}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  {s("download")}
                </Button>
              </div>
            </li>
          )}
          <li className={row}>
            {code ? (
              <img alt="" className={cn(thumb, "bg-white p-1")} src={code} />
            ) : (
              <span aria-hidden className={thumb} />
            )}
            <div className={what}>
              <p className="text-sm font-medium">{s("code")}</p>
              <span className={note}>{s("codeNote", { size: CODE_SIZE })}</span>
            </div>
            <div className={actions}>
              <Button
                onClick={() => plain("png")}
                size="sm"
                type="button"
                variant="outline"
              >
                PNG
              </Button>
              <Button
                onClick={() => plain("svg")}
                size="sm"
                type="button"
                variant="outline"
              >
                SVG
              </Button>
            </div>
          </li>
          {embedCode && (
            <li className={cn(row, "sm:flex-wrap")}>
              <span aria-hidden className={thumb}>
                <Code1 />
              </span>
              <div className={what}>
                <p className="text-sm font-medium">{s("embed")}</p>
                <span className={note}>{s("embedNote")}</span>
              </div>
              <div className={actions}>
                <Button
                  onClick={copyEmbed}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  {codeCopied ? (
                    <TickCircle className="size-4" />
                  ) : (
                    <Copy className="size-4" />
                  )}
                  {codeCopied ? s("codeCopied") : s("copyCode")}
                </Button>
              </div>
              <code className="bg-muted text-muted-foreground block w-full overflow-x-auto px-2.5 py-2 font-mono text-[11px] leading-relaxed break-all whitespace-pre-wrap">
                {embedCode}
              </code>
            </li>
          )}
          {onPublish && (
            <li className={row} data-share-publish="">
              <span aria-hidden className={thumb}>
                <People />
              </span>
              <div className={what}>
                <p className="text-sm font-medium">{c("entry")}</p>
                <span className={note}>{c("entryNote")}</span>
              </div>
              <div className={actions}>
                <Button
                  onClick={onPublish}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  {c("entryAction")}
                </Button>
              </div>
            </li>
          )}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
