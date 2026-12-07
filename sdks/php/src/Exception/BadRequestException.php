<?php

declare(strict_types=1);

namespace Qrdx\Exception;

/**
 * 400: VALIDATION_ERROR, INVALID_SLUG, DOMAIN_NOT_VERIFIED and the like.
 */
class BadRequestException extends ApiException {}
