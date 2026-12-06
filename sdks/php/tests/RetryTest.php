<?php

declare(strict_types=1);

namespace Qrdx\Tests;

use Psr\Http\Message\RequestInterface;
use Qrdx\Exception\BadRequestException;
use Qrdx\Exception\ConnectionException;
use Qrdx\Exception\InvalidArgumentException;
use Qrdx\Exception\RateLimitException;
use Qrdx\Exception\ServerException;
use Qrdx\Tests\Support\NetworkError;
use Qrdx\Tests\Support\RequestError;

/**
 * 429s are always retried; 5xx answers and dropped connections only where
 * repeating is safe; a Retry-After past the cap throws at once.
 */
final class RetryTest extends TestCase
{
    public function testA429IsRetriedAfterRetryAfter(): void
    {
        $this->api->queue($this->api->error('listCodes', 429, headers: ['Retry-After' => '2']));
        $page = $this->client()->codes->list();

        self::assertSame(1, $page->total);
        self::assertSame(['listCodes', 'listCodes'], $this->api->operations());
        self::assertSame([2.0], $this->sleeps);
    }

    public function testA429WithoutRetryAfterBacksOff(): void
    {
        $this->api->queue($this->api->error('listCodes', 429));
        $this->client()->codes->list();

        self::assertCount(1, $this->sleeps);
        self::assertGreaterThanOrEqual(1.0, $this->sleeps[0]);
        self::assertLessThanOrEqual(1.25, $this->sleeps[0]);
    }

    public function testA429ToAnUnsafeRequestIsRetried(): void
    {
        $this->api->queue($this->api->error('createBarcode', 429, headers: ['Retry-After' => '1']));
        $this->client()->barcodes->create('ean13', '590123412345');

        self::assertSame(['createBarcode', 'createBarcode'], $this->api->operations());
    }

    public function testARetryAfterPastTheCapThrowsAtOnce(): void
    {
        $this->api->queue($this->api->error('listCodes', 429, headers: ['Retry-After' => '3600']));
        try {
            $this->client()->codes->list();
            self::fail('Expected a RateLimitException');
        } catch (RateLimitException $error) {
            self::assertSame(3600.0, $error->retryAfter);
            self::assertSame('RATE_LIMITED', $error->errorCode);
        }

        self::assertSame(['listCodes'], $this->api->operations());
        self::assertSame([], $this->sleeps);
    }

    public function testTheCapIsConfigurable(): void
    {
        $this->api->queue($this->api->error('listCodes', 429, headers: ['Retry-After' => '90']));
        $this->client(maxRetryWait: 120)->codes->list();

        self::assertSame([90.0], $this->sleeps);
    }

    public function testRetryAfterAsAnHttpDate(): void
    {
        $when = gmdate('D, d M Y H:i:s \G\M\T', time() + 30);
        $this->api->queue($this->api->error('listCodes', 429, headers: ['Retry-After' => $when]));
        $this->client()->codes->list();

        self::assertCount(1, $this->sleeps);
        self::assertGreaterThanOrEqual(28.0, $this->sleeps[0]);
        self::assertLessThanOrEqual(30.0, $this->sleeps[0]);
    }

    public function testA5xxToASafeRequestBacksOffAndDoubles(): void
    {
        $this->api->queue(
            $this->api->error('getCode', 500),
            $this->api->error('getCode', 500),
            $this->api->error('getCode', 500),
        );
        $this->client(maxRetries: 3)->codes->get('cm5code0spring0menu00001');

        self::assertCount(4, $this->api->calls);
        self::assertCount(3, $this->sleeps);
        foreach ([1.0, 2.0, 4.0] as $index => $base) {
            self::assertGreaterThanOrEqual($base, $this->sleeps[$index]);
            self::assertLessThanOrEqual($base * 1.25, $this->sleeps[$index]);
        }
    }

    public function testA5xxRetryAfterIsCappedNotRefused(): void
    {
        $this->api->queue(
            $this->api->json(503, ['code' => 'UNAVAILABLE', 'message' => 'Down for a moment', 'status' => 503], ['Retry-After' => '5']),
            $this->api->json(503, ['code' => 'UNAVAILABLE', 'message' => 'Down for a moment', 'status' => 503], ['Retry-After' => '600']),
        );
        $this->client()->codes->get('cm5code0spring0menu00001');

        self::assertSame([5.0, 60.0], $this->sleeps);
    }

    public function testRetriesRunOut(): void
    {
        $this->api->queue(
            $this->api->error('getCode', 500),
            $this->api->error('getCode', 500),
            $this->api->error('getCode', 500),
        );
        $this->expectException(ServerException::class);
        try {
            $this->client()->codes->get('cm5code0spring0menu00001');
        } finally {
            self::assertCount(3, $this->api->calls);
            self::assertCount(2, $this->sleeps);
        }
    }

    public function testNoRetriesWithMaxRetriesZero(): void
    {
        $this->api->queue($this->api->error('listCodes', 429, headers: ['Retry-After' => '1']));
        $this->expectException(RateLimitException::class);
        try {
            $this->client(maxRetries: 0)->codes->list();
        } finally {
            self::assertCount(1, $this->api->calls);
        }
    }

