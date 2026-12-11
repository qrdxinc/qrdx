// A passkey after the email, end to end in headless Chrome against a running
// dev server and its local database (CDP; Chrome's virtual authenticator):
//
//   first     /sign-in has no passkey button before an email, and the email
//             field doesn't offer passkeys (no webauthn autofill)
//   no key    a new address: Continue → the email code (no account yet)
//   add       Settings → Add passkey (the fresh sign-in confirms it's you)
//   passkey   email → Continue → its prompt opens on its own → signed in;
//             "Last used" on the email step afterwards
//   another   "Try another way" → an email code to the address; back to the
//             passkey from the list
//   refused   a prompt that can't open on its own shows the button, no error
//   two-step  two-step verification on (an authenticator app): the passkey
//             still signs in on its own (both steps); "Try another way" →
//             the code → the second step is still asked
//   others    an account without a passkey and an address without an account
//             both get the code, with the same answer from the lookup
//   dialog    the playground's sign-in dialog: email → passkey → closes
//
//   E2E_BASE_URL=http://localhost:3055 E2E_DEV_LOG=/path/to/dev.log \
//   E2E_SHOTS=/path/to/shots bun x tsx e2e/passkey-after-email.e2e.ts
//
// Codes are only printed by `next dev`, so this runs against a local dev
// server only; it skips (exit 0) without a server, its log or Chrome. Each
// run signs up new @qrdx.test addresses.
/** biome-ignore-all lint/performance/useDomNodeTextContent: checks must only match text a person can see */
import { createHmac } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { findChrome, launch, serverIsUp, sleep } from "./cdp.mjs";

const BASE_URL = (process.env.E2E_BASE_URL ?? "http://localhost:3000").replace(
  /\/$/,
  "",
);
const DEV_LOG = process.env.E2E_DEV_LOG ?? "";
const SHOTS = process.env.E2E_SHOTS ?? "";
const RUN = Date.now().toString(36);
const PASSKEY_EMAIL = `e2e-pk-${RUN}@qrdx.test`;
const TWO_STEP_EMAIL = `e2e-pk-2fa-${RUN}@qrdx.test`;
const PLAIN_EMAIL = `e2e-pk-plain-${RUN}@qrdx.test`;
const NOBODY_EMAIL = `e2e-pk-nobody-${RUN}@qrdx.test`;

type Page = Awaited<ReturnType<typeof launch>>;

let failures = 0;
function check(name: string, ok: boolean, detail = "") {
  if (!ok) failures++;
  console.log(
    `${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`,
  );
}

// ─── The dev server's log: sign-in and confirmation codes ──────────────────

const logSize = () => statSync(DEV_LOG).size;
const escapeRegExp = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

async function waitForLogLine(
  pattern: RegExp,
  since: number,
  timeout = 20_000,
) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    const text = readFileSync(DEV_LOG).subarray(since).toString("utf8");
    const match = text.match(pattern);
    if (match) return match;
    await sleep(250);
  }
  throw new Error(`No log line matching ${pattern}`);
}

// ─── TOTP (RFC 6238), to act as the authenticator app ───────────────────────

function base32Decode(input: string): Buffer {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const char of input.replace(/=+$/, "").toUpperCase()) {
    value = (value << 5) | alphabet.indexOf(char);
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function totp(secret: string, at = Date.now()): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 1000 / 30)));
  const hash = createHmac("sha1", base32Decode(secret))
    .update(counter)
    .digest();
  const offset = hash[hash.length - 1] & 15;
  const binary = hash.readUInt32BE(offset) & 0x7fffffff;
  return String(binary % 1_000_000).padStart(6, "0");
}

// ─── Page helpers ───────────────────────────────────────────────────────────

async function shot(page: Page, name: string) {
  if (!SHOTS) return;
  const { data } = (await page.cdp.send("Page.captureScreenshot", {
    format: "png",
  })) as { data: string };
  const { writeFileSync, mkdirSync } = await import("node:fs");
  mkdirSync(SHOTS, { recursive: true });
  writeFileSync(join(SHOTS, `${name}.png`), Buffer.from(data, "base64"));
}

