<?php

declare(strict_types=1);

namespace Qrdx\Service;

use Qrdx\Exception\InvalidArgumentException;
use Qrdx\Internal\Decode;
use Qrdx\Internal\Fields;
use Qrdx\Internal\Request;
use Qrdx\Internal\Transport;
use Qrdx\Model\Code;
use Qrdx\Model\CodeSummary;
use Qrdx\Model\Deleted;
use Qrdx\Model\LinkPreview;
use Qrdx\Model\ScanAnalytics;
use Qrdx\Model\ScanEvent;
use Qrdx\Omit;
use Qrdx\Page;

/**
 * Dynamic codes and their scans: `$client->codes`.
 */
final readonly class Codes
{
    /** @internal */
    public function __construct(private Transport $transport) {}

    /**
     * One page of codes (GET /codes).
     *
     * @param string|null $status "active" (the default), "archived" or "all"
     * @param string|null $q matches the title, slug or destination
     *
     * @return Page<Code>
     */
    public function list(?string $status = null, ?string $q = null, ?int $limit = null, ?int $offset = null): Page
    {
        $request = new Request('GET', '/codes', ['status' => $status, 'q' => $q, 'limit' => $limit, 'offset' => $offset]);

        return Decode::page($this->transport->json($request), 'GET /codes', Code::from(...));
    }

    /**
     * Every code, fetched page by page as you iterate.
     *
     * @return \Generator<int, Code, mixed, void>
     */
    public function all(?string $status = null, ?string $q = null, int $pageSize = 100): \Generator
    {
        $offset = 0;
        while (true) {
            $page = $this->list($status, $q, $pageSize, $offset);
            foreach ($page->data as $code) {
                yield $code;
            }
            if ($page->data === [] || !$page->hasMore()) {
                return;
            }
            $offset += \count($page->data);
        }
    }

    /**
     * Creates a dynamic code (POST /codes). Its `shortLink` is what the QR
     * code encodes.
     *
     * Each call sends an Idempotency-Key (`$idempotencyKey`, or a new UUID),
     * so a retry after a timeout returns the code the first try made instead
     * of creating a second one.
     *
     * @param array<string, mixed>|null $style the design, in the API's JSON shape (a theme's or the editor's style)
     * @param LinkPreview|null $linkPreview the card chat and social apps show when the short link is shared
     */
    public function create(
        string $destinationUrl,
        ?string $title = null,
        ?array $style = null,
        ?string $domainId = null,
        ?string $slug = null,
        ?string $idempotencyKey = null,
        ?LinkPreview $linkPreview = null,
    ): Code {
        $body = array_filter(
            [
                'destinationUrl' => $destinationUrl,
                'title' => $title,
                'style' => $style === null ? null : Request::object($style),
                'domainId' => $domainId,
                'slug' => $slug,
                'linkPreview' => $linkPreview?->toArray(),
            ],
            static fn(mixed $value): bool => $value !== null,
        );

        return Code::from(Fields::of($this->transport->data($this->createRequest($body, $idempotencyKey, false)), 'POST /codes data'));
    }

    /**
     * Creates up to 1,000 codes in one request, all or nothing (Pro). The
     * codes come back in the order sent.
     *
     * @param list<array{destinationUrl: string, title?: string|null, style?: array<string, mixed>|null, domainId?: string|null, slug?: string|null, linkPreview?: LinkPreview|array<string, string|null>|null}> $codes
     *
     * @return list<Code>
     */
    public function createMany(array $codes, ?string $idempotencyKey = null): array
    {
        return Decode::list($this->transport->data($this->createRequest(self::rows($codes, 'createMany'), $idempotencyKey, false)), 'POST /codes data', Code::from(...));
    }

    /**
     * createMany() with `Prefer: return=minimal`: each code comes back as a
     * CodeSummary (id, links, destination, title, status, creation time)
     * instead of a full Code, so a large batch answers faster and stays under
     * the 4 MB a response can carry. get() returns a code in full.
     *
     * @param list<array{destinationUrl: string, title?: string|null, style?: array<string, mixed>|null, domainId?: string|null, slug?: string|null, linkPreview?: LinkPreview|array<string, string|null>|null}> $codes
     *
     * @return list<CodeSummary>
     */
    public function createManyMinimal(array $codes, ?string $idempotencyKey = null): array
    {
        return Decode::list($this->transport->data($this->createRequest(self::rows($codes, 'createManyMinimal'), $idempotencyKey, true)), 'POST /codes data', CodeSummary::from(...));
    }

    /**
     * @param list<array{destinationUrl: string, title?: string|null, style?: array<string, mixed>|null, domainId?: string|null, slug?: string|null, linkPreview?: LinkPreview|array<string, string|null>|null}> $codes
     *
     * @return list<array<string, mixed>>
     */
    private static function rows(array $codes, string $method): array
    {
        if ($codes === []) {
            throw new InvalidArgumentException("$method() needs at least one code.");
        }
        $rows = [];
        foreach ($codes as $row) {
            if (isset($row['style'])) {
                $row['style'] = Request::object($row['style']);
            }
            if (($row['linkPreview'] ?? null) instanceof LinkPreview) {
                $row['linkPreview'] = $row['linkPreview']->toArray();
            }
            $rows[] = $row;
        }

        return $rows;
    }

    public function get(string $id): Code
    {
        $request = new Request('GET', '/codes/' . Request::id($id));

        return Code::from(Fields::of($this->transport->data($request), 'GET /codes/{id} data'));
    }

    /**
     * Changes a code (PATCH /codes/{id}). Only the arguments you pass are
     * sent; null clears the title, the custom domain or the link preview.
     *
     * @param array<string, mixed>|Omit $style the whole new design
     * @param string|Omit $kind "redirect" or "page"
     * @param string|Omit $pageId with kind "page": one of the workspace's hosted pages
     * @param array{type: string, variantId?: string|null, title?: string|null, content?: mixed}|Omit $page with kind "page": a new hosted page from a template
     * @param LinkPreview|Omit|null $linkPreview the card chat and social apps show when the short link is shared: replaces the whole card
     */
    public function update(
        string $id,
        string|Omit $destinationUrl = Omit::Field,
        string|Omit|null $title = Omit::Field,
        array|Omit $style = Omit::Field,
        string|Omit|null $domainId = Omit::Field,
        string|Omit $slug = Omit::Field,
        bool|Omit $archived = Omit::Field,
        string|Omit $kind = Omit::Field,
        string|Omit $pageId = Omit::Field,
        array|Omit $page = Omit::Field,
        bool|Omit $preciseLocation = Omit::Field,
        LinkPreview|Omit|null $linkPreview = Omit::Field,
    ): Code {
        $fields = array_filter(
            [
                'destinationUrl' => $destinationUrl,
                'title' => $title,
                'style' => \is_array($style) ? Request::object($style) : $style,
                'domainId' => $domainId,
                'slug' => $slug,
                'archived' => $archived,
                'kind' => $kind,
                'pageId' => $pageId,
                'page' => $page,
                'preciseLocation' => $preciseLocation,
                'linkPreview' => $linkPreview instanceof LinkPreview ? $linkPreview->toArray() : $linkPreview,
            ],
            static fn(mixed $value): bool => $value !== Omit::Field,
        );
        if ($fields === []) {
            throw new InvalidArgumentException('update() needs at least one field to change.');
        }
        $request = new Request('PATCH', '/codes/' . Request::id($id), json: $fields);

        return Code::from(Fields::of($this->transport->data($request), 'PATCH /codes/{id} data'));
    }

    public function delete(string $id): Deleted
    {
        $request = new Request('DELETE', '/codes/' . Request::id($id));

        return Deleted::from(Fields::of($this->transport->data($request), 'DELETE /codes/{id} data'));
    }

    /**
     * Scan analytics for a range (GET /codes/{id}/scans). A `$limit` above 0
     * adds that many individual scans, newest first; pass the result's
     * `nextBefore` as `$before` for older ones, or iterate scanEvents().
     *
     * @param string|null $range "7d", "30d", "90d", "6m", "365d", "1095d" or "all"
     */
    public function scans(string $id, ?string $range = null, ?int $limit = null, ?string $before = null): ScanAnalytics
    {
        $request = new Request('GET', '/codes/' . Request::id($id) . '/scans', [
            'range' => $range,
            'limit' => $limit,
            'before' => $before,
        ]);

        return ScanAnalytics::from(Fields::of($this->transport->data($request), 'GET /codes/{id}/scans data'));
    }

    /**
     * Every individual scan in the range, newest first, following `nextBefore`.
     *
     * @return \Generator<int, ScanEvent, mixed, void>
     */
    public function scanEvents(string $id, ?string $range = null, int $pageSize = 500): \Generator
    {
        $before = null;
        do {
            $result = $this->scans($id, $range, $pageSize, $before);
            foreach ($result->events as $event) {
                yield $event;
            }
            $before = $result->nextBefore;
        } while ($before !== null && $before !== '');
    }

    /**
     * @param array<mixed> $body
     */
    private function createRequest(array $body, ?string $idempotencyKey, bool $minimal): Request
    {
        return new Request(
            'POST',
            '/codes',
            json: $body,
            headers: [
                // A key per call, so a retry after a timeout never creates codes twice
                'Idempotency-Key' => $idempotencyKey ?? Request::uuid(),
                'Prefer' => $minimal ? 'return=minimal' : null,
            ],
            retrySafe: true,
        );
    }
}
