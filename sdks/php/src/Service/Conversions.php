<?php

declare(strict_types=1);

namespace Qrdx\Service;

use Qrdx\Internal\Auth;
use Qrdx\Internal\Fields;
use Qrdx\Internal\Request;
use Qrdx\Internal\Transport;
use Qrdx\Model\Conversion;

/**
 * Conversion tracking (Business): `$client->conversions`.
 */
final readonly class Conversions
{
    /** @internal */
    public function __construct(private Transport $transport) {}

    /**
     * Reports a conversion (POST /conversions), by the scan's `$sid` (the
     * qrdx_sid the short link added to your page's URL) or by the code's id
     * as `$code`.
     *
     * With your own `$id` (an order id), a repeat is ignored and answered
     * with `duplicate: true`, so the call is retried on a server error.
     * A key is sent when the client has one; reporting by `$sid` works
     * without.
     *
     * @param string|null $name what happened, such as "purchase" (default "conversion")
     * @param int|float|string|null $value an amount with up to 2 decimals; a string ("19.99") keeps it exact
     * @param string|null $currency ISO 4217, such as "EUR" (USD when a value has none)
     * @param array<string, string|int|float|bool|null>|null $metadata up to 20 extra keys
     */
    public function create(
        ?string $sid = null,
        ?string $code = null,
        ?string $name = null,
        int|float|string|null $value = null,
        ?string $currency = null,
        ?string $id = null,
        ?array $metadata = null,
    ): Conversion {
        $body = array_filter(
            [
                'sid' => $sid,
                'code' => $code,
                'name' => $name,
                'value' => $value,
                'currency' => $currency,
                'id' => $id,
                'metadata' => $metadata === null ? null : Request::object($metadata),
            ],
            static fn(mixed $item): bool => $item !== null,
        );
        $request = new Request('POST', '/conversions', json: $body, auth: Auth::Optional, retrySafe: $id !== null);

        return Conversion::from(Fields::of($this->transport->json($request), 'POST /conversions'));
    }
}
