"use server";

import { revalidatePath } from "next/cache";
import { requireDashboardScope } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { HttpError } from "@/lib/error-response";
import { deleteReport, saveReport } from "@/lib/reports/store";

export type ReportActionResult = { ok: true } | { ok: false; error: string };

function fail(error: unknown): ReportActionResult {
  if (error instanceof HttpError) return { ok: false, error: error.message };
  return { ok: false, error: "Couldn't save the report. Try again." };
}

export async function saveReportAction(
  input: unknown,
): Promise<ReportActionResult> {
  try {
    const scope = await requireDashboardScope();
    const body = (input ?? {}) as Record<string, unknown>;
    await saveReport(scope, {
      id: typeof body.id === "string" ? body.id : undefined,
      frequency: String(body.frequency ?? ""),
      formats: body.formats,
      memberIds: body.memberIds,
      emails: body.emails,
      paused: body.paused === true,
    });
    revalidatePath("/dashboard", "layout");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function deleteReportAction(
  id: string,
): Promise<ReportActionResult> {
  try {
    const scope = await requireDashboardScope();
    await deleteReport(scope, id);
    revalidatePath("/dashboard", "layout");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}
