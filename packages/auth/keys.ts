import { onValidationError } from "@repo/next-config/env-errors";
import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";
import { REVIEW_SIGN_IN_CODE_PATTERN } from "./sign-in-code-rules";

export const keys = () =>
  createEnv({
    server: {
      // Signs sessions and cookies (Better Auth reads it itself)
      BETTER_AUTH_SECRET: z.string().min(1),
      // Public URL for OAuth callbacks and passkeys; defaults to the app URL
      BETTER_AUTH_URL: z.url().optional(),
      // Social sign-in: each provider is enabled when both its values are set
      // (Google's are also used by the Google Drive and Sheets integrations)
      GITHUB_CLIENT_ID: z.string().min(1).optional(),
      GITHUB_CLIENT_SECRET: z.string().min(1).optional(),
      GOOGLE_CLIENT_ID: z.string().min(1).optional(),
      GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
      // Comma-separated bootstrap admins for the /admin panel
      ADMIN_EMAILS: z.string().optional(),
      ADMIN_USER_IDS: z.string().optional(),
      // Licence key for the ee/ features (workspace SSO, the audit log, the
      // client portal, white-label, conversion tracking), as QRdx issues it:
      // signed and expiring, checked offline (./ee/license.ts)
      QRDX_EE_LICENSE: z.string().min(1).optional(),
      // A reviewer account for app-store reviews (./review-sign-in.ts): this
      // one address signs in with this fixed 6-digit code instead of an
      // emailed one. On only when both are set.
      REVIEW_SIGN_IN_EMAIL: z.string().min(1).optional(),
      REVIEW_SIGN_IN_CODE: z
        .string()
        .regex(REVIEW_SIGN_IN_CODE_PATTERN, "must be exactly 6 digits")
        .optional(),
    },
    client: {},
    runtimeEnv: {
      BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
      BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
      GITHUB_CLIENT_ID: process.env.GITHUB_CLIENT_ID,
      GITHUB_CLIENT_SECRET: process.env.GITHUB_CLIENT_SECRET,
      GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
      GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
      ADMIN_EMAILS: process.env.ADMIN_EMAILS,
      ADMIN_USER_IDS: process.env.ADMIN_USER_IDS,
      QRDX_EE_LICENSE: process.env.QRDX_EE_LICENSE,
      REVIEW_SIGN_IN_EMAIL: process.env.REVIEW_SIGN_IN_EMAIL,
      REVIEW_SIGN_IN_CODE: process.env.REVIEW_SIGN_IN_CODE,
    },
    emptyStringAsUndefined: true,
    onValidationError,
  });
