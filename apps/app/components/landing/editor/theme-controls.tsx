"use client";

import { Tick as Check } from "@repo/design-system/components/icons";
import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { Warning2 as AlertTriangle, Magicpen as Wand2 } from "iconsax-reactjs";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { SolidColorField } from "@/components/editor/gradient-picker";
import { useWorkspaceHref } from "@/components/workspace-provider";
import type { LandingTheme } from "@/types/landing";
import {
  contrastRatio,
  isHexColor,
  LANDING_FONTS,
  paletteFrom,
  readableOn,
  THEME_PRESETS,
} from "../theme";
import {
  ChoiceField,
  ImageField,
  SelectField,
  SliderField,
  UrlField,
} from "./fields";

export interface SavedThemePalette {
  id: string;
  name: string;
  colors: LandingTheme["colors"];
}

type Colors = LandingTheme["colors"];

// Labels: themeControls.colorFields.<key> in messages/en.json.
const COLOR_FIELDS: Array<keyof Colors> = [
  "background",
  "foreground",
  "primary",
  "primaryForeground",
  "muted",
  "mutedForeground",
];

// Fonts named for what they look like get a translated label
// (themeControls.fonts.<id>); the others are typeface names.
const DESCRIBED_FONT_IDS = [
  "system",
  "rounded",
  "humanist",
  "serif",
  "mono",
] as const;
type DescribedFont = (typeof DESCRIBED_FONT_IDS)[number];
const isDescribedFont = (id: string): id is DescribedFont =>
  (DESCRIBED_FONT_IDS as readonly string[]).includes(id);

// The presets' names (THEME_PRESETS ids): themeControls.presetNames.<id>.
type PresetNameId =
  | "classic"
  | "midnight"
  | "sand"
  | "forest"
  | "berry"
  | "ocean"
  | "graphite"
  | "sunset";

/** A theme color: the editor's paint picker, solid and opaque (#rrggbb). */
function ColorInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <SolidColorField
      className="[&_label]:text-muted-foreground [&_label]:font-normal"
      design={false}
      id={id}
      label={label}
      onChange={onChange}
      value={isHexColor(value) ? value : "#000000"}
    />
  );
}

function Swatch({
  name,
  colors,
  active,
  onClick,
}: {
  name: string;
  colors: Colors;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      aria-pressed={active}
      className={cn(
        "group flex min-w-0 flex-col items-center gap-1.5 rounded-md p-1.5 text-xs hover:bg-muted",
        active && "bg-muted",
      )}
      onClick={onClick}
      title={name}
      type="button"
    >
      <span
        className="relative flex h-10 w-full items-end justify-center overflow-hidden rounded-md border"
        style={{ backgroundColor: colors.background }}
      >
        <span
          className="mb-1.5 h-3 w-3/5 rounded-sm"
          style={{ backgroundColor: colors.primary }}
        />
        {active && (
          <Check
            className="absolute top-1 inset-e-1 size-3.5"
            style={{ color: colors.foreground }}
          />
        )}
      </span>
      <span className="w-full truncate">{name}</span>
    </button>
  );
}

/** Heading font option meaning "use the body font" (no headingFont). */
const SAME_FONT = "same";

const sameColors = (a: Colors, b: Colors) =>
  (Object.keys(a) as (keyof Colors)[]).every(
    (key) => a[key].toLowerCase() === b[key].toLowerCase(),
  );

