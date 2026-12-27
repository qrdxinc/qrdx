<?php

declare(strict_types=1);

namespace Qrdx\Tests;

use PHPUnit\Framework\AssertionFailedError;
use PHPUnit\Framework\Attributes\DataProvider;
use Qrdx\Tests\Support\MockApi;
use Qrdx\Tests\Support\OpenApi;

/**
 * The mock's checks refuse requests that break the document, and accept the
 * document's own request examples, so the operation tests prove something.
 */
final class MockApiTest extends TestCase
{
    /**
     * @return array<string, array{string, string, string|null, array<string, string>, string}>
     */
    public static function badRequests(): array
    {
        $key = ['Authorization' => 'Bearer ' . self::KEY];
        $json = ['Content-Type' => 'application/json', ...$key];

        return [
            'unknown operation' => ['GET', '/nothing', null, $key, 'No operation'],
            'enum query value' => ['GET', '/codes?status=deleted', null, $key, 'query parameter status'],
            'integer query value' => ['GET', '/codes?limit=ten', null, $key, "isn't an integer"],
            'query value out of range' => ['GET', '/codes?limit=1000', null, $key, 'query parameter limit'],
            'undeclared query parameter' => ['GET', '/codes?page=2', null, $key, 'undeclared query parameter page'],
            'missing required query parameter' => ['GET', '/hooks/sample', null, $key, 'missing required query parameter event'],
            'key on a keyless operation' => ['GET', '/qr?data=x', null, $key, 'takes no key'],
            'no key where one is needed' => ['GET', '/codes', null, [], 'needs a key'],
            'logoFileId without the key' => ['GET', '/qr?data=x&logoFileId=abcdefghij0123456789', null, [], 'needs the workspace'],
            'style that breaks Style' => ['GET', '/qr?data=x&style=' . rawurlencode('{"bodyPattern":"blob"}'), null, [], 'style doesn\'t match Style'],
            'body missing a required field' => ['POST', '/codes', '{"title":"Menu"}', $json, "body doesn't match"],
            'body field of the wrong type' => ['PATCH', '/codes/abc', '{"archived":"yes"}', $json, "body doesn't match"],
            'body on an operation without one' => ['GET', '/me', '{}', $json, 'takes no body'],
            'body that is not JSON' => ['POST', '/hooks', 'target_url=x', ['Content-Type' => 'application/x-www-form-urlencoded', ...$key], 'not application/json'],
            'header that breaks its schema' => ['POST', '/codes', '{"destinationUrl":"https://example.com"}', [...$json, 'Prefer' => 'return=all'], 'header parameter Prefer'],
            'path parameter that breaks its schema' => ['GET', '/community/items/nonsense', null, [], 'path parameter id'],
            'malformed Authorization' => ['GET', '/codes', null, ['Authorization' => 'Token abc'], 'malformed Authorization'],
        ];
    }

    /**
     * @param array<string, string> $headers
     */
    #[DataProvider('badRequests')]
    public function testRefuses(string $method, string $path, ?string $body, array $headers, string $reason): void
    {
        $request = $this->api->factory->createRequest($method, MockApi::BASE_URL . $path);
        foreach ($headers as $name => $value) {
            $request = $request->withHeader($name, $value);
        }
        if ($body !== null) {
            $request = $request->withBody($this->api->factory->createStream($body));
        }

        $this->expectException(AssertionFailedError::class);
        $this->expectExceptionMessage($reason);
        $this->api->sendRequest($request);
    }

    public function testAcceptsTheDocumentsRequestExamples(): void
    {
        $api = OpenApi::load();
        $checked = 0;
        foreach ($api->operations() as $id => $operation) {
            $content = OpenApi::map(OpenApi::map($api->resolve($operation['operation']['requestBody'] ?? null)['content'] ?? null)['application/json'] ?? null);
            $examples = isset($content['examples']) ? array_keys(OpenApi::map($content['examples'])) : (isset($content['example']) ? [null] : []);
            foreach ($examples as $name) {
                $path = $operation['path'];
                $paths = OpenApi::map($api->document['paths'] ?? null);
                $item = OpenApi::map($paths[$operation['path']] ?? null);
                $parameters = [
                    ...array_values(OpenApi::map($item['parameters'] ?? null)),
                    ...array_values(OpenApi::map($operation['operation']['parameters'] ?? null)),
                ];
                foreach ($parameters as $parameter) {
                    $parameter = $api->resolve($parameter);
                    if (($parameter['in'] ?? null) !== 'path' || !\is_string($parameter['name'] ?? null)) {
                        continue;
                    }
                    $example = OpenApi::string($parameter['example'] ?? null);
                    if ($example === '') {
                        $example = 'cm5code0spring0menu00001';
                    }
                    $path = str_replace('{' . $parameter['name'] . '}', $example, $path);
                }
                $request = $this->api->factory->createRequest($operation['method'], MockApi::BASE_URL . $path)
                    ->withHeader('Content-Type', 'application/json')
                    ->withBody($this->api->factory->createStream(json_encode($api->example($content, $name), JSON_THROW_ON_ERROR)));
                if (($operation['operation']['security'] ?? []) !== []) {
                    $request = $request->withHeader('Authorization', 'Bearer ' . self::KEY);
                }
                $response = $this->api->sendRequest($request);
                self::assertLessThan(300, $response->getStatusCode(), "$id example $name");
                $checked++;
            }
        }

        self::assertGreaterThanOrEqual(15, $checked);
    }

    public function testDocumentedExamplesMatchTheirSchemas(): void
    {
        $api = OpenApi::load();
        $checked = 0;
        foreach ($api->operations() as $id => $operation) {
            foreach (OpenApi::map($operation['operation']['responses'] ?? null) as $status => $response) {
                $pointer = $operation['pointer'] . '/responses/' . $status;
                $response = OpenApi::map($api->at($pointer));
                if (isset($response['$ref']) && \is_string($response['$ref'])) {
                    $pointer = $response['$ref'];
                }
                $content = OpenApi::map(OpenApi::map($api->resolve($response)['content'] ?? null)['application/json'] ?? null);
                foreach (array_keys(OpenApi::map($content['examples'] ?? null)) as $name) {
                    $value = json_decode(json_encode($api->example($content, $name), JSON_THROW_ON_ERROR), false);
                    $problems = $api->problems($value, "$pointer/content/application~1json/schema");
                    self::assertNull($problems, "$id $status example $name");
                    $checked++;
                }
            }
        }

        self::assertGreaterThan(50, $checked);
    }
}
