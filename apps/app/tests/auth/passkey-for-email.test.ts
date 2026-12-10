// A passkey after the email (packages/auth/passkey-for-email.ts), end to
// end inside Better Auth: a real betterAuth instance (memory adapter, no
// database or network) with the passkey plugin, QRdx's passkey options and
// the two-step challenge as packages/auth/server.ts has them, driven through
// auth.handler like a browser. Passkeys are signed by a software
// authenticator (P-256), so the plugin's real /passkey/verify-authentication
// checks every answer.
import {
  createHash,
  generateKeyPairSync,
  type KeyObject,
  randomBytes,
  sign,
} from "node:crypto";
import { realpathSync } from "node:fs";
import path from "node:path";
import {
  PASSKEY_FOR_EMAIL_PATH,
  PASSKEY_NOT_FOR_THIS_ACCOUNT,
} from "@repo/auth/passkey-for-email-rules";
import { beforeAll, describe, expect, it } from "vitest";

const betterAuthDir = realpathSync(
  path.resolve(
    import.meta.dirname,
    "../../../../packages/auth/node_modules/better-auth",
  ),
);
const passkeyDir = realpathSync(
  path.resolve(
    import.meta.dirname,
    "../../../../packages/auth/node_modules/@better-auth/passkey",
  ),
);

const ORIGIN = "http://localhost:3000";
const SECRET = "test-secret-at-least-32-characters-long";
const RELYING_PARTY = { rpID: "localhost", origin: ORIGIN };
const WITH_PASSKEY = "maya@harborlane.example";
const OTHER_WITH_PASSKEY = "theo@harborlane.example";
const WITHOUT_PASSKEY = "sam@harborlane.example";
const TWO_STEP_WITH_PASSKEY = "ines@harborlane.example";

interface Reply {
  status: number;
  json: Record<string, unknown> | null;
  setCookies: string[];
}

/** A cookie jar over auth.handler. */
class Browser {
  cookies = new Map<string, string>();

  constructor(
    private readonly handler: (request: Request) => Promise<Response>,
  ) {}

