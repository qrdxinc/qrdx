<?php

declare(strict_types=1);

namespace Qrdx\Tests;

use Qrdx\Client;
use Qrdx\Exception\MissingApiKeyException;
use Qrdx\Tests\Support\MockApi;

/**
 * Which calls send the key: GET /qr (without logoFileId), GET and POST
 * /barcode and the community calls never do; POST /conversions does when
 * the client has one; every other call needs one and fails before any
 * request without it.
 */
final class KeysTest extends TestCase
{
    private const KEYLESS = ['getQrImage', 'getBarcodeImage', 'createBarcodeImage', 'listCommunityItems', 'getCommunityItem'];

    protected function setUp(): void
    {
        parent::setUp();
        self::clearEnvironment();
    }

    protected function tearDown(): void
    {
        self::clearEnvironment();
    }

    public function testKeylessCallsNeverSendTheKey(): void
    {
        foreach (OperationsTest::operations() as $operation => [$call]) {
            if (!\in_array($operation, self::KEYLESS, true)) {
                continue;
            }
            $call($this->client());
            self::assertSame('', $this->api->last()->getHeaderLine('Authorization'), $operation);
            $call($this->client(apiKey: null));
        }

        self::assertCount(2 * \count(self::KEYLESS), $this->api->calls);
    }

    public function testEveryOtherCallNeedsTheKey(): void
    {
        $checked = 0;
        foreach (OperationsTest::operations() as $operation => [$call]) {
            if (\in_array($operation, [...self::KEYLESS, 'createConversion'], true)) {
                continue;
            }
            try {
                $call($this->client(apiKey: null));
                self::fail("$operation ran without a key");
            } catch (MissingApiKeyException $error) {
                self::assertStringContainsString('QRDX_API_KEY', $error->getMessage());
            }
            $call($this->client());
            self::assertSame('Bearer ' . self::KEY, $this->api->last()->getHeaderLine('Authorization'), $operation);
            $checked++;
        }

        self::assertSame(24, $checked);
        self::assertCount(24, $this->api->calls, 'Nothing was sent without a key');
    }

    public function testRenderWithAnUploadedLogoSendsTheKey(): void
    {
        $this->client()->render('https://qrdx.dev', logoFileId: 'abcdefghij0123456789');
        self::assertSame('Bearer ' . self::KEY, $this->api->last()->getHeaderLine('Authorization'));

        $this->expectException(MissingApiKeyException::class);
        try {
            $this->client(apiKey: null)->render('https://qrdx.dev', logoFileId: 'abcdefghij0123456789');
        } finally {
            self::assertCount(1, $this->api->calls);
        }
    }

    public function testConversionsSendTheKeyOnlyWhenThereIsOne(): void
    {
        $this->client(apiKey: null)->conversions->create(sid: 'eyJjIjoiY201Y29kZSJ9.sig');
        self::assertSame('', $this->api->last()->getHeaderLine('Authorization'));
        $this->client()->conversions->create(sid: 'eyJjIjoiY201Y29kZSJ9.sig');
        self::assertSame('Bearer ' . self::KEY, $this->api->last()->getHeaderLine('Authorization'));
    }

    public function testTheKeyFallsBackToTheEnvironment(): void
    {
        putenv('QRDX_API_KEY=qrdx_from_env');
        $this->clientWithDefaults()->me();
        self::assertSame('Bearer qrdx_from_env', $this->api->last()->getHeaderLine('Authorization'));

        $_ENV['QRDX_API_KEY'] = 'qrdx_from_dotenv';
        $this->clientWithDefaults()->me();
        self::assertSame('Bearer qrdx_from_dotenv', $this->api->last()->getHeaderLine('Authorization'), '$_ENV comes first');

        $this->client(apiKey: 'qrdx_given')->me();
        self::assertSame('Bearer qrdx_given', $this->api->last()->getHeaderLine('Authorization'), 'An explicit key wins');
    }

    public function testAnEmptyKeyIsNoKey(): void
    {
        putenv('QRDX_API_KEY=');
        $this->expectException(MissingApiKeyException::class);
        try {
            $this->client(apiKey: '')->me();
        } finally {
            self::assertSame([], $this->api->calls);
        }
    }

    public function testTheBaseUrlFallsBackToTheEnvironment(): void
    {
        putenv('QRDX_BASE_URL=' . MockApi::BASE_URL . '/');
        $client = new Client(apiKey: self::KEY, httpClient: $this->api, requestFactory: $this->api->factory, streamFactory: $this->api->factory);
        $client->me();

        self::assertSame(MockApi::BASE_URL . '/me', (string) $this->api->last()->getUri());
    }

    public function testHeaders(): void
    {
        $this->client()->me();
        self::assertSame('qrdx-php/' . Client::VERSION . ' php/' . PHP_VERSION, $this->api->last()->getHeaderLine('User-Agent'));

        $client = new Client(
            apiKey: self::KEY,
            baseUrl: MockApi::BASE_URL,
            httpClient: $this->api,
            requestFactory: $this->api->factory,
            streamFactory: $this->api->factory,
            headers: ['User-Agent' => 'my-app/1.0', 'X-Trace' => 'abc'],
        );
        $client->me();
        self::assertSame('my-app/1.0', $this->api->last()->getHeaderLine('User-Agent'));
        self::assertSame('abc', $this->api->last()->getHeaderLine('X-Trace'));
    }

    private static function clearEnvironment(): void
    {
        foreach (['QRDX_API_KEY', 'QRDX_BASE_URL'] as $name) {
            putenv($name);
            unset($_ENV[$name], $_SERVER[$name]);
        }
    }

    private function clientWithDefaults(): Client
    {
        return new Client(baseUrl: MockApi::BASE_URL, httpClient: $this->api, requestFactory: $this->api->factory, streamFactory: $this->api->factory);
    }
}
