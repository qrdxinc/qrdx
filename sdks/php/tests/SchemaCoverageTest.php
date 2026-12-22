<?php

declare(strict_types=1);

namespace Qrdx\Tests;

use PHPUnit\Framework\Attributes\DataProvider;
use Qrdx\Client;
use Qrdx\Model;
use Qrdx\Tests\Support\OpenApi;

/**
 * The models have a property for every property of their schema and no
 * others, and the client can send every documented parameter and body field
 * (with the exceptions named here).
 */
final class SchemaCoverageTest extends TestCase
{
    /**
     * Model, schema pointer, and renamed properties (schema name => model name).
     *
     * @return array<string, array{class-string, string, array<string, string>}>
     */
    public static function models(): array
    {
        $scans = '#/components/schemas/ScanAnalytics';
        $health = '#/components/schemas/HealthReport';
        $issue = '#/components/schemas/HealthIssue';

        return [
            'Code' => [Model\Code::class, '#/components/schemas/Code', []],
            'CodeSummary' => [Model\CodeSummary::class, '#/components/schemas/CodeSummary', []],
            'CodeDomain' => [Model\CodeDomain::class, '#/components/schemas/Code/properties/domain/anyOf/0', []],
            'LinkPreview' => [Model\LinkPreview::class, '#/components/schemas/Code/properties/linkPreview/anyOf/0', []],
            'AgeGate' => [Model\AgeGate::class, '#/components/schemas/Code/properties/ageGate/anyOf/0', []],
            'AgeGateAge' => [Model\AgeGateAge::class, '#/components/schemas/Code/properties/ageGate/anyOf/0/properties/age/anyOf/0', []],
            'AgeGateNotice' => [Model\AgeGateNotice::class, '#/components/schemas/Code/properties/ageGate/anyOf/0/properties/notice/anyOf/0', []],
            'AgeGateCheckbox' => [Model\AgeGateCheckbox::class, '#/components/schemas/Code/properties/ageGate/anyOf/0/properties/notice/anyOf/0/properties/checkbox/anyOf/0', []],
            'AgeGateLeave' => [Model\AgeGateLeave::class, '#/components/schemas/Code/properties/ageGate/anyOf/0/properties/notice/anyOf/0/properties/leave/anyOf/0', []],
            'Barcode' => [Model\Barcode::class, '#/components/schemas/Barcode', []],
            'BarcodeOptions' => [Model\BarcodeOptions::class, '#/components/schemas/BarcodeOptions', []],
            'Hook' => [Model\Hook::class, '#/components/schemas/Hook', []],
            'CreatedHook' => [Model\CreatedHook::class, '#/paths/~1hooks/post/responses/201/content/application~1json/schema', []],
            'PathAlias' => [Model\PathAlias::class, '#/components/schemas/PathAlias', []],
            'Profile' => [Model\Profile::class, '#/components/schemas/Profile', []],
            'Theme' => [Model\Theme::class, '#/components/schemas/Theme', []],
            'BrandKit' => [Model\BrandKit::class, '#/components/schemas/BrandKit', []],
            'Conversion' => [Model\Conversion::class, '#/paths/~1conversions/post/responses/201/content/application~1json/schema', []],
            'Deleted' => [Model\Deleted::class, '#/paths/~1barcodes~1{id}/delete/responses/200/content/application~1json/schema/properties/data', []],
            'ScanAnalytics' => [Model\ScanAnalytics::class, $scans, []],
            'ScanEvent' => [Model\ScanEvent::class, "$scans/properties/events/items", []],
            'HealthReport' => [Model\HealthReport::class, $health, []],
            'HealthSummary' => [Model\HealthSummary::class, "$health/properties/summary", []],
            'PausedCode' => [Model\PausedCode::class, "$health/properties/paused/items", []],
            'HealthIssue' => [Model\HealthIssue::class, $issue, []],
            'HealthIssueDetail' => [Model\HealthIssueDetail::class, "$issue/properties/detail", []],
            'CommunityItem' => [Model\CommunityItem::class, '#/components/schemas/CommunityItem', []],
            'CommunityCreator' => [Model\CommunityCreator::class, '#/components/schemas/CommunityItem/properties/creator', []],
            'CommunityItemDetail' => [Model\CommunityItemDetail::class, '#/components/schemas/CommunityItemDetail', []],
            'ArtResult' => [Model\ArtResult::class, '#/paths/~1art/post/responses/200/content/application~1json/schema', ['data' => 'image']],
            'ArtImage' => [Model\ArtImage::class, '#/components/schemas/AIArtImage', []],
            'ArtCredits' => [Model\ArtCredits::class, '#/components/schemas/AIArtCredits', []],
            'WebhookEvent' => [Model\WebhookEvent::class, '#/components/schemas/WebhookEvent', []],
        ];
    }

