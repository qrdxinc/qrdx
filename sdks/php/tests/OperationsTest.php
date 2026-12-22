<?php

declare(strict_types=1);

namespace Qrdx\Tests;

use PHPUnit\Framework\Attributes\DataProvider;
use Qrdx\Client;
use Qrdx\Image;
use Qrdx\Model\AgeGate;
use Qrdx\Model\AgeGateAge;
use Qrdx\Model\AgeGateCheckbox;
use Qrdx\Model\AgeGateLeave;
use Qrdx\Model\AgeGateNotice;
use Qrdx\Model\ArtResult;
use Qrdx\Model\Code;
use Qrdx\Model\CodeSummary;
use Qrdx\Model\Deleted;
use Qrdx\Model\Hook;
use Qrdx\Model\LinkPreview;
use Qrdx\Model\ScanEvent;
use Qrdx\Tests\Support\OpenApi;

/**
 * Every operation of the OpenAPI document, called through the client against
 * the mock: the requests match the document's schemas, and the examples
 * decode into the models.
 */
final class OperationsTest extends TestCase
{
    /**
     * One call per operation, by operationId.
     *
     * @return array<string, array{\Closure(Client): mixed}>
     */
    public static function operations(): array
    {
        return [
            'getQrImage' => [static fn(Client $c): Image => $c->render('https://qrdx.dev')],
            'listCommunityItems' => [static fn(Client $c) => $c->community->list(type: 'theme', limit: 10)],
            'getCommunityItem' => [static fn(Client $c) => $c->community->get('theme:bistro-ink')],
            'listCodes' => [static fn(Client $c) => $c->codes->list(status: 'all', q: 'menu', limit: 50, offset: 0)],
            'createCodes' => [static fn(Client $c) => $c->codes->create('https://example.com/menu', title: 'Spring menu')],
            'getCode' => [static fn(Client $c) => $c->codes->get('cm5code0spring0menu00001')],
            'updateCode' => [static fn(Client $c) => $c->codes->update('cm5code0spring0menu00001', destinationUrl: 'https://example.com/summer-menu')],
            'deleteCode' => [static fn(Client $c) => $c->codes->delete('cm5code0spring0menu00001')],
            'getCodeScans' => [static fn(Client $c) => $c->codes->scans('cm5code0spring0menu00001', range: '7d')],
            'getCodeHealth' => [static fn(Client $c) => $c->codes->health(severity: 'critical')],
            'listCodeAliases' => [static fn(Client $c) => $c->aliases->list('cm5code0spring0menu00001')],
            'addCodeAlias' => [static fn(Client $c) => $c->aliases->add('cm5code0spring0menu00001', '/r/abc')],
            'deleteCodeAlias' => [static fn(Client $c) => $c->aliases->delete('cm5code0spring0menu00001', 'cm5alias0old0flyer0link01')],
            'createConversion' => [static fn(Client $c) => $c->conversions->create(sid: 'eyJjIjoiY201Y29kZSJ9.sig', name: 'purchase', value: 49.9, currency: 'EUR', id: 'order_1042')],
            'listHooks' => [static fn(Client $c) => $c->hooks->list()],
            'createHook' => [static fn(Client $c) => $c->hooks->create('https://hooks.example.com/qrdx', ['scan.created'])],
            'getHook' => [static fn(Client $c) => $c->hooks->get('cm5hook0zapier0scans00001')],
            'deleteHook' => [static fn(Client $c) => $c->hooks->delete('cm5hook0zapier0scans00001')],
            'getHookSamples' => [static fn(Client $c) => $c->hooks->samples('scan.created')],
            'getTriggerSamples' => [static fn(Client $c) => $c->hooks->triggerSamples('new_scan')],
            'subscribeTrigger' => [static fn(Client $c) => $c->hooks->subscribeTrigger('new_scan', 'https://hooks.example.com/qrdx')],
            'unsubscribeTrigger' => [static fn(Client $c) => $c->hooks->unsubscribeTrigger('new_scan', 'cm5hook0zapier0scans00001')],
            'runAction' => [static fn(Client $c) => $c->actions->run('create_dynamic_code', ['destinationUrl' => 'https://example.com/menu', 'title' => 'Spring menu'])],
            'getProfile' => [static fn(Client $c) => $c->me()],
            'listThemes' => [static fn(Client $c) => $c->themes->list()],
            'getTheme' => [static fn(Client $c) => $c->themes->get('cm5theme0brand0blue00001')],
            'getBrandKit' => [static fn(Client $c) => $c->themes->brandKit()],
            'getBarcodeImage' => [static fn(Client $c) => $c->barcodes->render('ean13', '590123412345', type: 'png', scale: 3, text: false, rotate: 90)],
            'createBarcodeImage' => [static fn(Client $c) => $c->barcodes->render('gs1-128', '(01)09501101530003(17)261231(10)AB-123', type: 'png', scale: 3, method: 'POST')],
            'listBarcodes' => [static fn(Client $c) => $c->barcodes->list(status: 'active', format: 'ean13', limit: 20)],
            'createBarcode' => [static fn(Client $c) => $c->barcodes->create('ean13', '590123412345', title: 'Spring box')],
            'getBarcode' => [static fn(Client $c) => $c->barcodes->get('cm5barcode0spring0box0001')],
            'updateBarcode' => [static fn(Client $c) => $c->barcodes->update('cm5barcode0spring0box0001', value: '400638133393')],
            'deleteBarcode' => [static fn(Client $c) => $c->barcodes->delete('cm5barcode0spring0box0001')],
            'getSavedBarcodeImage' => [static fn(Client $c) => $c->barcodes->image('cm5barcode0spring0box0001', type: 'svg', scale: 4)],
            'createArt' => [static fn(Client $c) => $c->art->create(text: 'https://qrdx.dev', prompt: 'a koi pond at dusk, ink and watercolor')],
        ];
    }