/**
 * Waits for `text` as a person sees it, in any case: innerText applies CSS,
 * so a clean-look button reads "ADD PASSKEY".
 */
async function waitForText(page: Page, text: string, timeout = 20_000) {
  await page.waitFor(
    (t: string) =>
      document.body.innerText.toLowerCase().includes(t.toLowerCase()),
    { args: [text] as never[], timeout },
  );
}

async function clickButton(page: Page, name: string) {
  await page.waitFor(
    (n: string) => {
      const el = (window.__e2e.byRole("button", n, { exact: true }) ??
        window.__e2e.byRole("button", n)) as HTMLButtonElement | null;
      if (!el || el.disabled) return false;
      window.__e2e.click(el);
      return true;
    },
    { args: [name] as never[] },
  );
}

async function clickInDialog(page: Page, name: string) {
  await page.waitFor(
    (n: string) => {
      const dialog = document.querySelector(
        '[role="dialog"], [role="alertdialog"]',
      );
      const button = [...(dialog?.querySelectorAll("button") ?? [])].find(
        (b) => b.textContent?.trim() === n && !b.disabled,
      );
      if (!button) return false;
      window.__e2e.click(button);
      return true;
    },
    { args: [name] as never[] },
  );
}

async function fill(page: Page, label: string, value: string) {
  await page.waitFor(
    (l: string, v: string) => {
      const el = window.__e2e.byLabel(l);
      if (!el) return false;
      el.focus();
      window.__e2e.setValue(el, v);
      return true;
    },
    { args: [label, value] as never[] },
  );
}

const heading = (page: Page) =>
  page.evaluate(
    () =>
      document.querySelector('[role="dialog"] h2, main h1, h1')?.textContent ??
      "",
  ) as Promise<string>;

async function session(
  page: Page,
): Promise<{ user?: { email: string } } | null> {
  return page.evaluate(async () => {
    const response = await fetch("/api/auth/get-session", {
      credentials: "include",
    });
    return response.ok ? response.json() : null;
  });
}

async function landedOn(page: Page, path: string, timeout = 20_000) {
  await page.waitFor((p: string) => location.pathname.startsWith(p), {
    args: [path] as never[],
    timeout,
  });
}

async function leaveSignedIn(page: Page) {
  await page.goto("about:blank");
  await page.cdp.send("Network.clearBrowserCookies");
}

async function signOutKeepingCookies(page: Page) {
  await page.evaluate(async () => {
    await fetch("/api/auth/sign-out", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: "{}",
    });
  });
}

async function rejectCookies(page: Page) {
  await page.evaluate(() => {
    const button = window.__e2e.byRole("button", "Reject all", { exact: true });
    if (button) window.__e2e.click(button);
  });
}

/** /sign-in?next=… → the address → Continue. */
async function emailStep(page: Page, email: string, next = "/dashboard") {
  await page.goto(`${BASE_URL}/sign-in?next=${encodeURIComponent(next)}`);
  await page.waitFor(() => Boolean(window.__e2e.byLabel("Email address")));
  await rejectCookies(page);
  await fill(page, "Email address", email);
  const since = logSize();
  await clickButton(page, "Continue");
  return since;
}

/** The code step after `emailStep`: reads the code from the log, enters it. */
async function enterCode(page: Page, email: string, since: number) {
  const [, code] = await waitForLogLine(
    new RegExp(`sign-in code for ${escapeRegExp(email)}: (\\d{6})`),
    since,
  );
  await waitForText(page, "Check your email");
  await fill(page, "Sign-in code", code);
}

async function addAuthenticator(
  page: Page,
  { userVerified = true }: { userVerified?: boolean } = {},
): Promise<string> {
  const { authenticatorId } = (await page.cdp.send(
    "WebAuthn.addVirtualAuthenticator",
    {
      options: {
        protocol: "ctap2",
        transport: "internal",
        hasResidentKey: true,
        hasUserVerification: true,
        isUserVerified: userVerified,
        automaticPresenceSimulation: true,
      },
    },
  )) as { authenticatorId: string };
  return authenticatorId;
}