export function ThemeControls({
  theme,
  onChange,
  savedThemes,
}: {
  theme: LandingTheme;
  onChange: (theme: LandingTheme) => void;
  savedThemes: SavedThemePalette[];
}) {
  const t = useTranslations("app.dashboard.pages.themeControls");
  const fontLabel = (font: (typeof LANDING_FONTS)[number]) =>
    isDescribedFont(font.id) ? t(`fonts.${font.id}`) : font.label;
  const inWorkspace = useWorkspaceHref();
  const set = (patch: Partial<LandingTheme>) =>
    onChange({ ...theme, ...patch });
  const setColors = (patch: Partial<Colors>) =>
    set({ colors: { ...theme.colors, ...patch } });

  const textContrast = contrastRatio(
    isHexColor(theme.colors.background) ? theme.colors.background : "#ffffff",
    isHexColor(theme.colors.foreground) ? theme.colors.foreground : "#000000",
  );
  const accentContrast = contrastRatio(
    isHexColor(theme.colors.primary) ? theme.colors.primary : "#000000",
    isHexColor(theme.colors.primaryForeground)
      ? theme.colors.primaryForeground
      : "#ffffff",
  );
  const lowContrast = textContrast < 4.5 || accentContrast < 3;
  const background = theme.background;

  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <h3 className="text-sm font-medium">{t("savedThemes")}</h3>
        {savedThemes.length > 0 ? (
          <div className="grid grid-cols-3 gap-1 sm:grid-cols-4">
            {savedThemes.map((saved) => (
              <Swatch
                active={sameColors(saved.colors, theme.colors)}
                colors={saved.colors}
                key={saved.id}
                name={saved.name}
                onClick={() => setColors(saved.colors)}
              />
            ))}
          </div>
        ) : (
          <p className="text-muted-foreground text-xs">
            {t.rich("useTheColorsOfYour", {
              link: (chunks) => (
                <Link className="underline" href={inWorkspace("/themes")}>
                  {chunks}
                </Link>
              ),
            })}
          </p>
        )}
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-medium">{t("presets")}</h3>
        <div className="grid grid-cols-4 gap-1">
          {THEME_PRESETS.map((preset) => (
            <Swatch
              active={sameColors(preset.colors, theme.colors)}
              colors={preset.colors}
              key={preset.id}
              name={t(`presetNames.${preset.id as PresetNameId}`)}
              onClick={() => setColors(structuredClone(preset.colors))}
            />
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-medium">{t("colors")}</h3>
          <Button
            onClick={() => {
              if (
                isHexColor(theme.colors.background) &&
                isHexColor(theme.colors.primary)
              ) {
                setColors(
                  paletteFrom(theme.colors.background, theme.colors.primary),
                );
              }
            }}
            size="sm"
            title={t("deriveTextAndCardColors")}
            type="button"
            variant="ghost"
          >
            <Wand2 />
            {t("matchColors")}
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {COLOR_FIELDS.map((key) => (
            <ColorInput
              key={key}
              label={t(`colorFields.${key}`)}
              onChange={(value) => {
                const patch: Partial<Colors> = { [key]: value };
                // Keep text on the accent readable while picking the accent.
                if (key === "primary" && isHexColor(value)) {
                  patch.primaryForeground = readableOn(value);
                }
                setColors(patch);
              }}
              value={theme.colors[key]}
            />
          ))}
        </div>
        {lowContrast && (
          <p className="flex items-start gap-2 rounded-md bg-amber-500/10 p-2 text-xs text-amber-700 dark:text-amber-400">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
            {t("someTextMayBeHard", {
              value: Math.min(textContrast, accentContrast).toFixed(1),
            })}
          </p>
        )}
      </section>

      <section className="space-y-4">
        <h3 className="text-sm font-medium">{t("style")}</h3>
        <SelectField
          label={t("font")}
          onChange={(font) => set({ font })}
          options={LANDING_FONTS.map((font) => ({
            value: font.id,
            label: fontLabel(font),
          }))}
          value={theme.font}
        />
        <SelectField
          label={t("headingFont")}
          onChange={(id) =>
            set({ headingFont: id === SAME_FONT ? undefined : id })
          }
          options={[
            { value: SAME_FONT, label: t("sameAsText") },
            ...LANDING_FONTS.map((font) => ({
              value: font.id,
              label: fontLabel(font),
            })),
          ]}
          value={theme.headingFont ?? SAME_FONT}
        />
        <SliderField
          label={t("cornerRadius")}
          max={32}
          min={0}
          onChange={(radius) => set({ radius })}
          unit="px"
          value={theme.radius}
        />
        <ChoiceField
          label={t("buttons")}
          onChange={(shape) =>
            set({ buttonShape: shape === "radius" ? undefined : shape })
          }
          options={[
            { value: "radius", label: t("cornerRadius") },
            { value: "pill", label: t("pill") },
            { value: "sharp", label: t("square") },
          ]}
          value={theme.buttonShape ?? "radius"}
        />
        <ChoiceField
          label={t("spacing")}
          onChange={(spacing) =>
            set({ spacing: spacing === "normal" ? undefined : spacing })
          }
          options={[
            { value: "compact", label: t("compact") },
            { value: "normal", label: t("normal") },
            { value: "relaxed", label: t("relaxed") },
          ]}
          value={theme.spacing ?? "normal"}
        />
      </section>

      <section className="space-y-4">
        <h3 className="text-sm font-medium">{t("background")}</h3>
        <ChoiceField
          label={t("type")}
          onChange={(type) => {
            if (type === background.type) return;
            if (type === "gradient") {
              set({
                background: {
                  type,
                  from: theme.colors.background,
                  to: theme.colors.muted,
                  angle: 180,
                },
              });
            } else if (type === "image") {
              set({ background: { type, url: "", overlay: 0.3 } });
            } else {
              set({ background: { type: "solid" } });
            }
          }}
          options={[
            { value: "solid", label: t("solid") },
            { value: "gradient", label: t("gradient") },
            { value: "image", label: t("image") },
          ]}
          value={background.type}
        />
        {background.type === "gradient" && (
          <>
            <ChoiceField
              label={t("shape")}
              onChange={(shape) =>
                set({
                  background: {
                    ...background,
                    shape: shape === "radial" ? shape : undefined,
                  },
                })
              }
              options={[
                { value: "linear", label: t("linear") },
                { value: "radial", label: t("glowFromTheTop") },
              ]}
              value={background.shape ?? "linear"}
            />
            <div className="grid grid-cols-2 gap-3">
              <ColorInput
                label={t("from")}
                onChange={(from) =>
                  set({ background: { ...background, from } })
                }
                value={background.from}
              />
              <ColorInput
                label={t("to")}
                onChange={(to) => set({ background: { ...background, to } })}
                value={background.to}
              />
            </div>
            {background.shape !== "radial" && (
              <SliderField
                label={t("angle")}
                max={360}
                min={0}
                onChange={(angle) =>
                  set({ background: { ...background, angle } })
                }
                step={15}
                unit="°"
                value={background.angle}
              />
            )}
          </>
        )}
        {background.type === "image" && (
          <>
            <UrlField
              hint="A large photo works best; it covers the whole page."
              label={t("imageLink")}
              onChange={(url) => set({ background: { ...background, url } })}
              placeholder="https://example.com/background.jpg"
              value={background.url}
            />
            <SliderField
              label={t("darken")}
              max={90}
              min={0}
              onChange={(value) =>
                set({ background: { ...background, overlay: value / 100 } })
              }
              step={5}
              unit="%"
              value={Math.round(background.overlay * 100)}
            />
          </>
        )}
      </section>

      <section className="space-y-2">
        <ChoiceField
          label={t("texture")}
          onChange={(texture) =>
            set({ texture: texture === "none" ? undefined : texture })
          }
          options={[
            { value: "none", label: t("none") },
            { value: "grain", label: t("grain") },
            { value: "dots", label: t("dots") },
            { value: "grid", label: t("grid") },
          ]}
          value={theme.texture ?? "none"}
        />
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-medium">{t("logo")}</h3>
        <ImageField
          hint="Shown small at the top of the page."
          label={t("logoImage")}
          onChange={(logo) =>
            set({
              logo: logo
                ? { url: logo.url, alt: logo.alt || undefined }
                : undefined,
            })
          }
          value={
            theme.logo
              ? { url: theme.logo.url, alt: theme.logo.alt ?? "" }
              : undefined
          }
        />
      </section>
    </div>
  );
}
