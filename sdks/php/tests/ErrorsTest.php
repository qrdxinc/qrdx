<?php

declare(strict_types=1);

namespace Qrdx\Tests;

use Qrdx\Exception\ApiException;
use Qrdx\Exception\AuthenticationException;
use Qrdx\Exception\BadRequestException;
use Qrdx\Exception\ConflictException;
use Qrdx\Exception\DecodeException;
use Qrdx\Exception\InvalidArgumentException;
use Qrdx\Exception\NotFoundException;
use Qrdx\Exception\PayloadTooLargeException;
use Qrdx\Exception\PaymentRequiredException;
use Qrdx\Exception\PermissionDeniedException;
use Qrdx\Exception\QrdxException;
use Qrdx\Exception\RateLimitException;
use Qrdx\Exception\ServerException;
use Qrdx\Exception\UnprocessableEntityException;
use Qrdx\Exception\UnsupportedMediaTypeException;

/**
 * Error answers become one exception class per status, carrying the API's
 * code, message, body, headers and Retry-After.
 */
final class ErrorsTest extends TestCase
{
    private const CLASSES = [
        400 => BadRequestException::class,
        401 => AuthenticationException::class,
        402 => PaymentRequiredException::class,
        403 => PermissionDeniedException::class,
        404 => NotFoundException::class,
        409 => ConflictException::class,
        413 => PayloadTooLargeException::class,
        415 => UnsupportedMediaTypeException::class,
        422 => UnprocessableEntityException::class,
        429 => RateLimitException::class,
        500 => ServerException::class,
        502 => ServerException::class,
        503 => ServerException::class,
        504 => ServerException::class,
    ];

    public function testEveryDocumentedErrorExample(): void
    {
        $checked = 0;
        foreach (OperationsTest::operations() as $operation => [$call]) {
            foreach ($this->api->api->errorExamples($operation) as [$status, $name, $body]) {
                $this->api->queue($this->api->json($status, $body, ['X-Request-Id' => 'req_1']));
                try {
                    $call($this->client(maxRetries: 0));
                    self::fail("$operation $status $name didn't throw");
                } catch (ApiException $error) {
                    $where = "$operation $status $name";
                    [$code, $message] = [$body['code'] ?? null, $body['message'] ?? null];
                    self::assertIsString($code, $where);
                    self::assertIsString($message, $where);
                    self::assertSame(self::CLASSES[$status], $error::class, $where);
                    self::assertSame($status, $error->status, $where);
                    self::assertSame($status, $error->getCode(), $where);
                    self::assertSame($code, $error->errorCode, $where);
                    self::assertSame($message, $error->errorMessage, $where);
                    self::assertSame("$status $code: $message", $error->getMessage(), $where);
                    self::assertSame($body, $error->body, $where);
                    self::assertSame('req_1', $error->headers['x-request-id'] ?? null, $where);
                }
                $checked++;
            }
        }

        self::assertGreaterThan(100, $checked);
        self::assertSame(\count($this->api->calls), $checked, 'One request per error, none retried');
    }

    public function testEveryStatusClass(): void
    {
        foreach (self::CLASSES as $status => $class) {
            self::assertSame($class, ApiException::classFor($status));
        }
        self::assertSame(ServerException::class, ApiException::classFor(599));
        self::assertSame(ApiException::class, ApiException::classFor(418));
        self::assertSame(ApiException::class, ApiException::classFor(408));
    }

    public function testDetailsAndRetryAfter(): void
    {
        $this->api->queue($this->api->error('listCodes', 429, headers: [
            'Retry-After' => '3600',
            'X-RateLimit-Limit' => '1000',
            'X-RateLimit-Remaining' => '0',
        ]));
        try {
            $this->client()->codes->list();
            self::fail('Expected a RateLimitException');
        } catch (RateLimitException $error) {
            self::assertSame(3600.0, $error->retryAfter);
            self::assertSame('1000', $error->headers['x-ratelimit-limit'] ?? null);
            self::assertSame('0', $error->headers['x-ratelimit-remaining'] ?? null);
            self::assertInstanceOf(QrdxException::class, $error);
        }

        $this->api->queue($this->api->json(400, [
            'code' => 'VALIDATION_ERROR',
            'message' => 'Some rows are invalid',
            'status' => 400,
            'data' => ['details' => [['index' => 1, 'path' => 'destinationUrl', 'message' => 'Invalid URL']]],
        ]));
        try {
            $this->client()->codes->createMany([['destinationUrl' => 'https://example.com'], ['destinationUrl' => 'https://example.org']]);
            self::fail('Expected a BadRequestException');
        } catch (BadRequestException $error) {
            self::assertNull($error->retryAfter);
            $data = $error->body['data'] ?? null;
            self::assertIsArray($data);
            self::assertSame([['index' => 1, 'path' => 'destinationUrl', 'message' => 'Invalid URL']], $data['details'] ?? null);
        }
    }