    /**
     * @param \Closure(Client): mixed $call
     */
    #[DataProvider('operations')]
    public function testOperation(\Closure $call): void
    {
        $operation = $this->dataName();
        $call($this->client());

        self::assertSame([$operation], $this->api->operations());
    }

    public function testEveryOperationIsCovered(): void
    {
        $documented = array_keys($this->api->api->operations());
        sort($documented);
        $covered = array_keys(self::operations());
        sort($covered);

        self::assertCount(36, $documented, 'The document should have 36 operations');
        self::assertSame($documented, $covered);
    }

    public function testCodes(): void
    {
        $client = $this->client();
        $page = $client->codes->list();
        self::assertSame(1, $page->total);
        self::assertSame(50, $page->limit);
        self::assertCount(1, $page);
        self::assertFalse($page->hasMore());
        $code = $page->data[0];
        self::assertSame('cm5code0spring0menu00001', $code->id);
        self::assertSame('https://qrdx.dev/q/aB3dE5f', $code->shortLink);
        self::assertSame('Spring menu', $code->title);
        self::assertSame(128, $code->scanCount);
        self::assertNull($code->domain);
        self::assertSame('circle', $code->style['bodyPattern'] ?? null);
        self::assertEquals(new \DateTimeImmutable('2026-01-12T18:04:11.000Z'), $code->lastScannedAt);
        self::assertSame([], $this->lastQuery(), 'Arguments left out are not sent');

        $created = $client->codes->create('https://example.com/menu', title: 'Spring menu', style: ['bodyPattern' => 'circle'], slug: 'spring');
        self::assertInstanceOf(Code::class, $created);
        self::assertSame(
            ['destinationUrl' => 'https://example.com/menu', 'title' => 'Spring menu', 'style' => ['bodyPattern' => 'circle'], 'slug' => 'spring'],
            $this->lastBody(),
        );

        $updated = $client->codes->update('cm5code0spring0menu00001', title: null, archived: true);
        self::assertInstanceOf(Code::class, $updated);
        self::assertSame(['title' => null, 'archived' => true], $this->lastBody(), 'Only the arguments passed are sent; null clears');
        self::assertSame('PATCH', $this->api->last()->getMethod());

        $client->codes->update('cm5code0spring0menu00001', kind: 'page', page: ['type' => 'links', 'title' => 'Spring menu']);
        self::assertSame(['kind' => 'page', 'page' => ['type' => 'links', 'title' => 'Spring menu']], $this->lastBody());

        self::assertEquals(new LinkPreview('Spring menu', 'Seasonal dishes, served until June', 'https://example.com/spring-menu.png'), $created->linkPreview);
        $preview = new LinkPreview('Spring menu', image: 'https://example.com/card.png');
        $client->codes->create('https://example.com/menu', linkPreview: $preview);
        self::assertSame(['destinationUrl' => 'https://example.com/menu', 'linkPreview' => ['title' => 'Spring menu', 'description' => null, 'image' => 'https://example.com/card.png']], $this->lastBody());
        $client->codes->createMany([['destinationUrl' => 'https://example.com/a', 'linkPreview' => $preview]]);
        self::assertSame([['destinationUrl' => 'https://example.com/a', 'linkPreview' => $preview->toArray()]], $this->lastBody());
        $client->codes->update('cm5code0spring0menu00001', linkPreview: $preview);
        self::assertSame(['linkPreview' => $preview->toArray()], $this->lastBody());
        $client->codes->update('cm5code0spring0menu00001', linkPreview: null);
        self::assertSame(['linkPreview' => null], $this->lastBody(), 'null removes the preview');

        self::assertNull($created->ageGate);
        $gate = new AgeGate(
            new AgeGateAge(21, AgeGateAge::BIRTH_DATE, 'https://example.com/young'),
            new AgeGateNotice('Contains alcohol', 'Notice', new AgeGateCheckbox('I agree'), 'Go on', new AgeGateLeave('https://example.com', 'Back')),
            'https://example.com/logo.png',
        );
        $gateJson = [
            'age' => ['minimum' => 21, 'answer' => 'birth-date', 'underAgeUrl' => 'https://example.com/young'],
            'notice' => ['title' => 'Notice', 'message' => 'Contains alcohol', 'checkbox' => ['label' => 'I agree'], 'continueLabel' => 'Go on', 'leave' => ['label' => 'Back', 'url' => 'https://example.com']],
            'logo' => 'https://example.com/logo.png',
        ];
        self::assertSame($gateJson, $gate->toArray());
        self::assertEquals($gate, AgeGate::from(\Qrdx\Internal\Fields::of($gateJson, 'ageGate')));
        $client->codes->create('https://example.com/menu', ageGate: $gate);
        self::assertSame(['destinationUrl' => 'https://example.com/menu', 'ageGate' => $gateJson], $this->lastBody());
        $client->codes->createMany([['destinationUrl' => 'https://example.com/a', 'ageGate' => $gate]]);
        self::assertSame([['destinationUrl' => 'https://example.com/a', 'ageGate' => $gateJson]], $this->lastBody());
        $client->codes->update('cm5code0spring0menu00001', ageGate: $gate);
        self::assertSame(['ageGate' => $gateJson], $this->lastBody());
        $client->codes->update('cm5code0spring0menu00001', ageGate: null);
        self::assertSame(['ageGate' => null], $this->lastBody(), 'null removes the gate');

        $deleted = $client->codes->delete('cm5code0spring0menu00001');
        self::assertEquals(new Deleted('cm5code0spring0menu00001', true), $deleted);
    }

