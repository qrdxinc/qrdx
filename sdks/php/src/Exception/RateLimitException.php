<?php

declare(strict_types=1);

namespace Qrdx\Exception;

/**
 * 429: RATE_LIMITED and the AI art limits. $retryAfter is in seconds.
 */
class RateLimitException extends ApiException {}
