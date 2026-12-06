<?php

declare(strict_types=1);

namespace Qrdx\Internal;

use Psr\Http\Client\ClientExceptionInterface;
use Psr\Http\Client\ClientInterface;
use Psr\Http\Client\NetworkExceptionInterface;
use Psr\Http\Message\RequestFactoryInterface;
use Psr\Http\Message\RequestInterface;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\StreamFactoryInterface;
use Qrdx\Exception\ApiException;
use Qrdx\Exception\ConnectionException;
use Qrdx\Exception\DecodeException;
use Qrdx\Exception\InvalidArgumentException;
use Qrdx\Exception\MissingApiKeyException;
use Qrdx\Image;

/**
 * Sends requests: the key, retries and errors.
 *
 * @internal
 */
final readonly class Transport
{
    /** 5xx answers that are retried when the request is safe to repeat */
    private const RETRY_STATUSES = [500, 502, 503, 504];

    /**
     * @param array<string, string> $headers sent with every request
     * @param \Closure(float): void $sleep waits that many seconds between tries
     */
    public function __construct(
        private ?string $apiKey,
        private string $baseUrl,
        private ClientInterface $http,
        private RequestFactoryInterface $requests,
        private StreamFactoryInterface $streams,
        private int $maxRetries,
        private float $maxRetryWait,
        private array $headers,
        private \Closure $sleep,
    ) {}

    /**
     * The response to a request, after retries. Error statuses throw.
     *
     * @throws ApiException
     * @throws ConnectionException
     * @throws MissingApiKeyException
     */
    public function send(Request $request): ResponseInterface
    {
        for ($attempt = 0; ; $attempt++) {
            // A new PSR-7 request each try, so its body stream starts at the beginning
            $message = $this->build($request);
            try {
                $response = $this->http->sendRequest($message);
            } catch (NetworkExceptionInterface $error) {
                $delay = $this->retryDelay($request, $attempt, null);
                if ($delay === null) {
                    throw $this->connectionError($message, $error);
                }
                ($this->sleep)($delay);

                continue;
            } catch (ClientExceptionInterface $error) {
                throw $this->connectionError($message, $error);
            }
            if ($response->getStatusCode() < 400) {
                return $response;
            }
            $delay = $this->retryDelay($request, $attempt, $response);
            if ($delay === null) {
                throw self::error($response);
            }
            ($this->sleep)($delay);
        }
    }

    /** The decoded JSON body of the response. */
    public function json(Request $request): mixed
    {
        $response = $this->send($request);
        $body = (string) $response->getBody();
        try {
            return json_decode($body, true, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException $error) {
            throw new DecodeException(
                "$request->method $request->path answered {$response->getStatusCode()} with a body that isn't JSON: {$error->getMessage()}",
                0,
                $error,
            );
        }
    }

    /** The response's `data`. */
    public function data(Request $request): mixed
    {
        $body = $this->json($request);
        if (!\is_array($body) || !\array_key_exists('data', $body)) {
            throw new DecodeException("$request->method $request->path answered without a data field.");
        }

        return $body['data'];
    }

    public function image(Request $request): Image
    {
        $response = $this->send($request);
        $type = $response->getHeaderLine('Content-Type');

        return new Image((string) $response->getBody(), $type !== '' ? $type : 'application/octet-stream');
    }

    /**
     * The exception for an error response.
     */
    public static function error(ResponseInterface $response): ApiException
    {
        try {
            $parsed = json_decode((string) $response->getBody(), true, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            $parsed = null;
        }
        /** @var array<string, mixed> $body */
        $body = \is_array($parsed) && !array_is_list($parsed) ? $parsed : [];
        $status = $response->getStatusCode();
        $code = self::firstString($body, 'code', 'error') ?? 'UNKNOWN';
        $message = self::firstString($body, 'message', 'error_description') ?? $response->getReasonPhrase();
        $headers = [];
        foreach ($response->getHeaders() as $name => $values) {
            $headers[strtolower($name)] = implode(', ', $values);
        }
        $class = ApiException::classFor($status);

        return new $class(
            $status,
            $code,
            $message,
            $body,
            $headers,
            self::parseRetryAfter($response->getHeaderLine('Retry-After')),
        );
    }

    /** Retry-After in seconds, from a number of seconds or an HTTP date. */
    public static function parseRetryAfter(string $value): ?float
    {
        $value = trim($value);
        if ($value === '') {
            return null;
        }
        if (is_numeric($value)) {
            return max(0.0, (float) $value);
        }
        $date = \DateTimeImmutable::createFromFormat('D, d M Y H:i:s \G\M\T', $value, new \DateTimeZone('UTC'));
        if ($date === false) {
            return null;
        }

        return max(0.0, (float) ($date->getTimestamp() - time()));
    }

    /** Seconds to wait before retrying, or null to stop. */
    private function retryDelay(Request $request, int $attempt, ?ResponseInterface $response): ?float
    {
        if ($attempt >= $this->maxRetries) {
            return null;
        }
        $backoff = min(2 ** $attempt, 8) * (1 + mt_rand() / mt_getrandmax() * 0.25);
        if ($response === null) {
            return $request->retrySafe ? $backoff : null;
        }
        $status = $response->getStatusCode();
        $after = self::parseRetryAfter($response->getHeaderLine('Retry-After'));
        if ($status === 429) {
            // A wait past the cap (the daily quota resets at 00:00 UTC) isn't
            // waited out: the RateLimitException carries retryAfter instead
            if ($after === null) {
                return $backoff;
            }

            return $after <= $this->maxRetryWait ? $after : null;
        }
        if (\in_array($status, self::RETRY_STATUSES, true) && $request->retrySafe) {
            return $after === null ? $backoff : min($after, $this->maxRetryWait);
        }

        return null;
    }

    private function build(Request $request): RequestInterface
    {
        $url = $this->baseUrl . $request->path;
        if ($request->query !== []) {
            $url .= '?' . http_build_query($request->query, '', '&', PHP_QUERY_RFC3986);
        }
        $message = $this->requests->createRequest($request->method, $url);
        foreach ([...$this->headers, ...$request->headers] as $name => $value) {
            $message = $message->withHeader($name, $value);
        }
        if ($request->auth !== Auth::None) {
            if ($this->apiKey !== null) {
                $message = $message->withHeader('Authorization', "Bearer $this->apiKey");
            } elseif ($request->auth === Auth::Required) {
                throw new MissingApiKeyException(
                    'This call needs an API key: pass apiKey: to the client or set QRDX_API_KEY.',
                );
            }
        }
        if ($request->json !== null) {
            try {
                // An empty array is an empty object: every body is an object or a non-empty list
                $json = json_encode(
                    $request->json === [] ? new \stdClass() : $request->json,
                    JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION,
                );
            } catch (\JsonException $error) {
                throw new InvalidArgumentException("The request body can't be written as JSON: {$error->getMessage()}", 0, $error);
            }
            $message = $message
                ->withHeader('Content-Type', 'application/json')
                ->withBody($this->streams->createStream($json));
        }

        return $message;
    }

    private function connectionError(RequestInterface $request, ClientExceptionInterface $error): ConnectionException
    {
        return new ConnectionException("{$request->getMethod()} {$request->getUri()}: {$error->getMessage()}", 0, $error);
    }

    /**
     * @param array<string, mixed> $body
     */
    private static function firstString(array $body, string ...$keys): ?string
    {
        foreach ($keys as $key) {
            if (isset($body[$key]) && \is_string($body[$key]) && $body[$key] !== '') {
                return $body[$key];
            }
        }

        return null;
    }
}
