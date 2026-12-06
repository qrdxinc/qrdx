<?php

declare(strict_types=1);

namespace Qrdx\Tests;

use PHPUnit\Framework\TestCase as BaseTestCase;
use Qrdx\Client;

/**
 * Without httpClient:, php-http/discovery finds an installed PSR-18 client
 * (symfony/http-client is a dev dependency here). No request is sent.
 */
final class DiscoveryTest extends BaseTestCase
{
    public function testAClientIsFoundWhenNoneIsGiven(): void
    {
        $client = new Client(apiKey: 'qrdx_test');
        $transport = (new \ReflectionProperty(Client::class, 'transport'))->getValue($client);
        self::assertIsObject($transport);
        $http = (new \ReflectionProperty($transport, 'http'))->getValue($transport);

        self::assertInstanceOf(\Psr\Http\Client\ClientInterface::class, $http);
        self::assertSame(\Symfony\Component\HttpClient\Psr18Client::class, $http::class);
    }
}