    public function testAnOAuthShapedError(): void
    {
        $this->api->queue($this->api->json(401, ['error' => 'invalid_token', 'error_description' => 'The access token expired']));
        try {
            $this->client()->me();
            self::fail('Expected an AuthenticationException');
        } catch (AuthenticationException $error) {
            self::assertSame('invalid_token', $error->errorCode);
            self::assertSame('The access token expired', $error->errorMessage);
        }
    }

    public function testABodyThatIsNotJson(): void
    {
        $this->api->queue(
            $this->api->factory->createResponse(502, 'Bad Gateway')
                ->withHeader('Content-Type', 'text/html')
                ->withBody($this->api->factory->createStream('<html>upstream down</html>')),
        );
        try {
            $this->client(maxRetries: 0)->codes->get('cm5code0spring0menu00001');
            self::fail('Expected a ServerException');
        } catch (ServerException $error) {
            self::assertSame('UNKNOWN', $error->errorCode);
            self::assertSame('Bad Gateway', $error->errorMessage);
            self::assertSame([], $error->body);
        }
    }

    public function testAnUndocumentedStatus(): void
    {
        $this->api->queue($this->api->json(418, ['code' => 'TEAPOT', 'message' => 'No', 'status' => 418]));
        try {
            $this->client()->me();
            self::fail('Expected an ApiException');
        } catch (ApiException $error) {
            self::assertSame(ApiException::class, $error::class);
            self::assertSame('TEAPOT', $error->errorCode);
        }
    }

    public function testASuccessThatCantBeRead(): void
    {
        $this->api->queue($this->api->factory->createResponse(200)->withBody($this->api->factory->createStream('<html>')));
        try {
            $this->client()->me();
            self::fail('Expected a DecodeException');
        } catch (DecodeException $error) {
            self::assertStringContainsString("GET /me answered 200 with a body that isn't JSON", $error->getMessage());
        }

        $this->api->queue($this->api->json(200, ['data' => ['id' => 'u1', 'name' => 'Ada', 'email' => 42, 'image' => null]]));
        $this->expectException(DecodeException::class);
        $this->expectExceptionMessage('GET /me data.email should be a string, got int.');
        $this->client()->me();
    }

    public function testAResponseWithoutData(): void
    {
        $this->api->queue($this->api->json(200, ['id' => 'u1']));
        $this->expectException(DecodeException::class);
        $this->expectExceptionMessage('GET /me answered without a data field.');
        $this->client()->me();
    }

    public function testMistakesCaughtBeforeSending(): void
    {
        $client = $this->client();
        $mistakes = [
            'an empty id' => static fn() => $client->codes->get(''),
            'an empty alias id' => static fn() => $client->aliases->delete('cm5code0spring0menu00001', ''),
            'an update with nothing to change' => static fn() => $client->codes->update('cm5code0spring0menu00001'),
            'a barcode update with nothing to change' => static fn() => $client->barcodes->update('cm5barcode0spring0box0001'),
            'createMany with no codes' => static fn() => $client->codes->createMany([]),
            'art without text or code' => static fn() => $client->art->create(prompt: 'a koi pond'),
            'art PNG without text or code' => static fn() => $client->art->createPng(prompt: 'a koi pond'),
            'a barcode method other than GET and POST' => static fn() => $client->barcodes->render('ean13', '590123412345', method: 'PUT'),
            'imageSettings in render' => static fn() => $client->render('https://qrdx.dev', ['imageSettings' => ['src' => 'logo.png']]),
            'exactLevel in render' => static fn() => $client->render('https://qrdx.dev', ['exactLevel' => true]),
            'a style that is not UTF-8' => static fn() => $client->render('https://qrdx.dev', ['fgColor' => "\xff"]),
            'a body that is not UTF-8' => static fn() => $client->codes->create("https://example.com/\xff"),
        ];
        foreach ($mistakes as $mistake => $call) {
            try {
                $call();
                self::fail("$mistake wasn't caught");
            } catch (InvalidArgumentException $error) {
                self::assertInstanceOf(QrdxException::class, $error, $mistake);
            }
        }

        self::assertSame([], $this->api->calls, 'Nothing was sent');
    }
}
