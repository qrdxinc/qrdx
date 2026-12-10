"use client";

import { Edit2, Flag } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { track } from "@/lib/analytics";

/** The kit's small secondary button (square, mono uppercase). */
const ANSWER_BUTTON = "hc-b sec sm";

/**
 * "Was this page helpful?" at the end of a docs page. No backend: the
 * answer is one analytics event (`docs_feedback`, the page's path and yes
 * or no), then a thank-you line with the links to edit the page's source
 * and to open an issue.
 */
export function PageFeedback({
  path,
  editUrl,
  reportUrl,
}: {
  /** The page's English docs path, what the event records. */
  path: string;
  /** GitHub's editor for the page's source file. */
  editUrl: string;
  /** A new GitHub issue about this page, title and body prefilled. */
  reportUrl: string;
}) {
  const t = useTranslations("docs.shell.feedback");
  const id = useId();
  const [answer, setAnswer] = useState<"yes" | "no" | null>(null);

  const send = (value: "yes" | "no") => {
    // sanitizeProps drops strings over 64 characters; a longer path is
    // still useful cut, and the pageview carries the full URL anyway.
    track("docs_feedback", { path: path.slice(0, 64), answer: value });
    setAnswer(value);
  };

  return (
    <section aria-labelledby={id} className="not-prose dx-feedback">
      {answer === null ? (
        <>
          <p className="dx-q" id={id}>
            {t("question")}
          </p>
          <div className="hc-btns">
            <button
              aria-describedby={id}
              className={ANSWER_BUTTON}
              onClick={() => send("yes")}
              type="button"
            >
              {t("yes")}
            </button>
            <button
              aria-describedby={id}
              className={ANSWER_BUTTON}
              onClick={() => send("no")}
              type="button"
            >
              {t("no")}
            </button>
          </div>
        </>
      ) : (
        <p id={id} role="status">
          {t("thanks")}
        </p>
      )}
      <div className="dx-links">
        <a href={editUrl} rel="noreferrer noopener" target="_blank">
          <Edit2 aria-hidden />
          {t("edit")}
        </a>
        <a href={reportUrl} rel="noreferrer noopener" target="_blank">
          <Flag aria-hidden />
          {t("report")}
        </a>
      </div>
    </section>
  );
}
