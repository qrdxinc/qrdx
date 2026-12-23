// `new Qrdx()`: the QRdx REST API's 36 operations, grouped by the API's tags.
// Method names follow the Python client (sdks/python), in camelCase.
import {
  type Call,
  type ClientOptions,
  type Image,
  type Page,
  paginate,
  type RequestOptions,
  Transport,
} from "./core";
import type {
  ArtResult,
  Barcode,
  BarcodeImageParams,
  BrandKit,
  Code,
  CodeSummary,
  CommunityItem,
  CommunityItemDetail,
  Conversion,
  CreateArtInput,
  CreateBarcodeInput,
  CreateCodeInput,
  CreateConversionInput,
  CreatedHook,
  Deleted,
  HealthParams,
  HealthReport,
  Hook,
  HookEvent,
  ListBarcodesParams,
  ListCodesParams,
  ListCommunityParams,
  PathAlias,
  Profile,
  QRImageQueryParams,
  RenderBarcodeBody,
  ScanAnalytics,
  ScanEvent,
  ScanRange,
  ScansParams,
  Style,
  Theme,
  UpdateBarcodeInput,
  UpdateCodeInput,
  WebhookEvent,
} from "./types";

/** Options for `codes.create`, `codes.createMany` and `codes.createManyMinimal`. */
export interface CreateCodeOptions extends RequestOptions {
  /** Sent as `Idempotency-Key`. Defaults to a new UUID per call, kept across its retries. */
  idempotencyKey?: string;
}

/** Options for `render()`: the `GET /qr` query, with the design as an object. */
export interface RenderOptions extends QRImageQueryParams {
  /** The design, sent as `style` JSON: the same fields as a saved theme. */
  style?: Style;
  /**
   * Fill the design fields you leave out with the engine's defaults (circle
   * dots, gear eyes, circle centres, margin 0, level Q), as the `qrdx`
   * package draws them. True by default; false leaves them to `GET /qr`'s
   * own (square shapes, margin 4). Ignored with `item`, which brings its own.
   */
  engineDefaults?: boolean;
}

/** What `barcodes.render` draws, and whether it sends `GET` or `POST /barcode`. */
export interface RenderBarcodeInput extends RenderBarcodeBody {
  /** `GET` (default; cacheable) or `POST`, which keeps `data` out of URLs and logs. */
  method?: "GET" | "POST";
}

/** The body of `hooks.create`. */
export interface CreateHookInput {
  /** Where QRdx posts the events. */
  targetUrl: string;
  /** The events to subscribe to, such as `["scan.created"]`. */
  events: HookEvent[];
}

// What the engine draws when a design leaves these out; GET /qr's own
// defaults differ (square shapes, margin 4), so render() sends them.
const ENGINE_DEFAULTS = {
  bodyPattern: "circle",
  cornerEyePattern: "gear",
  cornerEyeDotPattern: "circle",
  margin: 0,
  level: "Q",
} as const satisfies Style;
// AI art takes up to a minute
const ART_TIMEOUT = 90_000;

function id(value: string): string {
  if (typeof value !== "string" || value === "") {
    throw new TypeError("An id must be a non-empty string");
  }
  return encodeURIComponent(value);
}

/** `changes`, or a TypeError when it changes nothing. */
function someFields<T extends object>(changes: T): T {
  if (!Object.values(changes ?? {}).some((value) => value !== undefined)) {
    throw new TypeError("update needs at least one field to change");
  }
  return changes;
}

