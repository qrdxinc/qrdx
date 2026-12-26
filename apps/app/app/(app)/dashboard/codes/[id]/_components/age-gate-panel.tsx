"use client";

import { toast } from "@repo/design-system";
import { Button } from "@repo/design-system/components/ui/button";
import { Input } from "@repo/design-system/components/ui/input";
import { Label } from "@repo/design-system/components/ui/label";
import { Switch } from "@repo/design-system/components/ui/switch";
import { Textarea } from "@repo/design-system/components/ui/textarea";
import { useLocale, useTranslations } from "next-intl";
import { type ReactNode, useState, useTransition } from "react";
import {
  type CodeLifecycleView,
  updateCodeLifecycle,
} from "@/actions/code-lifecycle";
import { PlanLock } from "@/app/(app)/dashboard/codes/[id]/_components/routing-panel";
import { PageSection } from "@/components/app-shell/page-section";
import { useAvailability } from "@/components/availability-provider";
import { useLocaleRouter as useRouter } from "@/components/i18n/locale-link";
import { useProFeatureGate } from "@/components/limits/use-pro-feature-gate";
import {
  AGE_GATE_BUTTON_MAX,
  AGE_GATE_CHECKBOX_MAX,
  AGE_GATE_MAX_AGE,
  AGE_GATE_MESSAGE_MAX,
  AGE_GATE_MIN_AGE,
  AGE_GATE_PRESETS,
  AGE_GATE_TITLE_MAX,
  type AgeGate,
  type AgeGateAnswer,
  type AgeGateInput,
} from "@/lib/age-gate/shared";
import { UploadButton } from "@/lib/files/components/upload-button";
import { type PaidPlan, PLAN_NAMES } from "@/lib/pricing";

interface Draft {
  ageOn: boolean;
  minimum: string;
  answer: AgeGateAnswer;
  underAgeUrl: string;
  noticeOn: boolean;
  title: string;
  message: string;
  checkboxOn: boolean;
  checkboxLabel: string;
  continueLabel: string;
  leaveOn: boolean;
  leaveLabel: string;
  leaveUrl: string;
  logo: string;
}

const toDraft = (gate: AgeGate | null): Draft => ({
  ageOn: Boolean(gate?.age),
  minimum: String(gate?.age?.minimum ?? 18),
  answer: gate?.age?.answer ?? "yes-no",
  underAgeUrl: gate?.age?.underAgeUrl ?? "",
  noticeOn: Boolean(gate?.notice),
  title: gate?.notice?.title ?? "",
  message: gate?.notice?.message ?? "",
  checkboxOn: Boolean(gate?.notice?.checkbox),
  checkboxLabel: gate?.notice?.checkbox?.label ?? "",
  continueLabel: gate?.notice?.continueLabel ?? "",
  leaveOn: Boolean(gate?.notice?.leave),
  leaveLabel: gate?.notice?.leave?.label ?? "",
  leaveUrl: gate?.notice?.leave?.url ?? "",
  logo: gate?.logo ?? "",
});

/** What the action saves: null when neither part is on. */
function toInput(draft: Draft): AgeGateInput | null {
  if (!(draft.ageOn || draft.noticeOn)) return null;
  return {
    age: draft.ageOn
      ? {
          minimum: Number(draft.minimum),
          answer: draft.answer,
          underAgeUrl: draft.underAgeUrl.trim() || null,
        }
      : null,
    notice: draft.noticeOn
      ? {
          title: draft.title,
          message: draft.message,
          checkbox: draft.checkboxOn ? { label: draft.checkboxLabel } : null,
          continueLabel: draft.continueLabel,
          leave: draft.leaveOn
            ? { label: draft.leaveLabel, url: draft.leaveUrl }
            : null,
        }
      : null,
    logo: draft.logo.trim() || null,
  };
}

function Field({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && <p className="text-muted-foreground text-xs">{hint}</p>}
    </div>
  );
}

function Toggle({
  id,
  label,
  description,
  checked,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="space-y-1">
        <Label htmlFor={id}>{label}</Label>
        <p className="text-muted-foreground text-sm">{description}</p>
      </div>
      <Switch
        checked={checked}
        disabled={disabled}
        id={id}
        onCheckedChange={onChange}
      />
    </div>
  );
}

