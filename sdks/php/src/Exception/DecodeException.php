<?php

declare(strict_types=1);

namespace Qrdx\Exception;

/**
 * A body isn't the JSON this client expects: a success response it can't read,
 * or a verified webhook payload that isn't an event.
 */
class DecodeException extends \UnexpectedValueException implements QrdxException {}
