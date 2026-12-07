<?php

declare(strict_types=1);

namespace Qrdx\Exception;

/**
 * Implemented by every exception the client and the webhook check throw, so
 * `catch (QrdxException $e)` catches them all.
 */
interface QrdxException extends \Throwable {}
