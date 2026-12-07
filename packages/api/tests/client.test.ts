// How the client behaves around the calls: retries (on a fake clock),
// errors, pagination, which calls send the key, aborts and timeouts.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  APIConnectionError,
  APIError,
  APITimeoutError,
  AuthenticationError,
  BadRequestError,
  ConflictError,
  InternalServerError,
  MissingAPIKeyError,
  NotFoundError,
  PayloadTooLargeError,
  PaymentRequiredError,
  PermissionDeniedError,
  Qrdx,
  QrdxError,
  RateLimitError,
  UnprocessableEntityError,
  UnsupportedMediaTypeError,
  VERSION,
} from "../src/index";
import { CASES, CODE_ID } from "./cases";
import { example, FAKE_KEY, type RecordedCall } from "./mock/mock-api";
import { BASE_URL, setup } from "./support";

/** The promise's outcome, without an unhandled rejection while the clock is faked. */
function settle<T>(promise: Promise<T>) {
  return promise.then(
    (value) => ({ ok: true as const, value }),
    (error: unknown) => ({ ok: false as const, error })
  );
}

async function failure(promise: Promise<unknown>): Promise<any> {
  const outcome = await settle(promise);
  if (outcome.ok) throw new Error("expected the call to fail");
  return outcome.error;
}

