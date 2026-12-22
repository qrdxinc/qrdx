"use client";

import { CANONICAL_HOST } from "@repo/config";
import { Button } from "@repo/design-system/components/ui/button";
import { Input } from "@repo/design-system/components/ui/input";
import { Label } from "@repo/design-system/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/design-system/components/ui/select";
import { useLocale, useTranslations } from "next-intl";
import {
  downloadQRCode,
  FRAME_ICONS,
  type FrameSpec,
  getFrameIconPath,
  getScanScore,
  type ScanScoreResult,
} from "qrdx";
import { useEffect, useId, useMemo, useState } from "react";
import { createTheme } from "@/actions/qr-themes";
import { PublishFrameDialog } from "@/components/community/publish-frame-dialog";
import {
  applyLook,
  DEFAULT_LOOK,
  type StudioLook,
  specFromLook,
  withCtaPosition,
} from "@/lib/frame-studio/customize";
import { storeStudioFrame } from "@/lib/frame-studio/handoff";
import {
  listStudioFrames,
  type SavedStudioFrame,
  saveStudioFrame,
} from "@/lib/frame-studio/library";
import { placementOf, withPlacement } from "@/lib/frame-studio/placement";
import {
  customFrameOf,
  isValidSpec,
  specIssues,
  specJson,
} from "@/lib/frame-studio/spec";
import {
  FRAME_STUDIO_SVG_MAX_BYTES,
  importStudioSvg,
} from "@/lib/frame-studio/svg";
import {
  type CtaPosition,
  FRAME_STUDIO_GEOMETRIES,
  type FrameStudioGeometry,
} from "@/lib/frame-studio/templates";
import { useSessionGuard } from "@/lib/hooks/use-gaurds";
import { playgroundHref } from "@/lib/playground-links";
import { FrameStudioCanvas } from "./frame-studio-canvas";

const VALUE = `https://${CANONICAL_HOST}`;

const GEOMETRY_LABELS: Record<FrameStudioGeometry, string> = {
  rounded: "Rounded",
  badge: "Badge",
  ticket: "Ticket",
  "speech-bubble": "Speech bubble",
  "phone-mockup": "Phone mockup",
};

