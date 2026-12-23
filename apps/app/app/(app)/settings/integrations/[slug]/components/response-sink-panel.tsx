"use client";

import {
  ModuleOrbit,
  ModuleWave,
} from "@repo/design-system/components/loaders";
import { Badge } from "@repo/design-system/components/ui/badge";
import { Button } from "@repo/design-system/components/ui/button";
import { Checkbox } from "@repo/design-system/components/ui/checkbox";
import { Input } from "@repo/design-system/components/ui/input";
import { Label } from "@repo/design-system/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/design-system/components/ui/select";
import { Switch } from "@repo/design-system/components/ui/switch";
import { HUBSPOT_TARGETS } from "@repo/integrations/src/integrations/hubspot/sink";
import type { KlaviyoList } from "@repo/integrations/src/integrations/klaviyo/client";
import { KLAVIYO_TARGETS } from "@repo/integrations/src/integrations/klaviyo/sink";
import { mailchimpTargets } from "@repo/integrations/src/integrations/mailchimp/sink";
import type {
  MailchimpAudience,
  MailchimpMergeField,
} from "@repo/integrations/src/integrations/mailchimp/types";
import { MARKETO_TARGETS } from "@repo/integrations/src/integrations/marketo/sink";
import { PIPEDRIVE_TARGETS } from "@repo/integrations/src/integrations/pipedrive/sink";
import { SALESFORCE_TARGETS } from "@repo/integrations/src/integrations/salesforce/sink";
import { ZOHO_CRM_TARGETS } from "@repo/integrations/src/integrations/zoho-crm/sink";
import {
  type FormMapping,
  formKey,
  type SinkTarget,
  suggestConsentField,
  suggestMapping,
} from "@repo/integrations/src/sinks/mapping";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Skeleton } from "@/components/clean/skeleton";
import {
  SAMPLE_SYNC_STATE,
  SyncStatus,
} from "@/components/data-connections/sync-status";
import { emitSound } from "@/components/editor/sound";
import { LoadMore } from "@/components/load-more";
import {
  DataConnectionError,
  loadKlaviyoLists,
  loadMailchimpAudiences,
  loadMailchimpMergeFields,
  loadSinkPages,
  loadSinkView,
  retrySinkNow,
  type SinkViewData,
  saveSink,
} from "@/lib/data-connections/client";
import type { ScopedFormPage } from "@/lib/data-connections/data";
import { mappingsToSave } from "@/lib/data-connections/sink-mappings";
import { formatCount } from "@/lib/format-count";
import { useCursorList } from "@/lib/hooks/use-cursor-list";
import type { CursorPage } from "@/lib/keyset-cursor";

const SKIP = "__skip";
const NO_CONSENT = "__none";
const NO_PAGES: CursorPage<ScopedFormPage> = { items: [], nextCursor: null };
/** Wait this long after the last keystroke before searching pages. */
const SEARCH_DELAY_MS = 300;
/**
 * What the skeleton is measured from while the settings load (never shown):
 * a sync that's on, every page sent, and one page with a short form.
 */
const SAMPLE_VIEW: SinkViewData = {
  sync: SAMPLE_SYNC_STATE,
  settings: {},
  pages: [
    {
      id: "sample-page",
      title: "Spring menu",
      forms: [
        {
          id: "sample-form",
          title: "Join our list",
          fields: [
            { id: "sample-name", label: "Name", type: "text" },
            { id: "sample-email", label: "Email", type: "email" },
          ],
        },
      ],
    },
  ],
  pagesCursor: null,
  selectedPages: [],
  workspaceId: null,
};

interface ResponseSinkPanelProps {
  provider:
    | "hubspot"
    | "klaviyo"
    | "mailchimp"
    | "marketo"
    | "pipedrive"
    | "salesforce"
    | "zoho-crm";
  name: string;
}

/**
 * HubSpot / Klaviyo / Mailchimp / Pipedrive / Zoho CRM: which pages' forms
 * to send, the field mapping (with suggested defaults), Mailchimp's audience,
 * tags and consent, Klaviyo's list and consent, Pipedrive's lead switch, how
 * Zoho CRM gets a last name, the on switch and the last sync.
 */
