"use client";
import { useTranslations } from "next-intl";

// Settings → Client portal → Branding: the name, logo and accent clients
// see instead of QRdx's (agency tools). Empty fields fall back to the
// workspace's own name and logo.

import { toast } from "@repo/design-system";
import { useState } from "react";
import { savePortalBrandAction } from "@/ee/client-portal/actions";
import { BrandFields, BrandTile } from "@/ee/client-portal/brand-fields";
import type { ClientBrand } from "@/ee/client-portal/brands-shared";

export function PortalBrandingForm({
  brand,
  fallback,
  canEdit,
}: {
  brand: ClientBrand | null;
  /** The workspace's name and logo, shown until the portal has its own */
  fallback: { name: string; logo: string | null };
  canEdit: boolean;
}) {
  const t = useTranslations(
    "app.dashboard.settings.clients.portalBrandingForm",
  );
  const [saved, setSaved] = useState<ClientBrand>(
    brand ?? { id: "", name: fallback.name, logo: fallback.logo, accent: null },
  );
  const [key, setKey] = useState(0);

  if (!canEdit) {
    return (
      <div className="flex items-center gap-3">
        <BrandTile
          accent={saved.accent}
          logo={saved.logo}
          name={saved.name}
          size="lg"
        />
        <div>
          <p className="font-medium">{saved.name}</p>
          <p className="text-muted-foreground text-xs">
            {saved.accent
              ? t("accentAccent", { accent: saved.accent })
              : t("noAccentColor")}
          </p>
        </div>
      </div>
    );
  }

  return (
    <BrandFields
      brand={saved}
      key={key}
      nameLabel="Name clients see"
      namePlaceholder={fallback.name}
      onSaved={(next) => {
        setSaved(next);
        setKey((value) => value + 1);
        toast.success(t("portalBrandingSaved"));
      }}
      save={savePortalBrandAction}
      submitLabel="Save branding"
    />
  );
}
