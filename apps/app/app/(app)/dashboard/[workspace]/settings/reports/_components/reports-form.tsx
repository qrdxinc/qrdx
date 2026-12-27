"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { Input } from "@repo/design-system/components/ui/input";
import { Label } from "@repo/design-system/components/ui/label";
import { Switch } from "@repo/design-system/components/ui/switch";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { toast } from "sonner";
import type {
  ReportMemberOption,
  ScheduledReportView,
} from "@/lib/reports/store";
import { deleteReportAction, saveReportAction } from "../actions";

interface ReportsFormProps {
  canManage: boolean;
  reports: ScheduledReportView[];
  members: ReportMemberOption[];
  copy: Record<string, string>;
}

export function ReportsForm({
  canManage,
  reports,
  members,
  copy,
}: ReportsFormProps) {
  const router = useRouter();
  const id = useId();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [frequency, setFrequency] = useState<"weekly" | "monthly">("weekly");
  const [pdf, setPdf] = useState(true);
  const [csv, setCsv] = useState(true);
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [emails, setEmails] = useState("");
  const [pending, setPending] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setFrequency("weekly");
    setPdf(true);
    setCsv(true);
    setMemberIds([]);
    setEmails("");
  };

  const startEdit = (report: ScheduledReportView) => {
    setEditingId(report.id);
    setFrequency(report.frequency);
    setPdf(report.formats.includes("pdf"));
    setCsv(report.formats.includes("csv"));
    setMemberIds(report.memberIds);
    setEmails(report.emails.join(", "));
  };

  const save = async (existing?: ScheduledReportView) => {
    setPending(true);
    try {
      const result = await saveReportAction(
        existing
          ? { ...existing, paused: !existing.paused }
          : {
              id: editingId ?? undefined,
              frequency,
              formats: [...(pdf ? ["pdf"] : []), ...(csv ? ["csv"] : [])],
              memberIds,
              emails: emails
                .split(",")
                .map((item) => item.trim())
                .filter(Boolean),
            },
      );
      if (result.ok) {
        toast.success(copy.saved);
        resetForm();
        router.refresh();
      } else {
        toast.error(result.error);
      }
    } finally {
      setPending(false);
    }
  };

  const remove = async (reportId: string) => {
    setPending(true);
    try {
      const result = await deleteReportAction(reportId);
      if (result.ok) {
        toast.success(copy.deleted);
        if (editingId === reportId) resetForm();
        router.refresh();
      } else {
        toast.error(result.error);
      }
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="space-y-6">
      {reports.length === 0 ? (
        <p className="text-muted-foreground text-sm">{copy.empty}</p>
      ) : (
        <ul className="space-y-3">
          {reports.map((report) => (
            <li
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4"
              key={report.id}
            >
              <div>
                <p className="font-medium">
                  {report.frequency === "monthly" ? copy.monthly : copy.weekly}
                  {report.paused ? ` · ${copy.paused}` : ""}
                </p>
                <p className="text-muted-foreground text-sm">
                  {report.formats.join(", ")} ·{" "}
                  {report.memberIds.length + report.emails.length}{" "}
                  {copy.recipients}
                </p>
              </div>
              {canManage && (
                <div className="flex gap-2">
                  <Button
                    disabled={pending}
                    onClick={() => startEdit(report)}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    {copy.edit}
                  </Button>
                  <Button
                    disabled={pending}
                    onClick={() => save(report)}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    {report.paused ? copy.resume : copy.pause}
                  </Button>
                  <Button
                    disabled={pending}
                    onClick={() => remove(report.id)}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    {copy.delete}
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {canManage && (
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <div className="space-y-2">
            <Label htmlFor={`${id}-frequency`}>{copy.frequency}</Label>
            <select
              className="h-9 w-full rounded-md border bg-background px-3 text-sm"
              id={`${id}-frequency`}
              onChange={(event) =>
                setFrequency(event.target.value as "weekly" | "monthly")
              }
              value={frequency}
            >
              <option value="weekly">{copy.weekly}</option>
              <option value="monthly">{copy.monthly}</option>
            </select>
          </div>
          <div className="flex gap-6">
            <div className="flex items-center gap-2">
              <Switch checked={pdf} id={`${id}-pdf`} onCheckedChange={setPdf} />
              <Label htmlFor={`${id}-pdf`}>PDF</Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={csv} id={`${id}-csv`} onCheckedChange={setCsv} />
              <Label htmlFor={`${id}-csv`}>CSV</Label>
            </div>
          </div>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">{copy.members}</legend>
            {members.map((person) => (
              <label
                className="flex items-center gap-2 text-sm"
                key={person.id}
              >
                <input
                  checked={memberIds.includes(person.id)}
                  onChange={(event) =>
                    setMemberIds((current) =>
                      event.target.checked
                        ? [...current, person.id]
                        : current.filter((item) => item !== person.id),
                    )
                  }
                  type="checkbox"
                />
                {person.name} ({person.email})
              </label>
            ))}
          </fieldset>
          <div className="space-y-2">
            <Label htmlFor={`${id}-emails`}>{copy.externalEmails}</Label>
            <Input
              id={`${id}-emails`}
              onChange={(event) => setEmails(event.target.value)}
              placeholder="client@example.com"
              value={emails}
            />
          </div>
          <div className="flex gap-2">
            <Button disabled={pending} type="submit">
              {editingId ? copy.save : copy.create}
            </Button>
            {editingId && (
              <Button
                disabled={pending}
                onClick={() => resetForm()}
                type="button"
                variant="outline"
              >
                {copy.cancel}
              </Button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