/**
 * The screen as a phone shows it, in the scan pages' clean look
 * (lib/age-gate/screen.ts): the owner's words, the defaults in this page's
 * language.
 */
function Preview({ draft }: { draft: Draft }) {
  const t = useTranslations("app.dashboard.codes.ageGatePanel.preview");
  const age = Number(draft.minimum) || 18;
  const notice = draft.noticeOn;
  const title = notice
    ? draft.title.trim() || t("noticeTitle")
    : t("ageTitle", { age });
  const buttons: { label: string; primary?: boolean }[] = [];
  if (draft.ageOn && draft.answer === "yes-no") {
    buttons.push(
      { label: t("yes", { age }), primary: true },
      { label: t("no") },
    );
  } else {
    buttons.push({
      label: (notice && draft.continueLabel.trim()) || t("continue"),
      primary: true,
    });
  }
  if (notice && draft.leaveOn) {
    buttons.push({ label: draft.leaveLabel.trim() || t("leave") });
  }
  const logo = /^https?:\/\//.test(draft.logo.trim()) ? draft.logo.trim() : "";
  return (
    <figure className="space-y-2">
      <figcaption className="text-muted-foreground text-xs font-medium">
        {t("caption")}
      </figcaption>
      <div className="bg-background w-full max-w-[300px] border p-5">
        {logo && (
          <img
            alt=""
            className="mb-4 max-h-10 max-w-[120px] object-contain"
            src={logo}
          />
        )}
        <p className="font-display text-xl leading-tight font-medium tracking-tight [overflow-wrap:anywhere]">
          {title}
        </p>
        <p className="text-muted-foreground mt-2 text-sm whitespace-pre-line [overflow-wrap:anywhere]">
          {notice
            ? draft.message.trim() || t("messagePlaceholder")
            : t("ageIntro", { age })}
        </p>
        {notice && draft.ageOn && (
          <p className="mt-3 text-sm font-semibold">{t("question", { age })}</p>
        )}
        {draft.ageOn && draft.answer === "birth-date" && (
          <div className="mt-3 space-y-1">
            <p className="text-xs font-semibold">{t("birthDate")}</p>
            <div className="text-muted-foreground h-9 border px-2 text-sm leading-9">
              {t("datePlaceholder")}
            </div>
          </div>
        )}
        {notice && draft.checkboxOn && (
          <p className="mt-3 flex items-start gap-2 text-sm">
            <span aria-hidden className="mt-0.5 size-4 shrink-0 border" />
            <span className="[overflow-wrap:anywhere]">
              {draft.checkboxLabel.trim() || t("agree")}
            </span>
          </p>
        )}
        <div className="mt-4 flex flex-col gap-2">
          {buttons.map((button) => (
            <span
              className={
                button.primary
                  ? "bg-primary text-primary-foreground border-primary border px-3 py-2 text-center font-mono text-[11px] tracking-wider uppercase"
                  : "border px-3 py-2 text-center font-mono text-[11px] tracking-wider uppercase"
              }
              key={button.label}
            >
              {button.label}
            </span>
          ))}
        </div>
      </div>
    </figure>
  );
}

/**
 * The age gate of a dynamic code (lib/age-gate): an age question, a notice,
 * or both on one screen before the code opens. Same plan rule as the
 * password and schedule (actions/code-lifecycle.ts): setting it needs the
 * plan, removing it never does.
 */