/** A UUID for `Idempotency-Key`; `crypto.randomUUID` is missing outside secure browser contexts. */
function uuid(): string {
  const { crypto } = globalThis;
  if (typeof crypto?.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  // Version 4 and the RFC 9562 variant
  bytes[6] = ((bytes[6] ?? 0) % 16) + 0x40;
  bytes[8] = ((bytes[8] ?? 0) % 64) + 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"));
  return `${hex.slice(0, 4).join("")}-${hex.slice(4, 6).join("")}-${hex.slice(6, 8).join("")}-${hex.slice(8, 10).join("")}-${hex.slice(10).join("")}`;
}

function createHeaders(options: CreateCodeOptions, minimal = false) {
  return {
    // One key per call, so a retry after a timeout never creates codes twice
    "Idempotency-Key": options.idempotencyKey ?? uuid(),
    Prefer: minimal ? "return=minimal" : undefined,
  };
}

function atLeastOne<T>(inputs: T[]): T[] {
  if (!Array.isArray(inputs) || inputs.length === 0) {
    throw new TypeError("createMany needs at least one code");
  }
  return inputs;
}

function requestOptions(options: CreateCodeOptions): RequestOptions {
  const { idempotencyKey: _key, ...rest } = options;
  return rest;
}

/**
 * The QRdx REST API (https://qrdx.dev/docs/developers/rest-api).
 *
 * ```ts
 * const qrdx = new Qrdx({ apiKey: process.env.QRDX_API_KEY });
 * const code = await qrdx.codes.create({ destinationUrl: "https://example.com/menu" });
 * ```
 *
 * 429 answers, and 5xx answers to calls that are safe to repeat, are retried
 * `maxRetries` times, honouring `Retry-After` up to `maxRetryWait`.
 */
export class Qrdx {
  readonly codes: Codes;
  readonly aliases: Aliases;
  readonly conversions: Conversions;
  readonly hooks: Hooks;
  readonly actions: Actions;
  readonly themes: Themes;
  readonly barcodes: Barcodes;
  readonly community: Community;
  readonly art: Art;
  private readonly transport: Transport;

  constructor(options: ClientOptions = {}) {
    this.transport = new Transport(options);
    const send = <T>(build: () => Call, requestOptions?: RequestOptions) =>
      this.transport.send<T>(build, requestOptions);
    this.codes = new Codes(send);
    this.aliases = new Aliases(send);
    this.conversions = new Conversions(send);
    this.hooks = new Hooks(send);
    this.actions = new Actions(send);
    this.themes = new Themes(send);
    this.barcodes = new Barcodes(send);
    this.community = new Community(send);
    this.art = new Art(send);
  }

  /** The API's address this client calls. */
  get baseUrl(): string {
    return this.transport.settings.baseUrl;
  }

  /**
   * A QR code drawn by the API (`GET /qr`): every style, every format. No key
   * is needed, and none is sent, except with `logoFileId` (a logo uploaded to
   * the workspace).
   *
   * ```ts
   * const svg = await qrdx.render("https://qrdx.dev", { style: { fgColor: "#155dfc" } });
   * svg.text(); // "<svg …"
   * ```
   */
  render(
    value: string,
    options: RenderOptions = {},
    requestOptions?: RequestOptions
  ): Promise<Image> {
    return this.transport.send(() => {
      const { style, engineDefaults = true, ...query } = options;
      const design: Style | undefined =
        engineDefaults && !query.item
          ? { ...ENGINE_DEFAULTS, ...style }
          : style;
      const hasDesign = design !== undefined && Object.keys(design).length > 0;
      return {
        method: "GET",
        path: "/qr",
        query: {
          data: value,
          ...query,
          style: hasDesign ? JSON.stringify(design) : undefined,
        },
        // GET /qr limits by IP address; a key would only expose it
        auth: query.logoFileId ? "required" : "none",
        read: "image",
      };
    }, requestOptions);
  }

  /** The user the key or token acts for (`GET /me`). */
  me(options?: RequestOptions): Promise<Profile> {
    return this.transport.send(
      () => ({ method: "GET", path: "/me", read: "data" }),
      options
    );
  }
}

// Calls are built inside send, so a bad argument rejects the promise
type Send = <T>(build: () => Call, options?: RequestOptions) => Promise<T>;

abstract class Resource {
  protected readonly send: Send;

  constructor(send: Send) {
    this.send = send;
  }
}

/** Dynamic codes: `qrdx.codes`. */
export class Codes extends Resource {
  /** One page of codes (`GET /codes`). `status` is `active` (default), `archived` or `all`. */
  list(
    params: ListCodesParams = {},
    options?: RequestOptions
  ): Promise<Page<Code>> {
    return this.send(
      () => ({
        method: "GET",
        path: "/codes",
        query: { ...params },
        read: "page",
      }),
      options
    );
  }

  /** Every code, page by page: `for await (const code of qrdx.codes.iterate())`. */
  iterate(
    params: Omit<ListCodesParams, "limit" | "offset"> & {
      pageSize?: number;
    } = {},
    options?: RequestOptions
  ): AsyncGenerator<Code, void, undefined> {
    const { pageSize = 100, ...query } = params;
    return paginate((offset) =>
      this.list({ ...query, limit: pageSize, offset }, options)
    );
  }

  /**
   * Creates a dynamic code (`POST /codes`). Its `shortLink` is what the QR code
   * encodes. Each call sends an `Idempotency-Key`, so a retry after a timeout
   * returns the code the first try made.
   */
  create(
    input: CreateCodeInput,
    options: CreateCodeOptions = {}
  ): Promise<Code> {
    return this.send(
      () => ({
        method: "POST",
        path: "/codes",
        body: input,
        headers: createHeaders(options),
        retrySafe: true,
        read: "data",
      }),
      requestOptions(options)
    );
  }

  /** Creates up to 1,000 codes in one request, all or nothing (Pro). */
  createMany(
    inputs: CreateCodeInput[],
    options: CreateCodeOptions = {}
  ): Promise<Code[]> {
    return this.send(
      () => ({
        method: "POST",
        path: "/codes",
        body: atLeastOne(inputs),
        headers: createHeaders(options),
        retrySafe: true,
        read: "data",
      }),
      requestOptions(options)
    );
  }

  /**
   * `createMany` with `Prefer: return=minimal`: each code comes back as a
   * `CodeSummary` (id, links, destination, title, status, creation time),
   * without its design, so a large batch answers faster and stays under the
   * 4 MB a response can carry. `get` returns a code in full.
   */
  createManyMinimal(
    inputs: CreateCodeInput[],
    options: CreateCodeOptions = {}
  ): Promise<CodeSummary[]> {
    return this.send(
      () => ({
        method: "POST",
        path: "/codes",
        body: atLeastOne(inputs),
        headers: createHeaders(options, true),
        retrySafe: true,
        read: "data",
      }),
      requestOptions(options)
    );
  }

  get(codeId: string, options?: RequestOptions): Promise<Code> {
    return this.send(
      () => ({ method: "GET", path: `/codes/${id(codeId)}`, read: "data" }),
      options
    );
  }

  /** Changes a code (`PATCH /codes/{id}`): only the fields you pass are sent. */
  update(
    codeId: string,
    changes: UpdateCodeInput,
    options?: RequestOptions
  ): Promise<Code> {
    return this.send(
      () => ({
        method: "PATCH",
        path: `/codes/${id(codeId)}`,
        body: someFields(changes),
        read: "data",
      }),
      options
    );
  }

  delete(codeId: string, options?: RequestOptions): Promise<Deleted> {
    return this.send(
      () => ({ method: "DELETE", path: `/codes/${id(codeId)}`, read: "data" }),
      options
    );
  }

  /** Scan analytics for a range (`GET /codes/{id}/scans`); `limit` above 0 adds individual scans. */
  scans(
    codeId: string,
    params: ScansParams = {},
    options?: RequestOptions
  ): Promise<ScanAnalytics> {
    return this.send(
      () => ({
        method: "GET",
        path: `/codes/${id(codeId)}/scans`,
        query: { ...params },
        read: "data",
      }),
      options
    );
  }

  /**
   * The workspace's live codes that won't work for someone scanning them,
   * the worst first (`GET /health`): the dashboard's Health page as data.
   */
  health(
    params: HealthParams = {},
    options?: RequestOptions
  ): Promise<HealthReport> {
    return this.send(
      () => ({
        method: "GET",
        path: "/health",
        query: { ...params },
        read: "data",
      }),
      options
    );
  }

  /** Every individual scan in the range, newest first, following `nextBefore`. */
  async *iterateScanEvents(
    codeId: string,
    params: { range?: ScanRange; pageSize?: number } = {},
    options?: RequestOptions
  ): AsyncGenerator<ScanEvent, void, undefined> {
    const { range, pageSize = 500 } = params;
    let before: string | undefined;
    while (true) {
      const result = await this.scans(
        codeId,
        { range, limit: pageSize, before },
        options
      );
      yield* result.events ?? [];
      before = result.nextBefore ?? undefined;
      if (!before) return;
    }
  }
}

/** Path aliases: old links on a code's custom domain (`qrdx.aliases`). */
export class Aliases extends Resource {
  list(codeId: string, options?: RequestOptions): Promise<PathAlias[]> {
    return this.send(
      () => ({
        method: "GET",
        path: `/codes/${id(codeId)}/aliases`,
        read: "data",
      }),
      options
    );
  }

  /** Makes `path` (such as `/r/abc`, or the whole old link) on the code's custom domain open the code. */
  add(
    codeId: string,
    path: string,
    options?: RequestOptions
  ): Promise<PathAlias> {
    // Adding an alias the code already has answers 200 with it, so a retry is safe
    return this.send(
      () => ({
        method: "POST",
        path: `/codes/${id(codeId)}/aliases`,
        body: { path },
        retrySafe: true,
        read: "data",
      }),
      options
    );
  }

  delete(
    codeId: string,
    aliasId: string,
    options?: RequestOptions
  ): Promise<Deleted> {
    return this.send(
      () => ({
        method: "DELETE",
        path: `/codes/${id(codeId)}/aliases/${id(aliasId)}`,
        read: "data",
      }),
      options
    );
  }
}

/** Conversion tracking (Business): `qrdx.conversions`. */
export class Conversions extends Resource {
  /**
   * Reports a conversion (`POST /conversions`), by the scan's `sid` or the code
   * id as `code`. With your own `id` (an order id), a repeat is answered with
   * `duplicate: true`, so the call is retried on a server error. The key is
   * sent when the client has one; a `sid` alone needs none.
   */
  create(
    input: CreateConversionInput,
    options?: RequestOptions
  ): Promise<Conversion> {
    return this.send(
      () => ({
        method: "POST",
        path: "/conversions",
        body: input,
        auth: "optional",
        retrySafe: input.id !== undefined,
        read: "json",
      }),
      options
    );
  }
}

/** REST hooks: event subscriptions (`qrdx.hooks`). Hooks use snake_case, as the API sends them. */
export class Hooks extends Resource {
  list(options?: RequestOptions): Promise<Hook[]> {
    return this.send(
      () => ({ method: "GET", path: "/hooks", read: "data" }),
      options
    );
  }

  /** Subscribes `targetUrl` to `events`. The answer's `secret` is shown only once. */
  create(
    input: CreateHookInput,
    options?: RequestOptions
  ): Promise<CreatedHook> {
    return this.send(() => {
      if (!Array.isArray(input.events)) {
        throw new TypeError(
          'events must be a list of event names, such as ["scan.created"]'
        );
      }
      return {
        method: "POST",
        path: "/hooks",
        body: { target_url: input.targetUrl, events: input.events },
        read: "json",
      };
    }, options);
  }

  get(hookId: string, options?: RequestOptions): Promise<Hook> {
    return this.send(
      () => ({ method: "GET", path: `/hooks/${id(hookId)}`, read: "data" }),
      options
    );
  }

  delete(hookId: string, options?: RequestOptions): Promise<void> {
    return this.send(
      () => ({ method: "DELETE", path: `/hooks/${id(hookId)}`, read: "none" }),
      options
    );
  }

  /** Sample payloads of `event`, shaped like real deliveries (`GET /hooks/sample`). */
  samples(event: HookEvent, options?: RequestOptions): Promise<WebhookEvent[]> {
    return this.send(
      () => ({
        method: "GET",
        path: "/hooks/sample",
        query: { event },
        read: "json",
      }),
      options
    );
  }

  /** Sample payloads for a named Zapier or Make trigger (`GET /hooks/triggers/{trigger}`). */
  triggerSamples(
    trigger: string,
    options?: RequestOptions
  ): Promise<WebhookEvent[]> {
    return this.send(
      () => ({
        method: "GET",
        path: `/hooks/triggers/${id(trigger)}`,
        read: "json",
      }),
      options
    );
  }

  /** Subscribes `targetUrl` to one named trigger. The answer's `secret` is shown only once. */
  subscribeTrigger(
    trigger: string,
    targetUrl: string,
    options?: RequestOptions
  ): Promise<CreatedHook> {
    return this.send(() => {
      if (typeof targetUrl !== "string" || targetUrl === "") {
        throw new TypeError("targetUrl must be a non-empty string");
      }
      return {
        method: "POST",
        path: `/hooks/triggers/${id(trigger)}`,
        body: { target_url: targetUrl },
        read: "json",
      };
    }, options);
  }

  /** Unsubscribes a named trigger (`DELETE /hooks/triggers/{trigger}/{id}`). */
  unsubscribeTrigger(
    trigger: string,
    hookId: string,
    options?: RequestOptions
  ): Promise<void> {
    return this.send(
      () => ({
        method: "DELETE",
        path: `/hooks/triggers/${id(trigger)}/${id(hookId)}`,
        read: "none",
      }),
      options
    );
  }
}

/** Zapier and Make actions (`qrdx.actions`). */
export class Actions extends Resource {
  /**
   * Runs one named action (`POST /actions/{action}`): create or update a
   * dynamic code, or return a QR image URL.
   */
  run(
    action: string,
    body: Record<string, unknown>,
    options?: RequestOptions
  ): Promise<unknown> {
    return this.send(() => {
      if (body === null || typeof body !== "object" || Array.isArray(body)) {
        throw new TypeError("action body must be an object");
      }
      return {
        method: "POST",
        path: `/actions/${id(action)}`,
        body,
        read: "data",
      };
    }, options);
  }
}

/** Saved themes (`qrdx.themes`). */
export class Themes extends Resource {
  list(options?: RequestOptions): Promise<Theme[]> {
    return this.send(
      () => ({ method: "GET", path: "/themes", read: "data" }),
      options
    );
  }

  get(themeId: string, options?: RequestOptions): Promise<Theme> {
    return this.send(
      () => ({ method: "GET", path: `/themes/${id(themeId)}`, read: "data" }),
      options
    );
  }

  /** The workspace Brand Kit (`GET /brand-kit`). */
  brandKit(options?: RequestOptions): Promise<BrandKit> {
    return this.send(
      () => ({ method: "GET", path: "/brand-kit", read: "data" }),
      options
    );
  }
}

/** Barcodes: images (no key) and saved barcodes (`qrdx.barcodes`). */
export class Barcodes extends Resource {
  /**
   * A barcode image, with no key: `GET /barcode`, or `POST /barcode` with
   * `method: "POST"`, which keeps `data` out of URLs and logs (and isn't cached).
   */
  render(input: RenderBarcodeInput, options?: RequestOptions): Promise<Image> {
    return this.send(() => barcodeImageCall(input), options);
  }

  /** One page of saved barcodes. `status` is `active` (default) or `trash`. */
  list(
    params: ListBarcodesParams = {},
    options?: RequestOptions
  ): Promise<Page<Barcode>> {
    return this.send(
      () => ({
        method: "GET",
        path: "/barcodes",
        query: { ...params },
        read: "page",
      }),
      options
    );
  }

  /** Every saved barcode, page by page. */
  iterate(
    params: Omit<ListBarcodesParams, "limit" | "offset"> & {
      pageSize?: number;
    } = {},
    options?: RequestOptions
  ): AsyncGenerator<Barcode, void, undefined> {
    const { pageSize = 100, ...query } = params;
    return paginate((offset) =>
      this.list({ ...query, limit: pageSize, offset }, options)
    );
  }

  /** Saves a barcode (`POST /barcodes`). Not retried on a server error: a repeat would save it twice. */
  create(
    input: CreateBarcodeInput,
    options?: RequestOptions
  ): Promise<Barcode> {
    return this.send(
      () => ({
        method: "POST",
        path: "/barcodes",
        body: input,
        retrySafe: false,
        read: "data",
      }),
      options
    );
  }

  get(barcodeId: string, options?: RequestOptions): Promise<Barcode> {
    return this.send(
      () => ({
        method: "GET",
        path: `/barcodes/${id(barcodeId)}`,
        read: "data",
      }),
      options
    );
  }

  update(
    barcodeId: string,
    changes: UpdateBarcodeInput,
    options?: RequestOptions
  ): Promise<Barcode> {
    return this.send(
      () => ({
        method: "PATCH",
        path: `/barcodes/${id(barcodeId)}`,
        body: someFields(changes),
        read: "data",
      }),
      options
    );
  }

  /** Moves a saved barcode to the trash. */
  delete(barcodeId: string, options?: RequestOptions): Promise<Deleted> {
    return this.send(
      () => ({
        method: "DELETE",
        path: `/barcodes/${id(barcodeId)}`,
        read: "data",
      }),
      options
    );
  }

  /** A saved barcode's image (`GET /barcodes/{id}/image`). */
  image(
    barcodeId: string,
    params: BarcodeImageParams = {},
    options?: RequestOptions
  ): Promise<Image> {
    return this.send(
      () => ({
        method: "GET",
        path: `/barcodes/${id(barcodeId)}/image`,
        query: { ...params },
        read: "image",
      }),
      options
    );
  }
}

/** Community frames, themes and templates, with no key (`qrdx.community`). */
export class Community extends Resource {
  list(
    params: ListCommunityParams = {},
    options?: RequestOptions
  ): Promise<Page<CommunityItem>> {
    return this.send(
      () => ({
        method: "GET",
        path: "/community/items",
        query: { ...params },
        auth: "none",
        read: "page",
      }),
      options
    );
  }

  /** Every item, page by page. */
  iterate(
    params: Omit<ListCommunityParams, "limit" | "offset"> & {
      pageSize?: number;
    } = {},
    options?: RequestOptions
  ): AsyncGenerator<CommunityItem, void, undefined> {
    const { pageSize = 50, ...query } = params;
    return paginate((offset) =>
      this.list({ ...query, limit: pageSize, offset }, options)
    );
  }

  /** One item, such as `frame:wifi-card`; draw a frame or theme with `qrdx.render(value, { item })`. */
  get(itemId: string, options?: RequestOptions): Promise<CommunityItemDetail> {
    return this.send(
      () => ({
        method: "GET",
        path: `/community/items/${id(itemId)}`,
        auth: "none",
        read: "data",
      }),
      options
    );
  }
}

/** AI QR art (`qrdx.art`). Each image uses one credit of the workspace's monthly allowance. */
export class Art extends Resource {
  /** Paints a QR code into AI artwork (`POST /art`): `data.imageUrl` is a PNG data URL. */
  create(input: CreateArtInput, options?: RequestOptions): Promise<ArtResult> {
    return this.send(() => artCall(input, "json"), options);
  }

  /** The same artwork as `create`, as PNG bytes (`POST /art?format=png`). */
  createPng(input: CreateArtInput, options?: RequestOptions): Promise<Image> {
    return this.send(() => artCall(input, "image"), options);
  }
}

function barcodeImageCall(input: RenderBarcodeInput): Call {
  const { method = "GET", ...body } = input;
  if (method === "POST") {
    return {
      method: "POST",
      path: "/barcode",
      body,
      auth: "none",
      retrySafe: true,
      read: "image",
    };
  }
  if (method !== "GET") {
    throw new TypeError('method must be "GET" or "POST"');
  }
  const { text, rotate, ...query } = body;
  return {
    method: "GET",
    path: "/barcode",
    query: {
      ...query,
      text: text === undefined ? undefined : String(text),
      rotate: rotate === undefined ? undefined : String(rotate),
    },
    auth: "none",
    read: "image",
  };
}

function artCall(input: CreateArtInput, read: "json" | "image"): Call {
  if (input.text === undefined && input.code === undefined) {
    throw new TypeError("art needs text or code");
  }
  return {
    method: "POST",
    path: "/art",
    query: read === "image" ? { format: "png" } : undefined,
    body: input,
    // A failed art call uses no credit, so a server error can be retried
    retrySafe: true,
    minTimeout: ART_TIMEOUT,
    read,
  };
}
