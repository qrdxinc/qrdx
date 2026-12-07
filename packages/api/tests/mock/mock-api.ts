// A mock of the QRdx API built from apps/app/public/openapi.json: it finds
// the operation for each request, validates the path, query, headers and
// body against the document's schemas with ajv, checks the key the
// operation needs, and answers with the document's own examples. Tests
// queue other answers (errors, pages, dropped connections) per operation.
// It never touches the network.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import Ajv2020, { type ValidateFunction } from "ajv/dist/2020.js";
import addFormatsModule from "ajv-formats";

type Json = Record<string, any>;

export const DOCUMENT_PATH = join(
  import.meta.dirname,
  "..",
  "..",
  "..",
  "..",
  "apps",
  "app",
  "public",
  "openapi.json"
);
export const document: Json = JSON.parse(readFileSync(DOCUMENT_PATH, "utf8"));
/** The path the document's server puts before every operation's path. */
export const BASE_PATH = new URL(document.servers[0].url).pathname;
/** An API key the mock accepts; it is not a real key. */
export const FAKE_KEY = `qrdx_${"0".repeat(36)}fake`;

const METHODS = ["get", "post", "put", "patch", "delete"] as const;

// Media types for the `format` or `type` a request asks an image in
const FORMAT_TYPES: Record<string, string> = {
  svg: "image/svg+xml",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  bmp: "image/bmp",
  ico: "image/vnd.microsoft.icon",
  tiff: "image/tiff",
  "tiff-cmyk": "image/tiff",
  eps: "application/postscript",
  jpg: "image/jpeg",
  avif: "image/avif",
  pdf: "application/pdf",
  json: "application/json",
};

/** `#/components/…` refs, pointed at the components registered as `openapi.json`. */
function rewriteRefs(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(rewriteRefs);
  if (value && typeof value === "object") {
    const out: Json = {};
    for (const [key, item] of Object.entries(value)) {
      out[key] =
        key === "$ref" && typeof item === "string" && item.startsWith("#/")
          ? `openapi.json${item}`
          : rewriteRefs(item);
    }
    return out;
  }
  return value;
}

function makeAjv(coerceTypes: boolean) {
  const ajv = new Ajv2020({
    strict: false,
    allErrors: true,
    coerceTypes,
  });
  const addFormats = (addFormatsModule as any).default ?? addFormatsModule;
  addFormats(ajv);
  ajv.addSchema(
    { components: rewriteRefs(document.components) },
    "openapi.json"
  );
  return ajv;
}

const bodies = makeAjv(false);
const params = makeAjv(true);

function resolve(value: Json): Json {
  if (typeof value?.$ref !== "string") return value;
  const [, ...parts] = (value.$ref as string).split("/");
  let target: any = document;
  for (const part of parts) {
    target = target[part.replaceAll("~1", "/").replaceAll("~0", "~")];
  }
  return target;
}

interface Param {
  name: string;
  in: "path" | "query" | "header";
  required: boolean;
  validate: ValidateFunction;
}

export interface Operation {
  operationId: string;
  method: string;
  path: string;
  pattern: RegExp;
  pathNames: string[];
  params: Param[];
  body: ValidateFunction | undefined;
  bodyRequired: boolean;
  /** "required", "optional" or "none", from the operation's security */
  auth: "required" | "optional" | "none";
  responses: Json;
}

