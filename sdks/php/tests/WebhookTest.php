<?php

declare(strict_types=1);

namespace Qrdx\Tests;

use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase as BaseTestCase;
use Qrdx\Exception\DecodeException;
use Qrdx\Exception\InvalidSignatureException;
use Qrdx\Exception\QrdxException;
use Qrdx\Webhook;

/**
 * Webhook::verify() against the server's own verifySignature: each header
 * in fixtures/webhook-cases.json was run through it (webhook-cases.ts writes
 * the file), and the signatures were computed with Node's crypto.
 */
final class WebhookTest extends BaseTestCase
{
    /**
     * @return array{body: string, secret: string, timestamp: int, now: int, cases: list<array{name: string, header: string, valid: bool, now?: int|float, tolerance?: int, body?: string, secret?: string, repeat?: array{text: string, times: int}}>, vectors: list<array{body: string, header: string, v1: string}>}
     */
    private static function fixture(): array
    {
        $json = file_get_contents(__DIR__ . '/fixtures/webhook-cases.json');
        self::assertIsString($json);

        /** @var array{body: string, secret: string, timestamp: int, now: int, cases: list<array{name: string, header: string, valid: bool, now?: int|float, tolerance?: int, body?: string, secret?: string, repeat?: array{text: string, times: int}}>, vectors: list<array{body: string, header: string, v1: string}>} */
        return json_decode($json, true, 512, JSON_THROW_ON_ERROR);
    }

    /**
     * @return array<string, array{string, bool, int|float, int, string, string}>
     */
    public static function serverCases(): array
    {
        $fixture = self::fixture();
        $cases = [];
        foreach ($fixture['cases'] as $case) {
            $header = isset($case['repeat']) ? str_repeat($case['repeat']['text'], $case['repeat']['times']) . $case['header'] : $case['header'];
            $cases[$case['name']] = [
                $header,
                $case['valid'],
                $case['now'] ?? $fixture['now'],
                $case['tolerance'] ?? Webhook::DEFAULT_TOLERANCE,
                $case['body'] ?? $fixture['body'],
                $case['secret'] ?? $fixture['secret'],
            ];
        }

        return $cases;
    }

    #[DataProvider('serverCases')]
    public function testMatchesTheServer(string $header, bool $valid, int|float $now, int $tolerance, string $body, string $secret): void
    {
        self::assertSame($valid, Webhook::isValid($body, $header, $secret, $tolerance, $now));
    }

    public function testTheFixtureCoversBothAnswers(): void
    {
        $answers = array_column(self::fixture()['cases'], 'valid');

        self::assertContains(true, $answers);
        self::assertContains(false, $answers);
        self::assertGreaterThanOrEqual(40, \count($answers));
    }

    public function testNodeCryptoVectors(): void
    {
        $fixture = self::fixture();
        foreach ($fixture['vectors'] as $vector) {
            self::assertSame($vector['header'], Webhook::sign($vector['body'], $fixture['secret'], $fixture['timestamp']));
            self::assertSame("t={$fixture['timestamp']},v1={$vector['v1']}", $vector['header']);
            Webhook::verify($vector['body'], $vector['header'], $fixture['secret'], now: $fixture['now']);
        }
        self::assertCount(3, $fixture['vectors'], 'ASCII, non-ASCII and empty bodies');
    }

    /**
     * @return array<string, array{string|null, string, string}>
     */
    public static function reasons(): array
    {
        $signed = Webhook::sign('{}', 'whsec_a', 1_765_000_000);

        return [
            'no secret' => [$signed, '', 'No signing secret given.'],
            'no header' => [null, 'whsec_a', 'No X-QRdx-Signature header.'],
            'empty header' => ['', 'whsec_a', 'No X-QRdx-Signature header.'],
            'no timestamp' => ['v1=abc', 'whsec_a', 'X-QRdx-Signature has no timestamp.'],
            'no signature' => ['t=1765000000', 'whsec_a', 'X-QRdx-Signature has no v1 signature.'],
            'too old' => ['t=1765000000,v1=abc', 'whsec_a', "The timestamp is outside the tolerance (check the server's clock)."],
            'no match' => [$signed, 'whsec_b', "The signature doesn't match (hash the raw body, with the current secret)."],
        ];
    }

