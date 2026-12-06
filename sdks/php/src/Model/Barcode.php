<?php

declare(strict_types=1);

namespace Qrdx\Model;

use Qrdx\Internal\Fields;

/**
 * A saved barcode.
 */
final readonly class Barcode
{
    public function __construct(
        public string $id,
        public ?string $title,
        /** The symbology, such as "ean13" or "code128" */
        public string $format,
        /** Its name for people, such as "EAN-13" */
        public string $formatLabel,
        public string $value,
        public BarcodeOptions $options,
        public ?string $folderId,
        public string $imageUrl,
        public \DateTimeImmutable $createdAt,
        public \DateTimeImmutable $updatedAt,
        /** When it was moved to the trash */
        public ?\DateTimeImmutable $deletedAt,
        public ?string $organizationId,
    ) {}

    /** @internal */
    public static function from(Fields $f): self
    {
        return new self(
            id: $f->string('id'),
            title: $f->nullableString('title'),
            format: $f->string('format'),
            formatLabel: $f->string('formatLabel'),
            value: $f->string('value'),
            options: BarcodeOptions::from($f->fields('options')),
            folderId: $f->nullableString('folderId'),
            imageUrl: $f->string('imageUrl'),
            createdAt: $f->dateTime('createdAt'),
            updatedAt: $f->dateTime('updatedAt'),
            deletedAt: $f->nullableDateTime('deletedAt'),
            organizationId: $f->nullableString('organizationId'),
        );
    }
}
