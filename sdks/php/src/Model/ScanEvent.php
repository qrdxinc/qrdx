<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/**
 * One scan of a code.
 */
final readonly class ScanEvent
{
    public function __construct(
        public \DateTimeImmutable $scannedAt,
        public ?string $country,
        public ?string $region,
        public ?string $city,
        /** "mobile", "tablet", "desktop" or "other" */
        public ?string $deviceType,
        public ?string $os,
        public ?string $browser,
        public ?string $referer,
        /** "qr" or "nfc" */
        public string $source,
        public ?float $latitude,
        public ?float $longitude,
        public ?int $locationAccuracyM,
        /** "gps" or "ip" */
        public ?string $locationSource,
    ) {}

    /** @internal */
    public static function from(Fields $f): self
    {
        return new self(
            scannedAt: $f->dateTime('scannedAt'),
            country: $f->nullableString('country'),
            region: $f->nullableString('region'),
            city: $f->nullableString('city'),
            deviceType: $f->nullableString('deviceType'),
            os: $f->nullableString('os'),
            browser: $f->nullableString('browser'),
            referer: $f->nullableString('referer'),
            source: $f->string('source'),
            latitude: $f->nullableFloat('latitude'),
            longitude: $f->nullableFloat('longitude'),
            locationAccuracyM: $f->nullableInt('locationAccuracyM'),
            locationSource: $f->nullableString('locationSource'),
        );
    }
}
