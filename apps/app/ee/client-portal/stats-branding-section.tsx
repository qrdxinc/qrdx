"use client";
import { useTranslations } from "next-intl";

// The share dialog's client branding (agency tools, ee/ under the QRdx
// commercial licence): which client brand a code's shared stats page shows
// (Pro and Business), and on Business the verified custom domain its link
// is served on. The dialog leaves it out on servers without the licence.

import { Button } from "@repo/design-system/components/ui/button";
import { Label } from "@repo/design-system/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@repo/design-system/components/ui/select";
import { Edit2, Trash } from "iconsax-reactjs";
import Link from "next/link";
import { useEffect, useId, useState, useTransition } from "react";
import { Skeleton } from "@/components/clean/skeleton";
import { useWorkspaceHref } from "@/components/workspace-provider";
import {
  deleteClientBrandAction,
  saveClientBrandAction,
} from "@/ee/client-portal/brand-actions";
import { BrandFields, BrandTile } from "@/ee/client-portal/brand-fields";
import type {
  ClientBrand,
  StatsBranding,
} from "@/ee/client-portal/brands-shared";
import {
  getStatsBrandingAction,
  setStatsBrandingAction,
} from "@/ee/client-portal/stats-branding-actions";
import type { PublicStatsShare } from "@/lib/public-stats-shared";
import { soundEvent } from "@/lib/sound/emit";

const NONE = "none";
const NEW = "new";
const QRDX_HOST = "qrdx";

/**
 * What the section is drawn from while its branding loads (never shown, only
 * measured): a plan with client branding and no brand picked yet.
 */
const SAMPLE_BRANDING: StatsBranding = {
  available: true,
  canManage: true,
  allowed: true,
  whiteLabel: false,
  brandingPlan: "Pro",
  whiteLabelPlan: "Business",
  brandId: null,
  brands: [],
  domainId: null,
  domains: [],
};

