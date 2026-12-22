<?php

declare(strict_types=1);

namespace Qrdx\Service;

use Qrdx\Internal\Decode;
use Qrdx\Internal\Fields;
use Qrdx\Internal\Request;
use Qrdx\Internal\Transport;
use Qrdx\Model\BrandKit;
use Qrdx\Model\Theme;

/**
 * Saved themes: `$client->themes`. Pass a theme's `style` to
 * `$client->codes->create()` or `$client->render()`.
 */
final readonly class Themes
{
    /** @internal */
    public function __construct(private Transport $transport) {}

    /**
     * @return list<Theme>
     */
    public function list(): array
    {
        return Decode::list($this->transport->data(new Request('GET', '/themes')), 'GET /themes data', Theme::from(...));
    }

    public function get(string $id): Theme
    {
        $request = new Request('GET', '/themes/' . Request::id($id));

        return Theme::from(Fields::of($this->transport->data($request), 'GET /themes/{themeId} data'));
    }

    public function brandKit(): BrandKit
    {
        return BrandKit::from(Fields::of($this->transport->data(new Request('GET', '/brand-kit')), 'GET /brand-kit data'));
    }
}
