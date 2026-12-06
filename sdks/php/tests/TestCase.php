<?php

declare(strict_types=1);

namespace Qrdx\Tests;

use PHPUnit\Framework\TestCase as BaseTestCase;
use Qrdx\Client;
use Qrdx\Tests\Support\MockApi;

abstract class TestCase extends BaseTestCase
{
    protected const KEY = 'qrdx_test_0000000000000000';

    protected MockApi $api;

    /** @var list<float> the waits between retries, in seconds */
    protected array $sleeps = [];

    protected function setUp(): void
    {
        $this->api = new MockApi();
        $this->sleeps = [];
    }

    protected function client(?string $apiKey = self::KEY, int $maxRetries = 2, float $maxRetryWait = 60.0): Client
    {
        return new Client(
            apiKey: $apiKey,
            baseUrl: MockApi::BASE_URL,
            httpClient: $this->api,
            maxRetries: $maxRetries,
            maxRetryWait: $maxRetryWait,
            requestFactory: $this->api->factory,
            streamFactory: $this->api->factory,
            sleep: function (float $seconds): void {
                $this->sleeps[] = $seconds;
            },
        );
    }

    /**
     * The JSON body of the last request, decoded as arrays.
     *
     * @return array<mixed>
     */
    protected function lastBody(): array
    {
        $body = json_decode((string) $this->api->last()->getBody(), true, 512, JSON_THROW_ON_ERROR);
        self::assertIsArray($body);

        return $body;
    }

    /**
     * The query of the last request.
     *
     * @return array<string, string>
     */
    protected function lastQuery(): array
    {
        $call = end($this->api->calls);
        self::assertNotFalse($call, 'No request was sent.');

        return $call['query'];
    }
}