const UNAVAILABLE = example("createCodes", 503, "UNAVAILABLE");
const RATE_LIMITED = example("createCodes", 429, "RATE_LIMITED");

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("retries", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // No jitter: backoff is 1 s, then 2 s, then 4 s
    vi.spyOn(Math, "random").mockReturnValue(0);
  });

  it("retries a GET after a 503, with backoff", async () => {
    const { qrdx, mock } = setup();
    mock.queue(
      "getCode",
      { status: 503, body: UNAVAILABLE },
      { status: 502, raw: "Bad gateway" }
    );
    const result = settle(qrdx.codes.get(CODE_ID));
    await vi.advanceTimersByTimeAsync(999);
    expect(mock.calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(mock.calls).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1999);
    expect(mock.calls).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(mock.calls).toHaveLength(3);
    expect((await result).ok).toBe(true);
  });

  it("throws the last error once the retries run out", async () => {
    const { qrdx, mock } = setup({ maxRetries: 1 });
    mock.queue(
      "getCode",
      { status: 503, body: UNAVAILABLE },
      { status: 500, body: UNAVAILABLE }
    );
    const result = failure(qrdx.codes.get(CODE_ID));
    await vi.advanceTimersByTimeAsync(10_000);
    const error = await result;
    expect(error).toBeInstanceOf(InternalServerError);
    expect(error.status).toBe(500);
    expect(mock.calls).toHaveLength(2);
  });

  it("waits out Retry-After on a 429, as seconds or an HTTP date", async () => {
    const { qrdx, mock } = setup();
    // HTTP dates have whole seconds
    vi.setSystemTime(new Date("2026-12-07T10:00:00.000Z"));
    const inFive = new Date(Date.now() + 5000).toUTCString();
    mock.queue(
      "listCodes",
      { status: 429, body: RATE_LIMITED, headers: { "Retry-After": "3" } },
      { status: 429, body: RATE_LIMITED, headers: { "Retry-After": inFive } }
    );
    const result = settle(qrdx.codes.list());
    await vi.advanceTimersByTimeAsync(2999);
    expect(mock.calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(mock.calls).toHaveLength(2);
    // The date was 5 s ahead when the test began; 3 s have passed
    await vi.advanceTimersByTimeAsync(1999);
    expect(mock.calls).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(mock.calls).toHaveLength(3);
    expect((await result).ok).toBe(true);
  });

  it("throws at once when Retry-After is longer than maxRetryWait", async () => {
    const { qrdx, mock } = setup({ maxRetryWait: 60_000 });
    mock.queue("listCodes", {
      status: 429,
      body: RATE_LIMITED,
      headers: { "Retry-After": "3600" },
    });
    const error = await failure(qrdx.codes.list());
    expect(error).toBeInstanceOf(RateLimitError);
    expect(error.retryAfter).toBe(3600);
    expect(error.code).toBe("RATE_LIMITED");
    expect(mock.calls).toHaveLength(1);
  });

  it("retries a 429 with no Retry-After with backoff, even on a call that isn't safe to repeat", async () => {
    const { qrdx, mock } = setup();
    mock.queue("createBarcode", { status: 429, body: RATE_LIMITED });
    const result = settle(
      qrdx.barcodes.create({ format: "ean13", value: "4006381333931" })
    );
    await vi.advanceTimersByTimeAsync(1000);
    expect(mock.calls).toHaveLength(2);
    expect((await result).ok).toBe(true);
  });

  it("caps a 5xx's Retry-After at maxRetryWait", async () => {
    const { qrdx, mock } = setup({ maxRetryWait: 2000 });
    mock.queue("getCode", {
      status: 503,
      body: UNAVAILABLE,
      headers: { "Retry-After": "30" },
    });
    const result = settle(qrdx.codes.get(CODE_ID));
    await vi.advanceTimersByTimeAsync(2000);
    expect(mock.calls).toHaveLength(2);
    expect((await result).ok).toBe(true);
  });

  it("doesn't retry a 5xx on a call that isn't safe to repeat", async () => {
    const { qrdx, mock } = setup();
    mock.queue("createBarcode", { status: 503, body: UNAVAILABLE });
    const error = await failure(
      qrdx.barcodes.create({ format: "ean13", value: "4006381333931" })
    );
    expect(error).toBeInstanceOf(InternalServerError);
    expect(mock.calls).toHaveLength(1);
  });

  it("retries creating a code with the same Idempotency-Key", async () => {
    const { qrdx, mock } = setup();
    mock.queue(
      "createCodes",
      { networkError: "socket hang up" },
      { status: 503, body: UNAVAILABLE }
    );
    const result = settle(
      qrdx.codes.create({ destinationUrl: "https://example.com" })
    );
    await vi.advanceTimersByTimeAsync(3000);
    expect((await result).ok).toBe(true);
    const keys = mock.calls.map((call) => call.headers.get("idempotency-key"));
    expect(keys).toHaveLength(3);
    expect(new Set(keys).size).toBe(1);
  });

  it("gives each create call its own Idempotency-Key", async () => {
    const { qrdx, mock } = setup();
    await qrdx.codes.create({ destinationUrl: "https://example.com/a" });
    await qrdx.codes.create({ destinationUrl: "https://example.com/b" });
    const [first, second] = mock.calls.map((call) =>
      call.headers.get("idempotency-key")
    );
    expect(first).not.toBe(second);
  });

  it("retries a dropped connection only where repeating is safe", async () => {
    const { qrdx, mock } = setup();
    mock.queue("getCode", { networkError: "fetch failed" });
    mock.queue("createHook", { networkError: "fetch failed" });
    const get = settle(qrdx.codes.get(CODE_ID));
    await vi.advanceTimersByTimeAsync(1000);
    expect((await get).ok).toBe(true);
    const error = await failure(
      qrdx.hooks.create({
        targetUrl: "https://example.com/hook",
        events: ["scan.created"],
      })
    );
    expect(error).toBeInstanceOf(APIConnectionError);
    expect(error.message).toMatch(
      /POST https:\/\/api\.qrdx\.test\/v1\/hooks: fetch failed/
    );
    expect(error.cause).toBeInstanceOf(TypeError);
    expect(mock.calls.map((call) => call.operationId)).toEqual([
      "getCode",
      "getCode",
      "createHook",
    ]);
  });

  it("retries a conversion only when it has its own id", async () => {
    const { qrdx, mock } = setup();
    mock.queue(
      "createConversion",
      { status: 500, body: UNAVAILABLE },
      { status: 500, body: UNAVAILABLE }
    );
    const without = await failure(
      qrdx.conversions.create({ code: CODE_ID, name: "signup" })
    );
    expect(without).toBeInstanceOf(InternalServerError);
    expect(mock.calls).toHaveLength(1);
    const withId = settle(
      qrdx.conversions.create({ code: CODE_ID, id: "order_1" })
    );
    await vi.advanceTimersByTimeAsync(1000);
    expect((await withId).ok).toBe(true);
    expect(mock.calls).toHaveLength(3);
  });

  it("takes maxRetries per call", async () => {
    const { qrdx, mock } = setup();
    mock.queue("getCode", { status: 503, body: UNAVAILABLE });
    const error = await failure(qrdx.codes.get(CODE_ID, { maxRetries: 0 }));
    expect(error).toBeInstanceOf(InternalServerError);
    expect(mock.calls).toHaveLength(1);
  });
});