function downloadJson(spec: FrameSpec) {
  const blob = new Blob([specJson(spec)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "qrdx-frame.json";
  link.click();
  URL.revokeObjectURL(url);
}

export function FrameStudio() {
  const nameId = useId();
  const locale = useLocale();
  const t = useTranslations("frameStudio");
  const { checkValidSession } = useSessionGuard();
  const [look, setLook] = useState<StudioLook>(DEFAULT_LOOK);
  const [spec, setSpec] = useState<FrameSpec>(() => specFromLook(DEFAULT_LOOK));
  const [uploaded, setUploaded] = useState(false);
  const [name, setName] = useState("Custom frame");
  const [library, setLibrary] = useState<SavedStudioFrame[]>([]);
  const [score, setScore] = useState<ScanScoreResult | null>(null);
  const [publishOpen, setPublishOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const issues = useMemo(() => specIssues(spec), [spec]);
  const frame = useMemo(
    () =>
      customFrameOf(spec, {
        text: look.text,
        color: look.frame,
        textColor: look.textColor,
        secondaryColor: look.accent,
      }),
    [spec, look.text, look.frame, look.textColor, look.accent],
  );

  useEffect(() => {
    setLibrary(listStudioFrames());
  }, []);

  useEffect(() => {
    if (!isValidSpec(spec)) {
      setScore(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      getScanScore({
        value: VALUE,
        frame,
        fgColor: "#000000",
        bgColor: "#ffffff",
      }).then((result) => {
        if (!cancelled) setScore(result);
      });
    }, 500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [spec, frame]);

  const updateLook = (patch: Partial<StudioLook>, keepUpload = uploaded) => {
    const next = { ...look, ...patch };
    setLook(next);
    if (keepUpload) {
      let nextSpec = applyLook(spec, next);
      if (patch.position) nextSpec = withCtaPosition(nextSpec, next.position);
      setSpec(nextSpec);
      return;
    }
    setSpec(specFromLook(next));
  };

  const pickGeometry = (geometry: FrameStudioGeometry) => {
    setUploaded(false);
    updateLook({ geometry }, false);
  };

  const onUpload = async (file: File) => {
    if (file.size > FRAME_STUDIO_SVG_MAX_BYTES) {
      setNotice("SVG files can be up to 200 KB.");
      return;
    }
    const result = importStudioSvg(await file.text());
    if (!result.ok) {
      setNotice(result.error);
      return;
    }
    setUploaded(true);
    setSpec(applyLook(result.spec, look));
    setNotice(
      result.warnings.length
        ? result.warnings.map((item) => item.message).join(" ")
        : "SVG converted to a frame spec.",
    );
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,20rem)_1fr]">
      <div className="space-y-4">
        <fieldset className="space-y-2">
          <Label>{t("geometry")}</Label>
          <div className="grid grid-cols-2 gap-2">
            {FRAME_STUDIO_GEOMETRIES.map((geometry) => (
              <Button
                key={geometry}
                onClick={() => pickGeometry(geometry)}
                size="sm"
                type="button"
                variant={
                  !uploaded && look.geometry === geometry
                    ? "default"
                    : "outline"
                }
              >
                {GEOMETRY_LABELS[geometry]}
              </Button>
            ))}
          </div>
        </fieldset>

        <div className="space-y-1.5">
          <Label htmlFor="cta-text">{t("ctaText")}</Label>
          <Input
            id="cta-text"
            maxLength={24}
            onChange={(event) => updateLook({ text: event.target.value })}
            value={look.text}
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          {(["top", "bottom"] as CtaPosition[]).map((position) => (
            <Button
              key={position}
              onClick={() => updateLook({ position })}
              size="sm"
              type="button"
              variant={look.position === position ? "default" : "outline"}
            >
              {position === "top" ? t("ctaTop") : t("ctaBottom")}
            </Button>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-2">
          <ColorField
            label="Frame"
            onChange={(frameColor) => updateLook({ frame: frameColor })}
            value={look.frame}
          />
          <ColorField
            label="Text"
            onChange={(textColor) => updateLook({ textColor })}
            value={look.textColor}
          />
          <ColorField
            label="Accent"
            onChange={(accent) => updateLook({ accent })}
            value={look.accent}
          />
        </div>

        <Button
          onClick={() => updateLook({ gradient: !look.gradient })}
          size="sm"
          type="button"
          variant={look.gradient ? "default" : "outline"}
        >
          {look.gradient ? "Gradient on" : "Gradient off"}
        </Button>

        <div className="grid grid-cols-2 gap-2">
          <Select
            onValueChange={(font) =>
              updateLook({ font: font as StudioLook["font"] })
            }
            value={look.font}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="sans">Sans</SelectItem>
              <SelectItem value="serif">Serif</SelectItem>
              <SelectItem value="mono">Mono</SelectItem>
            </SelectContent>
          </Select>
          <Select
            onValueChange={(weight) =>
              updateLook({ weight: weight as StudioLook["weight"] })
            }
            value={look.weight}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="bold">Bold</SelectItem>
              <SelectItem value="regular">Regular</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <p className="text-muted-foreground text-xs">
          Labels use a system face (sans, serif or mono). The frame spec stores
          the face name, never a font file or a link.
        </p>

        <div className="grid grid-cols-8 gap-1">
          <button
            aria-label="No icon"
            className={`rounded border px-1 text-xs ${look.icon === "none" ? "border-foreground" : ""}`}
            onClick={() => updateLook({ icon: "none" })}
            type="button"
          >
            —
          </button>
          {FRAME_ICONS.map((icon) => {
            const path = getFrameIconPath(icon);
            return (
              <button
                aria-label={icon}
                className={`grid aspect-square place-items-center rounded border ${look.icon === icon ? "border-foreground" : ""}`}
                key={icon}
                onClick={() => updateLook({ icon })}
                type="button"
              >
                <svg className="size-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d={path.d} fillRule={path.fillRule} />
                </svg>
              </button>
            );
          })}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="svg-upload">Custom SVG frame</Label>
          <Input
            accept=".svg,image/svg+xml"
            id="svg-upload"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void onUpload(file);
            }}
            type="file"
          />
        </div>

        <PaddingField
          onChange={(padding) => {
            const next = withPlacement(spec, {
              ...placementOf(spec),
              padding,
            });
            setSpec(next);
            return placementOf(next).padding;
          }}
          value={placementOf(spec).padding}
        />
      </div>

      <div className="space-y-4">
        <FrameStudioCanvas onSpec={setSpec} spec={spec} value={VALUE} />
        <p className="text-sm text-muted-foreground">
          {issues.length
            ? issues[0]
            : score
              ? `Scan score ${score.score} (${score.grade})`
              : "Checking scan score…"}
        </p>
        {notice && <p className="text-sm">{notice}</p>}

        <div className="space-y-1.5">
          <Label htmlFor={nameId}>Name</Label>
          <Input
            id={nameId}
            onChange={(event) => setName(event.target.value)}
            value={name}
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            disabled={issues.length > 0}
            onClick={() => downloadJson(spec)}
            type="button"
            variant="outline"
          >
            {t("exportJson")}
          </Button>
          <Button
            disabled={issues.length > 0}
            onClick={() =>
              downloadQRCode(
                { value: VALUE, frame, fgColor: "#000000", bgColor: "#ffffff" },
                { format: "svg", size: { width: 1024, height: 1024 } },
              )
            }
            type="button"
            variant="outline"
          >
            {t("downloadSvg")}
          </Button>
          <Button
            disabled={issues.length > 0}
            onClick={() =>
              downloadQRCode(
                { value: VALUE, frame, fgColor: "#000000", bgColor: "#ffffff" },
                { format: "pdf", size: { width: 1024, height: 1024 } },
              )
            }
            type="button"
            variant="outline"
          >
            {t("downloadPdf")}
          </Button>
          <Button
            disabled={issues.length > 0}
            onClick={() => {
              storeStudioFrame(frame);
              window.location.href = playgroundHref();
            }}
            type="button"
          >
            {t("useInPlayground")}
          </Button>
          <Button
            disabled={issues.length > 0}
            onClick={() => setLibrary(saveStudioFrame(name, spec))}
            type="button"
            variant="outline"
          >
            {t("saveLibrary")}
          </Button>
          <Button
            disabled={issues.length > 0}
            onClick={async () => {
              if (!checkValidSession("save_design")) return;
              try {
                const result = await createTheme(
                  {
                    name,
                    style: {
                      bgColor: "#ffffff",
                      fgColor: "#000000",
                      frame,
                    },
                  },
                  locale,
                );
                setNotice(
                  result.success
                    ? "Saved to your workspace themes."
                    : result.error.message,
                );
              } catch {
                setNotice("The frame couldn't be saved. Try again.");
              }
            }}
            type="button"
            variant="outline"
          >
            {t("saveWorkspace")}
          </Button>
          <Button
            disabled={issues.length > 0}
            onClick={() => {
              if (!checkValidSession("publish_frame")) return;
              setPublishOpen(true);
            }}
            type="button"
            variant="outline"
          >
            {t("submitCommunity")}
          </Button>
        </div>

        {library.length > 0 && (
          <ul className="space-y-1 text-sm">
            {library.map((item) => (
              <li key={item.id}>
                <button
                  className="underline"
                  onClick={() => {
                    setUploaded(true);
                    setSpec(item.spec);
                    setName(item.name);
                  }}
                  type="button"
                >
                  {item.name}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <PublishFrameDialog
        defaultName={name}
        frame={frame}
        onOpenChange={setPublishOpen}
        open={publishOpen}
      />
    </div>
  );
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = `color-${label.toLowerCase()}`;
  return (
    <div className="space-y-1 text-xs">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        onChange={(event) => onChange(event.target.value)}
        type="color"
        value={value}
      />
    </div>
  );
}

function PaddingField({
  value,
  onChange,
}: {
  value: number;
  onChange: (value: number) => number;
}) {
  const shown = String(Math.round(value));
  const [draft, setDraft] = useState(shown);
  useEffect(() => {
    setDraft(shown);
  }, [shown]);
  const commit = () => {
    if (draft.trim() === "") {
      setDraft(shown);
      return;
    }
    const next = Number(draft);
    if (!Number.isFinite(next)) {
      setDraft(shown);
      return;
    }
    setDraft(String(Math.round(onChange(next))));
  };
  return (
    <div className="space-y-1 text-xs">
      <Label htmlFor="quiet-zone">Quiet zone</Label>
      <Input
        id="quiet-zone"
        min={0}
        onBlur={commit}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") commit();
        }}
        type="number"
        value={draft}
      />
    </div>
  );
}
