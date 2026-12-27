<?php

declare(strict_types=1);

namespace Qrdx;

use Http\Discovery\Exception as DiscoveryException;
use Http\Discovery\Psr17FactoryDiscovery;
use Http\Discovery\Psr18ClientDiscovery;
use Psr\Http\Client\ClientInterface;
use Psr\Http\Message\RequestFactoryInterface;
use Psr\Http\Message\StreamFactoryInterface;
use Qrdx\Exception\InvalidArgumentException;
use Qrdx\Exception\NoHttpClientException;
use Qrdx\Internal\Auth;
use Qrdx\Internal\Fields;
use Qrdx\Internal\Request;
use Qrdx\Internal\Transport;
use Qrdx\Model\Profile;
use Qrdx\Service\Actions;
use Qrdx\Service\Aliases;
use Qrdx\Service\Art;
use Qrdx\Service\Barcodes;
use Qrdx\Service\Codes;
use Qrdx\Service\Community;
use Qrdx\Service\Conversions;
use Qrdx\Service\Hooks;
use Qrdx\Service\Themes;

/**
 * The QRdx REST API (https://qrdx.dev/docs/developers/rest-api).
 *
 * ```php
 * $client = new Qrdx\Client(); // reads QRDX_API_KEY
 * $code = $client->codes->create('https://example.com/menu', title: 'Menu');
 * ```
 */
final class Client
{
    public const VERSION = '0.0.1';
    public const DEFAULT_BASE_URL = 'https://api.qrdx.dev/v1';

    /**
     * What the engine draws when a design leaves these out. GET /qr's own
     * defaults differ (square shapes, margin 4), so render() sends them to
     * draw the code QRdx's libraries and editor draw.
     */
    private const ENGINE_DEFAULTS = [
        'bodyPattern' => 'circle',
        'cornerEyePattern' => 'gear',
        'cornerEyeDotPattern' => 'circle',
        'margin' => 0,
        'level' => 'Q',
    ];

    /** Engine props GET /qr's style doesn't take, and why */
    private const LOCAL_ONLY_PROPS = [
        'imageSettings' => 'the API takes a logo as logoIcon, logoFileId, or customLogo (a data: URL) with logoOptions',
        'exactLevel' => 'the API has no exactLevel',
    ];

    public readonly Codes $codes;
    public readonly Aliases $aliases;
    public readonly Conversions $conversions;
    public readonly Hooks $hooks;
    public readonly Actions $actions;
    public readonly Themes $themes;
    public readonly Barcodes $barcodes;
    public readonly Community $community;
    public readonly Art $art;

    private readonly Transport $transport;

    /**
     * @param string|null $apiKey an API key (qrdx_…) or an OAuth access token; defaults to QRDX_API_KEY
     * @param string|null $baseUrl a self-hosted deployment's API; defaults to QRDX_BASE_URL, then https://api.qrdx.dev/v1
     * @param ClientInterface|null $httpClient any PSR-18 client; php-http/discovery finds an installed one when left out
     * @param int $maxRetries how many times 429 answers, and 5xx answers and dropped connections where repeating is safe, are retried
     * @param float $maxRetryWait the longest Retry-After waited out, in seconds; a longer one throws at once
     * @param array<string, string> $headers sent with every request
     * @param (\Closure(float): void)|null $sleep waits between retries, in seconds (tests pass their own)
     *
     * @throws NoHttpClientException when no client is given and none is installed
     */
    public function __construct(
        ?string $apiKey = null,
        ?string $baseUrl = null,
        ?ClientInterface $httpClient = null,
        int $maxRetries = 2,
        float $maxRetryWait = 60.0,
        ?RequestFactoryInterface $requestFactory = null,
        ?StreamFactoryInterface $streamFactory = null,
        array $headers = [],
        ?\Closure $sleep = null,
    ) {
        if ($maxRetries < 0) {
            throw new InvalidArgumentException('$maxRetries must be 0 or more.');
        }
        try {
            $httpClient ??= Psr18ClientDiscovery::find();
            $requestFactory ??= Psr17FactoryDiscovery::findRequestFactory();
            $streamFactory ??= Psr17FactoryDiscovery::findStreamFactory();
        } catch (DiscoveryException $error) {
            throw new NoHttpClientException(
                'No PSR-18 HTTP client or PSR-17 factory is installed: pass httpClient:, or install one '
                . '(composer require symfony/http-client nyholm/psr7, or guzzlehttp/guzzle).',
                0,
                $error,
            );
        }
        $key = $apiKey ?? self::env('QRDX_API_KEY');
        $url = rtrim($baseUrl ?? self::env('QRDX_BASE_URL') ?? self::DEFAULT_BASE_URL, '/');
        $this->transport = new Transport(
            $key === '' ? null : $key,
            $url,
            $httpClient,
            $requestFactory,
            $streamFactory,
            $maxRetries,
            $maxRetryWait,
            ['User-Agent' => 'qrdx-php/' . self::VERSION . ' php/' . PHP_VERSION, ...$headers],
            $sleep ?? self::sleep(...),
        );
        $this->codes = new Codes($this->transport);
        $this->aliases = new Aliases($this->transport);
        $this->conversions = new Conversions($this->transport);
        $this->hooks = new Hooks($this->transport);
        $this->actions = new Actions($this->transport);
        $this->themes = new Themes($this->transport);
        $this->barcodes = new Barcodes($this->transport);
        $this->community = new Community($this->transport);
        $this->art = new Art($this->transport);
    }

