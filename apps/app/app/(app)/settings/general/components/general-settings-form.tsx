"use client";

import type { UserSettings } from "@repo/database/schema";
import { toast } from "@repo/design-system";
import { Button } from "@repo/design-system/components/ui/button";
import { Label } from "@repo/design-system/components/ui/label";
import { Switch } from "@repo/design-system/components/ui/switch";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { updateUserSettings } from "@/actions/user-settings";
import { PageSection } from "@/components/app-shell/page-section";
import { useUserSettings } from "@/lib/hooks/use-user-settings";

interface GeneralSettingsFormProps {
  initialSettings: UserSettings | null;
}

export function GeneralSettingsForm({
  initialSettings,
}: GeneralSettingsFormProps) {
  const t = useTranslations("app.settings.general.generalSettingsForm");
  const [keyboardShortcuts, setKeyboardShortcuts] = useState(
    initialSettings?.keyboardShortcuts ?? true,
  );
  // What the account holds: the Save button shows only while the switch differs.
  const [savedShortcuts, setSavedShortcuts] = useState(
    initialSettings?.keyboardShortcuts ?? true,
  );
  const [isSaving, setIsSaving] = useState(false);
  const { refreshSettings } = useUserSettings();

  const handleSave = async () => {
    setIsSaving(true);

    try {
      const result = await updateUserSettings({
        keyboardShortcuts,
      });

      if (result.success) {
        setSavedShortcuts(keyboardShortcuts);
        toast.success(t("settingsSavedSuccessfully"));
        // Refresh the settings context so components update immediately
        await refreshSettings();
      } else {
        toast.error(t("failedToSaveSettings"));
      }
    } catch (error) {
      console.error("Error saving settings:", error);
      toast.error(t("failedToSaveSettings"));
    } finally {
      setIsSaving(false);
    }
  };

  const hasChanges = keyboardShortcuts !== savedShortcuts;

  return (
    <PageSection
      description={t("controlKeyboardShortcutsThroughoutThe")}
      id="keyboard-shortcuts-section"
      title={t("keyboardShortcuts")}
    >
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-0.5">
          <Label htmlFor="keyboard-shortcuts">
            {t("enableKeyboardShortcuts")}
          </Label>
          <p className="text-muted-foreground text-sm">
            {t("allowKeyboardShortcutsForQuick")}
          </p>
        </div>
        <Switch
          id="keyboard-shortcuts"
          checked={keyboardShortcuts}
          onCheckedChange={setKeyboardShortcuts}
        />
      </div>

      {hasChanges && (
        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? t("saving") : t("saveChanges")}
          </Button>
        </div>
      )}
    </PageSection>
  );
}
