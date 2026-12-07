<?php

declare(strict_types=1);

namespace Qrdx\Service;

use Qrdx\Internal\Auth;
use Qrdx\Internal\Decode;
use Qrdx\Internal\Fields;
use Qrdx\Internal\Request;
use Qrdx\Internal\Transport;
use Qrdx\Model\CommunityItem;
use Qrdx\Model\CommunityItemDetail;
use Qrdx\Page;

/**
 * Community frames, themes, collections, page templates and kits, no key
 * needed (`$client->community`).
 */
final readonly class Community
{
    /** @internal */
    public function __construct(private Transport $transport) {}

    /**
     * One page of published items (GET /community/items).
     *
     * @param string|null $type "frame", "theme", "collection", "page-template" or "kit"
     *
     * @return Page<CommunityItem>
     */
    public function list(
        ?string $type = null,
        ?string $q = null,
        ?string $tag = null,
        ?int $limit = null,
        ?int $offset = null,
    ): Page {
        $request = new Request(
            'GET',
            '/community/items',
            ['type' => $type, 'q' => $q, 'tag' => $tag, 'limit' => $limit, 'offset' => $offset],
            auth: Auth::None,
        );

        return Decode::page($this->transport->json($request), 'GET /community/items', CommunityItem::from(...));
    }

    /**
     * Every published item, fetched page by page as you iterate.
     *
     * @return \Generator<int, CommunityItem, mixed, void>
     */
    public function all(?string $type = null, ?string $q = null, ?string $tag = null, int $pageSize = 50): \Generator
    {
        $offset = 0;
        while (true) {
            $page = $this->list($type, $q, $tag, $pageSize, $offset);
            foreach ($page->data as $item) {
                yield $item;
            }
            if ($page->data === [] || !$page->hasMore()) {
                return;
            }
            $offset += \count($page->data);
        }
    }

    /**
     * One item, such as "frame:wifi-card". Render a frame or theme with
     * `$client->render($data, item: 'frame:wifi-card')`.
     */
    public function get(string $id): CommunityItemDetail
    {
        $request = new Request('GET', '/community/items/' . Request::id($id), auth: Auth::None);

        return CommunityItemDetail::from(Fields::of($this->transport->data($request), 'GET /community/items/{id} data'));
    }
}