    public function testCreateMany(): void
    {
        $client = $this->client();
        $rows = [
            ['destinationUrl' => 'https://example.com/table/1', 'title' => 'Table 1'],
            ['destinationUrl' => 'https://example.com/table/2', 'title' => 'Table 2', 'style' => []],
        ];
        // The document's "several" example lists one code; answer with two
        $content = OpenApi::map($this->api->api->resolve($this->api->api->at('#/paths/~1codes/post/responses/201'))['content'] ?? null);
        $example = $this->api->api->example($content['application/json'] ?? null, 'several');
        self::assertIsArray($example);
        self::assertIsArray($example['data']);
        $first = $example['data'][0];
        self::assertIsArray($first);
        $this->api->queue($this->api->json(201, ['data' => [$first, [...$first, 'id' => 'cm5code0table0two0000001', 'title' => 'Table 2']]]));
        $codes = $client->codes->createMany($rows);

        self::assertCount(2, $codes);
        self::assertSame('Table 2', $codes[1]->title);
        self::assertSame('', $this->api->last()->getHeaderLine('Prefer'));
        $body = (string) $this->api->last()->getBody();
        self::assertStringContainsString('"style":{}', $body, 'An empty style is sent as an object');
    }

    public function testCreateManyMinimal(): void
    {
        $client = $this->client();
        $summaries = $client->codes->createManyMinimal([['destinationUrl' => 'https://example.com/table/1']], 'batch-1');

        // The mock answers with the document's "severalMinimal" example
        $content = OpenApi::map($this->api->api->resolve($this->api->api->at('#/paths/~1codes/post/responses/201'))['content'] ?? null);
        $example = $this->api->api->example($content['application/json'] ?? null, 'severalMinimal');
        self::assertIsArray($example);
        self::assertIsArray($example['data']);
        $first = $example['data'][0];
        self::assertIsArray($first);
        // Exactly the 9 fields the server writes, and the summary has those only
        $fields = ['createdAt', 'defaultShortLink', 'destinationUrl', 'id', 'nfcLink', 'shortLink', 'slug', 'status', 'title'];
        $keys = array_keys($first);
        sort($keys);
        self::assertSame($fields, $keys);
        $properties = array_map(static fn(\ReflectionProperty $p): string => $p->getName(), (new \ReflectionClass(CodeSummary::class))->getProperties());
        sort($properties);
        self::assertSame($fields, $properties);

        self::assertCount(1, $summaries);
        self::assertSame($first['id'], $summaries[0]->id);
        self::assertSame($first['shortLink'], $summaries[0]->shortLink);
        self::assertSame($first['title'], $summaries[0]->title);
        self::assertSame($first['createdAt'], $summaries[0]->createdAt->format('Y-m-d\\TH:i:s.v\\Z'));
        self::assertSame('return=minimal', $this->api->last()->getHeaderLine('Prefer'));
        self::assertSame('batch-1', $this->api->last()->getHeaderLine('Idempotency-Key'));
    }