function compileOperations(): Operation[] {
  const operations: Operation[] = [];
  for (const [path, item] of Object.entries(document.paths as Json)) {
    for (const method of METHODS) {
      const operation = item[method];
      if (!operation) continue;
      const declared = [
        ...(item.parameters ?? []),
        ...(operation.parameters ?? []),
      ]
        .map(resolve)
        .map(
          (param): Param => ({
            name: param.name,
            in: param.in,
            required: Boolean(param.required) || param.in === "path",
            // Wrapped, so a coerced value ("50" for an integer) is checked as one
            validate: params.compile({
              type: "object",
              properties: { value: rewriteRefs(param.schema) as Json },
            }),
          })
        );
      const pathNames: string[] = [];
      const pattern = new RegExp(
        `^${path.replace(/\{([^}]+)\}/g, (_, name: string) => {
          pathNames.push(name);
          return "([^/]+)";
        })}$`
      );
      const json = operation.requestBody?.content?.["application/json"];
      const security: Json[] = operation.security ?? document.security ?? [];
      operations.push({
        operationId: operation.operationId,
        method: method.toUpperCase(),
        path,
        pattern,
        pathNames,
        params: declared,
        body: json
          ? bodies.compile(rewriteRefs(json.schema) as Json)
          : undefined,
        bodyRequired: Boolean(operation.requestBody?.required),
        auth:
          security.length === 0
            ? "none"
            : security.some((entry) => Object.keys(entry).length === 0)
              ? "optional"
              : "required",
        responses: operation.responses,
      });
    }
  }
  // Literal paths first: /hooks/sample before /hooks/{id}
  return operations.sort((a, b) => a.pathNames.length - b.pathNames.length);
}

export const operations = compileOperations();

/** Checks a value against one of the document's components, such as `CodeSummary`. */
export function schemaValidator(component: string): ValidateFunction {
  return bodies.compile({
    $ref: `openapi.json#/components/schemas/${component}`,
  });
}

/** A request as the mock saw it. */
export interface RecordedCall {
  operationId: string;
  method: string;
  url: URL;
  pathParams: Record<string, string>;
  query: Record<string, string>;
  headers: Headers;
  body: unknown;
}

/** An answer to queue: a status with a JSON body, or a raw one. */
export interface Reply {
  status: number;
  body?: unknown;
  raw?: string | Uint8Array;
  headers?: Record<string, string>;
}

export type Queued =
  | Reply
  | { networkError: string }
  | { hang: true }
  | ((call: RecordedCall) => Reply | Promise<Reply>);

export interface MockRequest {
  method: string;
  url: string;
  headers: Headers;
  body: string | undefined;
  signal?: AbortSignal | null;
}

export interface MockResponse {
  status: number;
  headers: Record<string, string>;
  body: Uint8Array;
}

/** An example of a response or a body: `example`, else the named or first of `examples`. */
export function exampleOf(content: Json, name?: string): unknown {
  if (name === undefined && "example" in content) return content.example;
  const examples: Json = content.examples ?? {};
  const key = name ?? Object.keys(examples)[0];
  if (key === undefined || !(key in examples)) {
    throw new Error(
      `No example ${name ?? ""} in ${JSON.stringify(Object.keys(examples))}`
    );
  }
  return resolve(examples[key]).value;
}

export function operation(operationId: string): Operation {
  const found = operations.find((op) => op.operationId === operationId);
  if (!found) throw new Error(`No operation ${operationId}`);
  return found;
}

/** A documented response's JSON example, such as an error: `example("getCode", 404)`. */
export function example(
  operationId: string,
  status: number,
  name?: string
): unknown {
  const response = resolve(operation(operationId).responses[status]);
  if (!response) throw new Error(`${operationId} has no ${status} response`);
  return exampleOf(response.content["application/json"], name);
}

function errors(validate: ValidateFunction): string {
  return (validate.errors ?? [])
    .map((error) => `${error.instancePath || "/"} ${error.message}`)
    .join("; ");
}

function encode(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

function json(
  status: number,
  body: unknown,
  headers: Record<string, string> = {}
): MockResponse {
  return {
    status,
    headers: { "content-type": "application/json", ...headers },
    body: encode(JSON.stringify(body)),
  };
}

/** The media type a request asks its image in: `format` (QR codes, art) or `type` (barcodes). */
function requestedType(call: RecordedCall): string | undefined {
  const body = call.body as Json | undefined;
  const candidates = [call.query.format, call.query.type, body?.type];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate in FORMAT_TYPES)
      return FORMAT_TYPES[candidate];
  }
  return undefined;
}

