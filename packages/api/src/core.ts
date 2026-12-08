// Sending one API call: the key, retries, timeouts, aborts and errors. It
// needs only fetch, so it runs on Node, Bun, Deno, browsers and edge
// runtimes.
import {
  APIConnectionError,
  APITimeoutError,
  errorClassFor,
  MissingAPIKeyError,
  QrdxError,
} from "./errors";

export const VERSION = "0.0.2";
export const DEFAULT_BASE_URL = "https://api.qrdx.dev/v1";
export const DEFAULT_TIMEOUT = 60_000;
export const DEFAULT_MAX_RETRIES = 2;
// A Retry-After longer than this isn't waited out (the daily quota resets at
// 00:00 UTC): the RateLimitError is thrown with its retryAfter instead.
export const DEFAULT_MAX_RETRY_WAIT = 60_000;
const RETRY_STATUSES = new Set([500, 502, 503, 504]);

export type Fetch = (input: string, init: RequestInit) => Promise<Response>;

export interface ClientOptions {
  /** An API key (`qrdx_…`) or an OAuth access token. Defaults to `QRDX_API_KEY` where `process.env` exists. */
  apiKey?: string;
  /** The API's address, for a self-hosted deployment. Defaults to `QRDX_BASE_URL`, then `https://api.qrdx.dev/v1`. */
  baseUrl?: string;
  /** The fetch to use. Defaults to the global `fetch`. */
  fetch?: Fetch;
  /** Milliseconds each attempt may take (60,000). */
  timeout?: number;
  /** How many times a call is retried (2): 429s always, 5xx and dropped connections when repeating is safe. */
  maxRetries?: number;
  /** The longest `Retry-After` waited out, in milliseconds (60,000). A longer one throws at once. */
  maxRetryWait?: number;
  /** Headers sent with every request. */
  headers?: Record<string, string>;
}

/** Options every method takes as its last argument. */
export interface RequestOptions {
  /** Aborts the call, its retries included. */
  signal?: AbortSignal;
  /** Milliseconds each attempt may take, instead of the client's `timeout`. */
  timeout?: number;
  /** Retries for this call, instead of the client's `maxRetries`. */
  maxRetries?: number;
  /** Extra headers for this call. */
  headers?: Record<string, string>;
}

type QueryValue = string | number | boolean | null | undefined;

/** One API call: what to send and how to read the answer. */
export interface Call {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  path: string;
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string | undefined>;
  /** Whether the call sends the key: always ("required", the default), when there is one ("optional"), or never ("none"). */
  auth?: "required" | "optional" | "none";
  /** Whether a 5xx or a dropped connection may be retried (a 429 always may). Defaults to true for GET, PATCH and DELETE. */
  retrySafe?: boolean;
  /** The shortest timeout this call gets (AI art takes up to a minute). */
  minTimeout?: number;
  read: "json" | "data" | "page" | "image" | "none";
}

/** An image from the API: its bytes and their content type. */
export class Image {
  readonly data: Uint8Array;
  readonly contentType: string;

  constructor(data: Uint8Array, contentType: string) {
    this.data = data;
    this.contentType = contentType;
  }

  /** The image as text: SVG markup or EPS. Throws a TypeError for a binary type such as PNG. */
  text(): string {
    const type = this.contentType.split(";")[0]?.trim().toLowerCase() ?? "";
    if (
      type !== "image/svg+xml" &&
      type !== "application/postscript" &&
      !type.startsWith("text/")
    ) {
      throw new TypeError(
        `A ${type || "binary"} image isn't text: read its bytes from .data`
      );
    }
    return new TextDecoder().decode(this.data);
  }

  /** The image as a Blob, for `URL.createObjectURL` or an upload. */
  blob(): Blob {
    return new Blob([this.data as Uint8Array<ArrayBuffer>], {
      type: this.contentType,
    });
  }
}

/** One page of a list (`limit` and `offset`), and the list's `total`. */
export class Page<T> implements Iterable<T> {
  readonly data: T[];
  readonly total: number;
  readonly limit: number;
  readonly offset: number;

  constructor(data: T[], total: number, limit: number, offset: number) {
    this.data = data;
    this.total = total;
    this.limit = limit;
    this.offset = offset;
  }

  /** Whether more items follow this page. */
  get hasMore(): boolean {
    return this.offset + this.data.length < this.total;
  }

  [Symbol.iterator](): Iterator<T> {
    return this.data[Symbol.iterator]();
  }
}

