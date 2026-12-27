<?php

declare(strict_types=1);

namespace Qrdx\Service;

use Qrdx\Internal\Decode;
use Qrdx\Internal\Fields;
use Qrdx\Internal\Request;
use Qrdx\Internal\Transport;
use Qrdx\Model\CreatedHook;
use Qrdx\Model\Hook;
use Qrdx\Model\WebhookEvent;

/**
 * REST hooks, the API's event subscriptions: `$client->hooks`. Each delivery
 * is signed; check it with Qrdx\Webhook::verify().
 */
final readonly class Hooks
{
    /** @internal */
    public function __construct(private Transport $transport) {}

    /**
     * @return list<Hook>
     */
    public function list(): array
    {
        return Decode::list($this->transport->data(new Request('GET', '/hooks')), 'GET /hooks data', Hook::from(...));
    }

    /**
     * Subscribes `$targetUrl` to `$events`. The result's `secret` signs the
     * deliveries and is shown only once.
     *
     * @param list<string> $events "scan.created", "scan.milestone", "code.created", "code.updated", "form.submitted"
     */
    public function create(string $targetUrl, array $events): CreatedHook
    {
        $request = new Request('POST', '/hooks', json: ['target_url' => $targetUrl, 'events' => $events]);

        return CreatedHook::from(Fields::of($this->transport->json($request), 'POST /hooks'));
    }

    public function get(string $id): Hook
    {
        $request = new Request('GET', '/hooks/' . Request::id($id));

        return Hook::from(Fields::of($this->transport->data($request), 'GET /hooks/{id} data'));
    }

    public function delete(string $id): void
    {
        $this->transport->send(new Request('DELETE', '/hooks/' . Request::id($id)));
    }

    /**
     * Sample payloads of `$event`, shaped like real deliveries, newest first
     * (GET /hooks/sample).
     *
     * @return list<WebhookEvent>
     */
    public function samples(string $event): array
    {
        $request = new Request('GET', '/hooks/sample', ['event' => $event]);

        return Decode::list($this->transport->json($request), 'GET /hooks/sample', WebhookEvent::from(...));
    }

    /**
     * Sample payloads for a named Zapier or Make trigger.
     *
     * @return list<WebhookEvent>
     */
    public function triggerSamples(string $trigger): array
    {
        $request = new Request('GET', '/hooks/triggers/' . Request::id($trigger));

        return Decode::list($this->transport->json($request), 'GET /hooks/triggers/{trigger}', WebhookEvent::from(...));
    }

    /** Subscribes `$targetUrl` to one named trigger. The result's `secret` is shown only once. */
    public function subscribeTrigger(string $trigger, string $targetUrl): CreatedHook
    {
        $request = new Request('POST', '/hooks/triggers/' . Request::id($trigger), json: ['target_url' => $targetUrl]);

        return CreatedHook::from(Fields::of($this->transport->json($request), 'POST /hooks/triggers/{trigger}'));
    }

    public function unsubscribeTrigger(string $trigger, string $id): void
    {
        $this->transport->send(new Request('DELETE', '/hooks/triggers/' . Request::id($trigger) . '/' . Request::id($id)));
    }
}
