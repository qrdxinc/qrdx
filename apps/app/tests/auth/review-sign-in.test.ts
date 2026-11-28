// The reviewer account for app-store reviews (packages/auth/review-sign-in.ts):
// one address, named in the environment, signs in with a fixed 6-digit code
// instead of an emailed one, and gets no email. A fixed code that could be
// guessed would be a password without a lockout, so every sign-in attempt
// for it is charged one unit first, atomically, in a counter shared across
// the deployment (Redis), and a right code gets its unit back: at most the
// budget's worth of codes is ever compared in a window, however many
// requests arrive at once, and once it's spent, asking for a code and
// signing in are both refused, right code or not, until the window runs
// out or the code changes. Off unless both variables
// are set; everyone else is unaffected. The sign-in part runs inside a real
// Better Auth (memory adapter) with the real emailOTP plugin, as
// sign-in-code-gate.test.ts does; the counter talks to a fake Upstash.
import { realpathSync } from "node:fs";
import path from "node:path";
import {
  registerSignInCodeSender,
  sendVerificationOTP,
  signInCodeGate,
} from "@repo/auth/email-otp";
import { keys } from "@repo/auth/keys";
import {
  createReviewSignIn,
  memoryFailureCounter,
  type ReviewSignIn,
  redisFailureCounter,
  reviewSignIn,
  reviewSignInSettings,
  sameCode,
  WRONG_CODE_BUDGET,
  WRONG_CODE_WINDOW_SECONDS,
} from "@repo/auth/review-sign-in";
import {
  SEND_SIGN_IN_CODE_PATH,
  SIGN_IN_CODE_RATE_LIMITED,
  SIGN_IN_CODES_UNAVAILABLE,
  SIGN_IN_WITH_CODE_PATH,
} from "@repo/auth/sign-in-code-rules";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import type { FakeRedis } from "../support/fake-redis";

// The Upstash client @repo/rate-limit exports, faked; nothing else of the
// package is used on this path.
const state = vi.hoisted(() => ({ redis: null as FakeRedis | null }));
vi.mock("@repo/rate-limit", async () => {
  const { FakeRedis } = await import("../support/fake-redis");
  state.redis = new FakeRedis();
  return { redis: state.redis };
});
const redis = () => state.redis as FakeRedis;

/** As set in the environment: not lower-case, to show it doesn't matter. */
const REVIEWER = "Reviewer@Example.com";
const CODE = "246810";
const WRONG = "000000";
const SECRET = "test-secret-at-least-32-characters-long";
const settings = { email: "reviewer@example.com", code: CODE, secret: SECRET };
const SOMEONE = "ada@qrdx.test";
const quiet = () => undefined;

describe("the settings", () => {
  it("are off unless both variables are set", () => {
    expect(reviewSignInSettings({ BETTER_AUTH_SECRET: SECRET })).toBeNull();
    expect(
      reviewSignInSettings({
        REVIEW_SIGN_IN_EMAIL: REVIEWER,
        BETTER_AUTH_SECRET: SECRET,
      }),
    ).toBeNull();
    expect(
      reviewSignInSettings({
        REVIEW_SIGN_IN_CODE: CODE,
        BETTER_AUTH_SECRET: SECRET,
      }),
    ).toBeNull();
    expect(
      reviewSignInSettings({
        REVIEW_SIGN_IN_EMAIL: "   ",
        REVIEW_SIGN_IN_CODE: CODE,
        BETTER_AUTH_SECRET: SECRET,
      }),
    ).toBeNull();
  });

  it("trim and lower-case the address and keep the code", () => {
    expect(
      reviewSignInSettings({
        REVIEW_SIGN_IN_EMAIL: `  ${REVIEWER} `,
        REVIEW_SIGN_IN_CODE: ` ${CODE} `,
        BETTER_AUTH_SECRET: SECRET,
      }),
    ).toEqual(settings);
  });

  it.each(["12345", "1234567", "12345a", "abcdef", ""])(
    "are off with %j as the code",
    (code) => {
      expect(
        reviewSignInSettings({
          REVIEW_SIGN_IN_EMAIL: REVIEWER,
          REVIEW_SIGN_IN_CODE: code,
          BETTER_AUTH_SECRET: SECRET,
        }),
      ).toBeNull();
    },
  );
});

