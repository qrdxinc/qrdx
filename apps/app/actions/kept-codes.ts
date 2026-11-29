"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { codeIdSchema } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { codeActionText } from "@/lib/code-actions/messages-server";
import { HttpError } from "@/lib/error-response";
import { chooseKeptCodes, type FreezeStatus } from "@/lib/freeze/server";
import { assertCan } from "@/lib/permissions-server";
import { getActiveScope } from "@/lib/scope";
import { logError } from "@/lib/shared";
import { UnauthorizedError, ValidationError } from "@/types/errors";

// "Choose which codes to keep" (lib/freeze): the owner's pick of the
// active codes that stay editable and measured while the workspace is on
// Free over its limit, saved a page at a time (`keep` and `drop` are the
// page's codes; the rest keep their choice). Roles that may change codes
// (content.write) may change it; the server checks.

export type KeptCodesResult =
  | { success: true; data: FreezeStatus }
  | { success: false; error: { code: string; message: string } };

const schema = z.object({
  keep: z.array(codeIdSchema).max(500),
  drop: z.array(codeIdSchema).max(500),
});

export async function saveKeptCodes(
  input: z.input<typeof schema>,
  pageLocale?: string,
): Promise<KeptCodesResult> {
  let userId: string | undefined;
  try {
    const scope = await getActiveScope();
    userId = scope.userId;
    assertCan(scope, "content.write");
    const parsed = schema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Invalid input" },
      };
    }
    const data = await chooseKeptCodes(scope, parsed.data);
    revalidatePath("/dashboard", "layout");
    return { success: true, data };
  } catch (error) {
    const text = (await codeActionText({ pageLocale, userId })).qrCodes;
    if (error instanceof UnauthorizedError) {
      return {
        success: false,
        error: { code: "UNAUTHORIZED", message: text.signIn },
      };
    }
    if (error instanceof ValidationError) {
      return {
        success: false,
        error: { code: "VALIDATION_ERROR", message: error.message },
      };
    }
    if (error instanceof HttpError) {
      return {
        success: false,
        error: { code: error.code, message: error.message },
      };
    }
    logError(error as Error, { action: "saveKeptCodes" });
    return {
      success: false,
      error: { code: "UNKNOWN_ERROR", message: text.failed },
    };
  }
}