/** Every item of a list, page by page, from `fetchPage(offset)`. */
export async function* paginate<T>(
  fetchPage: (offset: number) => Promise<Page<T>>
): AsyncGenerator<T, void, undefined> {
  let offset = 0;
  while (true) {
    const page = await fetchPage(offset);
    yield* page.data;
    if (page.data.length === 0 || !page.hasMore) return;
    offset += page.data.length;
  }
}

/** An environment variable, where `process.env` exists and may be read. */
function env(name: string): string | undefined {
  try {
    const process = (
      globalThis as {
        process?: { env?: Record<string, string | undefined> };
      }
    ).process;
    return process?.env?.[name] || undefined;
  } catch {
    // Deno without --allow-env throws
    return undefined;
  }
}

/** `qrdx-js/<version> node/<version>` outside browsers, where it may be set. */
function userAgent(): string | undefined {
  const versions = (
    globalThis as {
      process?: { versions?: Record<string, string | undefined> };
    }
  ).process?.versions;
  if (!versions?.node) return undefined;
  const runtime = versions.bun
    ? `bun/${versions.bun}`
    : versions.deno
      ? `deno/${versions.deno}`
      : `node/${versions.node}`;
  return `qrdx-js/${VERSION} ${runtime}`;
}

/** `url` without the slashes at its end (a loop: a regex would be slow on many slashes). */
function withoutTrailingSlashes(url: string): string {
  let end = url.length;
  while (end > 0 && url[end - 1] === "/") end--;
  return url.slice(0, end);
}

/** `Retry-After` in seconds, from a number of seconds or an HTTP date. */
export function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (/^\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);
  const when = Date.parse(trimmed);
  if (Number.isNaN(when)) return undefined;
  return Math.max(0, (when - Date.now()) / 1000);
}

function sleep(ms: number, signal: AbortSignal | undefined): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason);
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function queryString(query: Record<string, QueryValue> | undefined): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null) continue;
    params.append(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

interface Settings {
  apiKey: string | undefined;
  baseUrl: string;
  fetch: Fetch;
  timeout: number;
  maxRetries: number;
  maxRetryWait: number;
  headers: Record<string, string>;
}

type Outcome =
  | { kind: "done"; value: unknown }
  | { kind: "error"; response: Response; body: string };

/** Sends calls for one client. */
export class Transport {
  readonly settings: Settings;

  constructor(options: ClientOptions) {
    const maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
    if (!Number.isInteger(maxRetries) || maxRetries < 0) {
      throw new RangeError("maxRetries must be a whole number, 0 or more");
    }
    const fetcher = options.fetch ?? globalThis.fetch;
    if (typeof fetcher !== "function") {
      throw new QrdxError(
        "There's no global fetch here: pass one as the fetch option"
      );
    }
    const agent = userAgent();
    this.settings = {
      apiKey: options.apiKey ?? env("QRDX_API_KEY"),
      baseUrl: withoutTrailingSlashes(
        options.baseUrl ?? env("QRDX_BASE_URL") ?? DEFAULT_BASE_URL
      ),
      // Called unbound: some runtimes' fetch throws when called as a method
      fetch: (input, init) => fetcher(input, init),
      timeout: options.timeout ?? DEFAULT_TIMEOUT,
      maxRetries,
      maxRetryWait: options.maxRetryWait ?? DEFAULT_MAX_RETRY_WAIT,
      headers: {
        ...(agent ? { "User-Agent": agent } : {}),
        ...options.headers,
      },
    };
  }

  async send<T>(build: () => Call, options: RequestOptions = {}): Promise<T> {
    const call = build();
    const { settings } = this;
    const auth = call.auth ?? "required";
    const headers: Record<string, string> = { ...settings.headers };
    for (const [key, value] of Object.entries(call.headers ?? {})) {
      if (value !== undefined) headers[key] = value;
    }
    Object.assign(headers, options.headers);
    if (auth !== "none" && settings.apiKey) {
      headers.Authorization = `Bearer ${settings.apiKey}`;
    } else if (auth === "required") {
      throw new MissingAPIKeyError(
        "This call needs an API key: pass apiKey to new Qrdx() or set QRDX_API_KEY."
      );
    }
    let body: string | undefined;
    if (call.body !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(call.body);
    }
    const url = settings.baseUrl + call.path + queryString(call.query);
    const timeout = Math.max(
      options.timeout ?? settings.timeout,
      options.timeout === undefined ? (call.minTimeout ?? 0) : 0
    );
    const maxRetries = options.maxRetries ?? settings.maxRetries;
    const retrySafe =
      call.retrySafe ??
      (call.method === "GET" ||
        call.method === "PATCH" ||
        call.method === "DELETE");
    const { signal } = options;

    for (let attempt = 0; ; attempt++) {
      if (signal?.aborted) throw signal.reason;
      let outcome: Outcome;
      try {
        outcome = await this.attempt(call, url, headers, body, timeout, signal);
      } catch (error) {
        if (signal?.aborted) throw signal.reason;
        // A body that isn't what the API sends isn't a dropped connection
        if (
          error instanceof QrdxError &&
          !(error instanceof APIConnectionError)
        ) {
          throw error;
        }
        const delay = retryDelay(attempt, maxRetries, retrySafe, settings);
        if (delay === undefined) throw connectionError(call, url, error);
        await sleep(delay, signal);
        continue;
      }
      if (outcome.kind === "done") return outcome.value as T;
      const delay = retryDelay(
        attempt,
        maxRetries,
        retrySafe,
        settings,
        outcome.response
      );
      if (delay === undefined) throw apiError(outcome.response, outcome.body);
      await sleep(delay, signal);
    }
  }

  /** One request and its body, within `timeout`. */
  private async attempt(
    call: Call,
    url: string,
    headers: Record<string, string>,
    body: string | undefined,
    timeout: number,
    signal: AbortSignal | undefined
  ): Promise<Outcome> {
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort(new APITimeoutError(`No answer within ${timeout} ms`));
    }, timeout);
    const onAbort = () => controller.abort(signal?.reason);
    signal?.addEventListener("abort", onAbort, { once: true });
    try {
      const response = await this.settings.fetch(url, {
        method: call.method,
        headers,
        body,
        signal: controller.signal,
      });
      if (response.status >= 400) {
        return { kind: "error", response, body: await response.text() };
      }
      return { kind: "done", value: await read(call, response) };
    } catch (error) {
      if (timedOut) {
        throw new APITimeoutError(
          `${call.method} ${url}: no answer within ${timeout} ms`
        );
      }
      throw error;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    }
  }
}

