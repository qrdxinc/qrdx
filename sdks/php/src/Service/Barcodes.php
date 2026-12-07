<?php

declare(strict_types=1);

namespace Qrdx\Service;

use Qrdx\Exception\InvalidArgumentException;
use Qrdx\Image;
use Qrdx\Internal\Auth;
use Qrdx\Internal\Decode;
use Qrdx\Internal\Fields;
use Qrdx\Internal\Request;
use Qrdx\Internal\Transport;
use Qrdx\Model\Barcode;
use Qrdx\Model\Deleted;
use Qrdx\Omit;
use Qrdx\Page;

/**
 * Barcodes: images (no key needed) and saved barcodes (`$client->barcodes`).
 *
 * `$format` is the symbology: ean13, ean8, upca, upce, isbn, issn, ismn,
 * code128, code39, code93, codabar, itf14, gs1-128, gs1-databar,
 * gs1-databar-expanded, intelligent-mail, datamatrix, pdf417, aztec, microqr,
 * rmqr, maxicode or dotcode. `$type` is the file type: svg (the default),
 * png, jpg, webp, avif, bmp, pdf or eps.
 */
final readonly class Barcodes
{
    /** @internal */
    public function __construct(private Transport $transport) {}

    /**
     * A barcode image, no key needed: GET /barcode, or POST /barcode with
     * `method: 'POST'`, which keeps `$data` out of URLs and logs (and isn't
     * cached).
     *
     * @param string|null $fg bars and text, as hex such as "000000"
     * @param int|null $scale pixels per module in raster images (1-10)
     * @param float|null $height bar height of linear barcodes, in millimetres (5-60)
     * @param int|null $quietZone blank margin, in modules
     * @param bool|null $text print the digits under linear barcodes (default true)
     * @param int|null $rotate 0, 90, 180 or 270 degrees clockwise
     * @param string $method "GET" or "POST"
     */
    public function render(
        string $format,
        string $data,
        ?string $type = null,
        ?string $fg = null,
        ?string $bg = null,
        ?int $scale = null,
        ?float $height = null,
        ?int $quietZone = null,
        ?bool $text = null,
        ?int $rotate = null,
        string $method = 'GET',
    ): Image {
        $fields = [
            'format' => $format,
            'data' => $data,
            'type' => $type,
            'fg' => $fg,
            'bg' => $bg,
            'scale' => $scale,
            'height' => $height,
            'quietZone' => $quietZone,
            'text' => $text,
            'rotate' => $rotate,
        ];
        $request = match ($method) {
            'GET' => new Request('GET', '/barcode', $fields, auth: Auth::None),
            'POST' => new Request(
                'POST',
                '/barcode',
                json: array_filter($fields, static fn(mixed $value): bool => $value !== null),
                auth: Auth::None,
                retrySafe: true,
            ),
            default => throw new InvalidArgumentException('$method must be "GET" or "POST".'),
        };

        return $this->transport->image($request);
    }

    /**
     * One page of saved barcodes (GET /barcodes).
     *
     * @param string|null $status "active" (the default) or "trash"
     *
     * @return Page<Barcode>
     */
    public function list(
        ?string $status = null,
        ?string $q = null,
        ?string $format = null,
        ?string $folderId = null,
        ?int $limit = null,
        ?int $offset = null,
    ): Page {
        $request = new Request('GET', '/barcodes', [
            'status' => $status,
            'q' => $q,
            'format' => $format,
            'folderId' => $folderId,
            'limit' => $limit,
            'offset' => $offset,
        ]);

        return Decode::page($this->transport->json($request), 'GET /barcodes', Barcode::from(...));
    }

    /**
     * Every saved barcode, fetched page by page as you iterate.
     *
     * @return \Generator<int, Barcode, mixed, void>
     */
    public function all(
        ?string $status = null,
        ?string $q = null,
        ?string $format = null,
        ?string $folderId = null,
        int $pageSize = 100,
    ): \Generator {
        $offset = 0;
        while (true) {
            $page = $this->list($status, $q, $format, $folderId, $pageSize, $offset);
            foreach ($page->data as $barcode) {
                yield $barcode;
            }
            if ($page->data === [] || !$page->hasMore()) {
                return;
            }
            $offset += \count($page->data);
        }
    }

    /**
     * Saves a barcode (POST /barcodes).
     *
     * @param array{foreground?: string, background?: string, showText?: bool, barHeightMm?: float|int, quietZone?: int, scale?: int, rotation?: int}|null $options
     */
    public function create(
        string $format,
        string $value,
        ?string $title = null,
        ?array $options = null,
        ?string $folderId = null,
    ): Barcode {
        $body = array_filter(
            [
                'format' => $format,
                'value' => $value,
                'title' => $title,
                'options' => $options === null ? null : Request::object($options),
                'folderId' => $folderId,
            ],
            static fn(mixed $item): bool => $item !== null,
        );
        $request = new Request('POST', '/barcodes', json: $body);

        return Barcode::from(Fields::of($this->transport->data($request), 'POST /barcodes data'));
    }

    public function get(string $id): Barcode
    {
        $request = new Request('GET', '/barcodes/' . Request::id($id));

        return Barcode::from(Fields::of($this->transport->data($request), 'GET /barcodes/{id} data'));
    }

    /**
     * Changes a saved barcode (PATCH /barcodes/{id}). Only the arguments you
     * pass are sent; null clears the title or the folder. New `$options`
     * replace the saved ones.
     *
     * @param array{foreground?: string, background?: string, showText?: bool, barHeightMm?: float|int, quietZone?: int, scale?: int, rotation?: int}|Omit $options
     */
    public function update(
        string $id,
        string|Omit|null $title = Omit::Field,
        string|Omit $format = Omit::Field,
        string|Omit $value = Omit::Field,
        array|Omit $options = Omit::Field,
        string|Omit|null $folderId = Omit::Field,
    ): Barcode {
        $fields = array_filter(
            [
                'title' => $title,
                'format' => $format,
                'value' => $value,
                'options' => \is_array($options) ? Request::object($options) : $options,
                'folderId' => $folderId,
            ],
            static fn(mixed $item): bool => $item !== Omit::Field,
        );
        if ($fields === []) {
            throw new InvalidArgumentException('update() needs at least one field to change.');
        }
        $request = new Request('PATCH', '/barcodes/' . Request::id($id), json: $fields);

        return Barcode::from(Fields::of($this->transport->data($request), 'PATCH /barcodes/{id} data'));
    }

    /** Moves a saved barcode to the trash. */
    public function delete(string $id): Deleted
    {
        $request = new Request('DELETE', '/barcodes/' . Request::id($id));

        return Deleted::from(Fields::of($this->transport->data($request), 'DELETE /barcodes/{id} data'));
    }

    /**
     * A saved barcode's image (GET /barcodes/{id}/image).
     */
    public function image(string $id, ?string $type = null, ?int $scale = null): Image
    {
        $request = new Request('GET', '/barcodes/' . Request::id($id) . '/image', ['type' => $type, 'scale' => $scale]);

        return $this->transport->image($request);
    }
}
