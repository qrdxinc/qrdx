import type {
  WebhookDeliveryView,
  WebhookEndpointView,
} from "@/lib/events/endpoints";
import type { DeliveryStatus } from "@/lib/events/types";
import { daysAgo, SAMPLE_VIEWER } from "../../_components/loading-samples";

/**
 * Samples for the webhooks pages' loading.tsx files: the docs' workspace's
 * one endpoint and its eight deliveries. Never shown, only measured.
 */

export const SAMPLE_ENDPOINT: WebhookEndpointView = {
  id: "sample-endpoint",
  url: "https://hooks.harborlane.example/qrdx",
  events: ["scan.created", "form.submitted"],
  active: true,
  secretPreview: "whsec_3f9a…c41e",
  createdAt: daysAgo(45),
  createdBy: SAMPLE_VIEWER.name,
  lastDelivery: {
    status: "succeeded",
    event: "scan.created",
    createdAt: daysAgo(0.2),
    lastError: null,
  },
};

const DELIVERIES: [DeliveryStatus, number, string | null, number][] = [
  ["succeeded", 1, null, 0.2],
  ["succeeded", 1, null, 0.6],
  ["succeeded", 1, null, 1.1],
  ["failed", 3, "HTTP 503 from hooks.harborlane.example", 1.4],
  ["succeeded", 2, null, 2.2],
  ["succeeded", 1, null, 3.0],
  ["pending", 1, "HTTP 502 from hooks.harborlane.example", 0.05],
  ["succeeded", 1, null, 4.1],
];

export const SAMPLE_DELIVERIES: WebhookDeliveryView[] = DELIVERIES.map(
  ([status, attempts, lastError, days], index) => ({
    id: `sample-delivery-${index}`,
    event: index === 3 || index === 5 ? "form.submitted" : "scan.created",
    status,
    attempts,
    nextAttemptAt: status === "pending" ? daysAgo(-0.01) : null,
    lastError,
    createdAt: daysAgo(days),
    payload: {},
  }),
);