describe("the environment", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("refuses to start with a code that isn't 6 digits, naming the variable and not the value", () => {
    const errors = vi.spyOn(console, "error").mockImplementation(quiet);
    vi.stubEnv("REVIEW_SIGN_IN_EMAIL", REVIEWER);
    vi.stubEnv("REVIEW_SIGN_IN_CODE", "12345x");
    expect(() => keys()).toThrow("REVIEW_SIGN_IN_CODE");
    const printed = errors.mock.calls.flat().join("\n");
    expect(printed).toContain("REVIEW_SIGN_IN_CODE");
    expect(printed).not.toContain("12345x");
  });

  it("accepts 6 digits, and either variable on its own", () => {
    vi.stubEnv("REVIEW_SIGN_IN_EMAIL", REVIEWER);
    vi.stubEnv("REVIEW_SIGN_IN_CODE", CODE);
    expect(keys()).toMatchObject({
      REVIEW_SIGN_IN_EMAIL: REVIEWER,
      REVIEW_SIGN_IN_CODE: CODE,
    });
    vi.stubEnv("REVIEW_SIGN_IN_CODE", "");
    expect(keys().REVIEW_SIGN_IN_CODE).toBeUndefined();
    expect(reviewSignInSettings(keys())).toBeNull();
  });
});

describe("the fixed code", () => {
  const review = createReviewSignIn(settings, memoryFailureCounter(), quiet);

  it("is the reviewer's sign-in code, however the address is written", () => {
    for (const email of [
      "reviewer@example.com",
      "REVIEWER@EXAMPLE.COM",
      "  Reviewer@Example.com ",
    ]) {
      expect(review.isReviewAccount(email), email).toBe(true);
      expect(review.generateOTP({ email, type: "sign-in" }), email).toBe(CODE);
    }
  });

  it("is nobody else's, and never a code of another kind", () => {
    expect(review.isReviewAccount(SOMEONE)).toBe(false);
    expect(review.isReviewAccount(undefined)).toBe(false);
    expect(review.isReviewAccount(42)).toBe(false);
    expect(
      review.generateOTP({ email: SOMEONE, type: "sign-in" }),
    ).toBeUndefined();
    for (const type of [
      "change-email",
      "email-verification",
      "forget-password",
    ]) {
      expect(
        review.generateOTP({ email: REVIEWER, type }),
        type,
      ).toBeUndefined();
    }
  });

  it("is nothing while the feature is off", () => {
    const off = createReviewSignIn(null, memoryFailureCounter(), quiet);
    expect(off.on).toBe(false);
    expect(off.isReviewAccount(REVIEWER)).toBe(false);
    expect(
      off.generateOTP({ email: REVIEWER, type: "sign-in" }),
    ).toBeUndefined();
  });
});

describe("comparing codes", () => {
  it("is right for the code itself only", () => {
    expect(sameCode(CODE, CODE)).toBe(true);
    expect(sameCode("246811", CODE)).toBe(false);
    expect(sameCode(` ${CODE}`, CODE)).toBe(false);
  });

  it("handles any other length without throwing", () => {
    for (const submitted of ["", "2", "24681", "2468100", "x".repeat(1000)]) {
      expect(sameCode(submitted, CODE), JSON.stringify(submitted)).toBe(false);
    }
  });
});

type Logged = { level: string; event: string } & Record<string, unknown>;

