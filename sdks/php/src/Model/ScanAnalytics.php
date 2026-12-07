<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/**
 * A code's scans over a range: totals, a series, breakdowns and, when
 * `limit` asked for them, individual scans (`$events`, newest first).
 */
final readonly class ScanAnalytics
{
    /**
     * @param list<array{date: string, count: int}> $series scans per day, week or month ($interval)
     * @param list<array{value: string|null, count: int}> $countries ISO country codes
     * @param list<array{city: string|null, country: string|null, count: int}> $cities
     * @param list<array{value: string|null, count: int}> $devices
     * @param list<array{value: string|null, count: int}> $os
     * @param list<array{value: string|null, count: int}> $browsers
     * @param list<array{value: string|null, count: int}> $referrers
     * @param array{qr: int, nfc: int} $sources
     * @param array{asked: int, shared: int, points: list<array{latitude: float, longitude: float, count: int, accuracyM: int|null, lastScannedAt: \DateTimeImmutable}>}|null $preciseLocations
     * @param list<ScanEvent> $events
     */
    public function __construct(
        public string $codeId,
        /** "7d", "30d", "90d", "365d", "1095d" or "all" */
        public string $range,
        /** How many days of scans the plan keeps (null: all) */
        public ?int $retentionDays,
        public \DateTimeImmutable $from,
        public int $days,
        public int $total,
        public int $unique,
        /** "day", "week" or "month" */
        public string $interval,
        public array $series,
        public array $countries,
        public array $cities,
        public array $devices,
        public array $os,
        public array $browsers,
        public array $referrers,
        public array $sources,
        public ?array $preciseLocations,
        public array $events,
        /** Pass as `before` for the next, older events (null: no more) */
        public ?string $nextBefore,
    ) {}

    /** @internal */
    public static function from(Fields $f): self
    {
        $sources = $f->fields('sources');
        $precise = $f->nullableFields('preciseLocations');

        return new self(
            codeId: $f->string('codeId'),
            range: $f->string('range'),
            retentionDays: $f->nullableInt('retentionDays'),
            from: $f->dateTime('from'),
            days: $f->int('days'),
            total: $f->int('total'),
            unique: $f->int('unique'),
            interval: $f->string('interval'),
            series: array_map(
                static fn(Fields $row): array => ['date' => $row->string('date'), 'count' => $row->int('count')],
                $f->list('series'),
            ),
            countries: self::counts($f, 'countries'),
            cities: array_map(
                static fn(Fields $row): array => [
                    'city' => $row->nullableString('city'),
                    'country' => $row->nullableString('country'),
                    'count' => $row->int('count'),
                ],
                $f->list('cities'),
            ),
            devices: self::counts($f, 'devices'),
            os: self::counts($f, 'os'),
            browsers: self::counts($f, 'browsers'),
            referrers: self::counts($f, 'referrers'),
            sources: ['qr' => $sources->int('qr'), 'nfc' => $sources->int('nfc')],
            preciseLocations: $precise === null ? null : [
                'asked' => $precise->int('asked'),
                'shared' => $precise->int('shared'),
                'points' => array_map(
                    static fn(Fields $point): array => [
                        'latitude' => $point->float('latitude'),
                        'longitude' => $point->float('longitude'),
                        'count' => $point->int('count'),
                        'accuracyM' => $point->nullableInt('accuracyM'),
                        'lastScannedAt' => $point->dateTime('lastScannedAt'),
                    ],
                    $precise->list('points'),
                ),
            ],
            events: $f->has('events') ? array_map(ScanEvent::from(...), $f->list('events')) : [],
            nextBefore: $f->nullableString('nextBefore'),
        );
    }

    /**
     * @return list<array{value: string|null, count: int}>
     */
    private static function counts(Fields $f, string $key): array
    {
        return array_map(
            static fn(Fields $row): array => ['value' => $row->nullableString('value'), 'count' => $row->int('count')],
            $f->list($key),
        );
    }
}
