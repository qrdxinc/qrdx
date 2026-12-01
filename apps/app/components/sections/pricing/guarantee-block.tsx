// The guarantee's name and promises. The pricing page that showed them as a
// block, and /pricing.md that listed them, are the marketing site's now;
// only app/[lang]/(home)/guarantee reads these, and this file goes with it.
import {
  CalendarTick,
  Forbidden2,
  type Icon,
  Import,
  Link2,
  ScanBarcode,
  ShieldTick,
} from "iconsax-reactjs";
import type { Messages } from "@/lib/i18n/messages";

/** "Never-Hostage" is never translated; "Guarantee" is (messages/glossary.json). */
export const GUARANTEE_NAME = "Never-Hostage Guarantee";

type PromiseKey = keyof Messages["pricing"]["guarantee"]["promises"];

/** A promise's title and body are pricing.guarantee.promises.<key> in the catalogs. */
export interface GuaranteePromise {
  key: PromiseKey;
  icon: Icon;
}

/** The guarantee's promises; app/[lang]/(home)/guarantee renders the full page. */
export const GUARANTEE_PROMISES: GuaranteePromise[] = [
  { key: "static", icon: ScanBarcode },
  { key: "redirecting", icon: Link2 },
  { key: "noAds", icon: Forbidden2 },
  { key: "limits", icon: ShieldTick },
  { key: "export", icon: Import },
  { key: "notice", icon: CalendarTick },
];
