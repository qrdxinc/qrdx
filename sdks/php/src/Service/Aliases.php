<?php

declare(strict_types=1);

namespace Qrdx\Service;

use Qrdx\Internal\Decode;
use Qrdx\Internal\Fields;
use Qrdx\Internal\Request;
use Qrdx\Internal\Transport;
use Qrdx\Model\Deleted;
use Qrdx\Model\PathAlias;

/**
 * Path aliases: old links on a code's custom domain that open the code
 * (`$client->aliases`).
 */
final readonly class Aliases
{
    /** @internal */
    public function __construct(private Transport $transport) {}

    /**
     * A code's aliases, oldest first.
     *
     * @return list<PathAlias>
     */
    public function list(string $codeId): array
    {
        $request = new Request('GET', '/codes/' . Request::id($codeId) . '/aliases');

        return Decode::list($this->transport->data($request), 'GET /codes/{id}/aliases data', PathAlias::from(...));
    }

    /**
     * Makes `$path` (such as "/r/abc") on the code's custom domain open the code.
     */
    public function add(string $codeId, string $path): PathAlias
    {
        // Adding an alias the code already has answers 200 with it, so a retry is safe
        $request = new Request('POST', '/codes/' . Request::id($codeId) . '/aliases', json: ['path' => $path], retrySafe: true);

        return PathAlias::from(Fields::of($this->transport->data($request), 'POST /codes/{id}/aliases data'));
    }

    public function delete(string $codeId, string $aliasId): Deleted
    {
        $request = new Request('DELETE', '/codes/' . Request::id($codeId) . '/aliases/' . Request::id($aliasId));

        return Deleted::from(Fields::of($this->transport->data($request), 'DELETE /codes/{id}/aliases/{aliasId} data'));
    }
}
