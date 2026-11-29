"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { Checkbox } from "@repo/design-system/components/ui/checkbox";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { saveKeptCodes } from "@/actions/kept-codes";
import type { KeepableCode } from "@/lib/freeze/server";
import { displayUrl, formatDate, formatNumber } from "./format";

export interface KeepPaging {
  page: number;
  pageCount: number;
  total: number;
  previousHref: string | null;
  nextHref: string | null;
}

/**
 * One page of the codes the limit applies to, with their scans, a checkbox
 * each, and Save: the page's checked codes are kept, its unchecked ones
 * dropped; other pages keep their place. Starts from what is kept now, so
 * saving without a change keeps things as they are. The kept set never
 * grows past `limit`: the counter spans every page, so a code can only be
 * kept once another is dropped, never by displacing one unseen.
 */
export function KeepCodesForm({
  codes,
  limit,
  keptTotal,
  paging,
  readOnly,
  upgradeHref,
}: {
  codes: KeepableCode[];
  limit: number;
  /** Kept codes across every page */
  keptTotal: number;
  paging: KeepPaging;
  readOnly: boolean;
  upgradeHref: string;
}) {
  const t = useTranslations("app.dashboard.codes.keep");
  const locale = useLocale();
  const router = useRouter();
  const headingId = useId();
  const keptHere = codes.filter((code) => !code.frozen).length;
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(codes.filter((code) => !code.frozen).map((code) => code.id)),
  );
  const [pending, startTransition] = useTransition();
  const [notice, setNotice] = useState<
    { kind: "saved" } | { kind: "error"; message: string } | null
  >(null);
  // Kept in all once this page is saved as it stands.
  const chosen = keptTotal - keptHere + selected.size;
  const full = chosen >= limit;
  // Every slot is taken by codes on other pages: drop one there first.
  const dropElsewhere = full && keptHere === 0;

  const toggle = (id: string, checked: boolean) => {
    setNotice(null);
    setSelected((current) => {
      const next = new Set(current);
      if (checked) {
        if (chosen >= limit) return current;
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  };

  const save = () => {
    startTransition(async () => {
      const result = await saveKeptCodes(
        {
          keep: [...selected],
          drop: codes
            .filter((code) => !selected.has(code.id))
            .map((code) => code.id),
        },
        locale,
      );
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
          {t("chosenOfLimit", { chosen, limit })}
        </p>
        {readOnly && (
          <p className="text-muted-foreground text-sm">{t("viewOnly")}</p>
        )}
        {!readOnly && dropElsewhere && (
          <p className="text-muted-foreground text-sm">{t("dropFirst")}</p>
        )}
      </div>

      <ul className="divide-y rounded-xl border">
        {codes.map((code) => {
          const checked = selected.has(code.id);
          // A code in its cooldown can't be kept again yet (lib/freeze).
          const cooling = code.canKeepAgainAt !== null && !checked;
          const disabled = readOnly || pending || cooling || (!checked && full);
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
              {code.canKeepAgainAt !== null && !checked ? (
                <span className="text-muted-foreground shrink-0 text-xs">
                  {t("keepAgainOn", { date: formatDate(code.canKeepAgainAt) })}
                </span>
              ) : (
                code.frozen && (
                  <span className="text-muted-foreground shrink-0 rounded-md border px-1.5 py-0.5 text-xs">
                    {t("frozen")}
                  </span>
                )
              )}
            </li>
          );
        })}
      </ul>

      {paging.pageCount > 1 && (
        <nav
          aria-label={t("pages")}
          className="text-muted-foreground flex items-center justify-between gap-2 text-sm"
        >
          <span>
            {t("pageOf", {
              page: paging.page,
              pageCount: paging.pageCount,
              total: formatNumber(paging.total),
            })}
          </span>
          <span className="flex gap-2">
            {paging.previousHref && (
              <Link className="underline" href={paging.previousHref}>
                {t("previous")}
              </Link>
            )}
            {paging.nextHref && (
              <Link className="underline" href={paging.nextHref}>
                {t("next")}
              </Link>
            )}
          </span>
        </nav>
      )}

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
