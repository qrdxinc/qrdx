"use client";

import { cn } from "@repo/design-system/lib/utils";
import { useTranslations } from "next-intl";
import { type ReactNode, useSyncExternalStore } from "react";
import { PageSkeleton } from "@/components/clean/skeleton";
import { STAGE_SCENES } from "./stage-scene";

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

/** The top bar: the brand, the history, the actions, the account, Download. */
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

/** The three steps over the panel, Content open (components/playground/step-parts.tsx). */
function StepsBar() {
  const t = useTranslations("editor.playground.steps");
  return (
    <div className="qx-pg-steps">
      {(["content", "design", "download"] as const).map((step, index) => (
        <span
          className="qx-pg-step-tab"
          data-selected={index === 0 || undefined}
          data-step={step}
          key={step}
        >
          <span className="qx-pg-step-n">{index + 1}</span>
          <span>{t(step)}</span>
        </span>
      ))}
      <span aria-hidden className="qx-pg-steps-line" />
    </div>
  );
}

/**
 * The Content step as it opens (components/playground/content-step.tsx):
 * its heading, the type tiles, the link's field and its hint, static or
 * dynamic, then the way on. Heights the clean look sets in pixels (the
 * tiles, the field, the button) are pixels here too.
 */
function Inspector() {
  const t = useTranslations("editor.playground.content");
  const url = useTranslations("editor.contentForms.urlForm");
  const dynamic = useTranslations("editor.dynamicLinkToggle");
  return (
    <div className="qx-pg-insp">
      <StepsBar />
      <div className="qx-pg-ibd">
        <div className="qx-pg-step">
          <div className="qx-pg-step-body">
            <h2 className="qx-pg-h">{t("heading")}</h2>
            <div className="qx-pg-types">
              {Array.from({ length: 9 }, (_, index) => (
                <span className="qx-pg-type" key={index}>
                  <Block className="size-[22px]" />
                </span>
              ))}
            </div>
            <div className="qx-pg-form">
              <span className="flex min-h-7 items-center text-sm font-medium">
                {url("websiteAddress")}
              </span>
              <Block className="block h-[48px] w-full" />
              <span className="block text-xs">
                {url("pasteAnyLinkSocialAnd")}
              </span>
              <span className="grid grid-cols-2 gap-2">
                <Block className="block h-[58px]" />
                <Block className="block h-[58px]" />
              </span>
              <span className="block text-xs">{dynamic("signedOutNote")}</span>
            </div>
          </div>
          <div className="qx-pg-foot">
            <Block className="block h-[44px] w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * The stage: what to show the code on, the code, the sample line under it. The
 * sample code (when the default look is what's coming) and its line are
 * already known, so they show as they will; the rest is bars.
 */
function Canvas({ sampleSrc }: { sampleSrc?: string }) {
  const t = useTranslations("editor.qrPreviewPanel");
  const stage = useTranslations("editor.playground.stage");
  const scenes = useTranslations("editor.playground.stage.scenes");
  return (
    <div className="qx-pg-canvas">
      <div className="qx-pg-ctop">
        <div className="qx-pg-scenes">
          {STAGE_SCENES.map((id, index) => (
            <span
              className="grid place-items-center"
              data-selected={index === 0 || undefined}
              key={id}
            >
              {scenes(id)}
            </span>
          ))}
        </div>
      </div>
      <div className="qx-pg-stage">
        <div className="qx-pg-stage-in flex size-full items-center justify-center">
          <div className="flex size-full items-center justify-center [container-type:size]">
            {sampleSrc ? (
              <div className="qx-pg-code relative flex items-center justify-center [&>img]:size-full">
                <img
                  alt=""
                  decoding="async"
                  fetchPriority="high"
                  height={512}
                  src={sampleSrc}
                  width={512}
                />
              </div>
            ) : (
              <Bars className="qx-pg-sk">
                <Block className="qx-pg-code block" />
              </Bars>
            )}
          </div>
        </div>
      </div>
      <div className="qx-pg-scorebar">
        <div className="qx-pg-sample">
          <span className="qx-pg-sample-tag">{t("sample")}</span>
          <span className="qx-pg-sample-tx">{t("addYourLinkToMake")}</span>
          <span className="qx-pg-sample-go grid place-items-center">
            {stage("addLink")}
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * The editor while it loads: the top bar, the panel's three steps with the
 * Content step drawn as bars over the same boxes the live editor fills
 * (styles/clean-playground.css), and the stage, so nothing moves when it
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
        <div className="qx-pg-canvas-col md:order-3 md:flex-[70_1_0px]">
          <Canvas sampleSrc={sampleSrc} />
        </div>
        <div className="qx-pg-handle hidden w-px shrink-0 md:order-2 md:block" />
        <div className="qx-pg-sheet md:order-1 md:min-w-[max(24%,22rem)] md:flex-[30_1_0px]">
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
