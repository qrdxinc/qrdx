<?php

declare(strict_types=1);

namespace Qrdx\Exception;

/**
 * A webhook delivery's X-QRdx-Signature header is missing, malformed, too old,
 * or doesn't match the payload. The message says which.
 */
class InvalidSignatureException extends \UnexpectedValueException implements QrdxException {}