    public function testA5xxToAnUnsafeRequestIsNotRetried(): void
    {
        $this->api->queue($this->api->error('createBarcode', 500));
        $this->expectException(ServerException::class);
        try {
            $this->client()->barcodes->create('ean13', '590123412345');
        } finally {
            self::assertSame(['createBarcode'], $this->api->operations());
            self::assertSame([], $this->sleeps);
        }
    }

    public function testCodesCreateIsRetriedWithTheSameIdempotencyKey(): void
    {
        $this->api->queue($this->api->error('createCodes', 503));
        $this->client()->codes->create('https://example.com/menu');

        self::assertCount(2, $this->api->calls);
        [$first, $second] = [$this->api->calls[0]['request'], $this->api->calls[1]['request']];
        $key = $first->getHeaderLine('Idempotency-Key');
        self::assertMatchesRegularExpression('/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/', $key);
        self::assertSame($key, $second->getHeaderLine('Idempotency-Key'));
        self::assertSame((string) $first->getBody(), (string) $second->getBody(), 'A retry sends the whole body again');
    }

    public function testEachCreateGetsItsOwnIdempotencyKey(): void
    {
        $client = $this->client();
        $client->codes->create('https://example.com/a');
        $client->codes->createMany([['destinationUrl' => 'https://example.com/b']]);
        $client->codes->create('https://example.com/c', idempotencyKey: 'order-1042');

        $keys = array_map(static fn(array $call): string => $call['request']->getHeaderLine('Idempotency-Key'), $this->api->calls);
        self::assertCount(3, array_unique($keys));
        self::assertSame('order-1042', $keys[2]);
    }

    public function testConversionsAreRetriedOnlyWithTheirOwnId(): void
    {
        $this->api->queue($this->api->error('createConversion', 500));
        $this->client()->conversions->create(sid: 'eyJjIjoiY201Y29kZSJ9.sig', id: 'order_1042');
        self::assertCount(2, $this->api->calls);

        $this->api->calls = [];
        $this->api->queue($this->api->error('createConversion', 500));
        $this->expectException(ServerException::class);
        try {
            $this->client()->conversions->create(sid: 'eyJjIjoiY201Y29kZSJ9.sig');
        } finally {
            self::assertCount(1, $this->api->calls);
        }
    }

    public function testArtAndBarcodeImagesAreRetried(): void
    {
        $this->api->queue($this->api->error('createArt', 502));
        $this->client()->art->create(text: 'https://qrdx.dev');
        $this->api->queue($this->api->json(503, ['code' => 'UNAVAILABLE', 'message' => 'Down', 'status' => 503]));
        $this->client()->barcodes->render('ean13', '590123412345', method: 'POST');

        self::assertSame(['createArt', 'createArt', 'createBarcodeImage', 'createBarcodeImage'], $this->api->operations());
    }

    public function testA4xxIsNotRetried(): void
    {
        $this->api->queue($this->api->error('getCode', 400));
        $this->expectException(BadRequestException::class);
        try {
            $this->client()->codes->get('cm5code0spring0menu00001');
        } finally {
            self::assertCount(1, $this->api->calls);
        }
    }

    public function testADroppedConnectionIsRetriedWhenSafe(): void
    {
        $this->api->queue(static fn(RequestInterface $request) => throw new NetworkError($request));
        $code = $this->client()->codes->get('cm5code0spring0menu00001');

        self::assertSame('cm5code0spring0menu00001', $code->id);
        self::assertCount(2, $this->api->calls);
        self::assertCount(1, $this->sleeps);
    }

    public function testADroppedConnectionEndsInAConnectionException(): void
    {
        $drop = static fn(RequestInterface $request) => throw new NetworkError($request);
        $this->api->queue($drop, $drop, $drop);
        try {
            $this->client()->codes->get('cm5code0spring0menu00001');
            self::fail('Expected a ConnectionException');
        } catch (ConnectionException $error) {
            self::assertInstanceOf(NetworkError::class, $error->getPrevious());
            self::assertStringContainsString('GET https://api.qrdx.test/v1/codes/cm5code0spring0menu00001', $error->getMessage());
            self::assertStringContainsString('Connection reset by peer', $error->getMessage());
        }
        self::assertCount(3, $this->api->calls);
    }

    public function testADroppedConnectionIsNotRetriedWhenUnsafe(): void
    {
        $this->api->queue(static fn(RequestInterface $request) => throw new NetworkError($request));
        $this->expectException(ConnectionException::class);
        try {
            $this->client()->barcodes->create('ean13', '590123412345');
        } finally {
            self::assertCount(1, $this->api->calls);
        }
    }

    public function testOtherClientErrorsAreNotRetried(): void
    {
        $this->api->queue(static fn(RequestInterface $request) => throw new RequestError($request));
        $this->expectException(ConnectionException::class);
        try {
            $this->client()->codes->get('cm5code0spring0menu00001');
        } finally {
            self::assertCount(1, $this->api->calls);
        }
    }

    public function testNegativeMaxRetriesIsRefused(): void
    {
        $this->expectException(InvalidArgumentException::class);
        $this->client(maxRetries: -1);
    }
}
