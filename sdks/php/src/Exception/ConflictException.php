<?php

declare(strict_types=1);

namespace Qrdx\Exception;

/**
 * 409: SLUG_TAKEN, NO_CUSTOM_DOMAIN, PATH_ALIAS_TAKEN or PATH_ALIAS_LIMIT.
 */
class ConflictException extends ApiException {}