describe("the counter in Redis", () => {
  let logged: Logged[];
  const log = (level: string, event: string, fields = {}) => {
    logged.push({ level, event, ...fields });
  };

  beforeEach(() => {
    redis().reset();
    logged = [];
  });

  it("counts in Redis, expiring 30 days after the first wrong code", async () => {
    const counter = redisFailureCounter(redis(), memoryFailureCounter(), log);
    expect(await counter.count("k")).toBe(0);
    expect(await counter.add("k", WRONG_CODE_WINDOW_SECONDS)).toBe(1);
    expect(await counter.add("k", WRONG_CODE_WINDOW_SECONDS)).toBe(2);
    expect(await counter.count("k")).toBe(2);
    expect(redis().ttl.get("k")).toBe(WRONG_CODE_WINDOW_SECONDS);
    expect(redis().calls).toEqual(["get", "incr", "expire", "incr", "get"]);
    expect(logged).toEqual([]);
  });

  it("gives a unit back in Redis, never below 0", async () => {
    const counter = redisFailureCounter(redis(), memoryFailureCounter(), log);
    await counter.add("k", 60);
    await counter.add("k", 60);
    expect(await counter.release("k")).toBe(1);
    expect(await counter.count("k")).toBe(1);
    // A key that is gone (expired between the charge and the refund) is
    // put back to 0, not left at -1.
    redis().calls = [];
    expect(await counter.release("gone")).toBe(0);
    expect(redis().calls).toEqual(["decr", "incr"]);
    expect(await counter.count("gone")).toBe(0);
    expect(logged).toEqual([]);
  });

  it("counts in this instance's memory while Redis fails, and says so", async () => {
    const counter = redisFailureCounter(redis(), memoryFailureCounter(), log);
    redis().failing = true;
    expect(await counter.add("k", 60)).toBe(1);
    expect(await counter.count("k")).toBe(1);
    const unavailable = {
      level: "warn",
      event: "auth.review_sign_in.counter_unavailable",
      error: "fake-redis: unreachable",
    };
    expect(logged).toEqual([unavailable, unavailable]);
    expect(await counter.release("k")).toBe(0);
    expect(logged).toHaveLength(3);
    // Redis is tried again as soon as it answers; it keeps its own count.
    redis().failing = false;
    expect(await counter.count("k")).toBe(0);
    expect(await counter.add("k", 60)).toBe(1);
  });
});

describe("the counter in memory", () => {
  it("forgets a key once its window has run out", async () => {
    let now = 1_000_000;
    const counter = memoryFailureCounter(() => now);
    expect(await counter.add("k", 60)).toBe(1);
    now += 59_000;
    expect(await counter.add("k", 60)).toBe(2);
    expect(await counter.count("k")).toBe(2);
    now += 2_000;
    expect(await counter.count("k")).toBe(0);
    expect(await counter.add("k", 60)).toBe(1);
  });

  it("gives a unit back, never below 0", async () => {
    let now = 1_000_000;
    const counter = memoryFailureCounter(() => now);
    expect(await counter.release("k")).toBe(0);
    expect(await counter.add("k", 60)).toBe(1);
    expect(await counter.release("k")).toBe(0);
    expect(await counter.release("k")).toBe(0);
    expect(await counter.count("k")).toBe(0);
    // After the window, there's nothing to give back.
    await counter.add("k", 60);
    now += 61_000;
    expect(await counter.release("k")).toBe(0);
    expect(await counter.count("k")).toBe(0);
  });
});

const betterAuthDir = realpathSync(
  path.resolve(
    import.meta.dirname,
    "../../../../packages/auth/node_modules/better-auth",
  ),
);
const ORIGIN = "http://localhost:3000";
/** No per-address limit: for the tests about something else. */
const anyAddress = async () => true;

type Db = Record<string, Record<string, unknown>[]>;