/** The same passkeys on a new authenticator (one internal one at a time). */
async function swapAuthenticator(
  page: Page,
  current: string,
  options: { userVerified?: boolean },
) {
  const { credentials } = (await page.cdp.send("WebAuthn.getCredentials", {
    authenticatorId: current,
  })) as { credentials: unknown[] };
  await page.cdp.send("WebAuthn.removeVirtualAuthenticator", {
    authenticatorId: current,
  });
  const next = await addAuthenticator(page, options);
  for (const credential of credentials) {
    await page.cdp.send("WebAuthn.addCredential", {
      authenticatorId: next,
      credential,
    });
  }
  return next;
}

/** The authenticator waits for a touch that never comes (presence off). */
async function holdPrompt(page: Page, authenticatorId: string, held: boolean) {
  await page.cdp.send("WebAuthn.setAutomaticPresenceSimulation", {
    authenticatorId,
    enabled: !held,
  });
}

/** Signs up `email` with an email code; lands on the dashboard. */
async function signUp(page: Page, email: string) {
  await leaveSignedIn(page);
  const since = await emailStep(page, email);
  await enterCode(page, email, since);
  await landedOn(page, "/dashboard");
}

/** "Confirm it's you" with an emailed code, when it's asked. */
async function confirmIfAsked(page: Page, email: string) {
  await sleep(800);
  const asked = await page.evaluate(() =>
    Boolean(window.__e2e.byRole("dialog", "Confirm it's you")),
  );
  if (!asked) return;
  const since = logSize();
  await clickInDialog(page, "Send code");
  const [, code] = await waitForLogLine(
    new RegExp(`confirmation code for ${escapeRegExp(email)}: (\\d{6})`),
    since,
  );
  await page.waitFor(
    (v: string) => {
      const input = window.__e2e
        .byRole("dialog", "Confirm it's you")
        ?.querySelector("[data-input-otp]") as HTMLInputElement | null;
      if (!input) return false;
      input.focus();
      window.__e2e.setValue(input, v);
      return true;
    },
    { args: [code] as never[] },
  );
  await page.waitFor(() => !window.__e2e.byRole("dialog", "Confirm it's you"));
}

/** Settings → Add passkey; waits until the authenticator holds `count`. */
async function addPasskey(
  page: Page,
  email: string,
  authenticatorId: string,
  count: number,
) {
  await page.goto(`${BASE_URL}/settings/account#two-factor`);
  await waitForText(page, "Add passkey");
  await clickButton(page, "Add passkey");
  await confirmIfAsked(page, email);
  await page.waitFor(() =>
    Boolean(window.__e2e.byRole("dialog", "Add a passkey")),
  );
  await clickInDialog(page, "Continue");
  await page.waitFor(() => !window.__e2e.byRole("dialog", "Add a passkey"));
  for (let i = 0; i < 40; i++) {
    const { credentials } = (await page.cdp.send("WebAuthn.getCredentials", {
      authenticatorId,
    })) as { credentials: unknown[] };
    if (credentials.length >= count) return;
    await sleep(250);
  }
  throw new Error(`The authenticator never held ${count} passkeys`);
}

/** Settings → two-step verification on with an authenticator app. */
async function turnOnAuthenticator(page: Page, email: string) {
  await page.goto(`${BASE_URL}/settings/account#two-factor`);
  await waitForText(page, "Two-step verification");
  await clickButton(page, "Turn on");
  await confirmIfAsked(page, email);
  await page.waitFor(() => {
    const radio = document.querySelector(
      '[role="dialog"] [role="radio"][value="app"]',
    ) as HTMLElement | null;
    if (!radio) return false;
    window.__e2e.click(radio);
    return radio.getAttribute("aria-checked") === "true";
  });
  await clickInDialog(page, "Continue");
  // While the key is made the step draws a hidden sample with a sample key
  // ([skullet-loading]); read the real one.
  const secret = (
    (await page.waitFor(
      () =>
        [...document.querySelectorAll('[role="dialog"] code')]
          .find(
            (el) =>
              !el.closest("[skullet-loading]") && window.__e2e.visible(el),
          )
          ?.textContent?.trim() || "",
    )) as string
  ).replace(/\s+/g, "");
  await fill(page, "Code from your authenticator app", totp(secret));
  await waitForText(page, "Save your backup codes");
  await page.evaluate(() => {
    const box = window.__e2e.byLabel("I've saved my backup codes");
    if (box) window.__e2e.click(box);
  });
  await clickInDialog(page, "Done");
  await waitForText(page, "10 of 10 left");
  return secret;
}