describe("errors", () => {
  const documented: [number, string, new (...args: any[]) => APIError][] = [
    [400, "VALIDATION_ERROR", BadRequestError],
    [401, "INVALID_TOKEN", AuthenticationError],
    [402, "LIMIT_REACHED", PaymentRequiredError],
    [403, "INSUFFICIENT_SCOPE", PermissionDeniedError],
    [404, "NOT_FOUND", NotFoundError],
    [409, "SLUG_TAKEN", ConflictError],
    [413, "PAYLOAD_TOO_LARGE", PayloadTooLargeError],
    [415, "UNSUPPORTED_MEDIA_TYPE", UnsupportedMediaTypeError],
    [422, "UNSAFE_DESTINATION", UnprocessableEntityError],
    [429, "RATE_LIMITED", RateLimitError],
    [500, "INTERNAL_ERROR", InternalServerError],
    [503, "SLUG_UNAVAILABLE", InternalServerError],
  ];

  it.each(documented)("%i %s is a %o", async (status, code, ErrorClass) => {
    const { qrdx, mock } = setup({ maxRetries: 0 });
    const body = example("createCodes", status, code) as { message: string };
    mock.queue("createCodes", {
      status,
      body,
      headers: status === 429 ? { "Retry-After": "120" } : {},
    });
    const error = await failure(
      qrdx.codes.create({ destinationUrl: "https://example.com" })
    );
    expect(error).toBeInstanceOf(ErrorClass);
    expect(error).toBeInstanceOf(APIError);
    expect(error).toBeInstanceOf(QrdxError);
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe(ErrorClass.name);
    expect(error.status).toBe(status);
    expect(error.code).toBe(code);
    expect(error.body).toEqual(body);
    expect(error.message).toBe(`${status} ${code}: ${body.message}`);
    expect(error.headers.get("content-type")).toBe("application/json");
    expect(error.retryAfter).toBe(status === 429 ? 120 : undefined);
  });

  it("reads the OAuth-style errors of /me and /themes", async () => {
    const { qrdx, mock } = setup();
    mock.queue("getProfile", {
      status: 403,
      body: example("getProfile", 403, "INSUFFICIENT_SCOPE"),
    });
    const error = await failure(qrdx.me());
    expect(error).toBeInstanceOf(PermissionDeniedError);
    expect(error.code).toBe("INSUFFICIENT_SCOPE");
    expect(error.body.error).toBe("insufficient_scope");
  });

  it("makes any other status an APIError", async () => {
    const { qrdx, mock } = setup();
    mock.queue("getCode", { status: 418, raw: "I'm a teapot" });
    const error = await failure(qrdx.codes.get(CODE_ID));
    expect(error.constructor).toBe(APIError);
    expect(error.status).toBe(418);
    expect(error.code).toBe("UNKNOWN");
    expect(error.message).toBe("418 UNKNOWN: HTTP 418");
    expect(error.body).toEqual({});
  });

  it("throws on a success that isn't the API's JSON, without retrying", async () => {
    const { qrdx, mock } = setup();
    mock.queue("getCode", { status: 200, raw: "<html>captive portal</html>" });
    mock.queue("getTheme", { status: 200, body: { theme: {} } });
    await expect(qrdx.codes.get(CODE_ID)).rejects.toThrow(
      new QrdxError(
        `GET /codes/${CODE_ID} answered 200 with a body that isn't JSON`
      )
    );
    await expect(qrdx.themes.get("t1")).rejects.toThrow(
      /answered 200 without "data"/
    );
    expect(mock.calls).toHaveLength(2);
  });

  it("refuses bad arguments before any request", async () => {
    const { qrdx, mock } = setup();
    await expect(qrdx.codes.get("")).rejects.toThrow(TypeError);
    await expect(qrdx.codes.update(CODE_ID, {})).rejects.toThrow(
      /at least one field/
    );
    await expect(
      qrdx.codes.update(CODE_ID, { title: undefined })
    ).rejects.toThrow(TypeError);
    await expect(qrdx.barcodes.update("b1", {})).rejects.toThrow(TypeError);
    await expect(qrdx.codes.createMany([])).rejects.toThrow(
      /at least one code/
    );
    await expect(qrdx.art.create({ prompt: "no code" })).rejects.toThrow(
      /text or code/
    );
    await expect(
      qrdx.hooks.create({
        targetUrl: "https://example.com",
        events: "scan.created" as never,
      })
    ).rejects.toThrow(/list of event names/);
    await expect(
      qrdx.barcodes.render({
        format: "ean13",
        data: "1",
        method: "PUT" as never,
      })
    ).rejects.toThrow(/GET" or "POST/);
    expect(mock.calls).toHaveLength(0);
  });
});

