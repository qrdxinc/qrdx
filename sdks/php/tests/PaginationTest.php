<?php

declare(strict_types=1);

namespace Qrdx\Tests;

use Qrdx\Model\Barcode;
use Qrdx\Model\Code;
use Qrdx\Model\CommunityItem;

/**
 * all() and scanEvents() are generators that fetch the next page as you
 * iterate, and stop at the last one.
 */
final class PaginationTest extends TestCase
{
    public function testCodesAllWalksEveryPage(): void
    {
        $code = $this->first('#/paths/~1codes/get/responses/200');
        $this->api->queue(
            $this->page([$this->with($code, 'c1'), $this->with($code, 'c2')], total: 5, limit: 2, offset: 0),
            $this->page([$this->with($code, 'c3'), $this->with($code, 'c4')], total: 5, limit: 2, offset: 2),
            $this->page([$this->with($code, 'c5')], total: 5, limit: 2, offset: 4),
        );
        $ids = [];
        foreach ($this->client()->codes->all(status: 'all', pageSize: 2) as $index => $item) {
            self::assertInstanceOf(Code::class, $item);
            $ids[$index] = $item->id;
        }

        self::assertSame(['c1', 'c2', 'c3', 'c4', 'c5'], $ids, 'Keys run on across pages');
        $queries = array_map(static fn(array $call): array => $call['query'], $this->api->calls);
        self::assertSame([
            ['status' => 'all', 'limit' => '2', 'offset' => '0'],
            ['status' => 'all', 'limit' => '2', 'offset' => '2'],
            ['status' => 'all', 'limit' => '2', 'offset' => '4'],
        ], $queries);
    }

    public function testNothingIsFetchedUntilYouIterate(): void
    {
        $codes = $this->client()->codes->all();
        self::assertSame([], $this->api->calls);

        foreach ($codes as $code) {
            self::assertInstanceOf(Code::class, $code);

            break;
        }
        self::assertCount(1, $this->api->calls);
    }

    public function testAnEmptyPageEndsTheWalk(): void
    {
        // A total that overstates what's left (codes deleted mid-walk) can't loop forever
        $this->api->queue($this->page([], total: 10, limit: 100, offset: 0));

        self::assertSame([], iterator_to_array($this->client()->codes->all()));
        self::assertCount(1, $this->api->calls);
    }

    public function testBarcodesAndCommunityAll(): void
    {
        $barcode = $this->first('#/paths/~1barcodes/get/responses/200');
        $this->api->queue(
            $this->page([$this->with($barcode, 'b1')], total: 2, limit: 1, offset: 0),
            $this->page([$this->with($barcode, 'b2')], total: 2, limit: 1, offset: 1),
        );
        $barcodes = iterator_to_array($this->client()->barcodes->all(format: 'ean13', folderId: 'f1', pageSize: 1));
        self::assertContainsOnlyInstancesOf(Barcode::class, $barcodes);
        self::assertSame(['b1', 'b2'], array_map(static fn(Barcode $b): string => $b->id, $barcodes));
        self::assertSame(['format' => 'ean13', 'folderId' => 'f1', 'limit' => '1', 'offset' => '1'], $this->lastQuery());

        $this->api->calls = [];
        $items = iterator_to_array($this->client()->community->all(type: 'frame'));
        self::assertContainsOnlyInstancesOf(CommunityItem::class, $items);
        self::assertSame(['type' => 'frame', 'limit' => '50', 'offset' => '0'], $this->lastQuery());
    }

    public function testScanEventsFollowNextBefore(): void
    {
        $content = $this->api->api->resolve($this->api->api->at('#/paths/~1codes~1{id}~1scans/get/responses/200'))['content'] ?? null;
        $example = $this->api->api->example(\is_array($content) ? $content['application/json'] ?? null : null);
        self::assertIsArray($example);
        self::assertIsArray($example['data']);
        $analytics = $example['data'];
        $event = static fn(string $at): array => [
            'scannedAt' => $at, 'country' => 'DE', 'region' => null, 'city' => null, 'deviceType' => 'mobile',
            'os' => null, 'browser' => null, 'referer' => null, 'source' => 'qr', 'latitude' => null,
            'longitude' => null, 'locationAccuracyM' => null, 'locationSource' => null,
        ];
        $this->api->queue(
            $this->api->json(200, ['data' => [...$analytics, 'events' => [$event('2026-01-12T18:00:00.000Z'), $event('2026-01-12T17:00:00.000Z')], 'nextBefore' => '2026-01-12T17:00:00.000Z']]),
            $this->api->json(200, ['data' => [...$analytics, 'events' => [$event('2026-01-11T09:00:00.000Z')], 'nextBefore' => null]]),
        );
        $times = [];
        foreach ($this->client()->codes->scanEvents('cm5code0spring0menu00001', range: '30d', pageSize: 2) as $scan) {
            $times[] = $scan->scannedAt->format('Y-m-d H:i');
        }

        self::assertSame(['2026-01-12 18:00', '2026-01-12 17:00', '2026-01-11 09:00'], $times);
        self::assertSame(['range' => '30d', 'limit' => '2'], $this->api->calls[0]['query']);
        self::assertSame(['range' => '30d', 'limit' => '2', 'before' => '2026-01-12T17:00:00.000Z'], $this->api->calls[1]['query']);
    }

    public function testPageIsCountableAndIterable(): void
    {
        $page = $this->client()->codes->list();

        self::assertCount(1, $page);
        self::assertSame($page->data, iterator_to_array($page));
    }

    /**
     * The first item of a list response's example.
     *
     * @return array<string, mixed>
     */
    private function first(string $pointer): array
    {
        $content = $this->api->api->resolve($this->api->api->at($pointer))['content'] ?? null;
        $example = $this->api->api->example(\is_array($content) ? $content['application/json'] ?? null : null);
        self::assertIsArray($example);
        self::assertIsArray($example['data']);
        self::assertIsArray($example['data'][0]);

        /** @var array<string, mixed> */
        return $example['data'][0];
    }

    /**
     * @param array<string, mixed> $item
     *
     * @return array<string, mixed>
     */
    private function with(array $item, string $id): array
    {
        return [...$item, 'id' => $id];
    }

    /**
     * @param list<array<string, mixed>> $items
     */
    private function page(array $items, int $total, int $limit, int $offset): \Psr\Http\Message\ResponseInterface
    {
        return $this->api->json(200, ['data' => $items, 'pagination' => ['total' => $total, 'limit' => $limit, 'offset' => $offset]]);
    }
}
