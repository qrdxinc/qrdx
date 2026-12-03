// Emails right to left (issue #376). In Arabic and Hebrew the layout marks
// <html> and the card dir="rtl" (Gmail drops <html>'s attributes); list
// indents and the digest's counts move to the other side with physical CSS,
// which every mail app understands; a sign-in code and a copy-paste address
// still read left to right. English keeps its markup.
// The Arabic and Hebrew catalogs aren't needed for this: the intl below has
// the Arabic or Hebrew locale and the English copy.
import { render } from "@react-email/render";
import type { EmailIntl } from "@repo/email/intl";
import { PersonalNoteEmail } from "@repo/email/templates/personal-note";
import { SignInCodeEmail } from "@repo/email/templates/sign-in-code";
import { TeamInviteEmail } from "@repo/email/templates/team-invite";
import { WeeklyDigestEmail } from "@repo/email/templates/weekly-digest";
import { WelcomeEmail } from "@repo/email/templates/welcome";
import type { Locale } from "@repo/i18n/config";
import { describe, expect, it } from "vitest";
import { ENGLISH_EMAIL } from "@/lib/i18n/email";

const intlIn = (locale: Locale): EmailIntl => ({
  locale,
  t: ENGLISH_EMAIL.t,
});

const ARABIC = intlIn("ar");
const HEBREW = intlIn("he");

describe("emails right to left", () => {
  it("marks <html> and the card dir=rtl in Arabic and Hebrew, dir=ltr in English", async () => {
    for (const [intl, dir] of [
      [ARABIC, "rtl"],
      [HEBREW, "rtl"],
      [ENGLISH_EMAIL, "ltr"],
    ] as const) {
      const html = await render(
        <SignInCodeEmail {...SignInCodeEmail.PreviewProps} intl={intl} />,
      );
      expect(html).toMatch(
        new RegExp(`<html[^>]*dir="${dir}"[^>]*lang="${intl.locale}"`),
      );
      expect(html).toMatch(new RegExp(`<table[^>]*dir="${dir}"`));
    }
  });

  it("keeps the sign-in code and a copy-paste address left to right", async () => {
    const code = await render(
      <SignInCodeEmail {...SignInCodeEmail.PreviewProps} intl={ARABIC} />,
    );
    expect(code).toMatch(/<p dir="ltr"[^>]*>482913<\/p>/);
    const invite = await render(
      <TeamInviteEmail {...TeamInviteEmail.PreviewProps} intl={ARABIC} />,
    );
    expect(invite).toMatch(
      /<a dir="ltr" href="https:\/\/qrdx\.dev\/invite\/preview"/,
    );
  });

  it("indents lists from the right in Arabic and from the left in English", async () => {
    const arabic = await render(
      <WelcomeEmail {...WelcomeEmail.PreviewProps} intl={ARABIC} />,
    );
    expect(arabic).toMatch(/<ol style="[^"]*padding-right:20px/);
    expect(arabic).toMatch(/<li style="margin:0 0 8px;padding-right:4px"/);
    expect(arabic).not.toMatch(/<(ol|li) style="[^"]*padding-left/);
    const english = await render(
      <WelcomeEmail {...WelcomeEmail.PreviewProps} intl={ENGLISH_EMAIL} />,
    );
    expect(english).toMatch(/<ol style="[^"]*padding-left:20px/);
    expect(english).toMatch(/<li style="margin:0 0 8px;padding-left:4px"/);
    expect(english).not.toMatch(/<(ol|li) style="[^"]*padding-right/);
  });

  it("puts the digest's counts at the end of the line", async () => {
    const arabic = await render(
      <WeeklyDigestEmail {...WeeklyDigestEmail.PreviewProps} intl={ARABIC} />,
    );
    expect(arabic).toContain("text-align:left");
    expect(arabic).not.toContain("text-align:right");
    const english = await render(
      <WeeklyDigestEmail
        {...WeeklyDigestEmail.PreviewProps}
        intl={ENGLISH_EMAIL}
      />,
    );
    expect(english).toContain("text-align:right");
    expect(english).not.toContain("text-align:left");
  });

  it("marks a team note's footer right to left only for an Arabic or Hebrew reader", async () => {
    const arabic = await render(
      <PersonalNoteEmail {...PersonalNoteEmail.PreviewProps} intl={ARABIC} />,
    );
    expect(arabic).toContain('<div dir="rtl" lang="ar"');
    const english = await render(
      <PersonalNoteEmail
        {...PersonalNoteEmail.PreviewProps}
        intl={ENGLISH_EMAIL}
      />,
    );
    // The note's own <html> keeps react-email's default dir="ltr".
    expect(english).toContain('<div lang="en"');
  });
});
