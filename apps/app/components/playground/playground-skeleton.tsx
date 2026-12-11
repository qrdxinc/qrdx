"use client";

import { cn } from "@repo/design-system/lib/utils";
import { useTranslations } from "next-intl";
import { type ReactNode, useSyncExternalStore } from "react";
import { PageSkeleton } from "@/components/clean/skeleton";

/**
 * The sample code the preview shows until there's content: the default
 * style encoding https://qrdx.dev, as an image file, so the first HTML
 * paints the product early (the page's largest paint).
 */
export const SAMPLE_QR_SRC = "/images/editor/sample-qr.svg";

/**
 * One part of the editor drawn as bars while it loads. The page says it's
 * loading once, on the whole (PlaygroundSkeleton), so the parts don't.
 */
function Bars({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <PageSkeleton className={className} label="">
      {children}
    </PageSkeleton>
  );
}

/** A box drawn as one bar while loading (an icon, a mark, a field, the code). */
function Block({
  className,
  style,
}: {
  className?: string;
  style?: React.CSSProperties;
}) {
  return <span className={className} skullet-block="" style={style} />;
}

/**
 * One cell of the top bar, as the design system's buttons draw it there
 * (in the span a tooltip trigger wraps each one in).
 */
function Cell({
  label,
  icon = true,
  className,
}: {
  label?: string;
  icon?: boolean;
  className?: string;
}) {
  return (
    <span className="inline-flex">
      <span
        className={cn(
          "inline-flex items-center justify-center whitespace-nowrap",
          className,
        )}
        data-size={label ? "sm" : "icon"}
        data-slot="button"
        data-variant="ghost"
      >
        {icon && <Block className="size-[18px] shrink-0" />}
        {label && <span className="text-sm">{label}</span>}
      </span>
    </span>
  );
}

