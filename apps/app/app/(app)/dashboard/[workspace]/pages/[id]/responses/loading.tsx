import { use } from "react";
import { LoadingRegion } from "@/app/(app)/dashboard/_components/loading-skeletons";
import type { ResponseItem } from "@/app/(app)/dashboard/pages/[id]/responses/_components/responses-list";
import { ResponsesView } from "@/app/(app)/dashboard/pages/[id]/responses/_components/responses-view";
import type { FormAnswer } from "@/lib/landing/blocks/form-fields";
import { getPlanLimits } from "@/lib/plans";
import { requestWorkspaceSlug } from "@/lib/scope";

/**
 * A page's Responses skeleton. Without it, the page editor's skeleton (one
 * folder up) stood in for the responses. It's the responses' own view
 * (responses-view.tsx) from a sample shaped like the docs' Harbor Lane
 * feedback form: one form, a month's allowance, a handful of answers of
 * typical length, drawn as bars by LoadingRegion's skeleton.
 */

const answers = (
  stars: number,
  drink: string,
  note: string | null,
  email: string | null,
): FormAnswer[] => [
  {
    id: "rating",
    label: "How was everything today?",
    type: "stars",
    value: stars,
  },
  { id: "drink", label: "What did you order?", type: "choice", value: drink },
  ...(note
    ? [
        {
          id: "notes",
          label: "Anything we should know?",
          type: "text" as const,
          value: note,
        },
      ]
    : []),
  ...(email
    ? [
        {
          id: "email",
          label: "Email for the next tasting",
          type: "email" as const,
          value: email,
        },
      ]
    : []),
];

const response = (
  index: number,
  items: FormAnswer[],
  codeSlug: string | null = "Ab3dE5f",
): ResponseItem => ({
  id: `sample-${index}`,
  createdAt: "2026-12-09T09:41:00.000Z",
  codeSlug,
  formTitle: null,
  answers: items,
});

const ITEMS = [
  response(1, answers(5, "Flat white", "Lovely staff, quick service.", null)),
  response(2, answers(4, "Cortado", null, "ana.ribeiro@example.com")),
  response(3, answers(5, "Filter of the week", "More oat milk please!", null)),
  response(4, answers(3, "Cardamom bun", "Busy at noon.", null), null),
  response(5, answers(5, "Espresso", null, null)),
];

const PRO_RESPONSES = getPlanLimits("pro").formResponsesPerMonth;

/**
 * The workspace in the URL, so the sample's links (ranges, lists, the way
 * back) are this workspace's: a skeleton's links are laid out, and Next
 * prefetches links it can see.
 */
const useSlug = () => use(requestWorkspaceSlug()) ?? "sample";

export default function ResponsesLoading() {
  return (
    <LoadingRegion className="space-y-0">
      <ResponsesView
        data={{
          workspace: useSlug(),
          page: {
            id: "sample",
            userId: "sample",
            title: "How was your visit?",
            forms: [
              {
                id: "form",
                title: "How was your visit?",
                hidden: false,
                fields: [],
              },
            ],
            coupons: [],
          },
          formIds: ["form"],
          byBlock: new Map([["form", 42]]),
          formFilter: null,
          items: ITEMS,
          total: 42,
          pageNumber: 1,
          usage: {
            plan: "pro",
            used: 42,
            limit: Number.isFinite(PRO_RESPONSES) ? PRO_RESPONSES : null,
            resetsAt: new Date("2027-01-01T00:00:00.000Z"),
          },
          redemptions: new Map(),
          canDelete: true,
        }}
      />
    </LoadingRegion>
  );
}