/** The document's success answer for a call: its example, in the requested format. */
function documented(op: Operation, call: RecordedCall): MockResponse {
  const statuses = Object.keys(op.responses).filter((status) =>
    status.startsWith("2")
  );
  const status =
    op.method === "POST" && statuses.includes("201")
      ? "201"
      : statuses.sort()[0];
  if (!status) throw new Error(`${op.operationId} has no 2xx response`);
  const response = resolve(op.responses[status]);
  const content: Json = response.content ?? {};
  const types = Object.keys(content);
  if (types.length === 0)
    return { status: Number(status), headers: {}, body: new Uint8Array() };
  const wanted = requestedType(call);
  const type = wanted && types.includes(wanted) ? wanted : (types[0] as string);
  const media = content[type];
  if (type === "application/json") {
    let body: unknown;
    const names = Object.keys(media.examples ?? {});
    if (names.length > 1) {
      // A list body answers with the example whose data is a list, and
      // `Prefer: return=minimal` with one the document names `…Minimal`
      // (createCodes' CodeSummary answers)
      const wantsList = Array.isArray(call.body);
      const wantsMinimal = /\breturn=minimal\b/i.test(
        call.headers.get("prefer") ?? ""
      );
      const name =
        names.find(
          (key) =>
            Array.isArray(resolve(media.examples[key]).value?.data) ===
              wantsList && key.endsWith("Minimal") === wantsMinimal
        ) ?? names[0];
      body = exampleOf(media, name);
    } else {
      body = exampleOf(media);
    }
    return json(Number(status), body);
  }
  const text =
    "example" in media || media.examples
      ? String(exampleOf(media))
      : `mock ${type}`;
  return {
    status: Number(status),
    headers: { "content-type": type },
    body: encode(text),
  };
}

export interface MockApi {
  /** Every request, in order. */
  calls: RecordedCall[];
  /** Requests that broke the document's rules; tests expect none. */
  problems: string[];
  /** Answers the next request to `operationId` with `reply` instead of the example. */
  queue(operationId: string, ...replies: Queued[]): void;
  handle(request: MockRequest): Promise<MockResponse>;
  /** A fetch for `new Qrdx({ fetch })`. */
  fetch: (input: string, init?: RequestInit) => Promise<Response>;
}

