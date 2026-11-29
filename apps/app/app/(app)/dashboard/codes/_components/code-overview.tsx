"use client";

import { SUPPORT_EMAIL } from "@repo/config";
import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import {
  ArrowSwapHorizontal,
  ExportSquare as ExternalLink,
  ColorSwatch as Palette,
  Edit2 as Pencil,
  Printer,
} from "iconsax-reactjs";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import type { QrCodeView } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { openCodeBuilder } from "@/components/code-builder/store";
import { CopyButton } from "@/components/copy-button";
import { useCan, useWorkspaceHref } from "@/components/workspace-provider";
import { ChangeTypeDialog } from "../[id]/_components/change-type-dialog";
import { CodeActionsMenu } from "./code-actions-menu";
import { CodeDownloadButtons, CodeQr } from "./code-qr";
import { displayUrl } from "./format";
import { StatusBadge } from "./status-badge";
import { useOpenInPlayground } from "./use-open-in-playground";

/** The help page behind "How it works" (apps/docs). */
const HOW_IT_WORKS_HREF = "/docs/help/account-and-billing/never-hostage";

const STATUS_NOTES = {
  archived:
    'Archived: scans show a "no longer active" page. Restore it from the menu to redirect again.',
  disabled:
    "Disabled by QRdx: this code was turned off by moderation and does not redirect. Contact support if you think this is a mistake.",
} as const;

/** Title, status and actions of the code page, above its tabs. */
export function CodeHeader({ code }: { code: QrCodeView }) {
  const t = useTranslations("app.dashboard.codes.codeOverview");
  const tNotice = useTranslations("app.dashboard.codes.frozenNotice");
  const inWorkspace = useWorkspaceHref();
  // Viewers and billing members read only (lib/permissions.ts).
  const canWrite = useCan("content.write");
  // Owners and billing members run the plan.
  const canUpgrade = useCan("billing.manage");
  // Frozen over a Free limit (lib/freeze): the server refuses every edit,
  // so the edit buttons give way to the note below and its two ways out.
  const frozen = code.status === "active" && code.frozen === true;
  const canEdit = canWrite && !frozen;
  // Website link ⇄ hosted page, same short link (code-kind.ts).
  const [changingType, setChangingType] = useState(false);

  return (
    <div className="space-y-3">
      {/* The edit buttons go under the title on phones; a lone menu button
          (nothing to edit) stays on the title's line. */}
      <div
        className={cn(
          "flex gap-3",
          canEdit
            ? "flex-col sm:flex-row sm:items-start sm:justify-between"
            : "items-start justify-between",
        )}
      >
        <div className="min-w-0 space-y-1">
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="truncate text-xl font-bold md:text-2xl">
              {code.title || displayUrl(code.destinationUrl)}
            </h1>
            <StatusBadge
              ended={code.ended}
              frozen={code.frozen}
              held={code.heldForReview}
              paused={code.paused}
              status={code.status}
            />
          </div>
          <p className="text-muted-foreground truncate text-sm">
            {displayUrl(code.shortLink)}
          </p>
        </div>
        <div className="flex shrink-0 gap-1">
          {canEdit && (
            <Button
              onClick={() => openCodeBuilder({ mode: "edit", code })}
              size="sm"
            >
              <Pencil />
              {t("editLink")}
            </Button>
          )}
          {canEdit && (
            <Button
              onClick={() => setChangingType(true)}
              size="sm"
              variant="outline"
            >
              <ArrowSwapHorizontal />
              {t("changeType")}
            </Button>
          )}
          <CodeActionsMenu
            afterDelete={inWorkspace("/codes")}
            code={code}
            showAnalyticsLink={false}
          />
        </div>
      </div>
      {frozen && (
        <div className="bg-muted space-y-3 rounded-md p-3 text-sm">
          <p>
            {t("frozenNote")} {!canUpgrade && <>{tNotice("askUpgrade")} </>}
            {!canWrite && <>{tNotice("askChoose")} </>}
            <Link
              className="text-foreground underline underline-offset-4"
              href={HOW_IT_WORKS_HREF}
            >
              {t("howItWorks")}
            </Link>
          </p>
          {(canUpgrade || canWrite) && (
            <div className="flex flex-wrap gap-2">
              {canUpgrade && (
                <Button asChild size="sm" variant="outline">
                  <Link href={inWorkspace("/settings/usage")}>
                    {t("frozenUpgrade")}
                  </Link>
                </Button>
              )}
              {canWrite && (
                <Button asChild size="sm" variant="outline">
                  <Link href={inWorkspace("/codes/keep")}>
                    {t("frozenChoose")}
                  </Link>
                </Button>
              )}
            </div>
          )}
        </div>
      )}
      {code.status !== "active" && (
        <p className="bg-muted rounded-md p-3 text-sm">
          {code.status === "disabled" && code.heldForReview
            ? t("heldNote", { email: SUPPORT_EMAIL })
            : STATUS_NOTES[code.status]}
        </p>
      )}
      {canWrite && (
        <ChangeTypeDialog
          code={code}
          onOpenChange={setChangingType}
          open={changingType}
        />
      )}
    </div>
  );
}