    public function testScans(): void
    {
        $analytics = $this->client()->codes->scans('cm5code0spring0menu00001', range: '7d', limit: 0);

        self::assertSame(['range' => '7d', 'limit' => '0'], $this->lastQuery());
        self::assertSame(42, $analytics->total);
        self::assertSame(37, $analytics->unique);
        self::assertSame(['date' => '2026-01-06', 'count' => 3], $analytics->series[0]);
        self::assertSame(['value' => 'DE', 'count' => 30], $analytics->countries[0]);
        self::assertSame(['city' => 'Berlin', 'country' => 'DE', 'count' => 21], $analytics->cities[0]);
        self::assertSame(['value' => null, 'count' => 42], $analytics->referrers[0]);
        self::assertSame(['qr' => 38, 'nfc' => 4], $analytics->sources);
        self::assertSame(52.52, $analytics->preciseLocations['points'][0]['latitude'] ?? null);
        self::assertSame([], $analytics->events);
        self::assertNull($analytics->nextBefore);
    }

    public function testHealth(): void
    {
        $report = $this->client()->codes->health(type: 'destination', severity: 'critical', limit: 20);

        self::assertSame(['type' => 'destination', 'severity' => 'critical', 'limit' => '20'], $this->lastQuery());
        self::assertSame('2026-01-12T09:30:00+00:00', $report->generatedAt->format(\DATE_ATOM));
        self::assertSame(14, $report->summary->codes);
        self::assertSame(0.8571, $report->summary->healthyShare);
        self::assertSame(['critical' => 1, 'warning' => 1, 'review' => 0], $report->summary->issues);
        self::assertTrue($report->summary->destinations['available']);
        self::assertSame(2, $report->total);
        self::assertCount(1, $report->issues);
        $issue = $report->issues[0];
        self::assertSame('Table menu', $issue->title);
        self::assertSame('not-found', $issue->reason);
        self::assertSame('critical', $issue->severity);
        self::assertSame(404, $issue->detail->status);
        self::assertSame('example.com', $issue->detail->host);
        self::assertNull($issue->detail->domain);
        self::assertSame(412, $issue->scans30d);
        self::assertSame('edit-destination', $issue->fix['action']);
        self::assertStringStartsWith('https://', $issue->fix['url']);
        self::assertSame([], $report->paused);
        self::assertStringEndsWith('/health', $report->url);
    }

