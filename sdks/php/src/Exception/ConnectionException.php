<?php

declare(strict_types=1);

namespace Qrdx\Exception;

/**
 * The API couldn't be reached: the HTTP client failed (a network error or a
 * timeout), after any retries. The client's own exception is `getPrevious()`.
 */
class ConnectionException extends \RuntimeException implements QrdxException {}
