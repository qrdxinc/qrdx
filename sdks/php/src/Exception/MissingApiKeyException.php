<?php

declare(strict_types=1);

namespace Qrdx\Exception;

/**
 * The call needs an API key and the client has none (`apiKey:` or the
 * QRDX_API_KEY environment variable). Thrown before any request is sent.
 */
class MissingApiKeyException extends \LogicException implements QrdxException {}