    /**
     * A QR code drawn by the API (GET /qr): every style, every format.
     *
     * `$style` is the design as the API's JSON fields: a theme's or a code's
     * `style`, or the editor's. Fields it leaves out take the engine's
     * defaults (circle dots, gear eyes, circle centres, margin 0, level Q),
     * the look QRdx's libraries draw; pass `engineDefaults: false` to leave
     * them to the API's own (square shapes, margin 4). With `$item`, no
     * defaults are sent: `$style` wins over the item, so only the fields you
     * give change its design.
     *
     * No key is needed, and none is sent, except with `$logoFileId` (a logo
     * uploaded to your workspace).
     *
     * @param array<string, mixed> $style
     * @param string $format svg (the default), png, webp, bmp, ico, gif, tiff, tiff-cmyk or eps
     * @param int|null $size width and height in pixels, 64-2048 (with a frame, the code's width)
     * @param string|null $item a community frame or theme, such as "frame:wifi-table-card"
     * @param string|null $frame a built-in frame ("banner-bottom"…) or an official frame with its version ("autumn-maple.v1")
     * @param string|null $logoIcon a quick icon ("wifi") or a brand by its Simple Icons slug ("spotify")
     */
    public function render(
        string $data,
        array $style = [],
        string $format = 'svg',
        ?int $size = null,
        ?string $item = null,
        ?string $frame = null,
        ?string $frameText = null,
        ?string $logoIcon = null,
        ?string $logoFileId = null,
        bool $engineDefaults = true,
    ): Image {
        foreach (self::LOCAL_ONLY_PROPS as $prop => $reason) {
            if (\array_key_exists($prop, $style)) {
                throw new InvalidArgumentException("render() can't send $prop: $reason.");
            }
        }
        // GET /qr layers style over an item, so defaults would replace the
        // item's own shapes: with an item, only the fields given are sent
        if ($engineDefaults && $item === null) {
            $style = [...array_diff_key(self::ENGINE_DEFAULTS, $style), ...$style];
        }
        try {
            $json = $style === [] ? null : json_encode($style, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        } catch (\JsonException $error) {
            throw new InvalidArgumentException("The style can't be written as JSON: {$error->getMessage()}", 0, $error);
        }
        $request = new Request(
            'GET',
            '/qr',
            [
                'data' => $data,
                'format' => $format,
                'size' => $size,
                'style' => $json,
                'item' => $item,
                'frame' => $frame,
                'frameText' => $frameText,
                'logoIcon' => $logoIcon,
                'logoFileId' => $logoFileId,
            ],
            // A logo you uploaded needs the workspace's key; other renders
            // need none, and are limited by IP address
            auth: $logoFileId === null ? Auth::None : Auth::Required,
        );

        return $this->transport->image($request);
    }

    /**
     * The user the key or token acts for (GET /me).
     */
    public function me(): Profile
    {
        return Profile::from(Fields::of($this->transport->data(new Request('GET', '/me')), 'GET /me data'));
    }

    private static function env(string $name): ?string
    {
        $value = $_ENV[$name] ?? $_SERVER[$name] ?? getenv($name);

        return \is_string($value) && $value !== '' ? $value : null;
    }

    private static function sleep(float $seconds): void
    {
        $micros = (int) round($seconds * 1_000_000);
        if ($micros >= 1_000_000) {
            sleep(intdiv($micros, 1_000_000));
        }
        usleep($micros % 1_000_000);
    }
}
