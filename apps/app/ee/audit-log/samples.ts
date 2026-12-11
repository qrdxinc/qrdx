// Sample events for the audit log's skeletons: its loading.tsx and the rows
// drawn while "Load more" fetches the next page. A skeleton never shows
// them, only measures them, so they read like a workspace's everyday log
// (the docs' screenshot workspace): typical names, sentences and categories.
// Pure and client-safe, like catalogue.ts.

import { auditCategoryOf, auditSentenceParts } from "@/ee/audit-log/catalogue";
import type { AuditEventView } from "@/ee/audit-log/queries";

const HOUR = 3_600_000;

const ROWS: [
  hours: number,
  actor: string,
  action: string,
  targetType: string,
  target: string,
][] = [
  [5, "Noor Castellanos", "code.destination_changed", "code", "Window poster"],
  [22, "Teo Lindgren", "code.routing_changed", "code", "Loyalty card"],
  [31, "Teo Lindgren", "page.published", "page", "Harbor Lane menu"],
  [50, "Noor Castellanos", "member.role_changed", "member", "Ravi Okonkwo"],
  [82, "Ravi Okonkwo", "code.created", "code", "Latte art night tickets"],
  [125, "Ravi Okonkwo", "code.renamed", "code", "Latte art night tickets"],
  [
    192,
    "Noor Castellanos",
    "member.invited",
    "member",
    "kim@harborlane.example",
  ],
  [278, "Noor Castellanos", "code.paused", "code", "Delivery bag sticker"],
  [290, "June Abara", "member.joined", "member", "June Abara"],
  [468, "Teo Lindgren", "code.style_changed", "code", "Loyalty card"],
];

/** `count` sample events, newest first (past ten, the list starts over). */
export function sampleAuditEvents(count = ROWS.length): AuditEventView[] {
  const now = Date.now();
  return Array.from({ length: count }, (_, index) => {
    const [hours, actor, action, type, label] = ROWS[
      index % ROWS.length
    ] as (typeof ROWS)[number];
    const email = `${actor.split(" ")[0]?.toLowerCase()}@harborlane.example`;
    return {
      id: `sample-event-${index}`,
      createdAt: new Date(now - hours * HOUR).toISOString(),
      action,
      category: auditCategoryOf(action),
      sentence: auditSentenceParts(action, { type, label }),
      actor: { type: "user", label: `${actor} <${email}>`, person: null },
      target: { type, id: null, label, href: null },
      metadata: null,
      ip: null,
      device: "Chrome on macOS",
    };
  });
}