    public function testAliases(): void
    {
        $client = $this->client();
        $aliases = $client->aliases->list('cm5code0spring0menu00001');
        self::assertNotSame([], $aliases);
        $alias = $client->aliases->add('cm5code0spring0menu00001', '/r/abc');
        self::assertSame(['path' => '/r/abc'], $this->lastBody());
        self::assertStringStartsWith('https://', $alias->url);
        self::assertTrue($client->aliases->delete('cm5code0spring0menu00001', 'cm5alias0old0flyer0link01')->deleted);
    }

    public function testConversions(): void
    {
        $client = $this->client(apiKey: null);
        $conversion = $client->conversions->create(sid: 'eyJjIjoiY201Y29kZSJ9.sig', name: 'purchase', value: '49.90', metadata: ['plan' => 'pro', 'seats' => 3]);

        self::assertSame('', $this->api->last()->getHeaderLine('Authorization'), 'A conversion by sid needs no key');
        self::assertSame(['sid' => 'eyJjIjoiY201Y29kZSJ9.sig', 'name' => 'purchase', 'value' => '49.90', 'metadata' => ['plan' => 'pro', 'seats' => 3]], $this->lastBody());
        self::assertNotSame('', $conversion->codeId);

        $this->client()->conversions->create(code: 'cm5code0spring0menu00001', value: 10);
        self::assertSame('Bearer ' . self::KEY, $this->api->last()->getHeaderLine('Authorization'), 'The key is sent when the client has one');
    }

    public function testHooks(): void
    {
        $client = $this->client();
        self::assertNotSame([], $client->hooks->list());
        $created = $client->hooks->create('https://hooks.example.com/qrdx', ['scan.created', 'code.updated']);
        self::assertSame(['target_url' => 'https://hooks.example.com/qrdx', 'events' => ['scan.created', 'code.updated']], $this->lastBody());
        self::assertNotSame('', $created->secret);
        self::assertInstanceOf(Hook::class, $client->hooks->get('cm5hook0zapier0scans00001'));
        $client->hooks->delete('cm5hook0zapier0scans00001');
        self::assertSame('DELETE', $this->api->last()->getMethod());

        $samples = $client->hooks->samples('scan.created');
        self::assertSame('scan.created', $samples[0]->type);
        self::assertSame(['event' => 'scan.created'], $this->lastQuery());
    }

    public function testProfileAndThemes(): void
    {
        $client = $this->client();
        self::assertNotSame('', $client->me()->email);
        self::assertNotSame([], $client->themes->list());
        self::assertNotSame([], $client->themes->get('cm5theme0brand0blue00001')->style);
    }

    public function testBarcodes(): void
    {
        $client = $this->client();
        $image = $client->barcodes->render('ean13', '590123412345', type: 'png', scale: 3, height: 12.5, text: false, rotate: 90);
        self::assertSame('image/png', $image->contentType);
        self::assertSame(
            ['format' => 'ean13', 'data' => '590123412345', 'type' => 'png', 'scale' => '3', 'height' => '12.5', 'text' => 'false', 'rotate' => '90'],
            $this->lastQuery(),
        );

        $svg = $client->barcodes->render('gs1-128', '(01)09501101530003', fg: '1e3a8a', method: 'POST');
        self::assertSame('image/svg+xml', $svg->contentType);
        self::assertStringStartsWith('<svg', $svg->bytes);
        self::assertSame(['format' => 'gs1-128', 'data' => '(01)09501101530003', 'fg' => '1e3a8a'], $this->lastBody());

        self::assertNotSame([], $client->barcodes->list()->data);
        $barcode = $client->barcodes->create('code128', 'SHELF-A12', options: ['foreground' => '1e3a8a', 'showText' => false]);
        self::assertSame(['format' => 'code128', 'value' => 'SHELF-A12', 'options' => ['foreground' => '1e3a8a', 'showText' => false]], $this->lastBody());
        self::assertSame('EAN-13', $barcode->formatLabel);
        self::assertSame(23.0, $barcode->options->barHeightMm);
        self::assertSame(0, $barcode->options->rotation);

        $client->barcodes->update('cm5barcode0spring0box0001', title: null, folderId: null);
        self::assertSame(['title' => null, 'folderId' => null], $this->lastBody());

        $this->api->queue($this->api->json(200, ['data' => ['id' => 'cm5barcode0spring0box0001', 'deleted' => false, 'trashed' => true]]));
        self::assertEquals(new Deleted('cm5barcode0spring0box0001', false, true), $client->barcodes->delete('cm5barcode0spring0box0001'));

        $saved = $client->barcodes->image('cm5barcode0spring0box0001', type: 'pdf');
        self::assertSame('application/pdf', $saved->contentType);
    }