    /**
     * @param class-string $class
     * @param array<string, string> $renamed
     */
    #[DataProvider('models')]
    public function testModelMatchesItsSchema(string $class, string $pointer, array $renamed): void
    {
        $schema = $this->api->api->resolve($this->api->api->at($pointer));
        self::assertArrayHasKey('properties', $schema, $pointer);
        $expected = array_map(
            static fn(string $name): string => $renamed[$name] ?? lcfirst(str_replace('_', '', ucwords($name, '_'))),
            array_keys(OpenApi::map($schema['properties'])),
        );
        $constructor = (new \ReflectionClass($class))->getConstructor();
        self::assertNotNull($constructor);
        $actual = array_map(static fn(\ReflectionParameter $p): string => $p->getName(), $constructor->getParameters());
        sort($expected);
        sort($actual);

        self::assertSame($expected, $actual);
    }

    /**
     * Operation, a call that passes every argument, and the documented names
     * it leaves out on purpose.
     *
     * @return array<string, array{string, \Closure(Client): mixed, list<string>}>
     */
    public static function requests(): array
    {
        $style = ['bodyPattern' => 'circle'];

        return [
            // The flat style parameters are fields of style (fgColor, bodyPattern…)
            'getQrImage' => ['getQrImage', static fn(Client $c) => $c->render('x', $style, 'png', 512, 'frame:wifi-card', 'banner-bottom', 'Scan me', 'wifi', 'abcdefghij0123456789'), ['fg', 'bg', 'eyeColor', 'dotColor', 'body', 'eye', 'dot', 'level', 'margin']],
            'listCommunityItems' => ['listCommunityItems', static fn(Client $c) => $c->community->list('frame', 'wifi', 'cafe', 10, 0), []],
            'listCodes' => ['listCodes', static fn(Client $c) => $c->codes->list('all', 'menu', 10, 0), []],
            // Prefer is createManyMinimal()'s (OperationsTest::testCreateManyMinimal)
            'createCodes' => ['createCodes', static fn(Client $c) => $c->codes->create('https://example.com', 'Menu', $style, 'dom_1', 'menu', 'key-1', new Model\LinkPreview('Menu'), new Model\AgeGate(new Model\AgeGateAge(18))), ['Prefer']],
            'updateCode' => ['updateCode', static fn(Client $c) => $c->codes->update('c1', 'https://example.com', 'Menu', $style, 'dom_1', 'menu', false, 'page', 'page_1', ['type' => 'links'], true, new Model\LinkPreview('Menu'), new Model\AgeGate(new Model\AgeGateAge(18))), []],
            'getCodeScans' => ['getCodeScans', static fn(Client $c) => $c->codes->scans('c1', '30d', 10, '2026-01-12T17:00:00.000Z'), []],
            'getCodeHealth' => ['getCodeHealth', static fn(Client $c) => $c->codes->health('schedule', 'warning', 500), []],
            'addCodeAlias' => ['addCodeAlias', static fn(Client $c) => $c->aliases->add('c1', '/r/abc'), []],
            'createConversion' => ['createConversion', static fn(Client $c) => $c->conversions->create('sid', 'c1', 'purchase', '19.99', 'EUR', 'order_1', ['plan' => 'pro']), []],
            // The other names are aliases of target_url and events
            'createHook' => ['createHook', static fn(Client $c) => $c->hooks->create('https://example.com/hook', ['scan.created']), ['targetUrl', 'hookUrl', 'hook_url', 'url', 'event']],
            'getHookSamples' => ['getHookSamples', static fn(Client $c) => $c->hooks->samples('code.created'), []],
            'getBarcodeImage' => ['getBarcodeImage', static fn(Client $c) => $c->barcodes->render('ean13', '590123412345', 'png', '000000', 'ffffff', 4, 20.0, 10, true, 0), []],
            'createBarcodeImage' => ['createBarcodeImage', static fn(Client $c) => $c->barcodes->render('ean13', '590123412345', 'png', '000000', 'ffffff', 4, 20.0, 10, true, 0, 'POST'), []],
            'listBarcodes' => ['listBarcodes', static fn(Client $c) => $c->barcodes->list('trash', 'box', 'ean13', 'f1', 10, 0), []],
            'createBarcode' => ['createBarcode', static fn(Client $c) => $c->barcodes->create('ean13', '590123412345', 'Box', ['scale' => 4], 'f1'), []],
            'updateBarcode' => ['updateBarcode', static fn(Client $c) => $c->barcodes->update('b1', 'Box', 'ean13', '590123412345', ['scale' => 4], 'f1'), []],
            'getSavedBarcodeImage' => ['getSavedBarcodeImage', static fn(Client $c) => $c->barcodes->image('b1', 'png', 4), []],
            // picture has no description in the document; format is the createPng() query
            'createArt' => ['createArt', static fn(Client $c) => $c->art->createPng('https://qrdx.dev', null, 'a koi pond', 'text', 50, 45, 7, 'data:image/png;base64,AA==', 'code', 'ink', 'data:image/png;base64,AA=='), ['code', 'picture']],
        ];
    }