describe("pagination", () => {
  const codeExample = (
    example("listCodes", 200) as { data: Record<string, unknown>[] }
  ).data[0] as Record<string, unknown>;
  const code = (n: number) => ({
    ...codeExample,
    id: `cm5code${n}`,
    slug: `s${n}`,
  });
  const page = (
    ids: number[],
    total: number,
    limit: number,
    offset: number
  ) => ({
    status: 200,
    body: { data: ids.map(code), pagination: { total, limit, offset } },
  });

  it("iterates every code, page by page", async () => {
    const { qrdx, mock } = setup();
    mock.queue(
      "listCodes",
      page([1, 2], 5, 2, 0),
      page([3, 4], 5, 2, 2),
      page([5], 5, 2, 4)
    );
    const ids: unknown[] = [];
    for await (const item of qrdx.codes.iterate({ status: "all", pageSize: 2 }))
      ids.push(item.id);
    expect(ids).toEqual([
      "cm5code1",
      "cm5code2",
      "cm5code3",
      "cm5code4",
      "cm5code5",
    ]);
    expect(mock.calls.map((call) => call.query)).toEqual([
      { status: "all", limit: "2", offset: "0" },
      { status: "all", limit: "2", offset: "2" },
      { status: "all", limit: "2", offset: "4" },
    ]);
  });

  it("stops at an empty page even when the total says more", async () => {
    const { qrdx, mock } = setup();
    mock.queue("listCodes", page([1], 10, 1, 0), page([], 10, 1, 1));
    const items: unknown[] = [];
    for await (const item of qrdx.codes.iterate({ pageSize: 1 }))
      items.push(item);
    expect(items).toHaveLength(1);
    expect(mock.calls).toHaveLength(2);
  });

  it("fetches no more pages than the loop reads", async () => {
    const { qrdx, mock } = setup();
    mock.queue("listCodes", page([1, 2], 4, 2, 0), page([3, 4], 4, 2, 2));
    for await (const item of qrdx.codes.iterate({ pageSize: 2 })) {
      expect(item.id).toBe("cm5code1");
      break;
    }
    expect(mock.calls).toHaveLength(1);
  });

  it("knows whether a page has more", async () => {
    const { qrdx, mock } = setup();
    mock.queue("listCodes", page([1, 2], 3, 2, 0), page([3], 3, 2, 2));
    expect((await qrdx.codes.list({ limit: 2 })).hasMore).toBe(true);
    expect((await qrdx.codes.list({ limit: 2, offset: 2 })).hasMore).toBe(
      false
    );
  });

  it("iterates saved barcodes and community items with their page sizes", async () => {
    const { qrdx, mock } = setup();
    const barcodes: unknown[] = [];
    for await (const barcode of qrdx.barcodes.iterate({ format: "ean13" }))
      barcodes.push(barcode);
    const items: unknown[] = [];
    for await (const item of qrdx.community.iterate({ type: "theme" }))
      items.push(item);
    expect(barcodes.length).toBeGreaterThan(0);
    expect(items.length).toBeGreaterThan(0);
    expect(mock.calls[0]?.query).toMatchObject({
      format: "ean13",
      limit: "100",
      offset: "0",
    });
    expect(mock.calls.at(-1)?.query).toMatchObject({
      type: "theme",
      limit: "50",
      offset: "0",
    });
  });

  it("follows nextBefore through every scan", async () => {
    const { qrdx, mock } = setup();
    const analytics = (
      example("getCodeScans", 200) as { data: Record<string, any> }
    ).data;
    const event = analytics.events?.[0] ?? {
      scannedAt: "2026-12-01T10:00:00.000Z",
    };
    mock.queue(
      "getCodeScans",
      {
        status: 200,
        body: {
          data: {
            ...analytics,
            events: [event, event],
            nextBefore: "2026-11-30T10:00:00.000Z",
          },
        },
      },
      {
        status: 200,
        body: { data: { ...analytics, events: [event], nextBefore: null } },
      }
    );
    const scans: unknown[] = [];
    for await (const scan of qrdx.codes.iterateScanEvents(CODE_ID, {
      range: "90d",
      pageSize: 2,
    })) {
      scans.push(scan);
    }
    expect(scans).toHaveLength(3);
    expect(mock.calls.map((call) => call.query)).toEqual([
      { range: "90d", limit: "2" },
      { range: "90d", limit: "2", before: "2026-11-30T10:00:00.000Z" },
    ]);
  });
});

