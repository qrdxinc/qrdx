// The saved-theme delete dialog says what deleting changes. A personal theme's
// dialog used to repeat the button label ("Delete theme") as its description.
import { mergeMessages } from "@repo/i18n/messages";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DeleteThemeDescription } from "@/app/(app)/dashboard/themes/_components/delete-theme-description";
import en from "@/messages/en.json";
import es from "@/messages/es.json";

const card = en.app.dashboard.themes.themeCard;

function render(
  props: { isTeamTheme: boolean; isPublished: boolean },
  locale: "en" | "es" = "en",
) {
  return renderToStaticMarkup(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === "en" ? en : mergeMessages(en, es)}
      timeZone="UTC"
    >
      <DeleteThemeDescription {...props} />
    </NextIntlClientProvider>,
  );
}

describe("the saved-theme delete dialog's description", () => {
  it("tells you what happens to a personal theme, not the button label", () => {
    const html = render({ isTeamTheme: false, isPublished: false });
    expect(html).toBe(card.deleteThemePersonal);
    expect(html).not.toContain(card.deleteTheme);
  });

  it("says a team theme goes for everyone in the workspace", () => {
    const html = render({ isTeamTheme: true, isPublished: false });
    expect(html).toBe(card.deleteThemeTeam);
  });

  it("adds the community line when the theme is published", () => {
    const html = render({ isTeamTheme: false, isPublished: true });
    expect(html).toBe(
      `${card.deleteThemePersonal} ${card.itIsAlsoRemovedFrom}`,
    );
  });

  it("reads in the page's language", () => {
    const spanish = es.app.dashboard.themes.themeCard.deleteThemePersonal;
    // Would prove nothing if the Spanish were the English
    expect(spanish).not.toBe(card.deleteThemePersonal);
    expect(render({ isTeamTheme: false, isPublished: false }, "es")).toBe(
      spanish,
    );
  });
});