export function StatsBrandingSection({
  codeId,
  onShareChange,
}: {
  codeId: string;
  /** The link changes when the page moves to a custom domain. */
  onShareChange: (share: PublicStatsShare) => void;
}) {
  const t = useTranslations(
    "app.dashboard.settings.clients.statsBrandingSection",
  );
  const tLoading = useTranslations("app.dashboard.loading");
  const id = useId();
  const href = useWorkspaceHref();
  const [branding, setBranding] = useState<StatsBranding | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<"new" | ClientBrand | null>(null);
  const [confirming, setConfirming] = useState<ClientBrand | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    setBranding(null);
    getStatsBrandingAction({ codeId })
      .then((result) => {
        if (cancelled) return;
        if (result.success) setBranding(result.data);
        else setError(result.error.message);
      })
      .catch(() => {
        if (!cancelled) setError("Couldn't load client branding.");
      });
    return () => {
      cancelled = true;
    };
  }, [codeId]);

  const apply = (next: { brandId: string | null; domainId: string | null }) => {
    setError(null);
    startTransition(async () => {
      try {
        const result = await setStatsBrandingAction({ codeId, ...next });
        if (!result.success) {
          setError(result.error.message);
          soundEvent("error");
          return;
        }
        setBranding(result.data.branding);
        onShareChange(result.data.share);
        soundEvent("success");
      } catch {
        setError("Couldn't change the branding. Try again.");
      }
    });
  };

  const removeBrand = (brand: ClientBrand) => {
    setError(null);
    startTransition(async () => {
      const result = await deleteClientBrandAction({ id: brand.id });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setEditing(null);
      setConfirming(null);
      const fresh = await getStatsBrandingAction({ codeId });
      if (fresh.success) setBranding(fresh.data);
    });
  };

  if (error && !branding) {
    return (
      <p className="text-destructive text-sm" role="alert">
        {error}
      </p>
    );
  }
  // Until the branding arrives, the section's own shapes as bars.
  return (
    <Skeleton
      data={branding}
      label={tLoading("loading")}
      sample={SAMPLE_BRANDING}
    >
      {(branding: StatsBranding) => {
        if (!branding.available) return null;
        const selected = branding.brands.find((b) => b.id === branding.brandId);
        return (
          <div className="space-y-3 rounded-lg border p-3">
            <div className="space-y-0.5">
              <Label htmlFor={`${id}-brand`}>{t("clientBranding")}</Label>
              <p className="text-muted-foreground text-xs text-pretty">
                {branding.allowed
                  ? branding.whiteLabel
                    ? t("showAClientsNameLogo")
                    : t("showAClientsNameLogo2")
                  : `Show a client's name, logo and color on this page with ${branding.brandingPlan ?? "a paid plan"}.`}
              </p>
            </div>

            {!branding.allowed ? (
              <Button asChild size="sm" variant="outline">
                <a href="/pricing">{t("seePlans")}</a>
              </Button>
            ) : editing ? (
              <BrandFields
                brand={editing === NEW ? null : editing}
                onCancel={() => setEditing(null)}
                onSaved={(brand) => {
                  setEditing(null);
                  // A new brand goes on the page right away.
                  apply({ brandId: brand.id, domainId: branding.domainId });
                }}
                save={saveClientBrandAction}
                submitLabel={editing === NEW ? "Add and use" : "Save brand"}
              />
            ) : (
              <div className="flex items-center gap-2">
                <Select
                  disabled={isPending || !branding.canManage}
                  onValueChange={(value) => {
                    if (value === NEW) {
                      setEditing(NEW);
                      return;
                    }
                    apply({
                      brandId: value === NONE ? null : value,
                      domainId: branding.domainId,
                    });
                  }}
                  value={branding.brandId ?? NONE}
                >
                  <SelectTrigger className="min-w-0 flex-1" id={`${id}-brand`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>
                      {t("noClientBranding")}
                    </SelectItem>
                    {branding.brands.map((brand) => (
                      <SelectItem key={brand.id} value={brand.id}>
                        <span className="flex items-center gap-2">
                          <BrandTile
                            accent={brand.accent}
                            logo={brand.logo}
                            name={brand.name}
                            size="sm"
                          />
                          {brand.name}
                        </span>
                      </SelectItem>
                    ))}
                    {branding.canManage && (
                      <>
                        <SelectSeparator />
                        <SelectItem value={NEW}>
                          {t("newClientBrand")}
                        </SelectItem>
                      </>
                    )}
                  </SelectContent>
                </Select>
                {selected && branding.canManage && (
                  <>
                    <Button
                      aria-label={t("editName", { name: selected.name })}
                      disabled={isPending}
                      onClick={() => setEditing(selected)}
                      size="icon"
                      type="button"
                      variant="ghost"
                    >
                      <Edit2 aria-hidden />
                    </Button>
                    <Button
                      aria-label={t("deleteName", { name: selected.name })}
                      disabled={isPending}
                      onClick={() => setConfirming(selected)}
                      size="icon"
                      type="button"
                      variant="ghost"
                    >
                      <Trash aria-hidden />
                    </Button>
                  </>
                )}
              </div>
            )}

            {confirming && (
              <div className="bg-muted/50 flex flex-wrap items-center justify-between gap-2 rounded-md p-2.5 text-sm">
                <span className="text-pretty">
                  {t("deleteNameEveryPageThat", { name: confirming.name })}
                </span>
                <span className="flex gap-1">
                  <Button
                    disabled={isPending}
                    onClick={() => setConfirming(null)}
                    size="sm"
                    type="button"
                    variant="ghost"
                  >
                    {t("cancel")}
                  </Button>
                  <Button
                    disabled={isPending}
                    onClick={() => removeBrand(confirming)}
                    size="sm"
                    type="button"
                    variant="destructive"
                  >
                    {t("delete")}
                  </Button>
                </span>
              </div>
            )}

            {branding.whiteLabel && !editing && (
              <div className="space-y-1.5">
                <Label htmlFor={`${id}-domain`}>{t("linkAddress")}</Label>
                {branding.domains.length > 0 ? (
                  <Select
                    disabled={isPending || !branding.canManage}
                    onValueChange={(value) =>
                      apply({
                        brandId: branding.brandId,
                        domainId: value === QRDX_HOST ? null : value,
                      })
                    }
                    value={branding.domainId ?? QRDX_HOST}
                  >
                    <SelectTrigger className="w-full" id={`${id}-domain`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={QRDX_HOST}>
                        {t("qrdxsAddress")}
                      </SelectItem>
                      {branding.domains.map((domain) => (
                        <SelectItem key={domain.id} value={domain.id}>
                          {domain.hostname}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <p className="text-muted-foreground text-xs text-pretty">
                    {t.rich("verifyADomainInSettings", {
                      link: (chunks) => (
                        <Link
                          className="text-foreground underline-offset-4 hover:underline"
                          href={href("/settings/domains")}
                        >
                          {chunks}
                        </Link>
                      ),
                    })}
                  </p>
                )}
              </div>
            )}

            {error && (
              <p className="text-destructive text-sm" role="alert">
                {error}
              </p>
            )}
          </div>
        );
      }}
    </Skeleton>
  );
}
