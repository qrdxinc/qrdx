<?php

declare(strict_types=1);

namespace Qrdx\Exception;

/**
 * No `httpClient:` was given and php-http/discovery found no installed PSR-18
 * client or PSR-17 factory.
 */
class NoHttpClientException extends \LogicException implements QrdxException {}
