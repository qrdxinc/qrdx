// What comes after the email on the sign-in panel
// (app/(app)/(auth)/components/after-email.ts): SSO, the account's passkey
// or an email code; "Last used"; what a failed passkey sign-in says.
import { PASSKEY_NOT_FOR_THIS_ACCOUNT } from "@repo/auth/passkey-for-email-rules";
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import {
  emailStepLastUsed,
  passkeySignInMessage as passkeySignInMessageIn,
  stepAfterEmail,
} from "@/app/(app)/(auth)/components/after-email";
import { PROMPT_REFUSED_MS } from "@/app/(app)/(auth)/components/second-step";
import en from "@/messages/en.json";

// In English, from the catalog.
const tErrors = createTranslator({
  locale: "en",
  messages: en,
  namespace: "auth.passkeySignIn.errors",
});
const tStep = createTranslator({
  locale: "en",
  messages: en,
  namespace: "auth.secondStep",
});
const ERRORS = en.auth.passkeySignIn.errors;
const STEP = en.auth.secondStep.passkey;

type Failure = Parameters<typeof passkeySignInMessageIn>[0];
const message = (failure: Failure, automatic = false) =>
  passkeySignInMessageIn(failure, { automatic }, tErrors, tStep);
const server = (code?: string, status = 400): Failure => ({
  ok: false,
  kind: "server",
  code,
  status,
  promptMs: 0,
});

describe("stepAfterEmail", () => {
  it("asks for the account's passkey instead of emailing a code", () => {
    expect(
      stepAfterEmail({ sso: false, passkey: true, emailCodes: true }),
    ).toBe("passkey");
  });

  it("emails a code to an account without a passkey (and to an address without an account)", () => {
    expect(
      stepAfterEmail({ sso: false, passkey: false, emailCodes: true }),
    ).toBe("code");
  });

  it("offers the company's SSO first, even when the account has a passkey", () => {
    expect(stepAfterEmail({ sso: true, passkey: true, emailCodes: true })).toBe(
      "sso",
    );
    expect(
      stepAfterEmail({ sso: true, passkey: false, emailCodes: true }),
    ).toBe("sso");
  });

  it("asks for a passkey where codes can't be sent, and says when there's neither", () => {
    expect(
      stepAfterEmail({ sso: false, passkey: true, emailCodes: false }),
    ).toBe("passkey");
    expect(
      stepAfterEmail({ sso: false, passkey: false, emailCodes: false }),
    ).toBe("none");
  });
});

describe("emailStepLastUsed", () => {
  it("marks the email step for an email code and for a passkey, which starts there now", () => {
    expect(emailStepLastUsed("email-otp")).toBe(true);
    expect(emailStepLastUsed("passkey")).toBe(true);
    expect(emailStepLastUsed("google")).toBe(false);
    expect(emailStepLastUsed("sso")).toBe(false);
    expect(emailStepLastUsed(null)).toBe(false);
  });
});

describe("passkeySignInMessage", () => {
  it("stays quiet when the prompt was replaced, or refused to open on its own", () => {
    expect(message({ ok: false, kind: "aborted", promptMs: 0 })).toBeNull();
    // Safari wants a click: the prompt fails at once; the button is there.
    expect(
      message(
        { ok: false, kind: "prompt", promptMs: PROMPT_REFUSED_MS - 1 },
        true,
      ),
    ).toBeNull();
  });

  it("says the prompt was closed when it was up, or opened by a click", () => {
    expect(
      message({ ok: false, kind: "prompt", promptMs: PROMPT_REFUSED_MS }, true),
    ).toBe(STEP.closed);
    expect(message({ ok: false, kind: "prompt", promptMs: 10 })).toBe(
      STEP.closed,
    );
  });

  it("says why the server refused it", () => {
    expect(message(server("PASSKEY_USER_VERIFICATION_REQUIRED", 401))).toBe(
      ERRORS.userVerification,
    );
    expect(message(server("PASSKEY_NOT_FOUND", 401))).toBe(ERRORS.notFound);
    expect(message(server("PASSKEY_STEP_UNAVAILABLE"))).toBe(ERRORS.notFound);
    expect(message(server("CHALLENGE_NOT_FOUND"))).toBe(STEP.expiredRequest);
    expect(message(server("BANNED_USER", 403))).toBe(ERRORS.banned);
    expect(message(server("sso_required", 403))).toBe(ERRORS.ssoRequired);
    expect(message(server(PASSKEY_NOT_FOR_THIS_ACCOUNT.code, 401))).toBe(
      ERRORS.failed,
    );
    expect(message(server("AUTHENTICATION_FAILED"))).toBe(ERRORS.failed);
    expect(message(server(undefined, 429))).toBe(ERRORS.rateLimited);
  });

  it("blames the connection when nothing came back", () => {
    expect(message(server(undefined, 500))).toBe(ERRORS.connection);
    expect(message({ ok: false, kind: "browser", promptMs: 5 })).toBe(
      ERRORS.failed,
    );
  });
});
