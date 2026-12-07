# frozen_string_literal: true

require "json"

module Qrdx
  # The base class of every error qrdx raises.
  class Error < StandardError; end

  # The call needs an API key and the client has none (+api_key:+ or +QRDX_API_KEY+).
  # Raised before any request is sent.
  class MissingAPIKeyError < Error; end

  # The API couldn't be reached: a network error or a timeout, after any retries.
  # +cause+ is the error the HTTP adapter raised.
  class ConnectionError < Error; end

  # The API answered with a success status and a body that isn't the JSON this client expects.
  class DecodeError < Error; end

  # A webhook delivery's +X-QRdx-Signature+ header is missing, malformed, too old or doesn't match.
  class InvalidSignatureError < Error; end

  # The QRdx API answered with an error.
  #
  # +status+ is the HTTP status and +code+ the API's stable error code (+"VALIDATION_ERROR"+,
  # +"RATE_LIMITED"+…, listed at https://qrdx.dev/docs/developers/errors). +message+ is the API's
  # message, written for people, and may be reworded. +body+ is the whole error response (its
  # +"data"+ holds details such as +"details"+ for validation errors), +headers+ the response
  # headers (lowercase names), and +retry_after+ the seconds +Retry-After+ asked for, when it was sent.
  class APIError < Error
    attr_reader :status, :code, :body, :headers, :retry_after

    # The error for an answer with a 4xx or 5xx +status+: its class follows the status, and the
    # code and message come from the API's JSON (or its OAuth fields).
    # @api private
    def self.from_response(response)
      body = begin
        JSON.parse(response.body.dup.force_encoding(Encoding::UTF_8))
      rescue JSON::ParserError, EncodingError
        nil
      end
      body = {} unless body.is_a?(Hash) # : Hash[String, untyped]
      kind = ERRORS_BY_STATUS.fetch(response.status) { response.status >= 500 ? InternalServerError : APIError }
      kind.new(
        response.status,
        (body["code"] || body["error"] || "UNKNOWN").to_s,
        (body["message"] || body["error_description"] || "HTTP #{response.status}").to_s,
        body:, headers: response.headers, retry_after: Retries.parse_retry_after(response.headers["retry-after"])
      )
    end

    def initialize(status, code, message, body: {}, headers: {}, retry_after: nil)
      @status = status
      @code = code
      @body = body
      @headers = headers
      @retry_after = retry_after
      super(message)
    end

    # Adds the status and the code to what Ruby prints for an uncaught error.
    def detailed_message(highlight: false, **)
      "#{status} #{code}: #{super}"
    end
  end

  # 400: +VALIDATION_ERROR+, +INVALID_SLUG+, +DOMAIN_NOT_VERIFIED+ and the like.
  class BadRequestError < APIError; end

  # 401: +UNAUTHORIZED+ (no key) or +INVALID_TOKEN+ (unknown, revoked or expired).
  class AuthenticationError < APIError; end

  # 402: +PLAN_REQUIRED+, +LIMIT_REACHED+, +CODE_FROZEN+ or +AI_ART_CREDITS_EXHAUSTED+.
  class PaymentRequiredError < APIError; end

  # 403: +INSUFFICIENT_SCOPE+, +FORBIDDEN+ and the like.
  class PermissionDeniedError < APIError; end

  # 404: +NOT_FOUND+ or +INVALID_SID+.
  class NotFoundError < APIError; end

  # 409: +SLUG_TAKEN+, +NO_CUSTOM_DOMAIN+, +PATH_ALIAS_TAKEN+ or +PATH_ALIAS_LIMIT+.
  class ConflictError < APIError; end

  # 413: +PAYLOAD_TOO_LARGE+ or +AI_ART_IMAGE_TOO_LARGE+.
  class PayloadTooLargeError < APIError; end

  # 415: +UNSUPPORTED_MEDIA_TYPE+.
  class UnsupportedMediaTypeError < APIError; end

  # 422: +UNSAFE_DESTINATION+ (the destination URL is flagged).
  class UnprocessableEntityError < APIError; end

  # 429: +RATE_LIMITED+ and the AI art limits. +retry_after+ is in seconds.
  class RateLimitError < APIError; end

  # 5xx: +INTERNAL_ERROR+, +UNAVAILABLE+, the AI art failures and the like.
  class InternalServerError < APIError; end

  # The error class for each status the API documents.
  ERRORS_BY_STATUS = {
    400 => BadRequestError,
    401 => AuthenticationError,
    402 => PaymentRequiredError,
    403 => PermissionDeniedError,
    404 => NotFoundError,
    409 => ConflictError,
    413 => PayloadTooLargeError,
    415 => UnsupportedMediaTypeError,
    422 => UnprocessableEntityError,
    429 => RateLimitError
  }.freeze
end
