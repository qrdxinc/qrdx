"use client";

import { Bot, Close } from "@repo/design-system/components/icons";
import { ModuleOrbit } from "@repo/design-system/components/loaders";
import { Button } from "@repo/design-system/components/ui/button";
import { Textarea } from "@repo/design-system/components/ui/textarea";
import { cn } from "@repo/design-system/lib/utils";
import { useFormatter, useTranslations } from "next-intl";
import { type ReactNode, useId } from "react";
import { UpgradeButton } from "@/components/limits/upgrade-button";
import { UpgradeGate } from "@/components/limits/upgrade-gate";
import { SCENE_GENERATE_PER_MONTH } from "@/lib/plan-allowances";
import { SCENE_PROMPT_MAX } from "@/lib/scenes/config";
import { useAuthStore } from "@/store/auth-store";
import { canSendPrompt, type GenerateController } from "./use-generate";
import { YourScenes } from "./your-scenes";

// Generate on the scenes page: one section at the top of the Scene tab, a
// hairline under it, in every state of the generate spec's table (section
// 1): nothing where it isn't offered, one quiet line while it's paused, the
// faded upgrade gate signed out and on Free (a trial and a Pro preview
// included), the box disabled for a role that can't or a month used up, and
// the box itself. "Your scenes" follows when the workspace has some.

/** The description's counter shows from this many characters on. */
const COUNTER_FROM = 160;
const EXAMPLES = ["a", "b", "c"] as const;

/** The 1st of next month (UTC): when a paused Generate starts again. */
const nextMonth = (now = new Date()) =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));

/**
 * The box, its chips and its button: the live form, or the gate's picture
 * of it. The picture leaves the button out (`submitLabel` null): faded
 * behind the gate's copy, its blue showed through as a band, next to the
 * gate's own button, the one blue there.
 */
function PromptBox({
  busy = false,
  disabled = false,
  footer,
  id,
  onChange,
  onSubmit,
  prompt,
  submitLabel,
  children,
}: {
  busy?: boolean;
  disabled?: boolean;
  footer?: ReactNode;
  id: string;
  onChange?: (prompt: string) => void;
  onSubmit?: () => void;
  prompt: string;
  submitLabel: string | null;
  children?: ReactNode;
}) {
  const t = useTranslations("qrScenes.generate");
  const locked = disabled || busy;
  const length = prompt.length;
  return (
    <form
      className="space-y-2.5"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit?.();
      }}
    >
      <div className="flex items-baseline justify-between gap-2">
        <label
          className="text-muted-foreground text-xs font-medium"
          htmlFor={id}
        >
          {t("label")}
        </label>
        {length >= COUNTER_FROM && (
          <span
            className={cn(
              "text-xs tabular-nums",
              length >= SCENE_PROMPT_MAX
                ? "text-foreground"
                : "text-muted-foreground",
            )}
          >
            {t("counter", { count: length, max: SCENE_PROMPT_MAX })}
          </span>
        )}
      </div>
      <Textarea
        className="min-h-0 resize-none rounded-none text-sm"
        disabled={disabled}
        id={id}
        maxLength={SCENE_PROMPT_MAX}
        onChange={(event) => onChange?.(event.target.value)}
        onKeyDown={(event) => {
          // Enter sends it, as a search box does; Shift+Enter is a new line
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            onSubmit?.();
          }
        }}
        placeholder={t("placeholder")}
        readOnly={busy}
        rows={2}
        value={prompt}
      />
      <div className="flex flex-wrap gap-1.5">
        {EXAMPLES.map((key) => (
          <button
            className="text-muted-foreground hover:text-foreground hover:bg-foreground/5 border px-2 py-1 text-[11px] leading-tight transition-colors disabled:pointer-events-none disabled:opacity-50"
            disabled={locked}
            key={key}
            onClick={() => onChange?.(t(`examples.${key}`))}
            type="button"
          >
            {t(`examples.${key}`)}
          </button>
        ))}
      </div>
      {submitLabel !== null && (
        <div className="flex items-center gap-2">
          <Button
            className="flex-1"
            disabled={locked || !canSendPrompt(prompt)}
            size="sm"
            type="submit"
          >
            {busy ? <ModuleOrbit /> : <Bot />}
            {submitLabel}
          </Button>
          {children}
        </div>
      )}
      {footer}
    </form>
  );
}

