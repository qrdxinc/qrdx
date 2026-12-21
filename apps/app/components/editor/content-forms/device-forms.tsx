"use client";

// Forms for the device & security types: eSIM activation codes, 2FA keys,
// Matter setup codes, Wi-Fi Easy Connect URIs and Bluetooth audio
// broadcasts. The fields are in device-form-fields.ts; the encoders and
// their checks in utils/. 2FA keys and eSIM codes stay in this browser
// (lib/secret-payloads.ts lists every guard), which their notes say.

import { useTranslations } from "next-intl";
import {
  bluetoothAudioSchema,
  esimSchema,
  matterSchema,
  totpSchema,
  wifiDppSchema,
} from "@/lib/validations/qr-content";
import {
  BLUETOOTH_AUDIO_FIELDS,
  ESIM_FIELDS,
  ESIM_MODES,
  MATTER_FIELDS,
  MATTER_MODES,
  TOTP_FIELDS,
  WIFI_DPP_FIELDS,
  WIFI_DPP_MODES,
} from "./device-form-fields";
import { SchemaForm } from "./schema-form";

/** The note under a credential's form: what scanning does, then where it stays. */
function SecretNote({ note }: { note: string }) {
  const t = useTranslations("editor.contentForms.deviceForms");
  return (
    <>
      {note} <span className="text-foreground">{t("staysInBrowser")}</span>
    </>
  );
}

export function EsimForm() {
  const t = useTranslations("editor.contentForms.deviceForms");
  return (
    <SchemaForm
      fields={ESIM_FIELDS}
      modes={ESIM_MODES}
      note={<SecretNote note={t("esimNote")} />}
      schema={esimSchema}
      type="esim"
    />
  );
}

export function TotpForm() {
  const t = useTranslations("editor.contentForms.deviceForms");
  return (
    <SchemaForm
      fields={TOTP_FIELDS}
      note={<SecretNote note={t("totpNote")} />}
      schema={totpSchema}
      type="totp"
    />
  );
}

export function MatterForm() {
  const t = useTranslations("editor.contentForms.deviceForms");
  return (
    <SchemaForm
      fields={MATTER_FIELDS}
      modes={MATTER_MODES}
      note={t("matterNote")}
      schema={matterSchema}
      type="matter"
    />
  );
}

export function WifiDppForm() {
  const t = useTranslations("editor.contentForms.deviceForms");
  return (
    <SchemaForm
      fields={WIFI_DPP_FIELDS}
      modes={WIFI_DPP_MODES}
      note={t("wifiDppNote")}
      schema={wifiDppSchema}
      type="wifi-dpp"
    />
  );
}

export function BluetoothAudioForm() {
  const t = useTranslations("editor.contentForms.deviceForms");
  return (
    <SchemaForm
      fields={BLUETOOTH_AUDIO_FIELDS}
      note={t("bluetoothAudioNote")}
      schema={bluetoothAudioSchema}
      type="bluetooth-audio"
    />
  );
}
