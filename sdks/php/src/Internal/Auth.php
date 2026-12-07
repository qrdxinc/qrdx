<?php

declare(strict_types=1);

namespace Qrdx\Internal;

/**
 * Whether a call sends the API key.
 *
 * @internal
 */
enum Auth
{
    /** Sends the key, and fails before any request when there is none */
    case Required;
    /** Sends the key when the client has one */
    case Optional;
    /** Never sends it, even when the client has one */
    case None;
}