/** Milliseconds to wait before retrying, or undefined to stop. */
function retryDelay(
  attempt: number,
  maxRetries: number,
  retrySafe: boolean,
  settings: Settings,
  response?: Response
): number | undefined {
  if (attempt >= maxRetries) return undefined;
  const backoff = Math.min(1000 * 2 ** attempt, 8000) * (1 + Math.random() / 4);
  if (!response) return retrySafe ? backoff : undefined;
  const after = parseRetryAfter(response.headers.get("retry-after"));
  if (response.status === 429) {
    if (after === undefined) return backoff;
    return after * 1000 <= settings.maxRetryWait ? after * 1000 : undefined;
  }
  if (RETRY_STATUSES.has(response.status) && retrySafe) {
    return after === undefined
      ? backoff
      : Math.min(after * 1000, settings.maxRetryWait);
  }
  return undefined;
}

function connectionError(call: Call, url: string, error: unknown): QrdxError {
  if (error instanceof APIConnectionError) return error;
  const reason = error instanceof Error ? error.message : String(error);
  return new APIConnectionError(`${call.method} ${url}: ${reason}`, {
    cause: error,
  });
}

function apiError(response: Response, text: string): QrdxError {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = undefined;
  }
  const body = isRecord(parsed) ? parsed : {};
  const code = body.code ?? body.error ?? "UNKNOWN";
  const message =
    body.message ??
    body.error_description ??
    (response.statusText || `HTTP ${response.status}`);
  const ErrorClass = errorClassFor(response.status);
  return new ErrorClass({
    status: response.status,
    code: String(code),
    message: String(message),
    body,
    headers: response.headers,
    retryAfter: parseRetryAfter(response.headers.get("retry-after")),
  });
}

async function read(call: Call, response: Response): Promise<unknown> {
  if (call.read === "none") {
    await response.arrayBuffer();
    return undefined;
  }
  if (call.read === "image") {
    return new Image(
      new Uint8Array(await response.arrayBuffer()),
      response.headers.get("content-type") ?? "application/octet-stream"
    );
  }
  const text = await response.text();
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new QrdxError(
      `${call.method} ${call.path} answered ${response.status} with a body that isn't JSON`
    );
  }
  if (call.read === "json") return body;
  if (!(isRecord(body) && "data" in body)) {
    throw new QrdxError(
      `${call.method} ${call.path} answered ${response.status} without "data"`
    );
  }
  if (call.read === "data") return body.data;
  const pagination = body.pagination;
  if (!(Array.isArray(body.data) && isRecord(pagination))) {
    throw new QrdxError(
      `${call.method} ${call.path} answered ${response.status} without a page`
    );
  }
  return new Page(
    body.data,
    Number(pagination.total),
    Number(pagination.limit),
    Number(pagination.offset)
  );
}
