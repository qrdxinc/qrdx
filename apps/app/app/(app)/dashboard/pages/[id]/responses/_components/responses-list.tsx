"use client";

import { toast } from "@repo/design-system";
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
import { Checkbox } from "@repo/design-system/components/ui/checkbox";
import { cn } from "@repo/design-system/lib/utils";
import { Trash as Trash2 } from "iconsax-reactjs";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useId, useMemo, useRef, useState, useTransition } from "react";
import { deleteFormResponses } from "@/actions/form-responses";
import {
  LIST_ROW_FOCUS,
  useListSelection,
} from "@/app/(app)/dashboard/_components/list-selection";
import { SelectionBar } from "@/app/(app)/dashboard/_components/selection-bar";
import {
  BULK_KEYS,
  type BulkAction,
  keyLabel,
} from "@/app/(app)/dashboard/_lib/list-keys";
import { useUserSettings } from "@/lib/hooks/use-user-settings";
import { dateTimeFormat } from "@/lib/i18n/intl-locale";
import {
  type FormAnswer,
  formatAnswerValue,
} from "@/lib/landing/blocks/form-fields";

export interface ResponseItem {
  id: string;
  /** ISO timestamp */
  createdAt: string;
  codeSlug: string | null;
  formTitle: string | null;
  answers: FormAnswer[];
}

// Fixed locale and UTC so server and client render the same text.
const TIME_FORMAT_OPTIONS: Intl.DateTimeFormatOptions = {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "UTC",
  timeZoneName: "short",
};

function AnswerValue({ answer }: { answer: FormAnswer }) {
  const text = formatAnswerValue(answer);
  if (answer.type === "email") {
    return (
      <a className="underline-offset-4 hover:underline" href={`mailto:${text}`}>
        {text}
      </a>
    );
  }
  if (answer.type === "phone") {
    return (
      <a
        className="underline-offset-4 hover:underline"
        href={`tel:${text.replace(/[^0-9+]/g, "")}`}
      >
        {text}
      </a>
    );
  }
  return <span className="break-words whitespace-pre-wrap">{text}</span>;
}

export function ResponsesList({
  pageId,
  items,
  canDelete,
}: {
  pageId: string;
  items: ResponseItem[];
  canDelete: boolean;
}) {
  const locale = useLocale();
  const t = useTranslations("app.dashboard.pages.responses.responsesList");
  const router = useRouter();
  const { settings } = useUserSettings();
  const keyboardShortcuts = settings?.keyboardShortcuts ?? true;
  const [pendingDelete, setPendingDelete] = useState<string[] | null>(null);
  const [isPending, startTransition] = useTransition();
  const selectAllId = useId();
  const listRef = useRef<HTMLDivElement>(null);

  // Selected with the checkboxes or the keys the other lists use
  // (list-selection.tsx); only people who may delete get checkboxes.
  const rows = useMemo(() => items.map((item) => item.id), [items]);
  const order = useMemo(() => (canDelete ? rows : []), [canDelete, rows]);
  const keyActions = useRef<Partial<Record<BulkAction, () => void>>>({});
  const selection = useListSelection({
    order,
    rows,
    listRef,
    keyboardShortcuts,
    actionsRef: keyActions,
  });
  const { count, selectedIds, clear } = selection;
  const deleteHint = keyLabel(BULK_KEYS.trash);
  // Delete opens the confirmation, like the button; nothing while it runs.
  keyActions.current =
    canDelete && !isPending
      ? { trash: () => setPendingDelete(selectedIds) }
      : {};

  const allSelected = order.length > 0 && count === order.length;

  const confirmDelete = () => {
    const ids = pendingDelete;
    if (!ids) return;
    startTransition(async () => {
      const result = await deleteFormResponses({ pageId, ids });
      if (!result.success) {
        toast.error(result.error.message);
        return;
      }
      toast.success(
        result.data.deleted === 1
          ? t("responseDeleted")
          : t("deletedResponsesDeleted", { deleted: result.data.deleted }),
      );
      selection.setMany(ids, false);
      setPendingDelete(null);
      router.refresh();
    });
  };

  return (
    <div ref={listRef}>
      {canDelete && (
        <div className="qd-resp-all">
          <Checkbox
            checked={allSelected}
            id={selectAllId}
            onCheckedChange={(checked) =>
              selection.setMany(order, checked === true)
            }
          />
          <label htmlFor={selectAllId}>{t("selectAllOnThisPage")}</label>
        </div>
      )}

      {/* Ruled rows in one hairline box: when and where from on the left, the answers on the right. */}
      <ul className="qd-rows">
        {items.map((item) => (
          <li
            className={cn(LIST_ROW_FOCUS, "qd-resp")}
            data-delete={canDelete || undefined}
            data-selected={selection.isSelected(item.id) || undefined}
            key={item.id}
            {...selection.rowProps(item.id)}
          >
            {canDelete && (
              <Checkbox
                aria-label={t("selectResponse")}
                className="qd-resp-c"
                {...selection.checkboxProps(item.id)}
              />
            )}
            <div className="qd-resp-m">
              <time dateTime={item.createdAt}>
                {dateTimeFormat(locale, TIME_FORMAT_OPTIONS).format(
                  new Date(item.createdAt),
                )}
              </time>
              {item.formTitle && (
                <span className="qa-status" data-tone="blue">
                  {item.formTitle}
                </span>
              )}
              {item.codeSlug && (
                <span className="qd-mono text-xs">
                  {t("viaCodeslug", { codeSlug: item.codeSlug })}
                </span>
              )}
            </div>
            <div className="qd-resp-a">
              {item.answers.length > 0 ? (
                <dl>
                  {item.answers.map((answer) => (
                    <div key={answer.id}>
                      <dt>{answer.label}</dt>
                      <dd>
                        <AnswerValue answer={answer} />
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="text-muted-foreground text-sm">
                  {t("noAnswers")}
                </p>
              )}
            </div>
            {canDelete && (
              <Button
                aria-label={t("deleteResponse")}
                className="qd-resp-d size-8"
                onClick={() => setPendingDelete([item.id])}
                size="icon"
                variant="ghost"
              >
                <Trash2 />
              </Button>
            )}
          </li>
        ))}
      </ul>

      <SelectionBar
        actions={[
          {
            id: "trash",
            label: t("delete"),
            icon: <Trash2 />,
            kbd: deleteHint,
            destructive: true,
            onSelect: () => setPendingDelete(selectedIds),
          },
        ]}
        clearLabel={t("clearSelection")}
        count={count}
        countLabel={t("countSelected", { count })}
        disabled={isPending}
        label={t("bulkActions")}
        noun={["response", "responses"]}
        onClear={clear}
        shortcuts={
          keyboardShortcuts
            ? [{ label: t("delete"), keys: [deleteHint] }]
            : undefined
        }
      />

      <AlertDialog
        onOpenChange={(open) => !open && !isPending && setPendingDelete(null)}
        open={pendingDelete !== null}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingDelete?.length === 1
                ? t("deleteThisResponse")
                : t("deleteValueResponses", {
                    value: pendingDelete?.length ?? 0,
                  })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("deletedResponsesCantBeRecovered")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>
              {t("cancel")}
            </AlertDialogCancel>
            <Button
              disabled={isPending}
              onClick={confirmDelete}
              variant="destructive"
            >
              {isPending ? t("deleting") : t("delete")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
