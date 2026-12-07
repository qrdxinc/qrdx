<?php

declare(strict_types=1);

namespace Qrdx\Exception;

/**
 * A call's arguments can't make a valid request (an empty id, an update with
 * nothing to change…). Thrown before any request is sent.
 */
class InvalidArgumentException extends \InvalidArgumentException implements QrdxException {}
