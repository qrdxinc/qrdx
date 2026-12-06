<?php

declare(strict_types=1);

namespace Qrdx\Exception;

/**
 * The QRdx API answered with an error. Each status has its own subclass
 * (NotFoundException for 404, RateLimitException for 429…); others are an
 * ApiException.
 *
 * `$status` is the HTTP status (also `getCode()`) and `$errorCode` the API's
 * stable error code ("VALIDATION_ERROR", "RATE_LIMITED"…, listed at
 * https://qrdx.dev/docs/developers/errors). `$errorMessage` is written for
 * people and may be reworded. `$body` is the whole error response (its
 * "data" holds details such as data.details for validation errors),
 * `$headers` the response headers with lowercase names, and `$retryAfter` the
 * seconds Retry-After asked for, when it was sent.
 */
class ApiException extends \RuntimeException implements QrdxException
{
    /**
     * @param array<string, mixed> $body
     * @param array<string, string> $headers
     */
    public function __construct(
        public readonly int $status,
        public readonly string $errorCode,
        public readonly string $errorMessage,
        public readonly array $body = [],
        public readonly array $headers = [],
        public readonly ?float $retryAfter = null,
    ) {
        parent::__construct(\sprintf('%d %s: %s', $status, $errorCode, $errorMessage), $status);
    }

    /**
     * The exception class for a status.
     *
     * @return class-string<ApiException>
     */
    public static function classFor(int $status): string
    {
        return match (true) {
            $status === 400 => BadRequestException::class,
            $status === 401 => AuthenticationException::class,
            $status === 402 => PaymentRequiredException::class,
            $status === 403 => PermissionDeniedException::class,
            $status === 404 => NotFoundException::class,
            $status === 409 => ConflictException::class,
            $status === 413 => PayloadTooLargeException::class,
            $status === 415 => UnsupportedMediaTypeException::class,
            $status === 422 => UnprocessableEntityException::class,
            $status === 429 => RateLimitException::class,
            $status >= 500 => ServerException::class,
            default => self::class,
        };
    }
}
