import { SUPPORT_EMAIL } from "@repo/config";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { PageHero, Row } from "@/components/clean/parts";
import { baseUrl, createMetadata } from "@/lib/metadata";
import { turnstileSiteKey } from "@/lib/safety/turnstile";
import { isWebRiskConfigured } from "@/lib/safety/web-risk";
import { isValidSlug, SHORT_LINK_BASE } from "@/lib/short-links";
import { ReportForm } from "./report-form";

export const metadata: Metadata = createMetadata({
  title: "Report a QR code",
  description:
    "Report a QRdx QR code that leads to phishing, malware, scams or other harmful content. We review every report and switch off codes that break our terms.",
  path: "/report-abuse",
  ownOgImage: true,
});

const OWN_LINK = /^\/(?:q|p)\/([A-Za-z0-9_-]{3,64})\/?$/;
const OWN_ORIGINS = new Set([new URL(SHORT_LINK_BASE).origin, baseUrl.origin]);

/** Prefill from ?slug= / ?url=, or from the QRdx page the visitor came from. */
function defaultTarget(
  params: Record<string, string | string[] | undefined>,
  referer: string | null,
): string {
  const slug = typeof params.slug === "string" ? params.slug : null;
  if (slug && isValidSlug(slug)) return `${SHORT_LINK_BASE}/q/${slug}`;
  const url = typeof params.url === "string" ? params.url.slice(0, 2048) : "";
  if (url) return url;
  if (!referer) return "";
  try {
    const from = new URL(referer);
    const match = OWN_LINK.exec(from.pathname);
    return OWN_ORIGINS.has(from.origin) && match?.[1] && isValidSlug(match[1])
      ? `${SHORT_LINK_BASE}/q/${match[1]}`
      : "";
  } catch {
    return "";
  }
}

export default async function ReportAbusePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [params, requestHeaders] = await Promise.all([searchParams, headers()]);
  const defaultUrl = defaultTarget(params, requestHeaders.get("referer"));

  const link =
    "font-medium text-foreground underline decoration-[var(--hc-line2)] underline-offset-4 transition-colors hover:decoration-current";
  return (
    <main className="flex w-full flex-col">
      <PageHero
        lede="If a QR code made with QRdx leads to phishing, malware, a scam or other harmful content, tell us here. You don't need an account, and your report stays anonymous unless you leave your email."
        title="Report a QR code"
      />
      {/* The form beside what happens next. */}
      <Row inner="qx-split qx-split-form">
        <div className="qx-form-cell">
          <ReportForm
            defaultUrl={defaultUrl}
            turnstileSiteKey={turnstileSiteKey()}
          />
        </div>
        <aside className="qx-aside">
          <section>
            <h2>What happens next</h2>
            <ul>
              <li>We review reports within 24–48 hours.</li>
              <li>
                Codes that break our terms are switched off for everyone who
                scans them.
              </li>
              {isWebRiskConfigured() && (
                <li>
                  Links that Google Web Risk lists as malware or phishing are
                  switched off as soon as they're reported.
                </li>
              )}
              <li>If you leave your email, we tell you what we did.</li>
            </ul>
          </section>
          <section>
            <h2>Stay safe</h2>
            <p>
              Don't enter passwords, card numbers or one-time codes on a page
              you reached from a QR code you don't trust. If you already did,
              change the password and contact your bank.
            </p>
          </section>
          <section>
            <h2>Other ways to reach us</h2>
            <p>
              Email{" "}
              <a className={link} href={`mailto:${SUPPORT_EMAIL}`}>
                {SUPPORT_EMAIL}
              </a>{" "}
              for copyright (DMCA) notices or anything the form doesn't cover.
              Read the{" "}
              <a className={link} href="/legal/report-abuse">
                abuse policy
              </a>{" "}
              for what we don't allow.
            </p>
          </section>
        </aside>
      </Row>
    </main>
  );
}
