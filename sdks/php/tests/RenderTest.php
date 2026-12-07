<?php

declare(strict_types=1);

namespace Qrdx\Tests;

use PHPUnit\Framework\Attributes\DataProvider;
use Qrdx\Image;

/**
 * render() draws through GET /qr: the bytes and their content type, with the
 * engine's defaults filled in unless an item or engineDefaults: false says not.
 */
final class RenderTest extends TestCase
{
    public function testTheEngineDefaultsFillTheStyle(): void
    {
        $image = $this->client()->render('https://qrdx.dev');

        self::assertSame('image/svg+xml', $image->contentType);
        self::assertStringStartsWith('<svg', $image->bytes);
        self::assertSame([
            'data' => 'https://qrdx.dev',
            'format' => 'svg',
            'style' => '{"bodyPattern":"circle","cornerEyePattern":"gear","cornerEyeDotPattern":"circle","margin":0,"level":"Q"}',
        ], $this->lastQuery());
    }

    public function testTheStyleWinsOverTheDefaults(): void
    {
        $this->client()->render('https://qrdx.dev/é', [
            'bodyPattern' => 'square',
            'fgColor' => '#1d4ed8',
            'dotColor' => ['type' => 'linear', 'stops' => [['color' => '#1d4ed8', 'offset' => 0], ['color' => '#9333ea', 'offset' => 100]], 'angle' => 45],
        ], size: 1024);

        $query = $this->lastQuery();
        self::assertSame('1024', $query['size']);
        self::assertSame('https://qrdx.dev/é', $query['data']);
        self::assertSame(
            [
                'cornerEyePattern' => 'gear',
                'cornerEyeDotPattern' => 'circle',
                'margin' => 0,
                'level' => 'Q',
                'bodyPattern' => 'square',
                'fgColor' => '#1d4ed8',
                'dotColor' => ['type' => 'linear', 'stops' => [['color' => '#1d4ed8', 'offset' => 0], ['color' => '#9333ea', 'offset' => 100]], 'angle' => 45],
            ],
            json_decode($query['style'], true),
        );
    }

    public function testAnItemGetsNoDefaults(): void
    {
        $client = $this->client();
        $client->render('https://qrdx.dev', item: 'theme:bistro-ink');
        self::assertSame(['data' => 'https://qrdx.dev', 'format' => 'svg', 'item' => 'theme:bistro-ink'], $this->lastQuery());

        $client->render('https://qrdx.dev', ['fgColor' => '#000000'], item: 'frame:wifi-table-card', frameText: 'Wi-Fi');
        self::assertSame(
            ['data' => 'https://qrdx.dev', 'format' => 'svg', 'style' => '{"fgColor":"#000000"}', 'item' => 'frame:wifi-table-card', 'frameText' => 'Wi-Fi'],
            $this->lastQuery(),
            'Only the fields given change the item',
        );
    }

    public function testEngineDefaultsCanBeLeftToTheApi(): void
    {
        $client = $this->client();
        $client->render('https://qrdx.dev', engineDefaults: false);
        self::assertSame(['data' => 'https://qrdx.dev', 'format' => 'svg'], $this->lastQuery());

        $client->render('https://qrdx.dev', ['margin' => 2], engineDefaults: false, frame: 'autumn-maple.v1', logoIcon: 'wifi');
        self::assertSame(
            ['data' => 'https://qrdx.dev', 'format' => 'svg', 'style' => '{"margin":2}', 'frame' => 'autumn-maple.v1', 'logoIcon' => 'wifi'],
            $this->lastQuery(),
        );
    }

    /**
     * @return array<string, array{string, string}>
     */
    public static function formats(): array
    {
        return [
            'svg' => ['svg', 'image/svg+xml'],
            'png' => ['png', 'image/png'],
            'webp' => ['webp', 'image/webp'],
            'bmp' => ['bmp', 'image/bmp'],
            'ico' => ['ico', 'image/vnd.microsoft.icon'],
            'gif' => ['gif', 'image/gif'],
            'tiff' => ['tiff', 'image/tiff'],
            'tiff-cmyk' => ['tiff-cmyk', 'image/tiff'],
            'eps' => ['eps', 'application/postscript'],
        ];
    }

    #[DataProvider('formats')]
    public function testEveryFormat(string $format, string $contentType): void
    {
        $image = $this->client()->render('https://qrdx.dev', format: $format);

        self::assertSame($contentType, $image->contentType);
        self::assertSame($format, $this->lastQuery()['format']);
        self::assertNotSame('', $image->bytes);
    }

    public function testAnImageWithoutAContentType(): void
    {
        $this->api->queue($this->api->factory->createResponse(200)->withBody($this->api->factory->createStream('bytes')));
        $image = $this->client()->render('https://qrdx.dev');

        self::assertSame('application/octet-stream', $image->contentType);
    }

    public function testSave(): void
    {
        $path = tempnam(sys_get_temp_dir(), 'qrdx');
        self::assertIsString($path);
        try {
            (new Image('<svg/>', 'image/svg+xml'))->save($path);
            self::assertSame('<svg/>', file_get_contents($path));
        } finally {
            unlink($path);
        }

        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage("Couldn't write the image to");
        (new Image('<svg/>', 'image/svg+xml'))->save(sys_get_temp_dir() . '/qrdx-missing-dir/code.svg');
    }
}