    /**
     * @param \Closure(Client): mixed $call
     * @param list<string> $leftOut
     */
    #[DataProvider('requests')]
    public function testEveryDocumentedFieldCanBeSent(string $operationId, \Closure $call, array $leftOut): void
    {
        $call($this->client());
        $operation = $this->api->api->operations()[$operationId];
        $documented = [];
        foreach (OpenApi::map($operation['operation']['parameters'] ?? null) as $parameter) {
            $parameter = $this->api->api->resolve($parameter);
            if (\in_array($parameter['in'] ?? null, ['query', 'header'], true)) {
                $documented[] = OpenApi::string($parameter['name'] ?? null);
            }
        }
        $body = $this->api->api->resolve($operation['operation']['requestBody'] ?? null);
        if ($body !== []) {
            $schema = $this->api->api->resolve(OpenApi::map(OpenApi::map($body['content'] ?? null)['application/json'] ?? null)['schema'] ?? null);
            // POST /codes takes one CodeInput or a list of them
            if (isset($schema['anyOf']) && \is_array($schema['anyOf'])) {
                $schema = $this->api->api->resolve($schema['anyOf'][0] ?? null);
            }
            $documented = [...$documented, ...array_keys(OpenApi::map($schema['properties'] ?? null))];
        }
        $request = $this->api->last();
        $sent = array_keys($this->lastQuery());
        foreach (array_keys($request->getHeaders()) as $header) {
            $sent[] = $header;
        }
        $json = json_decode((string) $request->getBody(), true);
        if (\is_array($json)) {
            $sent = [...$sent, ...array_keys($json)];
        }
        $missing = array_values(array_diff($documented, $leftOut, $sent));

        self::assertSame([], $missing, "$operationId can't send these");
    }
}
