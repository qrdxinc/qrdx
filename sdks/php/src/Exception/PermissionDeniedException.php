<?php

declare(strict_types=1);

namespace Qrdx\Exception;

/**
 * 403: INSUFFICIENT_SCOPE, FORBIDDEN and the like.
 */
class PermissionDeniedException extends ApiException {}