export function GenerateSection({
  controller,
  current,
  currentId,
  onDeleted,
  onPick,
  onPublish,
}: {
  controller: GenerateController;
  /** The generated scene on the stage: its name shows under the box */
  current: { name: string } | null;
  /** Its public id, to mark it in "Your scenes" */
  currentId: string | null;
  /** One of the workspace's scenes was deleted */
  onDeleted: (id: string) => void;
  /** A scene picked from "Your scenes" */
  onPick: (id: string) => void;
  /** "Publish to community" from a "Your scenes" card */
  onPublish?: (id: string) => void;
}) {
  const t = useTranslations("qrScenes.generate");
  const format = useFormatter();
  const openAuthDialog = useAuthStore((s) => s.openAuthDialog);
  const ids = { prompt: useId(), title: useId(), message: useId() };
  const { allowance: answer, phase, prompt } = controller;
  if (!answer?.available) return null;

  const day = (iso: string | Date) =>
    format.dateTime(new Date(iso), {
      month: "long",
      day: "numeric",
      timeZone: "UTC",
    });
  const counts = {
    pro: SCENE_GENERATE_PER_MONTH.pro,
    business: SCENE_GENERATE_PER_MONTH.business,
  };
  const section = (children: ReactNode) => (
    <section
      aria-labelledby={ids.title}
      className="border-b px-4 py-4"
      data-generate-section=""
    >
      <h2 className="mb-2.5 text-sm font-medium" id={ids.title}>
        {t("title")}
      </h2>
      {children}
    </section>
  );

  // Paused: one quiet line, no box
  if (answer.paused) {
    return (
      <section
        className="border-b px-4 py-3"
        data-generate-section=""
        data-generate-state="paused"
      >
        <p className="text-muted-foreground text-xs text-pretty">
          {t("paused", {
            date: day(answer.allowance?.resetsAt ?? nextMonth()),
          })}
        </p>
      </section>
    );
  }

  const allowance = answer.allowance;
  const signedOut = !(answer.signedIn && allowance);
  // Free, and a trial or a Pro preview (they keep Free's AI allowances
  // until a payment): the faded gate. Only a trial, which has a payment
  // coming, adds that Generate starts with it; a preview reads as Free.
  if (signedOut || allowance.limit === 0) {
    const trial = !signedOut && allowance.unpaidPlan !== null;
    return (
      <div
        className="border-b"
        data-generate-state={signedOut ? "signed-out" : "free"}
      >
        <UpgradeGate
          action={t("gate.action")}
          body={
            <>
              {t("gate.body", counts)}
              {trial && <> {t("gate.bodyTrial")}</>}
              {signedOut && (
                <>
                  {" "}
                  <button
                    className="text-foreground font-medium underline underline-offset-4"
                    onClick={() => {
                      controller.keepPrompt();
                      openAuthDialog("nav", {
                        callbackURL: `${window.location.pathname}${window.location.search}${window.location.hash}`,
                      });
                    }}
                    type="button"
                  >
                    {t("signIn")}
                  </button>
                </>
              )}
            </>
          }
          className="min-h-80"
          figure="Prompt"
          preview={
            <div className="px-4 py-4">
              <p className="mb-2.5 text-sm font-medium">{t("title")}</p>
              <PromptBox
                disabled
                id={`${ids.prompt}-sample`}
                prompt={t("examples.a")}
                submitLabel={null}
              />
            </div>
          }
          surface="scenes_generate"
          title={t("gate.title")}
        />
      </div>
    );
  }

  const busy = phase.kind === "generating" || phase.kind === "checking";
  const usedUp = allowance.remaining < 1;
  const blocked = !allowance.canGenerate || usedUp;
  const state = !allowance.canGenerate
    ? "forbidden"
    : usedUp
      ? allowance.plan === "business"
        ? "used-business"
        : "used-pro"
      : busy
        ? phase.kind
        : phase.kind === "error"
          ? `error-${phase.error}`
          : "ready";

  const footer = !allowance.canGenerate ? (
    <p className="text-muted-foreground text-xs text-pretty" id={ids.message}>
      {t("forbidden", { workspace: allowance.workspace.name })}
    </p>
  ) : usedUp ? (
    <div className="space-y-2" id={ids.message}>
      <p className="text-muted-foreground text-xs text-pretty">
        {t("usedUp", {
          limit: allowance.limit,
          date: day(allowance.resetsAt),
        })}
      </p>
      {allowance.plan === "pro" && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <UpgradeButton
            surface="scenes_generate"
            upgrade={{ href: "/pricing", plan: "business" }}
            variant="outline"
          />
          <span className="text-muted-foreground text-xs">
            {t("businessHint", { business: counts.business })}
          </span>
        </div>
      )}
    </div>
  ) : (
    <p className="text-muted-foreground text-xs text-pretty" id={ids.message}>
      {t("left", {
        left: allowance.remaining,
        limit: allowance.limit,
        workspace: allowance.workspace.name,
        date: day(allowance.resetsAt),
      })}
    </p>
  );

  return (
    <>
      {section(
        <div data-generate-state={state}>
          <PromptBox
            busy={busy}
            disabled={blocked}
            footer={
              <>
                {phase.kind === "error" && (
                  <p
                    className="text-destructive text-xs text-pretty"
                    role="alert"
                  >
                    {t(`errors.${phase.error}`)}
                  </p>
                )}
                {footer}
              </>
            }
            id={ids.prompt}
            onChange={controller.setPrompt}
            onSubmit={controller.generate}
            prompt={prompt}
            submitLabel={
              phase.kind === "generating"
                ? t("generating")
                : phase.kind === "checking"
                  ? t("checking")
                  : t("submit")
            }
          >
            {phase.kind === "generating" && (
              <Button
                onClick={controller.cancel}
                size="sm"
                type="button"
                variant="ghost"
              >
                <Close />
                {t("cancel")}
              </Button>
            )}
          </PromptBox>
          {current && !busy && (
            <p
              aria-live="polite"
              className="mt-3 border-t pt-3 text-xs"
              data-generate-current=""
            >
              <span className="font-medium">{current.name}</span>
              <span className="text-muted-foreground">
                {" "}
                · {t("madeWithAi")}
              </span>
            </p>
          )}
        </div>,
      )}
      <YourScenes
        canDelete={allowance.canGenerate}
        currentId={currentId}
        hasMore={controller.hasMore}
        items={controller.scenes}
        onDeleted={onDeleted}
        onLoadMore={controller.loadMore}
        onPick={onPick}
        onPublish={onPublish}
        remove={controller.remove}
      />
    </>
  );
}

export default GenerateSection;
