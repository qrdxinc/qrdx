<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/**
 * The workspace Brand Kit: approved colors, logos, fonts and frames.
 */
final readonly class BrandKit
{
    /**
     * @param array{foreground: list<string>, background: list<string>, accent: list<string>} $colors
     * @param list<array{id: string, name: string, dataUrl: string}> $logos
     * @param list<string> $fonts
     * @param list<string> $frames
     */
    public function __construct(
        public array $colors,
        public array $logos,
        public array $fonts,
        public array $frames,
        public ?string $defaultFrame,
        public bool $lockDesign,
        public bool $locked,
        public ?int $minScanScore,
        public string $scanScoreMode,
    ) {}

    /** @internal */
    public static function from(Fields $f): self
    {
        $colors = $f->fields('colors');
        $logos = [];
        foreach ($f->list('logos') as $logo) {
            $logos[] = [
                'id' => $logo->string('id'),
                'name' => $logo->string('name'),
                'dataUrl' => $logo->string('dataUrl'),
            ];
        }

        return new self(
            [
                'foreground' => $colors->strings('foreground'),
                'background' => $colors->strings('background'),
                'accent' => $colors->strings('accent'),
            ],
            $logos,
            $f->strings('fonts'),
            $f->strings('frames'),
            $f->nullableString('defaultFrame'),
            $f->bool('lockDesign'),
            $f->bool('locked'),
            $f->nullableInt('minScanScore'),
            $f->string('scanScoreMode'),
        );
    }
}
