import { Badge } from "@repo/design-system/components/ui/badge";
import { cn } from "@repo/design-system/lib/utils";
import { InfoCircle } from "iconsax-reactjs";
import { useTranslations } from "next-intl";

/**
 * Production: an integration hidden because it needs setup, which this user
 * connected before it was hidden. Settings show it with this badge so it can
 * be disconnected; nothing else in the app offers it. Its own file, so only
 * the settings pages that render it need its message.
 */
export function NoLongerAvailableBadge({ className }: { className?: string }) {
  const t = useTranslations("app.settings.integrations.availability");
  return (
    <Badge
      variant="outline"
      className={cn("gap-1 font-normal text-muted-foreground", className)}
    >
      <InfoCircle aria-hidden className="size-3" />
      {t("noLongerAvailable")}
    </Badge>
  );
}