export function ResponseSinkPanel({ provider, name }: ResponseSinkPanelProps) {
  const locale = useLocale();
  const t = useTranslations("app.settings.integrations.responseSinkPanel");
  const tSettings = useTranslations("app.settings");
  const id = useId();
  const [view, setView] = useState<SinkViewData | null>(null);
  /**
   * Why the settings didn't load: the server's words (already in the page's
   * language), or the panel's own, said at render (t stays out of the
   * loading effect, so a new catalog never reloads it).
   */
  const [error, setError] = useState<
    { message: string } | { key: "couldntLoad" | "couldntLoadAudiences" } | null
  >(null);
  const [enabled, setEnabled] = useState(false);
  const [allPages, setAllPages] = useState(true);
  const [pageIds, setPageIds] = useState<string[]>([]);
  const [forms, setForms] = useState<Record<string, FormMapping>>({});
  const [audiences, setAudiences] = useState<MailchimpAudience[]>([]);
  const [audienceId, setAudienceId] = useState("");
  const [mergeFields, setMergeFields] = useState<MailchimpMergeField[]>([]);
  const [tags, setTags] = useState("");
  const [withoutConsent, setWithoutConsent] = useState<"pending" | "skip">(
    "pending",
  );
  const [saving, setSaving] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [createLead, setCreateLead] = useState(false);
  /** Klaviyo's lists; null until they load (or when they didn't) */
  const [klaviyoLists, setKlaviyoLists] = useState<KlaviyoList[] | null>(null);
  /** Why the lists didn't load; "" when the error had no message */
  const [klaviyoListsError, setKlaviyoListsError] = useState<string | null>(
    null,
  );
  const [listId, setListId] = useState("");
  const [sendScans, setSendScans] = useState(false);
  const [activityTypeId, setActivityTypeId] = useState("");
  const isMailchimp = provider === "mailchimp";
  const isKlaviyo = provider === "klaviyo";
  /** A consent checkbox decides who is subscribed */
  const asksConsent = isMailchimp || isKlaviyo;
  const isPipedrive = provider === "pipedrive";
  const isZoho = provider === "zoho-crm";
  const isSalesforce = provider === "salesforce";
  const isMarketo = provider === "marketo";
  const hasScanAttribution = isSalesforce || isMarketo;
  // The workspace's form pages, a page at a time (most recently updated
  // first), narrowed by a title search once typing pauses.
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  /** The pages the sync was limited to when the panel loaded */
  const [selectedPages, setSelectedPages] = useState<ScopedFormPage[]>([]);
  const list = useCursorList({
    first: NO_PAGES,
    keyOf: (page) => page.id,
    errorMessage: t("couldntLoadMorePages"),
    load: (cursor) => loadSinkPages(provider, { cursor, q: query }),
  });
  /** The search the list shows; the latest search request */
  const shownQuery = useRef("");
  const latestSearch = useRef(0);

  useEffect(() => {
    let cancelled = false;
    loadSinkView(provider)
      .then((data) => {
        if (cancelled) return;
        setView(data);
        list.replace({ items: data.pages, nextCursor: data.pagesCursor });
        setSelectedPages(data.selectedPages);
        const settings = data.settings as {
          pageIds?: string[] | null;
          forms?: Record<string, FormMapping>;
          audienceId?: string;
          tags?: string[];
          withoutConsent?: "pending" | "skip";
          createLead?: boolean;
          listId?: string;
          activityTypeId?: number;
        };
        setEnabled(Boolean(data.sync?.enabled));
        setSendScans(Boolean(data.streams?.scans?.enabled));
        setActivityTypeId(
          settings.activityTypeId ? String(settings.activityTypeId) : "",
        );
        setAllPages(!settings.pageIds);
        setPageIds(settings.pageIds ?? []);
        setForms(settings.forms ?? {});
        setAudienceId(settings.audienceId ?? "");
        setTags((settings.tags ?? []).join(", "));
        setWithoutConsent(settings.withoutConsent ?? "pending");
        setCreateLead(settings.createLead === true);
        setListId(settings.listId ?? "");
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof DataConnectionError && err.message
              ? { message: err.message }
              : { key: "couldntLoad" },
          );
        }
      });
    if (isMailchimp) {
      loadMailchimpAudiences()
        .then((list) => !cancelled && setAudiences(list))
        .catch(
          (err) =>
            !cancelled &&
            setError(
              err instanceof DataConnectionError && err.message
                ? { message: err.message }
                : { key: "couldntLoadAudiences" },
            ),
        );
    }
    if (isKlaviyo) {
      loadKlaviyoLists()
        .then((lists) => !cancelled && setKlaviyoLists(lists))
        .catch(
          (err) =>
            !cancelled &&
            setKlaviyoListsError(err instanceof Error ? err.message : ""),
        );
    }
    return () => {
      cancelled = true;
    };
  }, [provider, isMailchimp, isKlaviyo, list.replace]);

  // Search once typing pauses.
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [search]);

  // A new search: its first page (the first view's page already shows "").
  useEffect(() => {
    if (!view || query === shownQuery.current) return;
    shownQuery.current = query;
    const request = ++latestSearch.current;
    setSearching(true);
    loadSinkPages(provider, { q: query })
      .then((page) => request === latestSearch.current && list.replace(page))
      .catch(
        (err) =>
          request === latestSearch.current &&
          toast.error(
            err instanceof Error ? err.message : t("couldntLoadMorePages"),
          ),
      )
      .finally(() => request === latestSearch.current && setSearching(false));
  }, [view, query, provider, list.replace, t]);

  useEffect(() => {
    if (!(isMailchimp && audienceId)) return;
    let cancelled = false;
    loadMailchimpMergeFields(audienceId)
      .then((fields) => !cancelled && setMergeFields(fields))
      .catch(() => !cancelled && setMergeFields([]));
    return () => {
      cancelled = true;
    };
  }, [isMailchimp, audienceId]);

  const targets: SinkTarget[] = useMemo(() => {
    if (isMailchimp) return mailchimpTargets(mergeFields);
    if (isPipedrive) return PIPEDRIVE_TARGETS;
    if (isZoho) return ZOHO_CRM_TARGETS;
    if (isKlaviyo) return KLAVIYO_TARGETS;
    if (isSalesforce) return SALESFORCE_TARGETS;
    if (isMarketo) return MARKETO_TARGETS;
    return HUBSPOT_TARGETS;
  }, [
    isMailchimp,
    isPipedrive,
    isZoho,
    isKlaviyo,
    isSalesforce,
    isMarketo,
    mergeFields,
  ]);

  const pages = list.items;
  /** Every page loaded so far, and the selected ones wherever they sit */
  const known = useMemo(
    () =>
      new Map([...selectedPages, ...list.items].map((page) => [page.id, page])),
    [selectedPages, list.items],
  );
  // Every page with a form: those loaded so far (more load as you scroll).
  // Chosen pages: each one picked, loaded or not.
  const included = allPages
    ? pages
    : pageIds.flatMap((pageId) => known.get(pageId) ?? []);

  const mappingOf = (
    pageId: string,
    form: (typeof pages)[number]["forms"][number],
  ) =>
    forms[formKey(pageId, form.id)] ?? {
      fields: suggestMapping(form.fields, targets),
      consentFieldId: suggestConsentField(form.fields),
    };

  const setField = (
    key: string,
    base: FormMapping,
    fieldId: string,
    target: string,
  ) =>
    setForms((current) => ({
      ...current,
      [key]: {
        ...base,
        fields: { ...base.fields, [fieldId]: target === SKIP ? "" : target },
      },
    }));

  const save = async () => {
    setSaving(true);
    try {
      const shown: Record<string, FormMapping> = {};
      for (const page of included) {
        for (const form of page.forms) {
          shown[formKey(page.id, form.id)] = mappingOf(page.id, form);
        }
      }
      // Pages the panel never loaded keep what was saved for them.
      const mappings = mappingsToSave(forms, new Set(known.keys()), shown);
      const next = await saveSink(provider, {
        enabled,
        pageIds: allPages ? null : pageIds,
        forms: mappings,
        ...(isMailchimp
          ? {
              audienceId,
              tags: tags
                .split(",")
                .map((tag) => tag.trim())
                .filter(Boolean)
                .slice(0, 10),
              withoutConsent,
            }
          : {}),
        ...(isPipedrive ? { createLead } : {}),
        ...(isKlaviyo ? { listId } : {}),
        ...(hasScanAttribution ? { sendScans } : {}),
        ...(isMarketo && activityTypeId
          ? { activityTypeId: Number(activityTypeId) }
          : {}),
      });
      setView(next);
      emitSound("success");
      toast.success(enabled ? t("nameSyncIsOn", { name }) : t("saved"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("couldntSave"));
    } finally {
      setSaving(false);
    }
  };

  const retry = async () => {
    setRetrying(true);
    try {
      setView(await retrySinkNow(provider));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("retryFailed"));
    } finally {
      setRetrying(false);
    }
  };

  // What a response becomes in the tool, and what the sync status counts.
  let summary = t("newResponsesCreateOrUpdate");
  let noun = t("contacts");
  if (isMailchimp) {
    summary = t("newResponsesAddOrUpdate");
    noun = t("members");
  } else if (isPipedrive) {
    summary = t("newResponsesCreateOrUpdatePerson");
    noun = t("persons");
  } else if (isZoho) {
    summary = t("newResponsesCreateOrUpdateLead");
    noun = t("leads");
  } else if (isKlaviyo) {
    summary = t("newResponsesCreateOrUpdateProfile");
    noun = t("profiles");
  }

  /**
   * The saved list isn't among the lists Klaviyo returned (most likely
   * deleted there): the picker shows its placeholder and says so.
   */
  const listMissing =
    isKlaviyo &&
    listId !== "" &&
    klaviyoLists !== null &&
    !klaviyoLists.some((option) => option.id === listId);

  if (!view && error) {
    return (
      <div className="qs-box">
        <p className="text-muted-foreground text-sm text-pretty">
          {"message" in error ? error.message : t(error.key)}
        </p>
      </div>
    );
  }

  // The panel itself while it loads, drawn as bars from SAMPLE_VIEW.
  return (
    <Skeleton data={view} label={tSettings("loading")} sample={SAMPLE_VIEW}>
      {(shown) => {
        // The sample's pages while loading (the list fills once it's in).
        const sample = shown === SAMPLE_VIEW;
        const shownPages = sample ? shown.pages : pages;
        const shownIncluded = sample ? shown.pages : included;
        return (
          <div className="space-y-6 qs-box">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-base font-semibold">
                  {t("sendFormResponsesToName", { name })}
                </h2>
                <p className="text-muted-foreground text-sm text-pretty">
                  {summary}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={enabled}
                  id={`${id}-on`}
                  onCheckedChange={setEnabled}
                />
                <Label htmlFor={`${id}-on`}>
                  {enabled ? t("on") : t("off")}
                </Label>
              </div>
            </div>

            <SyncStatus
              noun={noun}
              onRetry={retry}
              retrying={retrying}
              state={shown.sync}
            />

            {isZoho && (
              <p className="text-muted-foreground text-sm text-pretty">
                {t("zohoLastNameHelp")}
              </p>
            )}

            {hasScanAttribution && (
              <div className="flex items-start justify-between gap-4 rounded-lg border p-4">
                <div className="space-y-1">
                  <Label htmlFor={`${id}-scans`}>
                    {t("sendScansForAttribution")}
                  </Label>
                  <p className="text-muted-foreground text-sm text-pretty">
                    {isMarketo ? t("marketoScanHelp") : t("salesforceScanHelp")}
                  </p>
                </div>
                <Switch
                  checked={sendScans}
                  id={`${id}-scans`}
                  onCheckedChange={setSendScans}
                />
              </div>
            )}

            {isMarketo && sendScans && (
              <div className="space-y-2">
                <Label htmlFor={`${id}-activity`}>
                  {t("marketoActivityTypeId")}
                </Label>
                <Input
                  id={`${id}-activity`}
                  inputMode="numeric"
                  onChange={(event) => setActivityTypeId(event.target.value)}
                  value={activityTypeId}
                />
              </div>
            )}

            {isPipedrive && (
              <div className="flex items-start justify-between gap-4 rounded-lg border p-4">
                <div className="space-y-1">
                  <Label htmlFor={`${id}-lead`}>
                    {t("addALeadForEveryResponse")}
                  </Label>
                  <p className="text-muted-foreground text-sm text-pretty">
                    {t("addALeadHelp")}
                  </p>
                </div>
                <Switch
                  checked={createLead}
                  id={`${id}-lead`}
                  onCheckedChange={setCreateLead}
                />
              </div>
            )}

            {isKlaviyo && (
              <div className="space-y-2">
                <Label htmlFor={`${id}-list`}>{t("list")}</Label>
                {/* Controlled from the first render: "" shows the placeholder */}
                <Select
                  onValueChange={setListId}
                  value={listMissing ? "" : listId}
                >
                  <SelectTrigger
                    className="w-full sm:max-w-sm"
                    id={`${id}-list`}
                  >
                    <SelectValue placeholder={t("pickAList")} />
                  </SelectTrigger>
                  <SelectContent>
                    {(klaviyoLists ?? []).map((option) => (
                      <SelectItem key={option.id} value={option.id}>
                        {option.optInProcess === "double_opt_in"
                          ? t("listDoubleOptIn", { name: option.name })
                          : option.optInProcess === "single_opt_in"
                            ? t("listSingleOptIn", { name: option.name })
                            : option.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {klaviyoListsError !== null && (
                  <p className="text-muted-foreground text-xs text-pretty">
                    {klaviyoListsError || t("couldntLoadKlaviyoLists")}
                  </p>
                )}
                {klaviyoLists?.length === 0 && (
                  <p className="text-muted-foreground text-xs text-pretty">
                    {t("noKlaviyoLists")}
                  </p>
                )}
                {listMissing && (
                  <p className="text-muted-foreground text-xs text-pretty">
                    {t("klaviyoListMissing")}
                  </p>
                )}
                <p className="text-muted-foreground text-xs text-pretty">
                  {t("klaviyoListHelp")}
                </p>
                <p className="text-muted-foreground text-xs text-pretty">
                  {t("klaviyoCustomPropertyHelp")}
                </p>
              </div>
            )}

            {isMailchimp && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor={`${id}-audience`}>{t("audience")}</Label>
                  {/* Controlled from the first render: "" shows the placeholder */}
                  <Select onValueChange={setAudienceId} value={audienceId}>
                    <SelectTrigger className="w-full" id={`${id}-audience`}>
                      <SelectValue placeholder={t("pickAnAudience")} />
                    </SelectTrigger>
                    <SelectContent>
                      {audiences.map((audience) => (
                        <SelectItem key={audience.id} value={audience.id}>
                          {audience.name} (
                          {formatCount(audience.memberCount, locale)})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`${id}-tags`}>{t("tags")}</Label>
                  <Input
                    id={`${id}-tags`}
                    onChange={(event) => setTags(event.target.value)}
                    placeholder={t("qrSpringMenu")}
                    value={tags}
                  />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor={`${id}-consent`}>
                    {t("formsWithoutAConsentCheckbox")}
                  </Label>
                  <Select
                    onValueChange={(value) =>
                      setWithoutConsent(value as "pending" | "skip")
                    }
                    value={withoutConsent}
                  >
                    <SelectTrigger className="w-full" id={`${id}-consent`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pending">
                        {t("askThemToConfirmBy")}
                      </SelectItem>
                      <SelectItem value="skip">{t("dontAddThem")}</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-muted-foreground text-xs text-pretty">
                    {t("withAConsentCheckboxMapped")}
                  </p>
                </div>
              </div>
            )}

            <fieldset className="space-y-3">
              <legend className="text-sm font-medium">{t("pages")}</legend>
              <div className="flex items-center gap-2">
                <Checkbox
                  checked={allPages}
                  id={`${id}-all`}
                  onCheckedChange={(value) => setAllPages(value === true)}
                />
                <Label className="font-normal" htmlFor={`${id}-all`}>
                  {t("everyPageWithAForm")}
                </Label>
              </div>
              {(shownPages.length > 0 || query || list.hasMore) && (
                <div className="flex items-center gap-2">
                  <Input
                    aria-label={t("searchPages")}
                    className="sm:max-w-xs"
                    maxLength={200}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={t("searchPages")}
                    value={search}
                  />
                  {searching && <ModuleWave aria-hidden className="size-4" />}
                </div>
              )}
              {!allPages && (
                <div className="grid gap-2 sm:grid-cols-2">
                  {shownPages.map((page) => (
                    <div className="flex items-center gap-2" key={page.id}>
                      <Checkbox
                        checked={pageIds.includes(page.id)}
                        id={`${id}-${page.id}`}
                        onCheckedChange={(value) =>
                          setPageIds((current) =>
                            value === true
                              ? [...current, page.id]
                              : current.filter((pid) => pid !== page.id),
                          )
                        }
                      />
                      <Label
                        className="font-normal"
                        htmlFor={`${id}-${page.id}`}
                      >
                        {page.title || t("untitledPage")}
                      </Label>
                    </div>
                  ))}
                </div>
              )}
              {shownPages.length === 0 && !searching && (
                <p className="text-muted-foreground text-sm">
                  {query ? t("noPagesMatch") : t("noHostedPagesWithA")}
                </p>
              )}
              {!(sample || allPages) && shownPages.length > 0 && (
                <LoadMore
                  count={pages.length}
                  error={list.error}
                  hasMore={list.hasMore}
                  labels={{
                    loadMore: t("loadMorePages"),
                    loading: t("loadingPages"),
                    retry: t("tryAgain"),
                  }}
                  loading={list.loading}
                  onLoadMore={list.loadMore}
                />
              )}
            </fieldset>

            {shownIncluded.map((page) =>
              page.forms.map((form) => {
                const key = formKey(page.id, form.id);
                const mapping = mappingOf(page.id, form);
                const saved = Boolean(forms[key]);
                const consentFields = form.fields.filter(
                  (field) => field.type === "consent",
                );
                return (
                  <div className="space-y-3 rounded-lg border p-4" key={key}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-medium">
                        {page.title || t("untitledPage")} · {form.title}
                      </p>
                      {!saved && (
                        <Badge className="font-normal" variant="outline">
                          {t("suggested")}
                        </Badge>
                      )}
                    </div>
                    <div className="divide-y">
                      {form.fields
                        .filter((field) => field.type !== "consent")
                        .map((field) => (
                          <div
                            className="flex flex-col gap-2 py-2 sm:flex-row sm:items-center sm:justify-between"
                            key={field.id}
                          >
                            <span className="min-w-0 text-sm">
                              {field.label}
                              <span className="text-muted-foreground">
                                {" "}
                                · {field.type}
                              </span>
                            </span>
                            <Select
                              onValueChange={(value) =>
                                setField(key, mapping, field.id, value)
                              }
                              value={mapping.fields[field.id] || SKIP}
                            >
                              <SelectTrigger
                                aria-label={t("nameFieldForLabel", {
                                  name,
                                  label: field.label,
                                })}
                                className="w-full sm:w-56"
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value={SKIP}>
                                  {t("dontSend")}
                                </SelectItem>
                                {targets.map((target) => (
                                  <SelectItem key={target.id} value={target.id}>
                                    {target.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        ))}
                      {asksConsent && (
                        <div className="flex flex-col gap-2 py-2 sm:flex-row sm:items-center sm:justify-between">
                          <span className="text-sm">
                            {t("marketingConsent")}
                          </span>
                          <Select
                            onValueChange={(value) =>
                              setForms((current) => ({
                                ...current,
                                [key]: {
                                  ...mapping,
                                  consentFieldId:
                                    value === NO_CONSENT ? null : value,
                                },
                              }))
                            }
                            value={mapping.consentFieldId ?? NO_CONSENT}
                          >
                            <SelectTrigger
                              aria-label={t("consentCheckbox")}
                              className="w-full sm:w-56"
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value={NO_CONSENT}>
                                {t("noConsentCheckbox")}
                              </SelectItem>
                              {consentFields.map((field) => (
                                <SelectItem key={field.id} value={field.id}>
                                  {field.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                    </div>
                  </div>
                );
              }),
            )}
            {allPages && !sample && shownPages.length > 0 && (
              <LoadMore
                count={pages.length}
                error={list.error}
                hasMore={list.hasMore}
                labels={{
                  loadMore: t("loadMorePages"),
                  loading: t("loadingPages"),
                  retry: t("tryAgain"),
                }}
                loading={list.loading}
                onLoadMore={list.loadMore}
              />
            )}

            <div className="flex justify-end">
              <Button
                disabled={
                  saving ||
                  (isMailchimp && !audienceId) ||
                  (isKlaviyo && !listId)
                }
                onClick={save}
                type="button"
              >
                {saving && <ModuleOrbit aria-hidden className="size-4" />}
                {t("save")}
              </Button>
            </div>
          </div>
        );
      }}
    </Skeleton>
  );
}
