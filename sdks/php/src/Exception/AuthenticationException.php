<?php

declare(strict_types=1);

namespace Qrdx\Exception;

/**
 * 401: UNAUTHORIZED (no key) or INVALID_TOKEN (unknown, revoked or expired).
 */
class AuthenticationException extends ApiException {}
