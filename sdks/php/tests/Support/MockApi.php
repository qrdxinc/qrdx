<?php

declare(strict_types=1);

namespace Qrdx\Tests\Support;

use Nyholm\Psr7\Factory\Psr17Factory;
use PHPUnit\Framework\AssertionFailedError;
use Psr\Http\Client\ClientInterface;
use Psr\Http\Message\RequestInterface;
use Psr\Http\Message\ResponseInterface;

/**
 * A PSR-18 client that plays the QRdx API from its OpenAPI document.
 *
 * Every request is checked against the document: the operation exists, its
 * key rules hold, each query and header parameter is declared and matches
 * its schema, GET /qr's `style` matches Style, and a JSON body matches the
 * request schema. A request that breaks a rule fails the test.
 *
 * It answers with the operation's first success example, or with what the
 * test queued.
 */
final class MockApi implements ClientInterface
{
    public const BASE_URL = 'https://api.qrdx.test/v1';
    private const HOST = 'api.qrdx.test';
    private const BASE_PATH = '/v1';

    /** File types and the content type GET /qr, GET /barcode and POST /art answer with */
    private const CONTENT_TYPES = [
        'svg' => 'image/svg+xml',
        'png' => 'image/png',
        'webp' => 'image/webp',
        'gif' => 'image/gif',
        'bmp' => 'image/bmp',
        'ico' => 'image/vnd.microsoft.icon',
        'tiff' => 'image/tiff',
        'tiff-cmyk' => 'image/tiff',
        'eps' => 'application/postscript',
        'jpg' => 'image/jpeg',
        'avif' => 'image/avif',
        'pdf' => 'application/pdf',
    ];

    public readonly OpenApi $api;

    public readonly Psr17Factory $factory;

    /**
     * Every request sent, with the operation it went to.
     *
     * @var list<array{operation: string, request: RequestInterface, query: array<string, string>, body: mixed}>
     */
    public array $calls = [];

    /** @var list<ResponseInterface|\Throwable|\Closure(RequestInterface): ResponseInterface> */
    private array $queue = [];

    public function __construct()
    {
        $this->api = OpenApi::load();
        $this->factory = new Psr17Factory();
    }

    /**
     * Answers the next requests with these, in order, instead of the examples.
     */
    public function queue(ResponseInterface|\Throwable|\Closure ...$responses): void
    {
        array_push($this->queue, ...$responses);
    }

    /**
     * @param array<string, string> $headers
     */
    public function json(int $status, mixed $body, array $headers = []): ResponseInterface
    {
        $response = $this->factory->createResponse($status)
            ->withHeader('Content-Type', 'application/json')
            ->withBody($this->factory->createStream(json_encode($body, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES)));
        foreach ($headers as $name => $value) {
            $response = $response->withHeader($name, $value);
        }

        return $response;
    }

    /**
     * A documented error example of an operation as a response.
     *
     * @param array<string, string> $headers
     */
    public function error(string $operationId, int $status, ?string $name = null, array $headers = []): ResponseInterface
    {
        foreach ($this->api->errorExamples($operationId) as [$exampleStatus, $exampleName, $body]) {
            if ($exampleStatus === $status && ($name === null || $name === $exampleName)) {
                return $this->json($status, $body, $headers);
            }
        }

        throw new \OutOfBoundsException("$operationId documents no $status example" . ($name === null ? '' : " named $name"));
    }

    /**
     * The operations called, in order.
     *
     * @return list<string>
     */
    public function operations(): array
    {
        return array_map(static fn(array $call): string => $call['operation'], $this->calls);
    }

    /** The last request sent. */
    public function last(): RequestInterface
    {
        $call = end($this->calls);
        if ($call === false) {
            throw new AssertionFailedError('No request was sent.');
        }

        return $call['request'];
    }

    public function sendRequest(RequestInterface $request): ResponseInterface
    {
        $route = $this->check($request, $query, $body);
        $this->calls[] = ['operation' => $route['id'], 'request' => $request, 'query' => $query, 'body' => $body];
        $next = array_shift($this->queue);
        if ($next instanceof \Throwable) {
            throw $next;
        }
        if ($next instanceof \Closure) {
            return $next($request);
        }

        return $next ?? $this->example($route, $query, $body, str_contains($request->getHeaderLine('Prefer'), 'return=minimal'));
    }

