import { generateAuthenticationOptions } from "@simplewebauthn/server";
import type { BetterAuthPlugin } from "better-auth";
import {
  APIError,
  createAuthEndpoint,
  createAuthMiddleware,
} from "better-auth/api";
import { generateRandomString } from "better-auth/crypto";
import * as z from "zod";
import { PASSKEY_SIGN_IN_PATH } from "./passkey";
import {
  lookupEmail,
  PASSKEY_FOR_EMAIL_PATH,
  PASSKEY_NOT_FOR_THIS_ACCOUNT,
  type PasskeyForEmail,
} from "./passkey-for-email-rules";
import type { PasskeyRelyingParty } from "./passkey-rp";

// A passkey after the email (./passkey-for-email-rules.ts). The sign-in
// panel sends the address typed in; when its account has passkeys that work
// here, this answers WebAuthn request options for those passkeys only, user
// verification required. The answer goes to the passkey plugin's own
// sign-in endpoint (PASSKEY_SIGN_IN_PATH), so everything a passkey sign-in
// already does still happens there: user verification checked before any
// session, no second step after it, "Require single sign-on", sign-in
// alerts and the "Last used" method.
//
// What it gives away: whether an address has an account with a passkey.
// No account, an account without a passkey and a deployment where passkeys
// don't work all get the same answer after the same two lookups; the
// endpoint is limited per IP like asking for an email code (server.ts).

/** The passkey plugin's challenge cookie (its `advanced` default) and lifetime. */
const WEBAUTHN_CHALLENGE_COOKIE = "better-auth-passkey";
const CHALLENGE_SECONDS = 5 * 60;

const NONE: PasskeyForEmail = { passkey: false };

interface PasskeyRow {
  credentialID: string;
  transports?: string | null;
}

/** The challenge record, in the passkey plugin's shape plus whose it is. */
interface ChallengeRecord {
  type: "authentication";
  expectedChallenge: string;
  userData: { id: string };
  /** Only this account's passkeys may answer it (checked before sign-in). */
  forUser: string;
}

export function passkeyForEmail(relyingParty: PasskeyRelyingParty | null) {
  return {
    id: "qrdx-passkey-for-email",
    endpoints: {
      passkeyForEmail: createAuthEndpoint(
        PASSKEY_FOR_EMAIL_PATH,
        {
          method: "POST",
          body: z.object({ email: z.string().max(1024) }),
        },
        async (ctx) => {
          const email = lookupEmail(ctx.body.email);
          if (!(email && relyingParty)) return ctx.json(NONE);
          const found =
            await ctx.context.internalAdapter.findUserByEmail(email);
          const userId = found?.user.id ?? null;
          // Asked even without an account, so both answers take the same
          // two lookups.
          const passkeys = await ctx.context.adapter.findMany<PasskeyRow>({
            model: "passkey",
            where: [{ field: "userId", value: userId ?? "" }],
          });
          if (!userId || passkeys.length === 0) return ctx.json(NONE);

          const options = await generateAuthenticationOptions({
            rpID: relyingParty.rpID,
            userVerification: "required",
            allowCredentials: passkeys.map((passkey) => ({
              id: passkey.credentialID,
              transports: passkey.transports?.split(",") as never,
            })),
          });
          // The plugin's own record and signed cookie, so its sign-in
          // endpoint finds the challenge.
          const token = generateRandomString(32);
          const cookie = ctx.context.createAuthCookie(
            WEBAUTHN_CHALLENGE_COOKIE
          );
          await ctx.setSignedCookie(cookie.name, token, ctx.context.secret, {
            ...cookie.attributes,
            maxAge: CHALLENGE_SECONDS,
          });
          const record: ChallengeRecord = {
            type: "authentication",
            expectedChallenge: options.challenge,
            userData: { id: userId },
            forUser: userId,
          };
          await ctx.context.internalAdapter.createVerificationValue({
            identifier: token,
            value: JSON.stringify(record),
            expiresAt: new Date(Date.now() + CHALLENGE_SECONDS * 1000),
          });
          return ctx.json({
            passkey: true,
            options: options as unknown as Record<string, unknown>,
          } satisfies PasskeyForEmail);
        }
      ),
    },
    hooks: {
      before: [
        {
          // A challenge made for one address takes only that account's
          // passkeys. The plugin's own challenges (no `forUser`) are left
          // to it.
          matcher: (ctx) => ctx.path === PASSKEY_SIGN_IN_PATH,
          handler: createAuthMiddleware(async (ctx) => {
            const cookie = ctx.context.createAuthCookie(
              WEBAUTHN_CHALLENGE_COOKIE
            );
            const token = await ctx.getSignedCookie(
              cookie.name,
              ctx.context.secret
            );
            if (!token) return;
            const stored =
              await ctx.context.internalAdapter.findVerificationValue(token);
            let forUser: unknown = null;
            try {
              forUser = stored
                ? (JSON.parse(stored.value) as Partial<ChallengeRecord>).forUser
                : null;
            } catch {
              forUser = null;
            }
            if (typeof forUser !== "string") return;
            const credentialId = (
              ctx.body as { response?: { id?: unknown } } | undefined
            )?.response?.id;
            // A malformed answer fails in the plugin.
            if (typeof credentialId !== "string") return;
            const own = await ctx.context.adapter.findOne<PasskeyRow>({
              model: "passkey",
              where: [
                { field: "credentialID", value: credentialId },
                { field: "userId", value: forUser },
              ],
            });
            if (!own) {
              throw new APIError("UNAUTHORIZED", {
                ...PASSKEY_NOT_FOR_THIS_ACCOUNT,
              });
            }
          }),
        },
      ],
    },
  } satisfies BetterAuthPlugin;
}
