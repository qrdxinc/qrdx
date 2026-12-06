<?php

declare(strict_types=1);

namespace Qrdx;

use Qrdx\Exception\DecodeException;
use Qrdx\Exception\InvalidSignatureException;
use Qrdx\Internal\Fields;
use Qrdx\Model\WebhookEvent;

/**
 * Checks that a webhook delivery came from QRdx
 * (https://qrdx.dev/docs/webhooks#verify-signatures).
 *
 * Each delivery carries `X-QRdx-Signature: t=<timestamp>,v1=<hex>`, where v1
 * is the HMAC-SHA256 of "<timestamp>.<raw body>" with the endpoint's signing
 * secret. The header is read exactly as QRdx's own check reads it.
 */
final class Webhook
{
    public const HEADER = 'X-QRdx-Signature';
    public const DEFAULT_TOLERANCE = 300;

    /** The white space JavaScript's String.prototype.trim() removes */
    private const JS_TRIM = '/^[\x{0009}-\x{000D}\x{0020}\x{00A0}\x{1680}\x{2000}-\x{200A}\x{2028}\x{2029}\x{202F}\x{205F}\x{3000}\x{FEFF}]+|[\x{0009}-\x{000D}\x{0020}\x{00A0}\x{1680}\x{2000}-\x{200A}\x{2028}\x{2029}\x{202F}\x{205F}\x{3000}\x{FEFF}]+$/u';

    /** Hex characters in an HMAC-SHA256: no other v1 can match */
    private const SIGNATURE_LENGTH = 64;

    /**
     * Throws unless `$header` signs `$payload` with `$secret`.
     *
     * `$payload` is the raw request body, before any JSON parsing
     * (`file_get_contents('php://input')`); `$header` is X-QRdx-Signature.
     * Timestamps more than `$tolerance` seconds from now are refused.
     *
     * @param int|float|null $now the current Unix time (tests pass their own)
     *
     * @throws InvalidSignatureException saying what was wrong
     */
    public static function verify(
        string $payload,
        ?string $header,
        string $secret,
        int $tolerance = self::DEFAULT_TOLERANCE,
        int|float|null $now = null,
    ): void {
        if ($secret === '') {
            throw new InvalidSignatureException('No signing secret given.');
        }
        if ($header === null || $header === '') {
            throw new InvalidSignatureException('No ' . self::HEADER . ' header.');
        }
        [$timestamp, $hasSignature, $signatures] = self::parse($header);
        if ($timestamp === null) {
            throw new InvalidSignatureException(self::HEADER . ' has no timestamp.');
        }
        if (!$hasSignature) {
            throw new InvalidSignatureException(self::HEADER . ' has no v1 signature.');
        }
        $current = $now ?? microtime(true);
        // As a float, so digits past PHP_INT_MAX are refused here rather than overflow
        if (abs($current - (float) $timestamp) > $tolerance) {
            throw new InvalidSignatureException("The timestamp is outside the tolerance (check the server's clock).");
        }
        $expected = self::signature($payload, $secret, $timestamp);
        $matched = false;
        // Every v1 may match, as in QRdx's own check; hash_equals compares in constant time
        foreach ($signatures as $signature) {
            $matched = hash_equals($expected, $signature) || $matched;
        }
        if (!$matched) {
            throw new InvalidSignatureException("The signature doesn't match (hash the raw body, with the current secret).");
        }
    }

    /**
     * verify() as a bool.
     */
    public static function isValid(
        string $payload,
        ?string $header,
        string $secret,
        int $tolerance = self::DEFAULT_TOLERANCE,
        int|float|null $now = null,
    ): bool {
        try {
            self::verify($payload, $header, $secret, $tolerance, $now);
        } catch (InvalidSignatureException) {
            return false;
        }

        return true;
    }

    /**
     * Verifies the delivery, then returns its parsed body.
     *
     * @throws InvalidSignatureException
     * @throws DecodeException when a verified payload isn't a webhook event
     */
    public static function constructEvent(
        string $payload,
        ?string $header,
        string $secret,
        int $tolerance = self::DEFAULT_TOLERANCE,
        int|float|null $now = null,
    ): WebhookEvent {
        self::verify($payload, $header, $secret, $tolerance, $now);
        try {
            $body = json_decode($payload, true, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException $error) {
            throw new DecodeException("The webhook payload isn't JSON: {$error->getMessage()}", 0, $error);
        }

        return WebhookEvent::from(Fields::of($body, 'Webhook payload'));
    }

    /**
     * A signature header for `$payload`, as QRdx sends it (for your own tests).
     */
    public static function sign(string $payload, string $secret, ?int $timestamp = null): string
    {
        $timestamp ??= time();

        return "t=$timestamp,v1=" . self::signature($payload, $secret, (string) $timestamp);
    }

    private static function signature(string $payload, string $secret, string $timestamp): string
    {
        return hash_hmac('sha256', "$timestamp.$payload", $secret);
    }

    /**
     * The header's timestamp and its v1 signatures, as the server's
     * verifySignature reads them: parts split on commas and trimmed as
     * JavaScript trims, each split on "=" as `split("=", 2)` does (so text
     * after a second "=" is dropped), the last `t` of ASCII digits wins.
     *
     * The timestamp comes back as the number's digits (leading zeros dropped,
     * as JavaScript's Number() drops them), then whether the header has a v1
     * at all, then the v1 values that could be a hex HMAC-SHA256: the others
     * never match, and leaving them out keeps a huge header from filling
     * memory.
     *
     * @return array{string|null, bool, list<string>}
     */
    private static function parse(string $header): array
    {
        $timestamp = null;
        $hasSignature = false;
        $signatures = [];
        $length = \strlen($header);
        $start = 0;
        while ($start <= $length) {
            $end = strpos($header, ',', $start);
            if ($end === false) {
                $end = $length;
            }
            $part = self::trim(substr($header, $start, $end - $start));
            $start = $end + 1;
            $equals = strpos($part, '=');
            if ($equals === false) {
                continue;
            }
            $key = substr($part, 0, $equals);
            $value = substr($part, $equals + 1);
            $second = strpos($value, '=');
            if ($second !== false) {
                $value = substr($value, 0, $second);
            }
            if ($key === 't' && $value !== '' && strspn($value, '0123456789') === \strlen($value)) {
                $digits = ltrim($value, '0');
                $timestamp = $digits === '' ? '0' : $digits;
            } elseif ($key === 'v1' && $value !== '') {
                $hasSignature = true;
                if (\strlen($value) === self::SIGNATURE_LENGTH) {
                    $signatures[] = $value;
                }
            }
        }

        return [$timestamp, $hasSignature, $signatures];
    }

    /** JavaScript's trim(); bytes that aren't UTF-8 are trimmed of ASCII white space only. */
    private static function trim(string $part): string
    {
        if ($part === '') {
            return '';
        }

        return preg_replace(self::JS_TRIM, '', $part) ?? trim($part, "\t\n\v\f\r ");
    }
}
