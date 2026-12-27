import type { WebhookEvent } from "@/lib/events/types";

/** Zapier / Make trigger names and the webhook events they subscribe to. */
export const AUTOMATION_TRIGGERS = {
  new_scan: "scan.created",
  new_form_response: "form.submitted",
  scan_milestone: "scan.milestone",
} as const;

export type AutomationTrigger = keyof typeof AUTOMATION_TRIGGERS;

export const AUTOMATION_TRIGGER_NAMES = Object.keys(
  AUTOMATION_TRIGGERS,
) as AutomationTrigger[];

export function isAutomationTrigger(value: string): value is AutomationTrigger {
  return Object.hasOwn(AUTOMATION_TRIGGERS, value);
}

export function eventForTrigger(trigger: AutomationTrigger): WebhookEvent {
  return AUTOMATION_TRIGGERS[trigger];
}
