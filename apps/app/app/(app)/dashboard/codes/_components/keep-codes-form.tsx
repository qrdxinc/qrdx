"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { Checkbox } from "@repo/design-system/components/ui/checkbox";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { saveKeptCodes } from "@/actions/kept-codes";
import { displayUrl, formatNumber } from "./format";

export interface KeepableCodeItem {
  id: string;
  title: string | null;
  destinationUrl: string;
  shortSlug: string;
  scanCount: number;
  /** Frozen right now */
  frozen: boolean;
  /** Chosen by the owner earlier */
  chosen: boolean;
}

/**
 * The list of active codes with their scans, a checkbox each, up to
 * `limit` checked, and Save. Starts from the codes that are kept now (the
 * owner's choices, else the most-scanned), so saving without a change
 * keeps things as they are.
 */
export function KeepCodesForm({
  codes,
  limit,
  affected,
  readOnly,
  upgradeHref,
}: {
  codes: KeepableCodeItem[];
  limit: number;
  /** The rule applies and the workspace is over the limit */
  affected: boolean;
  readOnly: boolean;
  upgradeHref: string;
}) {
  const t = useTranslations("app.dashboard.codes.keep");
  const locale = useLocale();
  const router = useRouter();
  const headingId = useId();
  const [selected, setSelected] = useState<Set<string>>(
    () =>
      new Set(
        codes
          .filter((code) => (affected ? !code.frozen : code.chosen))
          .map((code) => code.id),
      ),
  );
  const [pending, startTransition] = useTransition();
  const [notice, setNotice] = useState<
    { kind: "saved" } | { kind: "error"; message: string } | null
  >(null);
  const full = selected.size >= limit;

  const toggle = (id: string, checked: boolean) => {
    setNotice(null);
    setSelected((current) => {
      const next = new Set(current);
      if (checked) {
        if (next.size >= limit) return current;
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  };

  const save = () => {
    startTransition(async () => {
      const result = await saveKeptCodes({ ids: [...selected] }, locale);
      if (result.success) {
        setNotice({ kind: "saved" });
        router.refresh();
      } else {
        setNotice({ kind: "error", message: result.error.message });
      }
    });
  };

  return (
    <form
      aria-labelledby={headingId}
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!(readOnly || pending)) save();
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium" id={headingId}>
          {t("chosenOfLimit", { chosen: selected.size, limit })}
        </p>
        {readOnly && (
          <p className="text-muted-foreground text-sm">{t("viewOnly")}</p>
        )}
      </div>

      <ul className="divide-y rounded-xl border">
        {codes.map((code) => {
          const checked = selected.has(code.id);
          const disabled = readOnly || pending || (!checked && full);
          return (
            <li className="flex items-center gap-3 px-4 py-3" key={code.id}>
              <Checkbox
                aria-label={code.title || displayUrl(code.destinationUrl)}
                checked={checked}
                disabled={disabled}
                id={`keep-${code.id}`}
                onCheckedChange={(value) => toggle(code.id, value === true)}
              />
              <label
                className="min-w-0 flex-1 cursor-pointer"
                htmlFor={`keep-${code.id}`}
              >
                <span className="block truncate text-sm font-medium">
                  {code.title || displayUrl(code.destinationUrl)}
                </span>
                <span className="text-muted-foreground block truncate text-xs">
                  {code.shortSlug} · {displayUrl(code.destinationUrl)}
                </span>
              </label>
              <span className="text-muted-foreground shrink-0 text-xs tabular-nums">
                {t("scans", {
                  count: code.scanCount,
                  formatted: formatNumber(code.scanCount),
                })}
              </span>
              {code.frozen && (
                <span className="text-muted-foreground shrink-0 rounded-md border px-1.5 py-0.5 text-xs">
                  {t("frozen")}
                </span>
              )}
            </li>
          );
        })}
      </ul>

      {notice?.kind === "error" && (
        <p className="text-destructive text-sm" role="alert">
          {notice.message}
        </p>
      )}
      {notice?.kind === "saved" && (
        <p className="text-muted-foreground text-sm" role="status">
          {t("saved")}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {!readOnly && (
          <Button disabled={pending} type="submit">
            {pending ? t("saving") : t("save")}
          </Button>
        )}
        <Button asChild variant="outline">
          <Link href={upgradeHref}>{t("upgrade")}</Link>
        </Button>
      </div>
    </form>
  );
}
