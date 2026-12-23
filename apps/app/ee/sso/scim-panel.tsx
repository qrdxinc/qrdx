"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { Input } from "@repo/design-system/components/ui/input";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { SettingsSection } from "@/app/(app)/settings/account/_components/settings-section";
import {
  ConfirmIdentityProvider,
  useConfirmation,
} from "@/components/confirm-identity/provider";
import type { ScimTokenView } from "@/lib/scim/protocol";
import { issueScimTokenAction, revokeScimTokensAction } from "./scim-actions";

interface ScimPanelProps {
  baseUrl: string;
  canManage: boolean;
  tokens: ScimTokenView[];
}

function ScimPanelInner({ baseUrl, canManage, tokens }: ScimPanelProps) {
  const router = useRouter();
  const { withConfirmation } = useConfirmation();
  const [shown, setShown] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const active = tokens[0] ?? null;

  const issue = async () => {
    setPending(true);
    try {
      const result = await withConfirmation(
        () => issueScimTokenAction(),
        "sso",
      );
      if (!result) return;
      if (result.ok) {
        setShown(result.data.token);
        toast.success("SCIM token created. Copy it now; it isn't shown again.");
        router.refresh();
      } else {
        toast.error(result.error);
      }
    } finally {
      setPending(false);
    }
  };

  const revoke = async () => {
    setPending(true);
    try {
      const result = await withConfirmation(
        () => revokeScimTokensAction(),
        "sso",
      );
      if (!result) return;
      if (result.ok) {
        setShown(null);
        toast.success("SCIM token revoked.");
        router.refresh();
      } else {
        toast.error(result.error);
      }
    } finally {
      setPending(false);
    }
  };

  const copy = async (value: string) => {
    await navigator.clipboard.writeText(value);
    toast.success("Copied");
  };

  return (
    <SettingsSection
      description="Provision and deprovision workspace members from Okta, Microsoft Entra ID or Google Workspace. Groups are stored; QRdx roles stay as they are."
      title="SCIM provisioning"
    >
      <div className="space-y-4">
        <div className="space-y-2">
          <p className="text-sm font-medium">SCIM base URL</p>
          <div className="flex gap-2">
            <Input readOnly value={baseUrl} />
            <Button
              onClick={() => copy(baseUrl)}
              type="button"
              variant="outline"
            >
              Copy
            </Button>
          </div>
        </div>
        {active ? (
          <p className="text-muted-foreground text-sm">
            Active token starts with{" "}
            <span className="font-mono">{active.start}</span>
            {active.lastUsedAt ? ` · last used ${active.lastUsedAt}` : ""}
          </p>
        ) : (
          <p className="text-muted-foreground text-sm">No SCIM token yet.</p>
        )}
        {shown && (
          <div className="space-y-2">
            <p className="text-sm font-medium">New token (shown once)</p>
            <div className="flex gap-2">
              <Input className="font-mono" readOnly value={shown} />
              <Button
                onClick={() => copy(shown)}
                type="button"
                variant="outline"
              >
                Copy
              </Button>
            </div>
          </div>
        )}
        {canManage && (
          <div className="flex gap-2">
            <Button disabled={pending} onClick={() => issue()} type="button">
              {active ? "Rotate token" : "Generate token"}
            </Button>
            {active && (
              <Button
                disabled={pending}
                onClick={() => revoke()}
                type="button"
                variant="outline"
              >
                Revoke token
              </Button>
            )}
          </div>
        )}
      </div>
    </SettingsSection>
  );
}

export function ScimPanel(props: ScimPanelProps) {
  return (
    <ConfirmIdentityProvider>
      <ScimPanelInner {...props} />
    </ConfirmIdentityProvider>
  );
}