export function AgeGatePanel({
  initial,
  plan,
}: {
  initial: CodeLifecycleView;
  /** The cheapest plan with the code controls (lib/plans.ts) */
  plan: PaidPlan | null;
}) {
  const t = useTranslations("app.dashboard.codes.ageGatePanel");
  const locale = useLocale();
  const router = useRouter();
  const openGate = useProFeatureGate();
  const [view, setView] = useState(initial);
  const [draft, setDraft] = useState(() => toDraft(initial.ageGate));
  const [isSaving, startSaving] = useTransition();
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const locked = !view.canUseControls;
  const saved = JSON.stringify(toDraft(view.ageGate));
  const hasChanges = JSON.stringify(draft) !== saved;

  const save = (input: AgeGateInput | null) => {
    startSaving(async () => {
      const result = await updateCodeLifecycle(
        { id: view.id, ageGate: input },
        locale,
      );
      if (!result.success) {
        if (result.error.code === "PLAN_REQUIRED") {
          openGate(plan ?? "pro", { surface: "code_options" });
        }
        toast.error(result.error.message);
        return;
      }
      setView(result.data);
      setDraft(toDraft(result.data.ageGate));
      router.refresh();
      toast.success(result.data.heldForReview ? t("savedHeld") : t("saved"));
    });
  };

  const disabled = locked || isSaving;
  const { has } = useAvailability();
  return (
    <PageSection description={t("description")} title={t("title")}>
      <div className="space-y-8">
        <div className="space-y-6">
          {locked && (
            <PlanLock plan={plan ?? "pro"}>
              {plan ? t("onPlan", { plan: PLAN_NAMES[plan] }) : t("onPaidPlan")}
              {view.ageGate && ` ${t("keepsWorking")}`}
            </PlanLock>
          )}

          <Toggle
            checked={draft.ageOn}
            description={t("ageDescription")}
            disabled={disabled}
            id="age-gate-age"
            label={t("age")}
            onChange={(value) => set("ageOn", value)}
          />
          {draft.ageOn && (
            <div className="space-y-4 border-s ps-4">
              <Field
                hint={t("minimumHint", {
                  min: AGE_GATE_MIN_AGE,
                  max: AGE_GATE_MAX_AGE,
                })}
                id="age-gate-minimum"
                label={t("minimum")}
              >
                <div className="flex flex-wrap gap-2">
                  {AGE_GATE_PRESETS.map((age) => (
                    <Button
                      aria-pressed={draft.minimum === String(age)}
                      disabled={disabled}
                      key={age}
                      onClick={() => set("minimum", String(age))}
                      type="button"
                      variant={
                        draft.minimum === String(age) ? "default" : "outline"
                      }
                    >
                      {t("agePlus", { age })}
                    </Button>
                  ))}
                  <Input
                    className="w-24"
                    disabled={disabled}
                    id="age-gate-minimum"
                    inputMode="numeric"
                    max={AGE_GATE_MAX_AGE}
                    min={AGE_GATE_MIN_AGE}
                    onChange={(event) => set("minimum", event.target.value)}
                    type="number"
                    value={draft.minimum}
                  />
                </div>
              </Field>
              <Field
                hint={
                  draft.answer === "birth-date"
                    ? t("birthDateHint")
                    : t("yesNoHint")
                }
                id="age-gate-answer"
                label={t("answer")}
              >
                <div className="flex flex-wrap gap-2" id="age-gate-answer">
                  {(["yes-no", "birth-date"] as const).map((answer) => (
                    <Button
                      aria-pressed={draft.answer === answer}
                      disabled={disabled}
                      key={answer}
                      onClick={() => set("answer", answer)}
                      type="button"
                      variant={draft.answer === answer ? "default" : "outline"}
                    >
                      {answer === "yes-no" ? t("yesNo") : t("birthDate")}
                    </Button>
                  ))}
                </div>
              </Field>
              <Field
                hint={t("underAgeHint")}
                id="age-gate-under-age"
                label={t("underAge")}
              >
                <Input
                  disabled={disabled}
                  id="age-gate-under-age"
                  inputMode="url"
                  onChange={(event) => set("underAgeUrl", event.target.value)}
                  placeholder="https://"
                  type="url"
                  value={draft.underAgeUrl}
                />
              </Field>
            </div>
          )}

          <Toggle
            checked={draft.noticeOn}
            description={t("noticeDescription")}
            disabled={disabled}
            id="age-gate-notice"
            label={t("notice")}
            onChange={(value) => set("noticeOn", value)}
          />
          {draft.noticeOn && (
            <div className="space-y-4 border-s ps-4">
              <Field id="age-gate-title" label={t("noticeTitle")}>
                <Input
                  disabled={disabled}
                  id="age-gate-title"
                  maxLength={AGE_GATE_TITLE_MAX}
                  onChange={(event) => set("title", event.target.value)}
                  placeholder={t("preview.noticeTitle")}
                  value={draft.title}
                />
              </Field>
              <Field
                hint={t("messageHint", { max: AGE_GATE_MESSAGE_MAX })}
                id="age-gate-message"
                label={t("message")}
              >
                <Textarea
                  disabled={disabled}
                  id="age-gate-message"
                  maxLength={AGE_GATE_MESSAGE_MAX}
                  onChange={(event) => set("message", event.target.value)}
                  rows={4}
                  value={draft.message}
                />
              </Field>
              <Toggle
                checked={draft.checkboxOn}
                description={t("checkboxDescription")}
                disabled={disabled}
                id="age-gate-checkbox"
                label={t("checkbox")}
                onChange={(value) => set("checkboxOn", value)}
              />
              {draft.checkboxOn && (
                <Input
                  aria-label={t("checkboxLabel")}
                  disabled={disabled}
                  maxLength={AGE_GATE_CHECKBOX_MAX}
                  onChange={(event) => set("checkboxLabel", event.target.value)}
                  placeholder={t("preview.agree")}
                  value={draft.checkboxLabel}
                />
              )}
              <Field id="age-gate-continue" label={t("continueLabel")}>
                <Input
                  disabled={disabled}
                  id="age-gate-continue"
                  maxLength={AGE_GATE_BUTTON_MAX}
                  onChange={(event) => set("continueLabel", event.target.value)}
                  placeholder={t("preview.continue")}
                  value={draft.continueLabel}
                />
              </Field>
              <Toggle
                checked={draft.leaveOn}
                description={t("leaveDescription")}
                disabled={disabled}
                id="age-gate-leave"
                label={t("leave")}
                onChange={(value) => set("leaveOn", value)}
              />
              {draft.leaveOn && (
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input
                    aria-label={t("leaveLabel")}
                    disabled={disabled}
                    maxLength={AGE_GATE_BUTTON_MAX}
                    onChange={(event) => set("leaveLabel", event.target.value)}
                    placeholder={t("preview.leave")}
                    value={draft.leaveLabel}
                  />
                  <Input
                    aria-label={t("leaveUrl")}
                    disabled={disabled}
                    inputMode="url"
                    onChange={(event) => set("leaveUrl", event.target.value)}
                    placeholder="https://"
                    type="url"
                    value={draft.leaveUrl}
                  />
                </div>
              )}
            </div>
          )}

          {(draft.ageOn || draft.noticeOn) && (
            <Field hint={t("logoHint")} id="age-gate-logo" label={t("logo")}>
              <div className="flex gap-2">
                <Input
                  className="min-w-0 flex-1"
                  disabled={disabled}
                  id="age-gate-logo"
                  inputMode="url"
                  onChange={(event) => set("logo", event.target.value)}
                  placeholder="https://"
                  type="url"
                  value={draft.logo}
                />
                {has("fileStorage") && (
                  <UploadButton
                    disabled={disabled}
                    kinds={["image"]}
                    onUploaded={([file]) => {
                      if (file) set("logo", file.url);
                    }}
                    variant="outline"
                  >
                    {t("upload")}
                  </UploadButton>
                )}
              </div>
            </Field>
          )}

          <p className="text-muted-foreground text-xs">{t("limits")}</p>

          <div className="flex flex-wrap justify-end gap-2">
            {view.ageGate && (
              <Button
                disabled={isSaving}
                onClick={() => save(null)}
                type="button"
                variant="outline"
              >
                {t("remove")}
              </Button>
            )}
            <Button
              disabled={!hasChanges || disabled}
              onClick={() => {
                const input = toInput(draft);
                if (!input && !view.ageGate) return;
                save(input);
              }}
              type="button"
            >
              {isSaving ? t("saving") : t("save")}
            </Button>
          </div>
        </div>
        {(draft.ageOn || draft.noticeOn) && <Preview draft={draft} />}
      </div>
    </PageSection>
  );
}
