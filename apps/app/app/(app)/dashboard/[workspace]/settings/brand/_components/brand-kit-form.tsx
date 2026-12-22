"use client";

import { toast } from "@repo/design-system";
import { Button } from "@repo/design-system/components/ui/button";
import { Input } from "@repo/design-system/components/ui/input";
import { Label } from "@repo/design-system/components/ui/label";
import { Switch } from "@repo/design-system/components/ui/switch";
import { FRAME_STYLES } from "qrdx/types";
import { useState } from "react";
import { saveWorkspaceBrandKit } from "@/actions/brand-kit";
import { resetExportGuardCache } from "@/lib/brand-kit/export-guard";
import { normalizeHex } from "@/lib/brand-kit/rules";
import {
  BRAND_KIT_FONTS,
  type BrandKitFont,
  MAX_BRAND_COLORS,
  MAX_BRAND_LOGO_CHARS,
  MAX_BRAND_LOGOS,
  MAX_SCAN_SCORE,
  MIN_SCAN_SCORE,
  type ScanScoreMode,
  type WorkspaceBrandKit,
  type WorkspaceBrandKitLogo,
} from "@/lib/brand-kit/types";

const FRAME_CHOICES = FRAME_STYLES.filter((name) => name !== "none");
const MAX_LOGO_READS = MAX_BRAND_LOGOS;

export interface BrandKitFormCopy {
  foreground: string;
  background: string;
  accent: string;
  addColor: string;
  remove: string;
  logos: string;
  addLogo: string;
  logoName: string;
  fonts: string;
  frames: string;
  defaultFrame: string;
  none: string;
  lockDesign: string;
  lockHelp: string;
  minScanScore: string;
  minScanScoreHelp: string;
  scanScoreMode: string;
  block: string;
  warn: string;
  save: string;
  saved: string;
  readOnly: string;
  invalidColor: string;
  tooManyColors: string;
  tooManyLogos: string;
  logoTooLarge: string;
}

function ColorList({
  label,
  colors,
  disabled,
  copy,
  onChange,
}: {
  label: string;
  colors: string[];
  disabled: boolean;
  copy: BrandKitFormCopy;
  onChange: (next: string[]) => void;
}) {
  const [draft, setDraft] = useState("#000000");
  const add = () => {
    const hex = normalizeHex(draft);
    if (!hex) {
      toast.error(copy.invalidColor);
      return;
    }
    if (colors.includes(hex)) return;
    if (colors.length >= MAX_BRAND_COLORS) {
      toast.error(copy.tooManyColors);
      return;
    }
    onChange([...colors, hex]);
  };
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="flex flex-wrap gap-2">
        {colors.map((color) => (
          <span
            className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs"
            key={color}
          >
            <span
              className="size-4 rounded-sm border"
              style={{ background: color }}
            />
            {color}
            {!disabled && (
              <button
                className="text-muted-foreground"
                onClick={() =>
                  onChange(colors.filter((item) => item !== color))
                }
                type="button"
              >
                {copy.remove}
              </button>
            )}
          </span>
        ))}
      </div>
      {!disabled && (
        <div className="flex max-w-xs gap-2">
          <Input
            aria-label={label}
            onChange={(event) => setDraft(event.target.value)}
            value={draft}
          />
          <Button onClick={add} type="button" variant="outline">
            {copy.addColor}
          </Button>
        </div>
      )}
    </div>
  );
}

function readLogo(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("logo"));
    };
    reader.onerror = () => reject(new Error("logo"));
    reader.readAsDataURL(file);
  });
}