    public function testCommunity(): void
    {
        $client = $this->client();
        self::assertNotSame([], $client->community->list(type: 'frame', q: 'wifi', tag: 'cafe')->data);
        self::assertSame('', $this->api->last()->getHeaderLine('Authorization'), 'Community calls send no key');

        $item = $client->community->get('theme:bistro-ink');
        self::assertSame('Bistro ink', $item->name);
        self::assertSame('qrdx', $item->creator->handle);
        self::assertSame('#7A1F2B', $item->style['eyeColor'] ?? null);
        self::assertNull($item->scanScore);
        self::assertSame([], $item->items);
        self::assertSame('', $this->api->last()->getHeaderLine('Authorization'));
    }

    public function testArt(): void
    {
        $client = $this->client();
        $result = $client->art->create(code: 'cm5code0spring0menu00001', prompt: 'a bistro chalkboard menu on a brick wall', mode: 'scene', visibility: 60);
        self::assertInstanceOf(ArtResult::class, $result);
        self::assertSame(['code' => 'cm5code0spring0menu00001', 'prompt' => 'a bistro chalkboard menu on a brick wall', 'visibility' => 60, 'mode' => 'scene'], $this->lastBody());
        self::assertSame(2841337190, $result->image->seed);
        self::assertSame(0.35, $result->image->blendStrength);
        self::assertSame(['id' => 'cm5code0spring0menu00001', 'shortLink' => 'https://qrdx.dev/q/aB3dE5f'], $result->image->code);
        self::assertSame(23, $result->credits?->remaining);

        $png = $client->art->createPng(text: 'https://qrdx.dev');
        self::assertSame('image/png', $png->contentType);
        self::assertSame(['format' => 'png'], $this->lastQuery());
    }

    public function testScanEventsDecode(): void
    {
        $this->api->queue($this->api->json(200, ['data' => [
            ...$this->scansExample(),
            'events' => [[
                'scannedAt' => '2026-01-12T18:04:11.000Z', 'country' => 'DE', 'region' => 'BE', 'city' => 'Berlin',
                'deviceType' => 'mobile', 'os' => 'iOS', 'browser' => 'Safari', 'referer' => null, 'source' => 'nfc',
                'latitude' => 52, 'longitude' => 13.4, 'locationAccuracyM' => 24, 'locationSource' => 'gps',
            ]],
            'nextBefore' => null,
        ]]));
        $events = iterator_to_array($this->client()->codes->scanEvents('cm5code0spring0menu00001'));

        self::assertCount(1, $events);
        self::assertInstanceOf(ScanEvent::class, $events[0]);
        self::assertSame('nfc', $events[0]->source);
        self::assertSame(52.0, $events[0]->latitude);
        self::assertSame(24, $events[0]->locationAccuracyM);
    }

    /**
     * @return array<string, mixed>
     */
    private function scansExample(): array
    {
        $content = $this->api->api->resolve($this->api->api->at('#/paths/~1codes~1{id}~1scans/get/responses/200'))['content'] ?? null;
        $example = $this->api->api->example(\is_array($content) ? $content['application/json'] ?? null : null);
        self::assertIsArray($example);
        self::assertIsArray($example['data']);

        /** @var array<string, mixed> */
        return $example['data'];
    }
}