describe("the key", () => {
  it("is required before any request by every call that needs it", async () => {
    vi.stubEnv("QRDX_API_KEY", "");
    const needsKey = CASES.filter(
      (entry) =>
        entry.auth === "key" && entry.operationId !== "createConversion"
    );
    expect(needsKey).toHaveLength(24);
    for (const entry of needsKey) {
      const { qrdx, mock } = setup({ apiKey: undefined });
      const error = await failure(entry.run(qrdx));
      expect(error, entry.operationId).toBeInstanceOf(MissingAPIKeyError);
      expect(error.message).toMatch(/QRDX_API_KEY/);
      expect(mock.calls, entry.operationId).toHaveLength(0);
    }
  });

  it("isn't needed, or sent, by renders and the community", async () => {
    vi.stubEnv("QRDX_API_KEY", "");
    const keyless = CASES.filter((entry) => entry.auth === "none");
    expect(keyless.map((entry) => entry.operationId)).toEqual([
      "getQrImage",
      "listCommunityItems",
      "getCommunityItem",
      "getBarcodeImage",
      "createBarcodeImage",
    ]);
    for (const entry of keyless) {
      const { qrdx, mock } = setup({ apiKey: undefined });
      await entry.run(qrdx);
      expect(mock.calls[0]?.headers.get("authorization")).toBeNull();
    }
  });

  it("is sent with a conversion when the client has one, and optional", async () => {
    vi.stubEnv("QRDX_API_KEY", "");
    const keyless = setup({ apiKey: undefined });
    await keyless.qrdx.conversions.create({
      sid: "eyJjIjoiY201In0.sig",
      name: "signup",
    });
    expect(keyless.mock.calls[0]?.headers.get("authorization")).toBeNull();
    const keyed = setup();
    await keyed.qrdx.conversions.create({ sid: "eyJjIjoiY201In0.sig" });
    expect(keyed.mock.calls[0]?.headers.get("authorization")).toBe(
      `Bearer ${FAKE_KEY}`
    );
  });

  it("comes from QRDX_API_KEY, and the option wins", async () => {
    vi.stubEnv("QRDX_API_KEY", "qrdx_fromtheenvironment0000000000000000000");
    const fromEnv = setup({ apiKey: undefined });
    await fromEnv.qrdx.me();
    expect(fromEnv.mock.calls[0]?.headers.get("authorization")).toBe(
      "Bearer qrdx_fromtheenvironment0000000000000000000"
    );
    const fromOption = setup();
    await fromOption.qrdx.me();
    expect(fromOption.mock.calls[0]?.headers.get("authorization")).toBe(
      `Bearer ${FAKE_KEY}`
    );
  });
});

describe("the client", () => {
  it("takes its address from baseUrl, then QRDX_BASE_URL", () => {
    vi.stubEnv("QRDX_BASE_URL", "https://qr.example.com/api/v1/");
    expect(new Qrdx({ baseUrl: `${BASE_URL}//` }).baseUrl).toBe(BASE_URL);
    expect(new Qrdx().baseUrl).toBe("https://qr.example.com/api/v1");
    vi.stubEnv("QRDX_BASE_URL", "");
    expect(new Qrdx().baseUrl).toBe("https://api.qrdx.dev/v1");
  });

  it("sends its headers, the call's headers and a User-Agent", async () => {
    const { qrdx, mock } = setup({ headers: { "X-Team": "ops" } });
    await qrdx.me({ headers: { "X-Request-Id": "r1" } });
    const call = mock.calls[0] as RecordedCall;
    expect(call.headers.get("x-team")).toBe("ops");
    expect(call.headers.get("x-request-id")).toBe("r1");
    expect(call.headers.get("user-agent")).toBe(
      `qrdx-js/${VERSION} node/${process.versions.node}`
    );
  });

  it("reads no environment and sends no User-Agent where there's no process (browsers, workers)", async () => {
    vi.stubEnv("QRDX_API_KEY", "qrdx_fromtheenvironment0000000000000000000");
    const mockFetch = setup().mock;
    const saved = Object.getOwnPropertyDescriptor(globalThis, "process");
    let qrdx: Qrdx;
    try {
      // biome-ignore lint/performance/noDelete: the global has to be gone, not undefined
      delete (globalThis as { process?: unknown }).process;
      qrdx = new Qrdx({ fetch: mockFetch.fetch, baseUrl: BASE_URL });
    } finally {
      if (saved) Object.defineProperty(globalThis, "process", saved);
    }
    await expect(qrdx.me()).rejects.toBeInstanceOf(MissingAPIKeyError);
    await qrdx.render("hello");
    expect(mockFetch.calls[0]?.headers.get("user-agent")).toBeNull();
  });

  it("needs a fetch", () => {
    vi.stubGlobal("fetch", undefined);
    expect(() => new Qrdx()).toThrow(/no global fetch/);
  });

  it("refuses a negative maxRetries", () => {
    expect(() => new Qrdx({ maxRetries: -1 })).toThrow(RangeError);
  });

  it("calls fetch unbound", async () => {
    const { mock } = setup();
    const calls: unknown[] = [];
    const qrdx = new Qrdx({
      apiKey: FAKE_KEY,
      baseUrl: BASE_URL,
      fetch(this: unknown, input, init) {
        calls.push(this);
        return mock.fetch(input, init);
      },
    });
    await qrdx.me();
    expect(calls).toEqual([undefined]);
  });
});

