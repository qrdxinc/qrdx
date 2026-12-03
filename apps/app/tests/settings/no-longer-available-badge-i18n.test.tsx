// The badge production shows on an integration someone connected before it
// was hidden (components/no-longer-available-badge.tsx) reads in the page's language.
import { mergeMessages } from "@repo/i18n/messages";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NoLongerAvailableBadge } from "@/components/no-longer-available-badge";
import en from "@/messages/en.json";
import es from "@/messages/es.json";

const english = en.app.settings.integrations.availability.noLongerAvailable;
const spanish = es.app.settings.integrations.availability.noLongerAvailable;

describe("the no-longer-available badge", () => {
  it("says it in Spanish on a Spanish page", () => {
    // Would prove nothing if the Spanish were the English
    expect(spanish).not.toBe(english);
    const html = renderToStaticMarkup(
      <NextIntlClientProvider
        locale="es"
        messages={mergeMessages(en, es)}
        timeZone="UTC"
      >
        <NoLongerAvailableBadge />
      </NextIntlClientProvider>,
    );
    expect(html).toContain(spanish);
    expect(html).not.toContain(english);
  });
});
