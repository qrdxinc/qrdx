<?php

declare(strict_types=1);

namespace Qrdx\Service;

use Qrdx\Internal\Fields;
use Qrdx\Internal\Request;
use Qrdx\Internal\Transport;

/**
 * Zapier and Make actions: `$client->actions`.
 */
final readonly class Actions
{
    /** @internal */
    public function __construct(private Transport $transport) {}

    /**
     * Runs one named action (POST /actions/{action}).
     *
     * @param array<string, mixed> $body
     *
     * @return array<string, mixed>
     */
    public function run(string $action, array $body): array
    {
        $data = $this->transport->data(new Request('POST', '/actions/' . Request::id($action), json: $body));
        Fields::of($data, 'POST /actions/{action} data');
        if (!\is_array($data)) {
            throw new \Qrdx\Exception\DecodeException('POST /actions/{action} answered without an object in data.');
        }

        $object = [];
        foreach ($data as $name => $item) {
            $object[(string) $name] = $item;
        }

        return $object;
    }
}
