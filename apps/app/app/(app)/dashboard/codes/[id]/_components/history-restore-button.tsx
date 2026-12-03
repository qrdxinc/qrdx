"use client";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@repo/design-system/components/ui/alert-dialog";
import { Button } from "@repo/design-system/components/ui/button";
import { ArrowRotateLeft as History } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { restoreQrCodeVersion } from "@/actions/bulk-codes";
import { useOrganizeAction } from "@/app/(app)/dashboard/codes/_components/use-organize-action";
import {
  VERSION_FIELD_KEYS,
  VERSION_FIELDS,
} from "@/app/(app)/dashboard/codes/_lib/version-diff";

/**
 * A setting's name in the person's language, from the English label the
 * server lists (restores, skipped); a label it doesn't know stays as is.
 */
function useFieldName() {
  const fields = useTranslations("app.dashboard.codes.historyPanel.fields");
  return (label: string) => {
    const field = VERSION_FIELD_KEYS.find(
      (key) => VERSION_FIELDS[key].label === label,
    );
    return field ? fields(field) : label;
  };
}

export function HistoryRestoreButton({
  codeId,
  versionId,
  when,
  undoes,
}: {
  codeId: string;
  versionId: string;
  /** Formatted time of the version */
  when: string;
  /** Labels of the settings the restore changes back */
  undoes: string[];
}) {
  const t = useTranslations("app.dashboard.codes.historyRestoreButton");
  const fieldName = useFieldName();
  const [open, setOpen] = useState(false);
  const { run, isPending } = useOrganizeAction();

  const restore = async () => {
    const result = await run(
      () => restoreQrCodeVersion({ codeId, versionId }),
      {
        success: ({ restored }) =>
          restored.length > 0 ? t("versionRestored") : t("nothingToRestore"),
        description: ({ restored, skipped }) =>
          [
            restored.length > 0 &&
              t("restoredList", {
                list: restored
                  .map((change) => fieldName(change.label))
                  .join(", "),
              }),
            skipped.length > 0 &&
              t("keptAsIs", { list: skipped.map(fieldName).join(", ") }),
          ]
            .filter(Boolean)
            .join(" ") || null,
      },
    );
    if (result) setOpen(false);
  };

  return (
    <>
      <Button
        disabled={isPending}
        onClick={() => setOpen(true)}
        size="sm"
        variant="outline"
      >
        <History />
        {t("restore")}
      </Button>
      <AlertDialog onOpenChange={setOpen} open={open}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("restoreTheVersionFromWhen", { when })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {undoes.length > 0 && (
                <>
                  {t("thisChangesBackValue", {
                    value: undoes.map(fieldName).join(", "),
                  })}{" "}
                </>
              )}
              {t("laterEditsToTheseSettings")}
              {undoes.includes(VERSION_FIELDS.domainId.label) &&
                t("theShortLinkChangesWith")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>
              {t("cancel")}
            </AlertDialogCancel>
            <Button disabled={isPending} onClick={restore}>
              {isPending ? t("restoring") : t("restoreVersion")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