    /**
     * Checks a request against the document.
     *
     * @param array<string, string>|null $query set to the decoded query
     * @param-out array<string, string> $query
     *
     * @return array{id: string, method: string, path: string, pointer: string, operation: array<string, mixed>, params: array<string, string>}
     */
    private function check(RequestInterface $request, ?array &$query, mixed &$body): array
    {
        $uri = $request->getUri();
        if ($uri->getScheme() !== 'https' || $uri->getHost() !== self::HOST || !str_starts_with($uri->getPath(), self::BASE_PATH . '/')) {
            throw new AssertionFailedError("Request outside the mock API: $uri");
        }
        $path = substr($uri->getPath(), \strlen(self::BASE_PATH));
        $route = $this->api->route($request->getMethod(), $path);
        if ($route === null) {
            throw new AssertionFailedError("No operation for {$request->getMethod()} $path");
        }
        $where = "{$route['id']} ({$request->getMethod()} $path)";
        $operation = $route['operation'];
        $item = '#/paths/' . OpenApi::escape($route['path']);
        foreach (OpenApi::map(OpenApi::map($this->api->at($item))['parameters'] ?? null) as $index => $parameter) {
            $name = OpenApi::string(OpenApi::map($parameter)['name'] ?? null);
            $value = $route['params'][$name] ?? throw new AssertionFailedError("$where: no path parameter $name");
            $problems = $this->api->problems($value, "$item/parameters/$index/schema");
            if ($problems !== null) {
                throw new AssertionFailedError("$where: path parameter $name=" . var_export($value, true) . " doesn't match its schema: $problems");
            }
        }

        $query = $this->parseQuery($uri->getQuery(), $where);
        $declared = [];
        foreach (OpenApi::map($operation['parameters'] ?? null) as $index => $parameter) {
            $ref = OpenApi::string(OpenApi::map($parameter)['$ref'] ?? null);
            $pointer = $ref !== '' ? "$ref/schema" : "{$route['pointer']}/parameters/$index/schema";
            $parameter = $this->api->resolve($parameter);
            $name = OpenApi::string($parameter['name'] ?? null);
            $in = OpenApi::string($parameter['in'] ?? null);
            $declared[$in][$name] = true;
            $value = match ($in) {
                'query' => $query[$name] ?? null,
                'header' => $request->hasHeader($name) ? $request->getHeaderLine($name) : null,
                default => null,
            };
            if ($value === null) {
                if (($parameter['required'] ?? false) === true) {
                    throw new AssertionFailedError("$where: missing required $in parameter $name");
                }

                continue;
            }
            $schema = OpenApi::map($parameter['schema'] ?? null);
            $typed = $this->typed($value, $schema, "$where: $in parameter $name");
            $problems = $this->api->problems($typed, $pointer);
            if ($problems !== null) {
                throw new AssertionFailedError("$where: $in parameter $name=" . var_export($value, true) . " doesn't match its schema: $problems");
            }
        }
        foreach (array_keys($query) as $name) {
            if (!isset($declared['query'][$name])) {
                throw new AssertionFailedError("$where: undeclared query parameter $name");
            }
        }
        if ($route['id'] === 'getQrImage' && isset($query['style'])) {
            $style = json_decode($query['style'], false);
            if (!$style instanceof \stdClass) {
                throw new AssertionFailedError("$where: style isn't a JSON object: {$query['style']}");
            }
            $problems = $this->api->problems($style, '#/components/schemas/Style');
            if ($problems !== null) {
                throw new AssertionFailedError("$where: style doesn't match Style: $problems");
            }
        }

        $this->checkAuth($request, $route, $query, $where);

        $raw = (string) $request->getBody();
        $requestBody = $this->api->resolve($operation['requestBody'] ?? null);
        if ($requestBody === []) {
            if ($raw !== '') {
                throw new AssertionFailedError("$where takes no body, got: $raw");
            }
            $body = null;

            return $route;
        }
        if ($raw === '') {
            if (($requestBody['required'] ?? false) === true) {
                throw new AssertionFailedError("$where needs a body");
            }
            $body = null;

            return $route;
        }
        if (!str_starts_with($request->getHeaderLine('Content-Type'), 'application/json')) {
            throw new AssertionFailedError("$where: body sent as {$request->getHeaderLine('Content-Type')}, not application/json");
        }
        try {
            $body = json_decode($raw, false, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException $error) {
            throw new AssertionFailedError("$where: body isn't JSON ({$error->getMessage()}): $raw");
        }
        $problems = $this->api->problems($body, "{$route['pointer']}/requestBody/content/application~1json/schema");
        if ($problems !== null) {
            throw new AssertionFailedError("$where: body doesn't match its schema: $problems\n$raw");
        }

        return $route;
    }

    /**
     * Operations with `security: []` get no key, except GET /qr with a
     * logoFileId, which needs the workspace's; operations with an empty
     * requirement take one or none; the rest need one.
     *
     * @param array{id: string, operation: array<string, mixed>} $route
     * @param array<string, string> $query
     */
    private function checkAuth(RequestInterface $request, array $route, array $query, string $where): void
    {
        $authorization = $request->getHeaderLine('Authorization');
        if ($authorization !== '' && preg_match('/^Bearer \S+$/', $authorization) !== 1) {
            throw new AssertionFailedError("$where: malformed Authorization header: $authorization");
        }
        $security = $route['operation']['security'] ?? null;
        if (!\is_array($security)) {
            throw new AssertionFailedError("$where: the document gives no security");
        }
        if ($security === []) {
            $needsKey = $route['id'] === 'getQrImage' && isset($query['logoFileId']);
            if ($needsKey && $authorization === '') {
                throw new AssertionFailedError("$where: logoFileId needs the workspace's key");
            }
            if (!$needsKey && $authorization !== '') {
                throw new AssertionFailedError("$where takes no key, and one was sent");
            }

            return;
        }
        $optional = \in_array([], $security, true);
        if (!$optional && $authorization === '') {
            throw new AssertionFailedError("$where needs a key, and none was sent");
        }
    }

    /**
     * @return array<string, string>
     */
    private function parseQuery(string $query, string $where): array
    {
        $values = [];
        if ($query === '') {
            return $values;
        }
        foreach (explode('&', $query) as $pair) {
            [$name, $value] = array_pad(explode('=', $pair, 2), 2, '');
            $name = rawurldecode($name);
            if (isset($values[$name])) {
                throw new AssertionFailedError("$where: query parameter $name sent twice");
            }
            $values[$name] = rawurldecode($value);
        }

        return $values;
    }

    /**
     * A query or header value as its schema's type.
     *
     * @param array<string, mixed> $schema
     */
    private function typed(string $value, array $schema, string $where): mixed
    {
        return match ($schema['type'] ?? null) {
            'integer' => preg_match('/^-?\d+$/', $value) === 1 ? (int) $value : throw new AssertionFailedError("$where=$value isn't an integer"),
            'number' => is_numeric($value) ? $value + 0 : throw new AssertionFailedError("$where=$value isn't a number"),
            'boolean' => match ($value) {
                'true' => true,
                'false' => false,
                default => throw new AssertionFailedError("$where=$value isn't true or false"),
            },
            default => $value,
        };
    }

    /**
     * The operation's first success example. Images get the content type
     * their `format` or `type` asks for.
     *
     * @param array{id: string, operation: array<string, mixed>} $route
     * @param array<string, string> $query
     * @param mixed $body the request's JSON body, decoded as objects
     * @param bool $minimal the request sent `Prefer: return=minimal`
     */
    private function example(array $route, array $query, mixed $body, bool $minimal): ResponseInterface
    {
        foreach (OpenApi::map($route['operation']['responses'] ?? null) as $status => $response) {
            $status = (int) $status;
            if ($status < 200 || $status >= 300) {
                continue;
            }
            $content = OpenApi::map($this->api->resolve($response)['content'] ?? null);
            if ($content === []) {
                return $this->factory->createResponse($status);
            }
            $file = match ($route['id']) {
                'getQrImage' => $query['format'] ?? 'svg',
                'getBarcodeImage', 'getSavedBarcodeImage' => $query['type'] ?? 'svg',
                'createBarcodeImage' => $body instanceof \stdClass && \is_string($body->type ?? null) ? $body->type : 'svg',
                'createArt' => ($query['format'] ?? 'json') === 'png' ? 'png' : null,
                default => null,
            };
            if ($file === null) {
                // POST /codes answers a list of codes with its "several" example,
                // and Prefer: return=minimal with "oneMinimal" or "severalMinimal"
                $name = $route['id'] === 'createCodes'
                    ? (\is_array($body) ? 'several' : 'one') . ($minimal ? 'Minimal' : '')
                    : null;

                return $this->json($status, $this->api->example($content['application/json'] ?? null, $name));
            }
            $type = self::CONTENT_TYPES[$file] ?? throw new AssertionFailedError("No content type for $file");
            if (!isset($content[$type])) {
                throw new AssertionFailedError("{$route['id']} doesn't document $type");
            }
            $example = $this->api->example($content[$type]);
            $bytes = \is_string($example) ? $example : "$type bytes";

            return $this->factory->createResponse($status)
                ->withHeader('Content-Type', $type)
                ->withBody($this->factory->createStream($bytes));
        }

        throw new AssertionFailedError("{$route['id']} documents no success response");
    }
}