describe("aborts and timeouts", () => {
  it("rejects at once with an already-aborted signal", async () => {
    const { qrdx, mock } = setup();
    const error = await failure(
      qrdx.codes.get(CODE_ID, { signal: AbortSignal.abort() })
    );
    expect(error.name).toBe("AbortError");
    expect(mock.calls).toHaveLength(0);
  });

  it("aborts a call in flight with the signal's reason", async () => {
    const { qrdx, mock } = setup();
    mock.queue("getCode", { hang: true });
    const controller = new AbortController();
    const result = failure(
      qrdx.codes.get(CODE_ID, { signal: controller.signal })
    );
    await vi.waitFor(() => expect(mock.calls).toHaveLength(1));
    const reason = new Error("navigated away");
    controller.abort(reason);
    expect(await result).toBe(reason);
  });

  it("aborts while waiting to retry", async () => {
    vi.useFakeTimers();
    const { qrdx, mock } = setup();
    mock.queue("getCode", { status: 503, body: UNAVAILABLE });
    const controller = new AbortController();
    const result = failure(
      qrdx.codes.get(CODE_ID, { signal: controller.signal })
    );
    await vi.advanceTimersByTimeAsync(100);
    controller.abort();
    expect((await result).name).toBe("AbortError");
    await vi.advanceTimersByTimeAsync(10_000);
    expect(mock.calls).toHaveLength(1);
  });

  it("times out each attempt, retries where safe, then throws APITimeoutError", async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(0);
    const { qrdx, mock } = setup({ timeout: 5000, maxRetries: 1 });
    mock.queue("getCode", { hang: true }, { hang: true });
    const result = failure(qrdx.codes.get(CODE_ID));
    await vi.advanceTimersByTimeAsync(5000);
    expect(mock.calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(mock.calls).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(5000);
    const error = await result;
    expect(error).toBeInstanceOf(APITimeoutError);
    expect(error).toBeInstanceOf(APIConnectionError);
    expect(error.message).toMatch(/no answer within 5000 ms/);
  });

  it("doesn't retry a timed-out call that isn't safe to repeat", async () => {
    vi.useFakeTimers();
    const { qrdx, mock } = setup({ timeout: 5000 });
    mock.queue("createBarcode", { hang: true });
    const result = failure(
      qrdx.barcodes.create({ format: "ean13", value: "4006381333931" })
    );
    await vi.advanceTimersByTimeAsync(5000);
    expect(await result).toBeInstanceOf(APITimeoutError);
    expect(mock.calls).toHaveLength(1);
  });

  it("gives AI art at least 90 seconds, unless the call sets a timeout", async () => {
    vi.useFakeTimers();
    const { qrdx, mock } = setup({ timeout: 5000, maxRetries: 0 });
    mock.queue("createArt", { hang: true }, { hang: true });
    const art = settle(qrdx.art.create({ text: "https://example.com" }));
    await vi.advanceTimersByTimeAsync(89_999);
    expect(mock.calls).toHaveLength(1);
    let done = false;
    art.then(() => {
      done = true;
    });
    await vi.advanceTimersByTimeAsync(0);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await art).toMatchObject({
      ok: false,
      error: expect.any(APITimeoutError),
    });
    const quick = failure(
      qrdx.art.create({ text: "https://example.com" }, { timeout: 1000 })
    );
    await vi.advanceTimersByTimeAsync(1000);
    expect(await quick).toBeInstanceOf(APITimeoutError);
  });
});