    #[DataProvider('reasons')]
    public function testReasons(?string $header, string $secret, string $reason): void
    {
        $now = $reason === "The timestamp is outside the tolerance (check the server's clock)." ? 1_765_000_301 : 1_765_000_000;
        try {
            Webhook::verify('{}', $header, $secret, now: $now);
            self::fail('Expected an InvalidSignatureException');
        } catch (InvalidSignatureException $error) {
            self::assertSame($reason, $error->getMessage());
            self::assertInstanceOf(QrdxException::class, $error);
        }
    }

    public function testTheCurrentTimeByDefault(): void
    {
        $payload = '{"id":"evt_1","type":"scan.created","created_at":"2026-01-05T09:30:00.000Z","data":{}}';

        self::assertTrue(Webhook::isValid($payload, Webhook::sign($payload, 'whsec_a'), 'whsec_a'));
        self::assertFalse(Webhook::isValid($payload, Webhook::sign($payload, 'whsec_a', time() - 3600), 'whsec_a'));
    }

    public function testBytesThatArentUtf8AreRefusedNotThrown(): void
    {
        $payload = '{}';
        $signed = Webhook::sign($payload, 'whsec_a', 1_765_000_000);

        self::assertFalse(Webhook::isValid($payload, "\xff$signed", 'whsec_a', now: 1_765_000_000), 'The t part no longer reads as t');
        self::assertTrue(Webhook::isValid($payload, "$signed,x=\xff\xfe", 'whsec_a', now: 1_765_000_000), 'A bad part is skipped');
        self::assertTrue(Webhook::isValid($payload, "$signed \t", 'whsec_a', now: 1_765_000_000));
        self::assertFalse(Webhook::isValid("\xff", Webhook::sign('{}', 'whsec_a', 1_765_000_000), 'whsec_a', now: 1_765_000_000));
    }

    public function testConstructEvent(): void
    {
        $payload = '{"id":"evt_1","type":"code.updated","created_at":"2026-01-05T09:30:00.000Z","data":{"code":{"id":"c1","title":"Café"},"changes":["destination_url"]}}';
        $event = Webhook::constructEvent($payload, Webhook::sign($payload, 'whsec_a', 1_765_000_000), 'whsec_a', now: 1_765_000_000);

        self::assertSame('evt_1', $event->id);
        self::assertSame('code.updated', $event->type);
        self::assertEquals(new \DateTimeImmutable('2026-01-05T09:30:00Z'), $event->createdAt);
        self::assertSame(['code' => ['id' => 'c1', 'title' => 'Café'], 'changes' => ['destination_url']], $event->data);
    }

    public function testConstructEventVerifiesFirst(): void
    {
        $this->expectException(InvalidSignatureException::class);
        Webhook::constructEvent('{"id":"evt_1"}', 't=1765000000,v1=' . str_repeat('0', 64), 'whsec_a', now: 1_765_000_000);
    }

    /**
     * @return array<string, array{string, string}>
     */
    public static function notEvents(): array
    {
        return [
            'not JSON' => ['id=evt_1', "The webhook payload isn't JSON"],
            'a list' => ['[1,2]', 'Webhook payload should be a JSON object'],
            'missing fields' => ['{"id":"evt_1"}', 'Webhook payload.type should be a string, got nothing.'],
        ];
    }

    #[DataProvider('notEvents')]
    public function testASignedPayloadThatIsntAnEvent(string $payload, string $message): void
    {
        $this->expectException(DecodeException::class);
        $this->expectExceptionMessage($message);
        Webhook::constructEvent($payload, Webhook::sign($payload, 'whsec_a', 1_765_000_000), 'whsec_a', now: 1_765_000_000);
    }
}