describe("signing in as the reviewer", () => {
  let db: Db;
  let auth: any;
  /** What the sender was handed, by address. */
  let delivered: Map<string, string>;
  /** Every console line the server wrote. */
  let logs: string[];
  let betterAuth: any;
  let memoryAdapter: any;
  let emailOTP: any;

  /** A Better Auth as packages/auth/server.ts sets the code paths up. */
  function build(review: ReviewSignIn, rows: Db) {
    return betterAuth({
      baseURL: ORIGIN,
      secret: SECRET,
      database: memoryAdapter(rows),
      rateLimit: { enabled: false },
      // Quiet: the refusals below are expected, and Better Auth logs them.
      logger: { disabled: true },
      plugins: [
        signInCodeGate(),
        review.gate(),
        emailOTP({
          otpLength: 6,
          expiresIn: 5 * 60,
          allowedAttempts: 3,
          storeOTP: "hashed",
          disableSignUp: false,
          changeEmail: { enabled: true },
          sendVerificationOTP,
          generateOTP: review.generateOTP,
        }),
      ],
    });
  }

  beforeAll(async () => {
    // The deployment's own instance reads the environment once, on first use.
    vi.stubEnv("REVIEW_SIGN_IN_EMAIL", REVIEWER);
    vi.stubEnv("REVIEW_SIGN_IN_CODE", CODE);
    const review = reviewSignIn();
    expect(review.on).toBe(true);
    ({ betterAuth } = await import(`${betterAuthDir}/dist/index.mjs`));
    ({ memoryAdapter } = await import(
      `${betterAuthDir}/dist/adapters/memory-adapter/index.mjs`
    ));
    ({ emailOTP } = await import(
      `${betterAuthDir}/dist/plugins/email-otp/index.mjs`
    ));
    db = { user: [], session: [], account: [], verification: [] };
    auth = build(review, db);
  });

  const working = async ({ email, otp }: { email: string; otp: string }) => {
    delivered.set(email, otp);
  };

  beforeEach(() => {
    for (const rows of Object.values(db)) rows.length = 0;
    redis().reset();
    delivered = new Map();
    registerSignInCodeSender(working, () => true, anyAddress);
    logs = [];
    for (const level of ["info", "warn", "error"] as const) {
      vi.spyOn(console, level).mockImplementation((line: unknown) => {
        logs.push(String(line));
      });
    }
  });

  afterEach(() => {
    // Neither the code nor the address ever reaches the logs.
    for (const line of logs) {
      expect(line).not.toContain(CODE);
      expect(line.toLowerCase()).not.toContain(settings.email);
    }
    vi.restoreAllMocks();
  });

  async function post(server: any, endpoint: string, body: unknown) {
    const response = await server.handler(
      new Request(`${ORIGIN}/api/auth${endpoint}`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: ORIGIN },
        body: JSON.stringify(body),
      }),
    );
    const text = await response.text();
    return {
      status: response.status as number,
      body: text ? (JSON.parse(text) as Record<string, unknown>) : null,
    };
  }
  const askForCode = (email: string, server = auth) =>
    post(server, SEND_SIGN_IN_CODE_PATH, { email, type: "sign-in" });
  const signInWith = (email: string, otp: string, server = auth) =>
    post(server, SIGN_IN_WITH_CODE_PATH, { email, otp });

  const events = () =>
    logs.flatMap((line) => {
      try {
        return [JSON.parse(line) as Logged];
      } catch {
        return [];
      }
    });
  const event = (name: string) => events().filter((e) => e.event === name);
  /** The one counter key, and its value. */
  const counted = () => {
    const [entry] = [...redis().strings];
    return entry ? { key: entry[0], value: Number(entry[1]) } : null;
  };

  it("gets no email and signs in with the fixed code, as an ordinary account", async () => {
    expect(await askForCode(REVIEWER)).toEqual({
      status: 200,
      body: { success: true },
    });
    expect(delivered.size).toBe(0);
    expect(event("auth.email_otp.review_account")).toHaveLength(1);
    // A code was stored all the same: the sign-in checks it like any other.
    expect(db.verification).toHaveLength(1);

    const reply = await signInWith(REVIEWER, CODE);
    expect(reply.status).toBe(200);
    expect(db.user).toHaveLength(1);
    expect(db.user[0]).toMatchObject({
      email: settings.email,
      emailVerified: true,
    });
    expect(db.session).toHaveLength(1);
    // The right code is charged first, then given back: nothing spent.
    expect(counted()?.value).toBe(0);
    expect(redis().calls.filter((call) => call === "decr")).toHaveLength(1);
    expect(event("auth.review_sign_in.wrong_code")).toEqual([]);
  });

  it("leaves everyone else's codes random and emailed", async () => {
    expect((await askForCode(SOMEONE)).status).toBe(200);
    const emailed = delivered.get(SOMEONE);
    expect(emailed).toMatch(/^\d{6}$/);
    expect((await signInWith(SOMEONE, emailed as string)).status).toBe(200);
    expect(event("auth.email_otp.review_account")).toEqual([]);
    expect(counted()).toBeNull();
  });

  it("gets through where no code can be emailed, unlike anyone else", async () => {
    registerSignInCodeSender(working, () => false, anyAddress);
    expect((await askForCode(SOMEONE)).body?.code).toBe(
      SIGN_IN_CODES_UNAVAILABLE,
    );
    expect((await askForCode(REVIEWER)).status).toBe(200);
    expect((await signInWith(REVIEWER, CODE)).status).toBe(200);
  });

  it("is held to the per-address limit on code requests like anyone", async () => {
    registerSignInCodeSender(
      working,
      () => true,
      async () => false,
    );
    const reply = await askForCode(REVIEWER);
    expect(reply.status).toBe(429);
    expect(reply.body?.code).toBe(SIGN_IN_CODE_RATE_LIMITED);
    expect(db.verification).toEqual([]);
  });

  it("spends one unit on a wrong code, which Better Auth refuses as usual", async () => {
    expect((await askForCode(REVIEWER)).status).toBe(200);
    const wrong = await signInWith(REVIEWER, WRONG);
    expect(wrong.status).toBe(400);
    expect(wrong.body?.code).toBe("INVALID_OTP");
    const spent = counted();
    expect(spent?.key).toMatch(/^qrdx:review-sign-in:failures:[0-9a-f]{16}$/);
    expect(spent?.value).toBe(1);
    expect(redis().ttl.get(spent?.key as string)).toBe(
      WRONG_CODE_WINDOW_SECONDS,
    );
    expect(event("auth.review_sign_in.wrong_code")).toEqual([
      {
        event: "auth.review_sign_in.wrong_code",
        remaining: WRONG_CODE_BUDGET - 1,
      },
    ]);
    expect(event("auth.review_sign_in.locked")).toEqual([]);
    // With budget left, the right code still signs in, and gives its unit
    // back: the count after equals the count before.
    expect((await signInWith(REVIEWER, CODE)).status).toBe(200);
    expect(counted()?.value).toBe(1);
  });

  it("refuses to issue or check a code once the budget is spent, right code or not", async () => {
    expect((await askForCode(REVIEWER)).status).toBe(200);
    for (let tried = 1; tried <= WRONG_CODE_BUDGET; tried++) {
      const reply = await signInWith(REVIEWER, WRONG);
      // Better Auth's own answers: wrong, then too many tries on this code.
      expect([400, 403], `try ${tried}`).toContain(reply.status);
      expect(counted()?.value, `try ${tried}`).toBe(tried);
    }
    // The budget is spent, but nothing has been refused yet.
    expect(event("auth.review_sign_in.locked")).toEqual([]);

    // Spent: nothing is issued and nothing is checked.
    const refusedCode = await askForCode(REVIEWER);
    const refusedSignIn = await signInWith(REVIEWER, CODE);
    expect(event("auth.review_sign_in.locked")).toEqual([
      {
        event: "auth.review_sign_in.locked",
        budget: WRONG_CODE_BUDGET,
        windowSeconds: WRONG_CODE_WINDOW_SECONDS,
      },
    ]);
    expect(refusedCode).toEqual({
      status: 429,
      body: {
        code: SIGN_IN_CODE_RATE_LIMITED,
        message: "Too many wrong codes for this account. Try again later.",
      },
    });
    expect(refusedSignIn).toEqual(refusedCode);
    expect(event("auth.review_sign_in.refused").map((e) => e.path)).toEqual([
      SEND_SIGN_IN_CODE_PATH,
      SIGN_IN_WITH_CODE_PATH,
    ]);
    // A refused sign-in attempt was charged like any other (that's what
    // orders them); asking for a code only looks. The lock is logged once.
    expect(counted()?.value).toBe(WRONG_CODE_BUDGET + 1);
    expect((await signInWith(REVIEWER, CODE)).status).toBe(429);
    expect(event("auth.review_sign_in.locked")).toHaveLength(1);
    expect(db.session).toEqual([]);
    expect(delivered.size).toBe(0);
    // Everyone else is unaffected.
    expect((await askForCode(SOMEONE)).status).toBe(200);
    expect(
      (await signInWith(SOMEONE, delivered.get(SOMEONE) as string)).status,
    ).toBe(200);
  });

  it("starts a fresh budget under a new code", async () => {
    const secondDb: Db = {
      user: [],
      session: [],
      account: [],
      verification: [],
    };
    const second = build(
      createReviewSignIn(
        { ...settings, code: "135791" },
        redisFailureCounter(redis(), memoryFailureCounter()),
      ),
      secondDb,
    );
    expect((await askForCode(REVIEWER)).status).toBe(200);
    expect((await signInWith(REVIEWER, WRONG)).status).toBe(400);
    const first = counted();
    expect((await askForCode(REVIEWER, second)).status).toBe(200);
    expect((await signInWith(REVIEWER, WRONG, second)).status).toBe(400);
    const keys = [...redis().strings.keys()];
    expect(keys).toHaveLength(2);
    expect(keys).toContain(first?.key);
    // And its own code signs in there.
    expect((await signInWith(REVIEWER, "135791", second)).status).toBe(200);
  });

  it("counts in this instance's memory while Redis is down, and keeps signing in", async () => {
    redis().failing = true;
    expect((await askForCode(REVIEWER)).status).toBe(200);
    expect((await signInWith(REVIEWER, WRONG)).status).toBe(400);
    expect(
      event("auth.review_sign_in.counter_unavailable").length,
    ).toBeGreaterThan(0);
    expect(event("auth.review_sign_in.wrong_code")).toEqual([
      {
        event: "auth.review_sign_in.wrong_code",
        remaining: WRONG_CODE_BUDGET - 1,
      },
    ]);
    expect((await signInWith(REVIEWER, CODE)).status).toBe(200);
    redis().failing = false;
    expect(counted()).toBeNull();
  });

  describe("a burst of parallel attempts", () => {
    const BURST = 25;
    /** Attempts whose code was compared: every answer but the refusals. */
    const compared = (statuses: number[]) =>
      statuses.filter((status) => status !== 429).length;
    const fresh = (): Db => ({
      user: [],
      session: [],
      account: [],
      verification: [],
    });

    // Each attempt is charged before its code is looked at, and the
    // counter orders the charges, so a burst can't overrun the budget: the
    // first ten to charge are compared, the rest are refused, however the
    // requests interleave.
    it.each([
      ["this instance's memory", () => memoryFailureCounter()],
      ["Redis", () => redisFailureCounter(redis(), memoryFailureCounter())],
    ])(
      "compares at most the budget's worth of codes, counted in %s, then refuses even the right code",
      async (_where, counter) => {
        const rows = fresh();
        const server = build(createReviewSignIn(settings, counter()), rows);
        expect((await askForCode(REVIEWER, server)).status).toBe(200);
        const statuses = (
          await Promise.all(
            Array.from({ length: BURST }, () =>
              signInWith(REVIEWER, WRONG, server),
            ),
          )
        ).map((reply) => reply.status);
        expect(compared(statuses)).toBe(WRONG_CODE_BUDGET);
        expect(statuses.filter((status) => status === 429)).toHaveLength(
          BURST - WRONG_CODE_BUDGET,
        );
        expect(event("auth.review_sign_in.wrong_code")).toHaveLength(
          WRONG_CODE_BUDGET,
        );
        expect(event("auth.review_sign_in.locked")).toHaveLength(1);
        // Over budget, the right code is refused without being looked at.
        const right = await signInWith(REVIEWER, CODE, server);
        expect(right.status).toBe(429);
        expect(right.body?.code).toBe(SIGN_IN_CODE_RATE_LIMITED);
        expect(rows.session).toEqual([]);
        expect((await askForCode(REVIEWER, server)).status).toBe(429);
      },
    );

    it("compares the right code when it charges within the budget, and gives its unit back", async () => {
      const rows = fresh();
      const server = build(
        createReviewSignIn(
          settings,
          redisFailureCounter(redis(), memoryFailureCounter()),
        ),
        rows,
      );
      expect((await askForCode(REVIEWER, server)).status).toBe(200);
      // Fewer wrong codes than the budget, and the right one with them.
      const wrong = Array.from({ length: WRONG_CODE_BUDGET - 1 }, () =>
        signInWith(REVIEWER, WRONG, server),
      );
      const replies = await Promise.all([
        signInWith(REVIEWER, CODE, server),
        ...wrong,
      ]);
      // Every attempt charged within the budget, so every code was compared
      // and none refused. Which of them Better Auth then accepts is its
      // one-time record's business: the wrong attempts consume and recreate
      // it under the right one, so that one can answer 400 here.
      expect(replies.map((reply) => reply.status)).not.toContain(429);
      expect(event("auth.review_sign_in.refused")).toEqual([]);
      expect(event("auth.review_sign_in.wrong_code")).toHaveLength(
        WRONG_CODE_BUDGET - 1,
      );
      // Only the wrong codes count in the end.
      expect(counted()?.value).toBe(WRONG_CODE_BUDGET - 1);
      // With the budget they left, the right code signs in on its own, and
      // the count after equals the count before.
      expect((await askForCode(REVIEWER, server)).status).toBe(200);
      expect((await signInWith(REVIEWER, CODE, server)).status).toBe(200);
      expect(rows.session).toHaveLength(1);
      expect(counted()?.value).toBe(WRONG_CODE_BUDGET - 1);
    });
  });
});
