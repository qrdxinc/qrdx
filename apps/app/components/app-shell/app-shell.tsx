import { type ReactNode, Suspense } from "react";
import { CodeOptionPlansProvider } from "@/app/(app)/dashboard/codes/_components/code-options";
import { codeOptionPlansFor } from "@/app/(app)/dashboard/codes/_lib/code-option-plans";
import { SkeletonProvider } from "@/components/clean/skeleton";
import { LimitDialogHost } from "@/components/limits/limit-dialog";
import { PlanLimitsProvider } from "@/components/limits/plan-limits-provider";
import { WorkspaceProvider } from "@/components/workspace-provider";
import { env } from "@/env";
import { AppFrame } from "./app-frame";
import { CreateProvider } from "./create-actions";
import { SpotlightProvider } from "./feature-spotlight";
import { PastDueBanner } from "./past-due-banner";
import { ProPreviewBanner } from "./pro-preview-banner";
import { SetupGuide } from "./setup-guide";
import { getShellData, getShellLimitWarnings } from "./shell-data";
import { TwoStepPromptGate } from "./two-step-prompt-gate";

/**
 * Shared chrome for /dashboard/<slug> and /settings: top bar, sidebar,
 * content. Workspace links in it point at the open workspace (the URL's,
 * else the person's default on account pages).
 */
export async function AppShell({ children }: { children: ReactNode }) {
  const shell = await getShellData();
  // Streamed into the sidebar: the page never waits on the counts.
  const limitWarnings = shell ? getShellLimitWarnings() : null;

  const content = (
    // Skeletons and their reveals for every page in the shell (components/clean/skeleton.tsx).
    <SkeletonProvider>
      <WorkspaceProvider workspace={shell?.workspace ?? null}>
        <PlanLimitsProvider value={shell?.limits ?? null}>
          <SpotlightProvider
            seen={shell?.spotlights?.seen ?? []}
            viewerId={shell?.spotlights?.viewerId ?? null}
          >
            <CreateProvider codes={shell?.codes ?? null}>
              <AppFrame
                // Docs search goes through the docs site (/api/search).
                docsSearch={Boolean(env.DOCS_ZONE_URL)}
                limitWarnings={limitWarnings}
                // A failed payment's banner, streamed: pages never wait on it.
                notice={
                  <>
                    <Suspense fallback={null}>
                      <PastDueBanner />
                    </Suspense>
                    {shell && (
                      <ProPreviewBanner
                        canUpgrade={shell.canUpgrade}
                        checkoutOpen={shell.limits.checkoutOpen}
                        endsAt={shell.limits.proPreview?.endsAt ?? null}
                        paidPlan={shell.personalPlan}
                        usageHref={shell.limits.usageHref}
                      />
                    )}
                  </>
                }
                shell={shell}
              >
                {children}
              </AppFrame>
              {/* "Get set up", bottom right: loads its own tasks. */}
              <SetupGuide />
              {/* "Turn on two-step verification", when it's due: streamed. */}
              {shell && (
                <Suspense fallback={null}>
                  <TwoStepPromptGate />
                </Suspense>
              )}
            </CreateProvider>
            {/* The card a LIMIT_REACHED answer opens (components/limits). */}
            <LimitDialogHost />
          </SpotlightProvider>
        </PlanLimitsProvider>
      </WorkspaceProvider>
    </SkeletonProvider>
  );

  // The top bar's create dialog gets the plan's code options up front; with
  // no shell data it loads them itself (useCodeOptions).
  return shell ? (
    <CodeOptionPlansProvider plans={codeOptionPlansFor(shell.plan)}>
      {content}
    </CodeOptionPlansProvider>
  ) : (
    content
  );
}