/** The lookup's answer for `email`, from the page (as the panel asks). */
const lookup = (page: Page, email: string) =>
  page.evaluate(async (address: string) => {
    const response = await fetch("/api/auth/sign-in/passkey-options", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: address }),
    });
    return { status: response.status, body: await response.text() };
  }, email) as Promise<{ status: number; body: string }>;

// ─── The run ────────────────────────────────────────────────────────────────

async function main() {
  if (!(DEV_LOG && existsSync(DEV_LOG))) {
    console.log("SKIP: set E2E_DEV_LOG to the dev server's log file");
    return;
  }
  if (!(await serverIsUp(BASE_URL))) {
    console.log(`SKIP: no server at ${BASE_URL}`);
    return;
  }
  if (!findChrome()) {
    console.log("SKIP: Chrome not found");
    return;
  }
  const page = await launch({ width: 1440, height: 900 });
  await page.cdp.send("WebAuthn.enable", { enableUI: false });
  let authenticatorId = await addAuthenticator(page);
  try {
    // ── first ──
    await page.goto(`${BASE_URL}/sign-in`);
    await page.waitFor(() => Boolean(window.__e2e.byLabel("Email address")));
    await rejectCookies(page);
    const first = (await page.evaluate(() => ({
      labels: [...document.querySelectorAll("main button")].map((b) =>
        (b.textContent ?? "").trim(),
      ),
      autocomplete:
        document
          .querySelector('input[type="email"]')
          ?.getAttribute("autocomplete") ?? null,
    }))) as { labels: string[]; autocomplete: string | null };
    check(
      "first: no passkey button before an email; the email step says Continue",
      !first.labels.some((l) => /passkey/i.test(l)) &&
        first.labels.includes("Continue"),
      first.labels.join(" | "),
    );
    check(
      "first: the email field doesn't offer passkeys",
      first.autocomplete === "email",
      String(first.autocomplete),
    );
    await shot(page, "01-first-screen");

    // ── no key, then add ──
    await signUp(page, PASSKEY_EMAIL);
    check(
      "no key: a new address gets the code and makes the account",
      (await session(page))?.user?.email === PASSKEY_EMAIL,
    );
    await addPasskey(page, PASSKEY_EMAIL, authenticatorId, 1);
    const { credentials } = (await page.cdp.send("WebAuthn.getCredentials", {
      authenticatorId,
    })) as { credentials: unknown[] };
    check("add: the passkey is on the authenticator", credentials.length === 1);

    // ── passkey ──
    await leaveSignedIn(page);
    await holdPrompt(page, authenticatorId, true);
    await emailStep(page, PASSKEY_EMAIL, "/settings/account");
    await waitForText(page, "Waiting for your passkey");
    const waiting = (await page.evaluate(
      () => document.querySelector("main")?.innerText ?? "",
    )) as string;
    check(
      "passkey: after the email its prompt opens on its own",
      (await heading(page)) === "Use your passkey" &&
        waiting.includes(PASSKEY_EMAIL) &&
        waiting.includes("Try another way") &&
        (await session(page)) === null,
      `${await heading(page)} | ${waiting.replace(/\s+/g, " ").slice(0, 160)}`,
    );
    await shot(page, "02-passkey-waiting");
    await holdPrompt(page, authenticatorId, false);

    // Without holding: the prompt answers by itself.
    await leaveSignedIn(page);
    await emailStep(page, PASSKEY_EMAIL, "/settings/account");
    await landedOn(page, "/settings/account");
    check(
      "passkey: email → Continue → signed in and on to next, no click and no code",
      (await session(page))?.user?.email === PASSKEY_EMAIL,
    );
    await signOutKeepingCookies(page);
    await page.goto(`${BASE_URL}/sign-in`);
    await page.waitFor(() => Boolean(window.__e2e.byLabel("Email address")));
    const lastUsed = (await page.evaluate(() => {
      const button = window.__e2e.byRole("button", "Continue", { exact: true });
      return Boolean(button?.parentElement?.textContent?.includes("Last used"));
    })) as boolean;
    check("passkey: 'Last used' sits on the email step", lastUsed);
    await shot(page, "03-last-used");

    // ── another ──
    await leaveSignedIn(page);
    await holdPrompt(page, authenticatorId, true);
    let since = await emailStep(page, PASSKEY_EMAIL, "/settings/account");
    await waitForText(page, "Waiting for your passkey");
    await clickButton(page, "Try another way");
    await waitForText(page, "Choose how to sign in");
    // Buttons are in capitals by CSS; their words aren't.
    const others = (await page.evaluate(() =>
      [...document.querySelectorAll("main button")].map((b) =>
        (b.textContent ?? "").trim(),
      ),
    )) as string[];
    check(
      "another: an email code, back to the passkey, a different email",
      others.includes("Email me a code") &&
        others.includes("Continue with passkey") &&
        others.includes("Use a different email"),
      others.join(" | "),
    );
    await shot(page, "04-try-another-way");
    since = logSize();
    await clickButton(page, "Email me a code");
    // Adding a passkey turned two-step verification on, so the code is
    // followed by the second step; its passkey prompt answers on its own.
    await holdPrompt(page, authenticatorId, false);
    await enterCode(page, PASSKEY_EMAIL, since);
    await landedOn(page, "/settings/account");
    check(
      "another: the email code, then the second step, signs in instead",
      (await session(page))?.user?.email === PASSKEY_EMAIL,
    );
    await holdPrompt(page, authenticatorId, true);
    await leaveSignedIn(page);
    await emailStep(page, PASSKEY_EMAIL, "/settings/account");
    await waitForText(page, "Waiting for your passkey");
    await clickButton(page, "Try another way");
    await waitForText(page, "Choose how to sign in");
    await holdPrompt(page, authenticatorId, false);
    // Leaving the passkey closed its prompt; the list opens a new one.
    await clickButton(page, "Continue with passkey");
    await landedOn(page, "/settings/account");
    check(
      "another: back to the passkey from the list signs in",
      (await session(page))?.user?.email === PASSKEY_EMAIL,
    );

    // ── refused ── (a prompt that fails at once, as when the browser wants a click)
    await leaveSignedIn(page);
    authenticatorId = await swapAuthenticator(page, authenticatorId, {
      userVerified: false,
    });
    await emailStep(page, PASSKEY_EMAIL, "/settings/account");
    await page.waitFor(() => {
      const b = window.__e2e.byRole(
        "button",
        "Continue with passkey",
      ) as HTMLButtonElement | null;
      return Boolean(b && !b.disabled);
    });
    await sleep(500);
    const quiet = (await page.evaluate(
      () => document.querySelector("main")?.innerText ?? "",
    )) as string;
    check(
      "refused: a prompt that can't open on its own leaves the button, no error",
      quiet.includes(
        "Use Touch ID, Face ID, Windows Hello or a security key",
      ) && (await session(page)) === null,
      quiet.replace(/\s+/g, " ").slice(0, 160),
    );
    await shot(page, "05-passkey-button");
    await clickButton(page, "Continue with passkey");
    await waitForText(page, "The passkey prompt was closed or timed out");
    await shot(page, "06-passkey-closed");
    authenticatorId = await swapAuthenticator(page, authenticatorId, {
      userVerified: true,
    });

    // ── two-step ──
    await signUp(page, TWO_STEP_EMAIL);
    const secret = await turnOnAuthenticator(page, TWO_STEP_EMAIL);
    await addPasskey(page, TWO_STEP_EMAIL, authenticatorId, 2);
    await leaveSignedIn(page);
    await emailStep(page, TWO_STEP_EMAIL, "/settings/account");
    await landedOn(page, "/settings/account");
    check(
      "two-step: the passkey after the email counts as both steps",
      (await session(page))?.user?.email === TWO_STEP_EMAIL,
    );
    await leaveSignedIn(page);
    await holdPrompt(page, authenticatorId, true);
    since = await emailStep(page, TWO_STEP_EMAIL, "/settings/account");
    await waitForText(page, "Waiting for your passkey");
    await clickButton(page, "Try another way");
    since = logSize();
    await clickButton(page, "Email me a code");
    await enterCode(page, TWO_STEP_EMAIL, since);
    await page.waitFor(() =>
      Boolean(
        window.__e2e.byLabel("Authenticator code") ||
          window.__e2e.byRole("button", "Continue with passkey"),
      ),
    );
    check(
      "two-step: after a code the second step is still asked",
      (await session(page)) === null,
      await heading(page),
    );
    await shot(page, "07-two-step-after-code");
    await holdPrompt(page, authenticatorId, false);
    await clickButton(page, "Use an authenticator code");
    await fill(page, "Authenticator code", totp(secret));
    await landedOn(page, "/settings/account");
    check(
      "two-step: an authenticator code finishes the second step",
      (await session(page))?.user?.email === TWO_STEP_EMAIL,
    );

    // ── others ──
    await signUp(page, PLAIN_EMAIL);
    await leaveSignedIn(page);
    await page.goto(`${BASE_URL}/sign-in`);
    const plainAnswer = await lookup(page, PLAIN_EMAIL);
    const nobodyAnswer = await lookup(page, NOBODY_EMAIL);
    check(
      "others: no passkey and no account get the same answer",
      plainAnswer.status === 200 &&
        plainAnswer.body === nobodyAnswer.body &&
        plainAnswer.body === '{"passkey":false}',
      `${plainAnswer.body} | ${nobodyAnswer.body}`,
    );
    for (const email of [PLAIN_EMAIL, NOBODY_EMAIL]) {
      await leaveSignedIn(page);
      since = await emailStep(page, email, "/dashboard");
      await waitForText(page, "Check your email");
      check(
        `others: ${email === PLAIN_EMAIL ? "an account without a passkey" : "an address without an account"} gets the code`,
        (await heading(page)) === "Check your email",
        await heading(page),
      );
      await enterCode(page, email, since);
      await landedOn(page, "/dashboard");
    }

    // ── dialog ──
    await leaveSignedIn(page);
    await page.goto(`${BASE_URL}/playground`);
    await page.waitFor(() =>
      Boolean(window.__e2e.byRole("button", "Sign in", { exact: true })),
    );
    await rejectCookies(page);
    await clickButton(page, "Sign in");
    await page.waitFor(() =>
      Boolean(document.querySelector('[role="dialog"] input[type="email"]')),
    );
    await holdPrompt(page, authenticatorId, true);
    await fill(page, "Email address", PASSKEY_EMAIL);
    await clickInDialog(page, "Continue");
    await waitForText(page, "Waiting for your passkey");
    check(
      "dialog: the playground's dialog asks for the passkey after the email",
      (await page.evaluate(
        () => document.querySelector('[role="dialog"] h2')?.textContent ?? "",
      )) === "Use your passkey",
    );
    await shot(page, "08-dialog-passkey");
    await clickInDialog(page, "Try another way");
    await waitForText(page, "Choose how to sign in");
    await shot(page, "09-dialog-other-ways");
    await holdPrompt(page, authenticatorId, false);
    await clickInDialog(page, "Continue with passkey");
    await page.waitFor(() => !document.querySelector('[role="dialog"]'), {
      timeout: 20_000,
    });
    check(
      "dialog: signs in and closes",
      (await session(page))?.user?.email === PASSKEY_EMAIL,
    );

    const errors = page.consoleErrors.filter(
      (e: string) => !/favicon|ResizeObserver/.test(e),
    );
    check(
      "no console errors",
      errors.length === 0,
      errors.slice(0, 3).join(" || "),
    );
  } catch (error) {
    failures++;
    console.log(`FAIL  the run stopped: ${(error as Error).message}`);
    await shot(page, "99-stopped").catch(() => undefined);
  } finally {
    await page.cdp.send("WebAuthn.disable").catch(() => undefined);
    page.close();
  }
  console.log(failures ? `${failures} failed` : "all passed");
  process.exitCode = failures ? 1 : 0;
}

void main();