export function BrandKitForm({
  initial,
  canManage,
  copy,
}: {
  initial: WorkspaceBrandKit;
  canManage: boolean;
  copy: BrandKitFormCopy;
}) {
  const [kit, setKit] = useState<WorkspaceBrandKit>(initial);
  const [saving, setSaving] = useState(false);

  const toggleFont = (font: BrandKitFont) => {
    setKit((prev) => ({
      ...prev,
      fonts: prev.fonts.includes(font)
        ? prev.fonts.filter((item) => item !== font)
        : [...prev.fonts, font],
    }));
  };

  const toggleFrame = (frame: string) => {
    setKit((prev) => ({
      ...prev,
      frames: prev.frames.includes(frame)
        ? prev.frames.filter((item) => item !== frame)
        : [...prev.frames, frame],
    }));
  };

  const addLogo = async (file: File | undefined) => {
    if (!file) return;
    if (kit.logos.length >= MAX_BRAND_LOGOS) {
      toast.error(copy.tooManyLogos);
      return;
    }
    try {
      const dataUrl = await readLogo(file);
      if (dataUrl.length > MAX_BRAND_LOGO_CHARS) {
        toast.error(copy.logoTooLarge);
        return;
      }
      const logo: WorkspaceBrandKitLogo = {
        id: `logo_${kit.logos.length + 1}_${Date.now()}`,
        name: file.name.replace(/\.[^.]+$/, "").slice(0, 40) || copy.logoName,
        dataUrl,
      };
      setKit((prev) => ({ ...prev, logos: [...prev.logos, logo] }));
    } catch {
      toast.error(copy.logoTooLarge);
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      const result = await saveWorkspaceBrandKit(kit);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setKit(result.data);
      resetExportGuardCache();
      toast.success(copy.saved);
    } finally {
      setSaving(false);
    }
  };

  const disabled = !canManage;

  return (
    <div className="space-y-8">
      {!canManage && (
        <p className="text-muted-foreground text-sm">{copy.readOnly}</p>
      )}
      <ColorList
        colors={kit.colors.foreground}
        copy={copy}
        disabled={disabled}
        label={copy.foreground}
        onChange={(foreground) =>
          setKit((prev) => ({
            ...prev,
            colors: { ...prev.colors, foreground },
          }))
        }
      />
      <ColorList
        colors={kit.colors.background}
        copy={copy}
        disabled={disabled}
        label={copy.background}
        onChange={(background) =>
          setKit((prev) => ({
            ...prev,
            colors: { ...prev.colors, background },
          }))
        }
      />
      <ColorList
        colors={kit.colors.accent}
        copy={copy}
        disabled={disabled}
        label={copy.accent}
        onChange={(accent) =>
          setKit((prev) => ({ ...prev, colors: { ...prev.colors, accent } }))
        }
      />

      <div className="space-y-2">
        <Label>{copy.logos}</Label>
        <div className="flex flex-wrap gap-3">
          {kit.logos.map((logo) => (
            <div className="w-24 space-y-1" key={logo.id}>
              <img
                alt={logo.name}
                className="size-16 rounded-md border object-contain"
                src={logo.dataUrl}
              />
              <p className="truncate text-xs">{logo.name}</p>
              {!disabled && (
                <button
                  className="text-muted-foreground text-xs"
                  onClick={() =>
                    setKit((prev) => ({
                      ...prev,
                      logos: prev.logos.filter((item) => item.id !== logo.id),
                    }))
                  }
                  type="button"
                >
                  {copy.remove}
                </button>
              )}
            </div>
          ))}
        </div>
        {!disabled && kit.logos.length < MAX_LOGO_READS && (
          <Input
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            aria-label={copy.addLogo}
            onChange={(event) => {
              const file = event.target.files?.[0];
              void addLogo(file);
              event.target.value = "";
            }}
            type="file"
          />
        )}
      </div>

      <div className="space-y-2">
        <Label>{copy.fonts}</Label>
        <div className="flex flex-wrap gap-3">
          {BRAND_KIT_FONTS.map((font) => (
            <label className="flex items-center gap-2 text-sm" key={font}>
              <input
                checked={kit.fonts.includes(font)}
                disabled={disabled}
                onChange={() => toggleFont(font)}
                type="checkbox"
              />
              {font}
            </label>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <Label>{copy.frames}</Label>
        <div className="grid max-h-56 grid-cols-2 gap-2 overflow-auto sm:grid-cols-3">
          {FRAME_CHOICES.map((frame) => (
            <label className="flex items-center gap-2 text-sm" key={frame}>
              <input
                checked={kit.frames.includes(frame)}
                disabled={disabled}
                onChange={() => toggleFrame(frame)}
                type="checkbox"
              />
              {frame}
            </label>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="brand-default-frame">{copy.defaultFrame}</Label>
        <select
          className="border-input bg-background h-9 rounded-md border px-2 text-sm"
          disabled={disabled}
          id="brand-default-frame"
          onChange={(event) =>
            setKit((prev) => ({
              ...prev,
              defaultFrame: event.target.value || null,
            }))
          }
          value={kit.defaultFrame ?? ""}
        >
          <option value="">{copy.none}</option>
          {FRAME_CHOICES.map((frame) => (
            <option key={frame} value={frame}>
              {frame}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div>
          <Label htmlFor="brand-lock">{copy.lockDesign}</Label>
          <p className="text-muted-foreground text-xs">{copy.lockHelp}</p>
        </div>
        <Switch
          checked={kit.lockDesign}
          disabled={disabled}
          id="brand-lock"
          onCheckedChange={(lockDesign) =>
            setKit((prev) => ({ ...prev, lockDesign }))
          }
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="brand-min-score">{copy.minScanScore}</Label>
        <p className="text-muted-foreground text-xs">{copy.minScanScoreHelp}</p>
        <Input
          disabled={disabled}
          id="brand-min-score"
          max={MAX_SCAN_SCORE}
          min={MIN_SCAN_SCORE}
          onChange={(event) => {
            const raw = event.target.value;
            setKit((prev) => ({
              ...prev,
              minScanScore: raw === "" ? null : Number(raw),
            }));
          }}
          type="number"
          value={kit.minScanScore ?? ""}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="brand-score-mode">{copy.scanScoreMode}</Label>
        <select
          className="border-input bg-background h-9 rounded-md border px-2 text-sm"
          disabled={disabled}
          id="brand-score-mode"
          onChange={(event) =>
            setKit((prev) => ({
              ...prev,
              scanScoreMode: event.target.value as ScanScoreMode,
            }))
          }
          value={kit.scanScoreMode}
        >
          <option value="block">{copy.block}</option>
          <option value="warn">{copy.warn}</option>
        </select>
      </div>

      {canManage && (
        <Button disabled={saving} onClick={() => void save()} type="button">
          {copy.save}
        </Button>
      )}
    </div>
  );
}
