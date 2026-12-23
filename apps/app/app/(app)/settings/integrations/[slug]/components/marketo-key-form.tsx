"use client";

import { track } from "@repo/analytics";
import { ModuleOrbit } from "@repo/design-system/components/loaders";
import { Button } from "@repo/design-system/components/ui/button";
import { Input } from "@repo/design-system/components/ui/input";
import { Label } from "@repo/design-system/components/ui/label";
import { ExportSquare, Lock1 } from "iconsax-reactjs";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type FormEvent, useId, useState } from "react";
import { toast } from "sonner";
import { useConfirmation } from "@/components/confirm-identity/provider";
import { emitSound } from "@/components/editor/sound";
import { connectDataSourceAction } from "../../data-connection-actions";

const HELP_URL =
  "https://experienceleague.adobe.com/en/docs/marketo/using/product-docs/administration/additional-integrations/create-a-custom-service-for-use-with-rest-api";

const linkClass =
  "inline-flex items-center gap-1 font-medium text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground";

interface MarketoKeyFormProps {
  name: string;
  reconnect?: boolean;
}

/** Marketo LaunchPoint credentials: Munchkin ID, client ID and secret. */
export function MarketoKeyForm({
  name,
  reconnect = false,
}: MarketoKeyFormProps) {
  const t = useTranslations("app.settings.integrations.marketoKeyForm");
  const router = useRouter();
  const { withConfirmation } = useConfirmation();
  const id = useId();
  const [munchkinId, setMunchkinId] = useState("");
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ready =
    munchkinId.trim().length >= 11 &&
    clientId.trim().length >= 8 &&
    clientSecret.trim().length >= 8;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const result = await withConfirmation(
        () =>
          connectDataSourceAction({
            provider: "marketo",
            munchkinId,
            clientId,
            clientSecret,
          }),
        "connect-data-out",
      );
      if (!result) return;
      if (result.ok) {
        setClientSecret("");
        emitSound("success");
        track("integration_connected", { provider: "marketo" });
        toast.success(t("nameConnected", { name }));
        router.refresh();
      } else {
        setError(result.error);
      }
    } catch {
      setError(t("couldntConnect"));
    } finally {
      setPending(false);
    }
  };

  return (
    <form className="space-y-5 qs-box" onSubmit={submit}>
      <div className="space-y-2">
        <h2 className="text-base font-semibold">
          {reconnect
            ? t("reconnectName", { name })
            : t("connectName", { name })}
        </h2>
        <ol className="list-decimal space-y-1 ps-5 text-muted-foreground text-sm text-pretty">
          <li>{t("steps.one")}</li>
          <li>{t("steps.two")}</li>
          <li>{t("steps.three")}</li>
        </ol>
        <a
          className={linkClass}
          href={HELP_URL}
          rel="noopener noreferrer"
          target="_blank"
        >
          {t("openName", { name })}
          <ExportSquare aria-hidden className="size-3.5" />
        </a>
      </div>

      <div className="space-y-2">
        <Label htmlFor={`${id}-munchkin`}>{t("munchkinId")}</Label>
        <Input
          autoComplete="off"
          className="font-mono"
          id={`${id}-munchkin`}
          onChange={(event) => setMunchkinId(event.target.value)}
          placeholder="123-ABC-456"
          spellCheck={false}
          value={munchkinId}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`${id}-client`}>{t("clientId")}</Label>
          <Input
            autoComplete="off"
            className="font-mono"
            id={`${id}-client`}
            onChange={(event) => setClientId(event.target.value)}
            spellCheck={false}
            value={clientId}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${id}-secret`}>{t("clientSecret")}</Label>
          <Input
            autoComplete="off"
            className="font-mono"
            id={`${id}-secret`}
            onChange={(event) => setClientSecret(event.target.value)}
            spellCheck={false}
            type="password"
            value={clientSecret}
          />
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {error ? (
          <p className="text-destructive text-xs text-pretty" role="alert">
            {error}
          </p>
        ) : (
          <p className="flex items-center gap-1.5 text-muted-foreground text-xs text-pretty">
            <Lock1 aria-hidden className="size-3.5 shrink-0" />
            {t("checkedWithOneReadCall")}
          </p>
        )}
        <Button disabled={pending || !ready} type="submit">
          {pending && <ModuleOrbit aria-hidden className="size-4" />}
          {reconnect ? t("save") : t("connect")}
        </Button>
      </div>
    </form>
  );
}