/**
 * The Overview tab: short link and destination, the QR code with downloads,
 * and `children` (the scans and options sections) under the details. No
 * boxes: the code's own preview is the one thing with an edge.
 */
export function CodeOverview({
  code,
  children,
}: {
  code: QrCodeView;
  children?: ReactNode;
}) {
  const t = useTranslations("app.dashboard.codes.codeOverview");
  const openInPlayground = useOpenInPlayground();
  // Editing the design saves it back to the code: not for read-only roles.
  const canWrite = useCan("content.write");

  return (
    // Phones: details, QR code, then the rest. Wide screens: the QR code
    // sits in its own column beside everything else.
    <div className="grid gap-6 lg:grid-cols-[1fr_280px] lg:grid-rows-[auto_1fr]">
      <dl className="min-w-0 space-y-4 border-b pb-6 lg:col-start-1">
        <div className="space-y-1">
          <dt className="text-muted-foreground text-xs font-medium uppercase">
            {t("shortLinkEncodedInThe")}
          </dt>
          <dd className="flex items-center gap-1">
            <code className="bg-muted min-w-0 truncate rounded-md px-2 py-1 text-sm">
              {code.shortLink}
            </code>
            <CopyButton
              className="size-8"
              successMessage={{ title: t("shortLinkCopied") }}
              textToCopy={code.shortLink}
            />
          </dd>
        </div>
        <div className="space-y-1">
          <dt className="text-muted-foreground text-xs font-medium uppercase">
            {t("opens")}
          </dt>
          <dd>
            <a
              className="flex max-w-full items-start gap-1 text-sm hover:underline"
              href={code.destinationUrl}
              rel="noopener noreferrer nofollow"
              target="_blank"
              title={code.destinationUrl}
            >
              {/* A long address (a data link can run to five lines) shows
                  its first two; the whole of it is the link and its title. */}
              <span className="line-clamp-2 min-w-0 break-all">
                {code.destinationUrl}
              </span>
              <ExternalLink className="text-muted-foreground mt-0.5 size-3.5 shrink-0" />
            </a>
          </dd>
        </div>
      </dl>

      <div className="h-fit space-y-3 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        {/* The code's preview keeps its edge: the white quiet zone needs one on a dark page. */}
        <CodeQr
          className="bg-muted/40 rounded-lg border p-3"
          style={code.style}
          value={code.shortLink}
        />
        <CodeDownloadButtons code={code} />
        {canWrite && (
          <>
            <Button
              className="w-full"
              onClick={() => openInPlayground(code, { print: true })}
              size="sm"
              variant="outline"
            >
              <Printer />
              {t("printReadyFile")}
            </Button>
            {!(code.status === "active" && code.frozen) && (
              <Button
                className="w-full"
                onClick={() => openInPlayground(code)}
                size="sm"
                variant="ghost"
              >
                <Palette />
                {t("editDesignInPlayground")}
              </Button>
            )}
          </>
        )}
      </div>

      {children && (
        <div className="min-w-0 space-y-8 lg:col-start-1">{children}</div>
      )}
    </div>
  );
}
