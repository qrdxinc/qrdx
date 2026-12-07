<?php

declare(strict_types=1);

namespace Qrdx;

/**
 * The default of the update methods' arguments: a field left at Omit::Field
 * isn't sent, so it keeps its value. Pass null, where a field takes it, to
 * clear the field.
 */
enum Omit
{
    case Field;
}
