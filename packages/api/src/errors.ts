// The errors @qrdx/api throws. Every one is a QrdxError; an answer from the
// API with an error status is an APIError, with a class per status.

/** Base class of every error @qrdx/api throws. */
export class QrdxError extends Error {
  override name = "QrdxError";
}

/** The call needs an API key and the client has none (`apiKey` or `QRDX_API_KEY`). */
export class MissingAPIKeyError extends QrdxError {
  override name = "MissingAPIKeyError";
}

/** The API couldn't be reached (a network error), after any retries. */
export class APIConnectionError extends QrdxError {
  override name = "APIConnectionError";
}

/** No answer within `timeout`, after any retries. */
export class APITimeoutError extends APIConnectionError {
  override name = "APITimeoutError";
}

export interface APIErrorInit {
  status: number;
  code: string;
  message: string;
  body: Record<string, unknown>;
  headers: Headers;
  retryAfter: number | undefined;
}

/**
 * The QRdx API answered with an error.
 *
 * `status` is the HTTP status and `code` the API's stable error code
 * (`VALIDATION_ERROR`, `RATE_LIMITED`…, listed at
 * https://qrdx.dev/docs/developers/errors); `message` is written for people
 * and may be reworded. `body` is the whole error response (its `data` holds
 * details such as `data.details` for validation errors), `headers` the
 * response headers, and `retryAfter` the seconds `Retry-After` asked for,
 * when it was sent.
 */
export class APIError extends QrdxError {
  override name = "APIError";
  readonly status: number;
  readonly code: string;
  readonly body: Record<string, unknown>;
  readonly headers: Headers;
  /** Seconds, from `Retry-After`. */
  readonly retryAfter: number | undefined;

  constructor(init: APIErrorInit) {
    super(`${init.status} ${init.code}: ${init.message}`);
    this.status = init.status;
    this.code = init.code;
    this.body = init.body;
    this.headers = init.headers;
    this.retryAfter = init.retryAfter;
  }
}

/** 400: `VALIDATION_ERROR`, `INVALID_SLUG`, `DOMAIN_NOT_VERIFIED` and the like. */
export class BadRequestError extends APIError {
  override name = "BadRequestError";
}

/** 401: `UNAUTHORIZED` (no key) or `INVALID_TOKEN` (unknown, revoked or expired). */
export class AuthenticationError extends APIError {
  override name = "AuthenticationError";
}

/** 402: `PLAN_REQUIRED`, `LIMIT_REACHED`, `CODE_FROZEN` or `AI_ART_CREDITS_EXHAUSTED`. */
export class PaymentRequiredError extends APIError {
  override name = "PaymentRequiredError";
}

/** 403: `INSUFFICIENT_SCOPE`, `FORBIDDEN` and the like. */
export class PermissionDeniedError extends APIError {
  override name = "PermissionDeniedError";
}

/** 404: `NOT_FOUND` or `INVALID_SID`. */
export class NotFoundError extends APIError {
  override name = "NotFoundError";
}

/** 409: `SLUG_TAKEN`, `NO_CUSTOM_DOMAIN`, `PATH_ALIAS_TAKEN` or `PATH_ALIAS_LIMIT`. */
export class ConflictError extends APIError {
  override name = "ConflictError";
}

/** 413: `PAYLOAD_TOO_LARGE` or `AI_ART_IMAGE_TOO_LARGE`. */
export class PayloadTooLargeError extends APIError {
  override name = "PayloadTooLargeError";
}

/** 415: `UNSUPPORTED_MEDIA_TYPE`. */
export class UnsupportedMediaTypeError extends APIError {
  override name = "UnsupportedMediaTypeError";
}

/** 422: `UNSAFE_DESTINATION` (the destination URL is flagged). */
export class UnprocessableEntityError extends APIError {
  override name = "UnprocessableEntityError";
}

/** 429: `RATE_LIMITED` and the AI art limits. `retryAfter` is in seconds. */
export class RateLimitError extends APIError {
  override name = "RateLimitError";
}

/** 5xx: `INTERNAL_ERROR`, `UNAVAILABLE`, the AI art failures and the like. */
export class InternalServerError extends APIError {
  override name = "InternalServerError";
}

const BY_STATUS: Record<number, typeof APIError> = {
  400: BadRequestError,
  401: AuthenticationError,
  402: PaymentRequiredError,
  403: PermissionDeniedError,
  404: NotFoundError,
  409: ConflictError,
  413: PayloadTooLargeError,
  415: UnsupportedMediaTypeError,
  422: UnprocessableEntityError,
  429: RateLimitError,
};

/** The error class for an HTTP status. */
export function errorClassFor(status: number): typeof APIError {
  return BY_STATUS[status] ?? (status >= 500 ? InternalServerError : APIError);
}