  async request(
    method: "GET" | "POST",
    pathAndQuery: string,
    body?: unknown,
  ): Promise<Reply> {
    const headers = new Headers({
      origin: ORIGIN,
      cookie: [...this.cookies].map(([n, v]) => `${n}=${v}`).join("; "),
    });
    if (body !== undefined) headers.set("content-type", "application/json");
    const response = await this.handler(
      new Request(`${ORIGIN}/api/auth${pathAndQuery}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        redirect: "manual",
      }),
    );
    const setCookies = response.headers.getSetCookie();
    for (const line of setCookies) {
      const [pair, ...attributes] = line.split(";");
      const [name, ...rest] = pair.split("=");
      if (attributes.some((a) => /^\s*max-age=0\s*$/i.test(a))) {
        this.cookies.delete(name.trim());
      } else {
        this.cookies.set(name.trim(), rest.join("="));
      }
    }
    const text = await response.text();
    let json: Record<string, unknown> | null = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { status: response.status, json, setCookies };
  }

  post(pathAndQuery: string, body: unknown = {}) {
    return this.request("POST", pathAndQuery, body);
  }

  get(pathAndQuery: string) {
    return this.request("GET", pathAndQuery);
  }

  async session() {
    const reply = await this.get("/get-session");
    return reply.json as { user: { email: string } } | null;
  }
}

/** A platform passkey, as a software authenticator. */
class Authenticator {
  readonly credentialId = randomBytes(16).toString("base64url");
  private readonly privateKey: KeyObject;
  readonly cose: Buffer;
  private signCount = 0;

  constructor() {
    const pair = generateKeyPairSync("ec", { namedCurve: "P-256" });
    this.privateKey = pair.privateKey;
    const jwk = pair.publicKey.export({ format: "jwk" });
    // COSE_Key {1: 2 (EC2), 3: -7 (ES256), -1: 1 (P-256), -2: x, -3: y}
    this.cose = Buffer.concat([
      Buffer.from([0xa5, 0x01, 0x02, 0x03, 0x26, 0x20, 0x01, 0x21, 0x58, 0x20]),
      Buffer.from(String(jwk.x), "base64url"),
      Buffer.from([0x22, 0x58, 0x20]),
      Buffer.from(String(jwk.y), "base64url"),
    ]);
  }

  /** The assertion for `challenge`, as the browser sends it. */
  answer(challenge: string, { userVerified = true } = {}) {
    const clientDataJSON = Buffer.from(
      JSON.stringify({
        type: "webauthn.get",
        challenge,
        origin: ORIGIN,
        crossOrigin: false,
      }),
    );
    const flags = 0x01 | (userVerified ? 0x04 : 0);
    const counter = Buffer.alloc(4);
    counter.writeUInt32BE(++this.signCount);
    const authenticatorData = Buffer.concat([
      createHash("sha256").update("localhost").digest(),
      Buffer.from([flags]),
      counter,
    ]);
    const signature = sign(
      "sha256",
      Buffer.concat([
        authenticatorData,
        createHash("sha256").update(clientDataJSON).digest(),
      ]),
      this.privateKey,
    );
    return {
      response: {
        id: this.credentialId,
        rawId: this.credentialId,
        type: "public-key",
        clientExtensionResults: {},
        response: {
          clientDataJSON: clientDataJSON.toString("base64url"),
          authenticatorData: authenticatorData.toString("base64url"),
          signature: signature.toString("base64url"),
        },
      },
    };
  }
}

const sentCodes = new Map<string, string>();
let auth: any;
let noPasskeysAuth: any;
let db: Record<string, Record<string, unknown>[]>;
const keys = new Map<string, Authenticator>();

function emptyDb(): Record<string, Record<string, unknown>[]> {
  return {
    user: [],
    session: [],
    account: [],
    verification: [],
    twoFactor: [],
    passkey: [],
  };
}

async function makeAuth(
  database: Record<string, Record<string, unknown>[]>,
  relyingParty: typeof RELYING_PARTY | null,
) {
  const { betterAuth } = await import(`${betterAuthDir}/dist/index.mjs`);
  const { twoFactor, emailOTP } = await import(
    `${betterAuthDir}/dist/plugins/index.mjs`
  );
  const { memoryAdapter } = await import(
    `${betterAuthDir}/dist/adapters/memory-adapter/index.mjs`
  );
  const { passkey } = await import(`${passkeyDir}/dist/index.mjs`);
  const { passkeyOptions, passkeyPolicy } = await import("@repo/auth/passkey");
  const { passkeyForEmail } = await import("@repo/auth/passkey-for-email");
  const { signInChallenge } = await import("@repo/auth/sign-in-challenge");
  const twoFactorPlugin = twoFactor({
    issuer: "QRdx",
    allowPasswordless: true,
  });
  return betterAuth({
    baseURL: ORIGIN,
    secret: SECRET,
    database: memoryAdapter(database),
    rateLimit: { enabled: false },
    plugins: [
      emailOTP({
        otpLength: 6,
        sendVerificationOTP: async ({
          email,
          otp,
        }: {
          email: string;
          otp: string;
        }) => {
          sentCodes.set(email, otp);
        },
      }),
      twoFactorPlugin,
      signInChallenge(twoFactorPlugin, { relyingParty }),
      passkey(passkeyOptions(relyingParty)),
      passkeyPolicy(),
      passkeyForEmail(relyingParty),
    ],
  });
}

/** An account made the way QRdx makes one: an email code. */
async function signUp(email: string) {
  const browser = new Browser(auth.handler);
  await browser.post("/email-otp/send-verification-otp", {
    email,
    type: "sign-in",
  });
  await browser.post("/sign-in/email-otp", {
    email,
    otp: sentCodes.get(email),
  });
  return db.user.find((user) => user.email === email) as { id: string };
}

function addPasskey(email: string) {
  const user = db.user.find((u) => u.email === email);
  const key = new Authenticator();
  db.passkey.push({
    id: `pk-${db.passkey.length + 1}`,
    name: "Test key",
    publicKey: key.cose.toString("base64"),
    userId: user?.id,
    credentialID: key.credentialId,
    counter: 0,
    deviceType: "multiDevice",
    backedUp: true,
    transports: "internal,hybrid",
    createdAt: new Date(),
  });
  keys.set(email, key);
  return key;
}

beforeAll(async () => {
  db = emptyDb();
  auth = await makeAuth(db, RELYING_PARTY);
  noPasskeysAuth = await makeAuth(db, null);
  await signUp(WITH_PASSKEY);
  await signUp(OTHER_WITH_PASSKEY);
  await signUp(WITHOUT_PASSKEY);
  await signUp(TWO_STEP_WITH_PASSKEY);
  addPasskey(WITH_PASSKEY);
  addPasskey(OTHER_WITH_PASSKEY);
  addPasskey(TWO_STEP_WITH_PASSKEY);
  // Two-step verification on, as Settings turns it on with a passkey.
  const twoStep = db.user.find((u) => u.email === TWO_STEP_WITH_PASSKEY);
  if (twoStep) twoStep.twoFactorEnabled = true;
  db.twoFactor.push({
    id: "tf-1",
    userId: twoStep?.id,
    secret: null,
    backupCodes: null,
    verified: true,
  });
});

describe("asking for an address's passkey", () => {
  it("answers the same for no account, no passkey and a bad address, and sets no cookie", async () => {
    const answers = [];
    for (const email of [
      "nobody@harborlane.example",
      WITHOUT_PASSKEY,
      "not an address",
      "",
    ]) {
      const browser = new Browser(auth.handler);
      const reply = await browser.post(PASSKEY_FOR_EMAIL_PATH, { email });
      answers.push(reply.json);
      expect(reply.status).toBe(200);
      expect(reply.setCookies).toEqual([]);
    }
    expect(answers).toEqual(Array(4).fill({ passkey: false }));
  });

  it("answers nothing where passkeys don't work", async () => {
    const browser = new Browser(noPasskeysAuth.handler);
    const reply = await browser.post(PASSKEY_FOR_EMAIL_PATH, {
      email: WITH_PASSKEY,
    });
    expect(reply.json).toEqual({ passkey: false });
  });

  it("offers only that account's passkeys, with user verification required", async () => {
    const browser = new Browser(auth.handler);
    // Typed with capitals and spaces: accounts store the address in lower case.
    const reply = await browser.post(PASSKEY_FOR_EMAIL_PATH, {
      email: `  ${WITH_PASSKEY.toUpperCase()} `,
    });
    expect(reply.json?.passkey).toBe(true);
    const options = reply.json?.options as {
      rpId: string;
      userVerification: string;
      allowCredentials: { id: string; transports?: string[] }[];
      challenge: string;
    };
    expect(options.rpId).toBe("localhost");
    expect(options.userVerification).toBe("required");
    expect(options.allowCredentials).toEqual([
      expect.objectContaining({
        id: keys.get(WITH_PASSKEY)?.credentialId,
        transports: ["internal", "hybrid"],
      }),
    ]);
    expect(options.challenge).toEqual(expect.any(String));
    expect(reply.setCookies.join("\n")).toContain("better-auth-passkey");
  });
});

describe("signing in with it", () => {
  async function ask(browser: Browser, email: string) {
    const reply = await browser.post(PASSKEY_FOR_EMAIL_PATH, { email });
    const options = reply.json?.options as { challenge?: string } | undefined;
    return String(options?.challenge);
  }

  it("signs in with that account's passkey", async () => {
    const browser = new Browser(auth.handler);
    const challenge = await ask(browser, WITH_PASSKEY);
    const reply = await browser.post(
      "/passkey/verify-authentication",
      keys.get(WITH_PASSKEY)?.answer(challenge),
    );
    expect(reply.status).toBe(200);
    expect((await browser.session())?.user.email).toBe(WITH_PASSKEY);
  });

  it("counts as both steps when two-step verification is on", async () => {
    const browser = new Browser(auth.handler);
    const challenge = await ask(browser, TWO_STEP_WITH_PASSKEY);
    const reply = await browser.post(
      "/passkey/verify-authentication",
      keys.get(TWO_STEP_WITH_PASSKEY)?.answer(challenge),
    );
    expect(reply.status).toBe(200);
    expect(reply.json?.twoFactorRedirect).toBeUndefined();
    expect((await browser.session())?.user.email).toBe(TWO_STEP_WITH_PASSKEY);
  });

  it("refuses another account's passkey, and the right one still works after", async () => {
    const browser = new Browser(auth.handler);
    const challenge = await ask(browser, WITH_PASSKEY);
    const wrong = await browser.post(
      "/passkey/verify-authentication",
      keys.get(OTHER_WITH_PASSKEY)?.answer(challenge),
    );
    expect(wrong.status).toBe(401);
    expect(wrong.json?.code).toBe(PASSKEY_NOT_FOR_THIS_ACCOUNT.code);
    expect(await browser.session()).toBeNull();
    const right = await browser.post(
      "/passkey/verify-authentication",
      keys.get(WITH_PASSKEY)?.answer(challenge),
    );
    expect(right.status).toBe(200);
    expect((await browser.session())?.user.email).toBe(WITH_PASSKEY);
  });

  it("refuses a passkey that didn't verify the person", async () => {
    const browser = new Browser(auth.handler);
    const challenge = await ask(browser, WITH_PASSKEY);
    const reply = await browser.post(
      "/passkey/verify-authentication",
      keys.get(WITH_PASSKEY)?.answer(challenge, { userVerified: false }),
    );
    expect(reply.status).toBe(401);
    expect(reply.json?.code).toBe("PASSKEY_USER_VERIFICATION_REQUIRED");
    expect(await browser.session()).toBeNull();
  });

  it("uses each challenge once", async () => {
    const browser = new Browser(auth.handler);
    const challenge = await ask(browser, WITH_PASSKEY);
    const key = keys.get(WITH_PASSKEY);
    expect(
      (
        await browser.post(
          "/passkey/verify-authentication",
          key?.answer(challenge),
        )
      ).status,
    ).toBe(200);
    const again = await browser.post(
      "/passkey/verify-authentication",
      key?.answer(challenge),
    );
    expect(again.status).toBe(400);
    expect(again.json?.code).toBe("CHALLENGE_NOT_FOUND");
  });

  it("leaves the plugin's own challenges as they were", async () => {
    // "Confirm it's you" and API callers: no address, any of your passkeys.
    const browser = new Browser(auth.handler);
    const options = await browser.get("/passkey/generate-authenticate-options");
    const reply = await browser.post(
      "/passkey/verify-authentication",
      keys.get(OTHER_WITH_PASSKEY)?.answer(String(options.json?.challenge)),
    );
    expect(reply.status).toBe(200);
    expect((await browser.session())?.user.email).toBe(OTHER_WITH_PASSKEY);
  });
});
