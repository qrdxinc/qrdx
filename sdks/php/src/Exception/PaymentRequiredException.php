<?php

declare(strict_types=1);

namespace Qrdx\Exception;

/**
 * 402: PLAN_REQUIRED, LIMIT_REACHED, CODE_FROZEN or AI_ART_CREDITS_EXHAUSTED.
 */
class PaymentRequiredException extends ApiException {}