export function createMockApi(): MockApi {
  const calls: RecordedCall[] = [];
  const problems: string[] = [];
  const queued = new Map<string, Queued[]>();

  async function handle(request: MockRequest): Promise<MockResponse> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith(BASE_PATH)) {
      problems.push(
        `${request.method} ${url.pathname}: not under ${BASE_PATH}`
      );
      return json(404, {
        code: "NOT_FOUND",
        message: "Not under the base path",
        status: 404,
      });
    }
    const path = url.pathname.slice(BASE_PATH.length) || "/";
    let match: RegExpExecArray | null = null;
    const op = operations.find((candidate) => {
      if (candidate.method !== request.method) return false;
      match = candidate.pattern.exec(path);
      return match !== null;
    });
    if (!(op && match)) {
      problems.push(`${request.method} ${path}: no such operation`);
      return json(404, {
        code: "NOT_FOUND",
        message: "No such operation",
        status: 404,
      });
    }
    const values: string[] = (match as RegExpExecArray).slice(1);
    const pathParams = Object.fromEntries(
      op.pathNames.map((name, index) => [
        name,
        decodeURIComponent(values[index] ?? ""),
      ])
    );
    const query = Object.fromEntries(url.searchParams);
    let body: unknown;
    if (request.body !== undefined) {
      try {
        body = JSON.parse(request.body);
      } catch {
        body = request.body;
      }
    }
    const call: RecordedCall = {
      operationId: op.operationId,
      method: request.method,
      url,
      pathParams,
      query,
      headers: request.headers,
      body,
    };
    calls.push(call);

    // The request against the document
    const where = `${op.operationId} (${request.method} ${path})`;
    const issues: string[] = [];
    for (const name of url.searchParams.keys()) {
      if (url.searchParams.getAll(name).length > 1)
        issues.push(`query ${name} repeated`);
      if (
        !op.params.some((param) => param.in === "query" && param.name === name)
      ) {
        issues.push(`unknown query parameter ${name}`);
      }
    }
    for (const param of op.params) {
      const raw =
        param.in === "path"
          ? pathParams[param.name]
          : param.in === "query"
            ? query[param.name]
            : (request.headers.get(param.name) ?? undefined);
      if (raw === undefined) {
        if (param.required) issues.push(`missing ${param.in} ${param.name}`);
        continue;
      }
      if (!param.validate({ value: raw })) {
        issues.push(
          `${param.in} ${param.name}=${JSON.stringify(raw)}: ${errors(param.validate)}`
        );
      }
    }
    if (op.body) {
      if (request.body === undefined) {
        if (op.bodyRequired) issues.push("missing body");
      } else {
        const type = request.headers.get("content-type") ?? "";
        if (!type.startsWith("application/json"))
          issues.push(`body sent as ${type || "no content type"}`);
        if (!op.body(body)) issues.push(`body: ${errors(op.body)}`);
      }
    } else if (request.body !== undefined) {
      issues.push("a body on an operation that takes none");
    }
    const authorization = request.headers.get("authorization");
    if (authorization !== null && !/^Bearer \S+$/.test(authorization)) {
      issues.push(`Authorization isn't "Bearer <key>": ${authorization}`);
    }
    if (issues.length > 0) {
      problems.push(...issues.map((problem) => `${where}: ${problem}`));
      return json(400, {
        code: "VALIDATION_ERROR",
        message: `The mock refused the request: ${issues.join("; ")}`,
        status: 400,
      });
    }
    if (op.auth === "required" && authorization === null) {
      return json(401, example(op.operationId, 401, "UNAUTHORIZED"), {
        "www-authenticate": "Bearer",
      });
    }

    // The answer
    const next = queued.get(op.operationId)?.shift();
    if (next === undefined) return documented(op, call);
    if (typeof next === "function") return toResponse(await next(call));
    if ("networkError" in next) throw new TypeError(next.networkError);
    if ("hang" in next) {
      return await new Promise<MockResponse>((_, reject) => {
        const signal = request.signal;
        if (!signal) return;
        if (signal.aborted) reject(signal.reason);
        signal.addEventListener("abort", () => reject(signal.reason), {
          once: true,
        });
      });
    }
    return toResponse(next);
  }

  function toResponse(reply: Reply): MockResponse {
    if (reply.raw !== undefined) {
      return {
        status: reply.status,
        headers: reply.headers ?? {},
        body: typeof reply.raw === "string" ? encode(reply.raw) : reply.raw,
      };
    }
    if (reply.body === undefined) {
      return {
        status: reply.status,
        headers: reply.headers ?? {},
        body: new Uint8Array(),
      };
    }
    return json(reply.status, reply.body, reply.headers);
  }

  return {
    calls,
    problems,
    queue(operationId, ...replies) {
      operation(operationId);
      queued.set(operationId, [...(queued.get(operationId) ?? []), ...replies]);
    },
    handle,
    async fetch(input, init = {}) {
      const answer = await handle({
        method: init.method ?? "GET",
        url: input,
        headers: new Headers(init.headers),
        body: typeof init.body === "string" ? init.body : undefined,
        signal: init.signal,
      });
      const empty = answer.status === 204 || answer.status === 304;
      return new Response(
        empty ? null : (answer.body as Uint8Array<ArrayBuffer>),
        {
          status: answer.status,
          headers: answer.headers,
        }
      );
    },
  };
}
