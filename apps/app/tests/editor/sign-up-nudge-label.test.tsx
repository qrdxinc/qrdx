// The sign-up line's close button says what it does: "Not now" on the one
// that rests for a week, "Don't show this again" on the ones it ends.
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import en from "@/messages/en.json";

vi.mock("next/navigation", () => ({ usePathname: () => "/playground" }));
vi.mock("@repo/auth/client", () => ({
  authClient: { useSession: () => ({ data: null, isPending: false }) },
}));

const { SignUpNudge } = await import("@/components/sign-up-nudge");
const { nudgeRests } = await import("@/lib/sign-up-nudges");

const html = (id: Parameters<typeof nudgeRests>[0]) =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <SignUpNudge
        cta="Save"
        id={id}
        onCta={() => {}}
        onDismiss={() => {}}
        reason="after_download"
        text="Keep this code"
      />
    </NextIntlClientProvider>,
  );

test("the one after a download says Not now", () => {
  expect(nudgeRests("after_download")).toBe(true);
  expect(html("after_download")).toContain('aria-label="Not now"');
});

test("one that ends for good says so", () => {
  expect(nudgeRests("bulk_done")).toBe(false);
  expect(html("bulk_done")).toContain(
    'aria-label="Don&#x27;t show this again"',
  );
});