/** The top bar: the brand, the history and actions, the account, Download. */
function TopBar({ phone }: { phone: boolean }) {
  const actions = useTranslations("editor.actionBar");
  const nav = useTranslations("nav");
  const brand = (
    <div className="qx-pg-brand">
      <Block className="size-6" />
    </div>
  );
  if (phone) {
    return (
      <div className="qx-pg-topwrap">
        <div className="qx-pg-top" data-layout="mobile">
          {/* The menu: the design system's own icon button, not a cell */}
          <span>
            <span className="grid size-9 place-items-center">
              <Block className="size-[18px]" />
            </span>
          </span>
          {brand}
          <div className="qx-pg-top-end">
            <Cell />
            <Cell />
            <Cell />
            <Cell icon={false} label={nav("userProfileDropdown.signIn")} />
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="qx-pg-topwrap">
      <div className="qx-pg-top" data-layout="desktop">
        {brand}
        <div className="qx-pg-top-midwrap">
          <div className="qx-pg-top-acts">
            <div className="qx-pg-top-hist">
              <Cell />
              <Cell />
              <Cell />
            </div>
            <div className="qx-pg-top-main">
              <Cell label={actions("saveButton.save")} />
              <Cell label={actions("shareButton.share")} />
              <Cell />
            </div>
          </div>
        </div>
        {/* Get Pro joins after the plan check; the first paint has none */}
        <div className="qx-pg-top-end">
          <Cell icon={false} label={nav("userProfileDropdown.signIn")} />
        </div>
        <Block className="qx-pg-dl-sk" />
      </div>
    </div>
  );
}

/** The phone's bottom bar: Share, and Download as the main action. */
function BottomBar() {
  const t = useTranslations("editor.actionBar.shareButton");
  return (
    <div className="qx-pg-bottom">
      <Cell label={t("share")} />
      <Block className="qx-pg-dl-sk" />
    </div>
  );
}

/** The rail's panes, a column beside the inspector or a row on phones. */
function Rail({ row }: { row: boolean }) {
  const panel = useTranslations("editor.qrControlPanel");
  const design = useTranslations("editor.controlSections.designControls");
  const logo = useTranslations("editor.controlSections.logoControls");
  const labels = [
    panel("content"),
    panel("style"),
    design("dots"),
    design("eyes"),
    design("colors"),
    logo("logo"),
    design("frame"),
    panel("art"),
    panel("export"),
  ];
  return (
    <div className={row ? "qx-pg-rail qx-pg-rail-row" : "qx-pg-rail"}>
      <div className="qx-pg-rail-list">
        {labels.map((label) => (
          <span className="qx-pg-rail-item" key={label}>
            <Block className="qx-pg-rail-icon" />
            <span className="qx-pg-rail-label">{label}</span>
          </span>
        ))}
      </div>
      {!row && (
        <div className="qx-pg-rail-extra">
          <span>
            <span className="qx-pg-rail-item">
              <Block className="qx-pg-rail-icon" />
            </span>
          </span>
          <span>
            <span className="qx-pg-rail-item">
              <Block className="qx-pg-rail-icon" />
            </span>
          </span>
        </div>
      )}
    </div>
  );
}

/**
 * The Content pane as it opens (components/editor/control-sections/
 * content-controls.tsx): the type and Change, the link's field and its
 * hint, static or dynamic, then Next. Heights the clean look sets in
 * pixels (the field, the type row, Next) are pixels here too.
 */
function Inspector() {
  const panel = useTranslations("editor.qrControlPanel");
  const type = useTranslations("editor.contentTypeSelector");
  const url = useTranslations("editor.contentForms.urlForm");
  const dynamic = useTranslations("editor.dynamicLinkToggle");
  const next = useTranslations("editor.controlSections.contentControls");
  return (
    <div className="qx-pg-insp">
      <div className="qx-pg-ihd">
        <h2>{panel("content")}</h2>
        <p>{panel("steps.content")}</p>
      </div>
      <div className="qx-pg-ibd">
        <div className="space-y-6 p-4">
          <div className="space-y-5">
            <div className="-mx-2 flex h-[56px] items-center gap-3 px-2">
              <Block className="size-[36px] shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] leading-4">
                  {type("qrCodeType")}
                </span>
                <span className="block text-sm">
                  {dynamic("staticOrDynamicQrCode")}
                </span>
              </span>
              <span className="text-xs">{type("change")}</span>
            </div>
            <div className="space-y-4">
              <div className="space-y-2">
                <span className="flex min-h-7 items-center text-sm font-medium">
                  {url("websiteAddress")}
                </span>
                <Block className="block h-[40px] w-full" />
                <span className="block text-xs">
                  {url("pasteAnyLinkSocialAnd")}
                </span>
              </div>
              <div className="space-y-3">
                <span className="grid grid-cols-2 gap-2">
                  <Block className="block h-[58px]" />
                  <Block className="block h-[58px]" />
                </span>
                <span className="block text-xs">
                  {dynamic("signedOutNote")}
                </span>
              </div>
            </div>
          </div>
        </div>
        <div className="border-t px-4 py-4">
          <span className="flex h-[40px] items-center gap-2.5 border px-3.5">
            <Block className="size-5 shrink-0" />
            <span className="truncate text-sm">
              {next("fineTuneColorsDotsAnd")}
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * The canvas: what the code opens, the code, the sample line under it. The
 * sample code (when the default look is what's coming) and its line are
 * already known, so they show as they will; the rest is bars.
 */
function Canvas({ sampleSrc }: { sampleSrc?: string }) {
  const t = useTranslations("editor.qrPreviewPanel");
  const side = "min(100cqw, 100cqh)";
  return (
    <div className="qx-pg-canvas">
      <Bars>
        <div className="qx-pg-ctop">
          <span className="qx-pg-chip">
            <Block className="qx-pg-chip-mark size-[28px]" />
            <span className="qx-pg-chip-type">URL</span>
            <span className="qx-pg-chip-value">{t("sample")}</span>
          </span>
        </div>
      </Bars>
      <div className="qx-pg-stage">
        {sampleSrc ? (
          <div className="flex size-full items-center justify-center px-6 py-5 md:px-14 md:py-12">
            <div className="flex size-full items-center justify-center [container-type:size]">
              <div
                className="qx-pg-code relative flex items-center justify-center [&>img]:size-full"
                style={{ width: side, height: side }}
              >
                <img
                  alt=""
                  decoding="async"
                  fetchPriority="high"
                  height={512}
                  src={sampleSrc}
                  width={512}
                />
                <span aria-hidden className="qx-pg-fc" />
              </div>
            </div>
          </div>
        ) : (
          <Bars className="qx-pg-sk">
            <div className="flex size-full items-center justify-center px-6 py-5 md:px-14 md:py-12">
              <div className="flex size-full items-center justify-center [container-type:size]">
                <Block style={{ width: side, height: side }} />
              </div>
            </div>
          </Bars>
        )}
      </div>
      <div className="qx-pg-scorebar">
        <p className="qx-pg-sample">
          <span className="qx-pg-sample-tag">{t("sample")}</span>
          <span className="truncate">{t("addYourLinkToMake")}</span>
        </p>
      </div>
    </div>
  );
}

/**
 * The editor while it loads, in layout B: the top bar, the rail and the
 * Content pane drawn as bars over the same cells the live editor fills
 * (styles/clean-playground.css), and the canvas, so nothing moves when it
 * arrives. The route's loading view (app/[lang]/playground/(editor)/
 * loading.tsx, which the first HTML paints before the page's markup has
 * streamed in), the lazy editor's chunk and the editor's own fallback
 * (components/editor.tsx: a client-side navigation, or the browser taking
 * over the first HTML's editor) all show this one. `sampleSrc` when the
 * default look is what's coming; without it the code is a bar too. Plain
 * markup and the editor's own copy, no editor state: it renders before any
 * of it.
 */
export function PlaygroundSkeleton({ sampleSrc }: { sampleSrc?: string }) {
  const t = useTranslations("editor.editor");
  return (
    <div aria-busy="true" className="qx-pg-app" data-layout="skeleton">
      <span className="sr-only">{t("loadingTheEditor")}</span>
      <div className="md:hidden">
        <Bars>
          <TopBar phone />
        </Bars>
      </div>
      <div className="hidden md:block">
        <Bars>
          <TopBar phone={false} />
        </Bars>
      </div>
      <div className="qx-pg-body">
        <div className="hidden md:flex">
          <Bars className="qx-pg-sk">
            <Rail row={false} />
          </Bars>
        </div>
        <div className="qx-pg-canvas-col md:order-3 md:flex-[70_1_0px]">
          <Canvas sampleSrc={sampleSrc} />
        </div>
        <div className="qx-pg-handle hidden w-px shrink-0 md:order-2 md:block" />
        <div className="qx-pg-sheet md:order-1 md:min-w-[max(20%,22rem)] md:flex-[30_1_0px]">
          <div className="md:hidden">
            <Bars>
              <Rail row />
            </Bars>
          </div>
          <Bars className="qx-pg-sk">
            <Inspector />
          </Bars>
        </div>
      </div>
      <div className="shrink-0 md:hidden">
        <Bars>
          <BottomBar />
        </Bars>
      </div>
    </div>
  );
}

const noSubscription = () => () => undefined;

/**
 * Puts the script that draws skeletons' bars in the first HTML, ahead of
 * every skeleton on the page. The library sends it with the first skeleton
 * the server renders, and that isn't always the first one the page paints:
 * the editor's own fallbacks can render before the route's loading view and
 * stream in after it, leaving the painted one without bars until then. This
 * empty, hidden skeleton at the top of the playground renders first; the
 * browser drops it as soon as the page is live.
 */
export function SkeletonScript() {
  const server = useSyncExternalStore(
    noSubscription,
    () => false,
    () => true,
  );
  return server ? (
    <PageSkeleton className="hidden" label="">
      <span />
    </PageSkeleton>
  ) : null;
}
