import { track } from "@repo/analytics";
import type { AuthPromptReason } from "@repo/analytics/auth-prompt";
import { authClient } from "@repo/auth/client";
import { useAuthStore } from "@/store/auth-store";
import { useGetProDialogStore } from "@/store/get-pro-dialog-store";
import type { PostLoginActionType } from "./use-post-login-action";
import { useSubscription } from "./use-subscription";

export function useGuards() {
  const { checkValidSession } = useSessionGuard();
  const { checkValidSubscription, checkValidProSubscription } =
    useSubscriptionGuard();

  return {
    checkValidSession,
    checkValidSubscription,
    checkValidProSubscription,
  };
}

export function useSessionGuard() {
  const { data: session } = authClient.useSession();
  const { openAuthDialog } = useAuthStore();

  /** True when signed in; else opens the dialog, saying why (`reason`). */
  const checkValidSession = (
    reason: AuthPromptReason,
    postLoginActionType?: PostLoginActionType,
    postLoginActionData?: any,
  ) => {
    if (!session) {
      openAuthDialog(reason, {
        action: postLoginActionType,
        data: postLoginActionData,
      });
      return false;
    }

    return true;
  };

  return {
    checkValidSession,
  };
}

export function useSubscriptionGuard() {
  const { subscriptionStatus, isPending } = useSubscription();
  const { openUpgradeDialog } = useGetProDialogStore();
  // AI chat requests follow the person's own subscription (not a Pro preview).
  const openGetProDialog = () =>
    openUpgradeDialog("pro", { payer: "self", ai: true });

  const checkValidSubscription = () => {
    if (isPending) return false;

    if (!subscriptionStatus) return false;

    const { isSubscribed, requestsRemaining } = subscriptionStatus;

    if (isSubscribed) return true;

    if (requestsRemaining <= 0) {
      track("limit_gate_shown", { limit: "ai_requests", plan: "free" });
      openGetProDialog();
      return false;
    }

    return true; // Allow if not subscribed but still has requests left
  };

  // Use this guard for features that are Pro only, not including free pro usage
  const checkValidProSubscription = () => {
    if (isPending) return false;

    if (!subscriptionStatus) return false;

    const { isSubscribed } = subscriptionStatus;

    if (isSubscribed) return true;

    track("limit_gate_shown", { limit: "pro_feature", plan: "free" });
    openGetProDialog();
    return false;
  };

  return {
    checkValidSubscription,
    checkValidProSubscription,
  };
}
