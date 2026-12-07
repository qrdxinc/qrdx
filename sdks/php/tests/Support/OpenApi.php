<?php

declare(strict_types=1);

namespace Qrdx\Tests\Support;

use Opis\JsonSchema\Errors\ErrorFormatter;
use Opis\JsonSchema\Validator;

/**
 * The API's OpenAPI document (apps/app/public/openapi.json): its operations,
 * examples and schemas, with a JSON Schema (2020-12) validator over them.
 */
final class OpenApi
{
    private const ID = 'https://openapi.qrdx.test/openapi.json';

    private static ?self $instance = null;

    /** @var array<string, mixed> */
    public readonly array $document;

    private readonly Validator $validator;

    private function __construct(string $path)
    {
        $json = file_get_contents($path);
        if ($json === false) {
            throw new \RuntimeException("Can't read $path");
        }
        /** @var array<string, mixed> $document */
        $document = json_decode($json, true, 512, JSON_THROW_ON_ERROR);
        $this->document = $document;
        $this->validator = new Validator(null, 5, false);
        $this->validator->parser()->setDefaultDraftVersion('2020-12');
        $raw = json_decode($json, false, 512, JSON_THROW_ON_ERROR);
        if (!$raw instanceof \stdClass) {
            throw new \RuntimeException("$path isn't a JSON object");
        }
        $this->validator->resolver()?->registerRaw($raw, self::ID);
    }

    public static function load(): self
    {
        $path = getenv('QRDX_OPENAPI') ?: \dirname(__DIR__, 4) . '/apps/app/public/openapi.json';

        return self::$instance ??= new self($path);
    }

    /**
     * Every operation, by operationId.
     *
     * @return array<string, array{method: string, path: string, pointer: string, operation: array<string, mixed>}>
     */
    public function operations(): array
    {
        $operations = [];
        foreach (self::map($this->document['paths'] ?? null) as $path => $item) {
            foreach (self::map($item) as $method => $operation) {
                $operation = self::map($operation);
                if (!isset($operation['operationId']) || !\is_string($operation['operationId'])) {
                    continue;
                }
                $operations[$operation['operationId']] = [
                    'method' => strtoupper($method),
                    'path' => $path,
                    'pointer' => '#/paths/' . self::escape($path) . '/' . $method,
                    'operation' => $operation,
                ];
            }
        }

        return $operations;
    }

    /**
     * The operation a request goes to, and its path parameters.
     *
     * @return array{id: string, method: string, path: string, pointer: string, operation: array<string, mixed>, params: array<string, string>}|null
     */
    public function route(string $method, string $path): ?array
    {
        $best = null;
        foreach ($this->operations() as $id => $operation) {
            if ($operation['method'] !== $method) {
                continue;
            }
            $names = [];
            $pattern = preg_replace_callback(
                '/\\\{([A-Za-z]+)\\\}/',
                static function (array $match) use (&$names): string {
                    $names[] = $match[1];

                    return '([^/]+)';
                },
                preg_quote($operation['path'], '#'),
            );
            if (preg_match("#^$pattern$#", $path, $values) !== 1) {
                continue;
            }
            $params = [];
            foreach ($names as $index => $name) {
                $params[$name] = rawurldecode($values[$index + 1]);
            }
            // A literal segment beats a parameter (/hooks/sample over /hooks/{id})
            if ($best === null || \count($params) < \count($best['params'])) {
                $best = ['id' => $id, ...$operation, 'params' => $params];
            }
        }

        return $best;
    }

    /**
     * Follows a $ref to components.
     *
     * @return array<string, mixed>
     */
    public function resolve(mixed $node): array
    {
        $node = self::map($node);
        if (isset($node['$ref']) && \is_string($node['$ref'])) {
            return $this->resolve($this->at($node['$ref']));
        }

        return $node;
    }

    /** The node a JSON pointer such as "#/components/schemas/Code" names. */
    public function at(string $pointer): mixed
    {
        $node = $this->document;
        foreach (\array_slice(explode('/', $pointer), 1) as $segment) {
            $key = str_replace(['~1', '~0'], ['/', '~'], $segment);
            if (!\is_array($node) || !\array_key_exists($key, $node)) {
                throw new \OutOfBoundsException("Nothing at $pointer");
            }
            $node = $node[$key];
        }

        return $node;
    }

    /**
     * Problems with `$data` (decoded as objects) against the schema at
     * `$pointer`, or null when it's valid.
     */
    public function problems(mixed $data, string $pointer): ?string
    {
        // Braces aren't allowed in a URI: percent-encode them in the pointer
        $result = $this->validator->validate($data, self::ID . str_replace(['{', '}'], ['%7B', '%7D'], $pointer));
        $error = $result->error();
        if ($error === null) {
            return null;
        }

        return json_encode((new ErrorFormatter())->format($error), JSON_UNESCAPED_SLASHES) ?: 'invalid';
    }

    /**
     * An example from a response or request body, decoded as arrays: the
     * named one, or the first.
     */
    public function example(mixed $content, ?string $name = null): mixed
    {
        $content = self::map($content);
        if (isset($content['examples'])) {
            $examples = self::map($content['examples']);
            $example = $this->resolve($name === null ? reset($examples) : ($examples[$name] ?? null));

            return $example['value'] ?? null;
        }

        return $content['example'] ?? null;
    }

    /**
     * Every named error example of an operation: [status, name, body].
     *
     * @return list<array{int, string, array<string, mixed>}>
     */
    public function errorExamples(string $operationId): array
    {
        $examples = [];
        foreach (self::map($this->operations()[$operationId]['operation']['responses'] ?? null) as $status => $response) {
            if ((int) $status < 400) {
                continue;
            }
            $content = self::map(self::map($this->resolve($response)['content'] ?? null)['application/json'] ?? null);
            foreach (self::map($content['examples'] ?? null) as $name => $example) {
                $examples[] = [(int) $status, (string) $name, self::map($this->resolve($example)['value'] ?? null)];
            }
        }

        return $examples;
    }

    public static function escape(string $segment): string
    {
        return str_replace(['~', '/'], ['~0', '~1'], $segment);
    }

    /** A string, or '' for anything else. */
    public static function string(mixed $value): string
    {
        return \is_string($value) ? $value : '';
    }

    /**
     * @return array<string, mixed>
     */
    public static function map(mixed $value): array
    {
        if (!\is_array($value)) {
            return [];
        }
        $map = [];
        foreach ($value as $key => $item) {
            $map[(string) $key] = $item;
        }

        return $map;
    }
}
