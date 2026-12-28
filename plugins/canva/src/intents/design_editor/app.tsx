import { useFeatureSupport } from "@canva/app-hooks";
import {
  Button,
  FormField,
  Link,
  Rows,
  SegmentedControl,
  Swatch,
  Text,
  TextInput,
} from "@canva/app-ui-kit";
import { openColorSelector } from "@canva/asset";
import { addElementAtCursor, addElementAtPoint } from "@canva/design";
import { requestOpenExternalUrl } from "@canva/platform";
import type { ErrorLevel } from "qrdx";
import {
  BODY_PATTERN,
  CORNER_EYE_DOT_PATTERNS,
  CORNER_EYE_PATTERNS,
  getQRAsCanvas,
  getQRData,
  QRCode,
} from "qrdx";
import type { ReactNode } from "react";
import { Component, useId, useMemo, useRef, useState } from "react";
import { FormattedMessage, useIntl } from "react-intl";
// biome-ignore lint/correctness/noUndeclaredDependencies: "styles/" is a tsconfig/webpack path alias
import * as styles from "styles/components.css";
import { fitsInQRCode, type LogoStatus, useLogoStatus } from "../../checks";
import { playgroundLink } from "../../playground-link";
import {
  type OfferedBodyPattern,
  type OfferedEyeDotPattern,
  type OfferedEyePattern,
  PATTERN_NAMES,
  type PatternId,
} from "./pattern-names";

// The brand name, URLs, hex colors and the L/M/Q/H levels stay as they are
// in every language; everything else the user reads is a react-intl message
// (Canva translates them from dist/messages_en.json).
const BRAND = "QRdx";
const QRDX_LOGO = "https://qrdx.dev/logo.png";
const URL_EXAMPLE = "https://example.com";
const LOGO_URL_EXAMPLE = "https://example.com/logo.png";
/** How far the arrow button scrolls a row of pattern choices, in pixels. */
const PICKER_SCROLL_STEP = 160;
/**
 * The arrow button's text, pointing to the end of a row of patterns. In
 * right-to-left languages the browser draws it as "‹" (Unicode bidi
 * mirroring), so it points the right way without a flip. A symbol, not words:
 * screen readers get the button's label instead.
 */
const MORE_ARROW = "›";

/** Whether `element` lays out right to left, from its computed style. */
const isRtl = (element: Element) =>
  getComputedStyle(element).direction === "rtl";

const ERROR_LEVELS: ErrorLevel[] = ["L", "M", "Q", "H"];
const PREVIEW_VALUE = "https://qrdx.dev";

/** Logo states that keep the code out of the design until they change. */
const LOGO_BLOCKS_ADD: ReadonlySet<LogoStatus> = new Set([
  "invalid",
  "checking",
  "unusable",
]);

interface PatternPickerProps<T extends PatternId> {
  /** Plain text: it names both the field and its group of choices. */
  label: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  /** A picture of the pattern; screen readers get its name instead. */
  renderCard: (option: T) => ReactNode;
}

/**
 * A labelled row of pattern choices. Each choice is a radio button (hidden,
 * drawn as its card), so screen readers announce the pattern's name and
 * whether it's chosen, and the arrow keys move between choices.
 */
function PatternPicker<T extends PatternId>({
  label,
  options,
  value,
  onChange,
  renderCard,
}: PatternPickerProps<T>) {
  const intl = useIntl();
  const groupName = useId();
  const scrollRef = useRef<HTMLDivElement>(null);

  // Scrolls toward the end of the row: right in left-to-right languages,
  // left in right-to-left ones.
  const scrollForward = () => {
    const row = scrollRef.current;
    if (!row) return;
    row.scrollBy({
      left: isRtl(row) ? -PICKER_SCROLL_STEP : PICKER_SCROLL_STEP,
      behavior: "smooth",
    });
  };

  return (
    <FormField
      control={({ id, ariaLabelledBy }) => (
        <div className={styles.pickerRow}>
          <div
            aria-labelledby={ariaLabelledBy}
            className={styles.pickerScroll}
            id={id}
            ref={scrollRef}
            role="radiogroup"
          >
            {options.map((option) => (
              <label
                className={`${styles.pickerCard} ${option === value ? styles.pickerCardSelected : ""}`}
                key={option}
              >
                <input
                  aria-label={intl.formatMessage(PATTERN_NAMES[option])}
                  checked={option === value}
                  className={styles.pickerInput}
                  name={groupName}
                  onChange={() => onChange(option)}
                  // Browsers scroll a focused element into view only when
                  // it's entirely hidden: bring a partly hidden card fully
                  // into view, with its focus ring (the input's scroll-margin).
                  onFocus={(e) =>
                    e.currentTarget.scrollIntoView({
                      block: "nearest",
                      inline: "nearest",
                    })
                  }
                  type="radio"
                  value={option}
                />
                {renderCard(option)}
              </label>
            ))}
          </div>
          <button
            aria-label={intl.formatMessage({
              defaultMessage: "Show more patterns",
              description:
                "Screen reader label for the arrow button at the end of a row of QR code pattern choices. Clicking it scrolls the row to show more patterns.",
            })}
            className={styles.pickerScrollBtn}
            onClick={scrollForward}
            type="button"
          >
            {MORE_ARROW}
          </button>
        </div>
      )}
      label={label}
    />
  );
}

/**
 * Shows `fallback` instead of its children when drawing them throws, so a
 * code the engine can't draw never takes the rest of the app down with it.
 * Give it a `key` that changes with the input to try again.
 */
class PreviewBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error(error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export const App = () => {
  const intl = useIntl();
  const isSupported = useFeatureSupport();
  const addElement = [addElementAtPoint, addElementAtCursor].find((fn) =>
    isSupported(fn)
  );

  const [url, setUrl] = useState("https://qrdx.dev");
  const [fgColor, setFgColor] = useState("#000000");
  const [bgColor, setBgColor] = useState("#ffffff");
  const [eyeColor, setEyeColor] = useState("#000000");
  const [dotColor, setDotColor] = useState("#000000");
  const [bodyPattern, setBodyPattern] = useState<OfferedBodyPattern>("circle");
  const [cornerEyePattern, setCornerEyePattern] =
    useState<OfferedEyePattern>("gear");
  const [cornerEyeDotPattern, setCornerEyeDotPattern] =
    useState<OfferedEyeDotPattern>("circle");
  const [errorLevel, setErrorLevel] = useState<ErrorLevel>("Q");
  const [showLogo, setShowLogo] = useState(false);
  const [logoUrl, setLogoUrl] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [addFailed, setAddFailed] = useState(false);

  // A QR code holds a limited amount of text, less at higher error
  // correction levels: past it the engine can't draw the code at all.
  const fits = useMemo(
    () => url === "" || fitsInQRCode(url, errorLevel),
    [url, errorLevel]
  );
  const fitsAtLowestLevel = useMemo(
    () => fits || fitsInQRCode(url, "L"),
    [fits, url]
  );

  // The logo address is checked as the user types (that it's a web address
  // and that the image loads into the export); until it passes, the preview
  // shows our logo and the code can't be added.
  const logoAddress = showLogo ? logoUrl.trim() : "";
  const logoStatus = useLogoStatus(logoAddress);
  const logo = logoStatus === "ok" ? logoAddress : QRDX_LOGO;

  const canAdd =
    addElement !== undefined &&
    url.trim() !== "" &&
    fits &&
    !LOGO_BLOCKS_ADD.has(logoStatus);

  let urlError: string | undefined;
  if (!fits) {
    urlError = fitsAtLowestLevel
      ? intl.formatMessage(
          {
            defaultMessage:
              "This is too long for a QR code at error correction {level}. Shorten it or choose a lower level.",
            description:
              "Error under the URL or text field when the text doesn't fit in a QR code at the chosen error correction level but would fit at a lower one. {level} is one of the letters L, M, Q or H (not translated).",
          },
          { level: errorLevel }
        )
      : intl.formatMessage({
          defaultMessage: "This is too long for a QR code. Shorten it.",
          description:
            "Error under the URL or text field when the text is longer than any QR code can hold, at every error correction level.",
        });
  }

  let logoError: string | undefined;
  if (logoStatus === "invalid") {
    logoError = intl.formatMessage(
      {
        defaultMessage:
          "Enter a URL that starts with https://, like {example}.",
        description:
          "Error under the Logo URL field when what the user typed isn't a URL starting with https:// (the only kind Canva can load). {example} is a sample image URL (not translated). Use the same word for 'URL' as in the field's label.",
      },
      { example: LOGO_URL_EXAMPLE }
    );
  } else if (logoStatus === "unusable") {
    logoError = intl.formatMessage(
      {
        defaultMessage:
          "Couldn't use the image at this URL. Check the URL, or leave the field empty to use the {brand} logo.",
        description:
          "Error under the Logo URL field when the image at the URL doesn't load, or its website doesn't allow other sites to use it. Use the same word for 'URL' as in the field's label. {brand} is the product name QRdx, which is not translated.",
      },
      { brand: BRAND }
    );
  }

  const addToDesign = async () => {
    if (!(canAdd && addElement)) return;
    setIsLoading(true);
    setAddFailed(false);

    try {
      const qrData = getQRData({
        value: url,
        size: 1024,
        fgColor,
        bgColor,
        eyeColor,
        dotColor,
        bodyPattern,
        cornerEyePattern,
        cornerEyeDotPattern,
        level: errorLevel,
        hideLogo: !showLogo,
        logo,
      });

      const dataUrl = (await getQRAsCanvas(qrData, "image/png")) as string;

      await addElement({
        type: "image",
        dataUrl,
        altText: {
          text: intl.formatMessage(
            {
              defaultMessage: "QR code generated by {brand}",
              description:
                "Alt text, read by screen readers, for the QR code image this app adds to the user's design. {brand} is the product name QRdx, which is not translated.",
            },
            { brand: BRAND }
          ),
          decorative: false,
        },
      });
    } catch (err) {
      // The error's own text isn't translated, so the user sees our message
      // and the details go to the console.
      console.error(err);
      setAddFailed(true);
    } finally {
      setIsLoading(false);
    }
  };

  const previewMessage = (message: ReactNode) => (
    <Text alignment="center" size="small" tone="tertiary">
      {message}
    </Text>
  );

  return (
    <div className={styles.scrollContainer}>
      <Rows spacing="2u">
        <FormField
          control={(props) => (
            <TextInput
              {...props}
              onChange={setUrl}
              placeholder={URL_EXAMPLE}
              value={url}
            />
          )}
          error={urlError}
          label={
            <FormattedMessage
              defaultMessage="URL or text"
              description="Label for the text field at the top of the app where the user types the web address or text that the QR code will contain."
            />
          }
        />

        {/* Live preview */}
        <div className={styles.previewContainer}>
          {url && fits ? (
            <PreviewBoundary
              fallback={previewMessage(
                <FormattedMessage
                  defaultMessage="Couldn't show a preview of this QR code."
                  description="Shown in the preview box when drawing the QR code preview fails."
                />
              )}
              key={`${errorLevel}:${url}`}
            >
              <QRCode
                aria-label={intl.formatMessage({
                  defaultMessage: "QR code preview",
                  description:
                    "Screen reader name for the live preview of the QR code the user is designing, shown under the URL or text field.",
                })}
                bgColor={bgColor}
                bodyPattern={bodyPattern}
                cornerEyeDotPattern={cornerEyeDotPattern}
                cornerEyePattern={cornerEyePattern}
                dotColor={dotColor}
                eyeColor={eyeColor}
                fgColor={fgColor}
                hideLogo={!showLogo}
                level={errorLevel}
                logo={logo}
                role="img"
                size={220}
                value={url}
              />
            </PreviewBoundary>
          ) : (
            previewMessage(
              url ? (
                <FormattedMessage
                  defaultMessage="Shorten the text to see a preview"
                  description="Shown in the preview box when the text in the URL or text field is too long for a QR code."
                />
              ) : (
                <FormattedMessage
                  defaultMessage="Enter a URL to preview your QR code"
                  description="Shown in the empty preview box when the URL or text field is empty. Asks the user to type an address so the QR code preview appears."
                />
              )
            )
          )}
        </div>

        <PatternPicker
          label={intl.formatMessage({
            defaultMessage: "Dot pattern",
            description:
              "Label above a row of choices for the shape of the small dots that make up the body of the QR code.",
          })}
          onChange={setBodyPattern}
          options={BODY_PATTERN}
          renderCard={(p) => (
            <QRCode
              aria-hidden
              bodyPattern={p}
              hideLogo
              level="Q"
              size={64}
              value={PREVIEW_VALUE}
            />
          )}
          value={bodyPattern}
        />

        <PatternPicker
          label={intl.formatMessage({
            defaultMessage: "Eye pattern",
            description:
              "Label above a row of choices for the shape of the three large square markers (the eyes) in the corners of the QR code.",
          })}
          onChange={setCornerEyePattern}
          options={CORNER_EYE_PATTERNS}
          renderCard={(p) => (
            <QRCode
              aria-hidden
              cornerEyePattern={p}
              hideLogo
              level="Q"
              size={64}
              value={PREVIEW_VALUE}
            />
          )}
          value={cornerEyePattern}
        />

        <PatternPicker
          label={intl.formatMessage({
            defaultMessage: "Eye dot pattern",
            description:
              "Label above a row of choices for the shape of the solid center inside each of the three corner markers (the eyes) of the QR code.",
          })}
          onChange={setCornerEyeDotPattern}
          options={CORNER_EYE_DOT_PATTERNS}
          renderCard={(p) => (
            <QRCode
              aria-hidden
              cornerEyeDotPattern={p}
              hideLogo
              level="Q"
              size={64}
              value={PREVIEW_VALUE}
            />
          )}
          value={cornerEyeDotPattern}
        />

        {/* Colors — Brand Kit aware via openColorSelector */}
        <FormField
          control={(_props) => (
            <div className={styles.colorRow}>
              <Swatch
                fill={[fgColor]}
                onClick={async (e) => {
                  const anchor = (
                    e.currentTarget as HTMLElement
                  ).getBoundingClientRect();
                  await openColorSelector(anchor, {
                    scopes: ["solid"],
                    selectedColor: { type: "solid", hexString: fgColor },
                    onColorSelect: (ev) => {
                      if (ev.selection.type === "solid") {
                        setFgColor(ev.selection.hexString);
                      }
                    },
                  });
                }}
              />
              <Text size="small">{fgColor.toUpperCase()}</Text>
            </div>
          )}
          label={
            <FormattedMessage
              defaultMessage="Foreground"
              description="Label for the color swatch that sets the color of the QR code's dots. Next to it is the color's hex value."
            />
          }
        />

        <FormField
          control={(_props) => (
            <div className={styles.colorRow}>
              <Swatch
                fill={[bgColor]}
                onClick={async (e) => {
                  const anchor = (
                    e.currentTarget as HTMLElement
                  ).getBoundingClientRect();
                  await openColorSelector(anchor, {
                    scopes: ["solid"],
                    selectedColor: { type: "solid", hexString: bgColor },
                    onColorSelect: (ev) => {
                      if (ev.selection.type === "solid") {
                        setBgColor(ev.selection.hexString);
                      }
                    },
                  });
                }}
              />
              <Text size="small">{bgColor.toUpperCase()}</Text>
            </div>
          )}
          label={
            <FormattedMessage
              defaultMessage="Background"
              description="Label for the color swatch that sets the background color behind the QR code. Next to it is the color's hex value."
            />
          }
        />

        <FormField
          control={(_props) => (
            <div className={styles.colorRow}>
              <Swatch
                fill={[eyeColor]}
                onClick={async (e) => {
                  const anchor = (
                    e.currentTarget as HTMLElement
                  ).getBoundingClientRect();
                  await openColorSelector(anchor, {
                    scopes: ["solid"],
                    selectedColor: { type: "solid", hexString: eyeColor },
                    onColorSelect: (ev) => {
                      if (ev.selection.type === "solid") {
                        setEyeColor(ev.selection.hexString);
                      }
                    },
                  });
                }}
              />
              <Text size="small">{eyeColor.toUpperCase()}</Text>
            </div>
          )}
          label={
            <FormattedMessage
              defaultMessage="Eye color"
              description="Label for the color swatch that sets the color of the three large square markers (the eyes) in the corners of the QR code."
            />
          }
        />

        <FormField
          control={(_props) => (
            <div className={styles.colorRow}>
              <Swatch
                fill={[dotColor]}
                onClick={async (e) => {
                  const anchor = (
                    e.currentTarget as HTMLElement
                  ).getBoundingClientRect();
                  await openColorSelector(anchor, {
                    scopes: ["solid"],
                    selectedColor: { type: "solid", hexString: dotColor },
                    onColorSelect: (ev) => {
                      if (ev.selection.type === "solid") {
                        setDotColor(ev.selection.hexString);
                      }
                    },
                  });
                }}
              />
              <Text size="small">{dotColor.toUpperCase()}</Text>
            </div>
          )}
          label={
            <FormattedMessage
              defaultMessage="Eye dot color"
              description="Label for the color swatch that sets the color of the solid dot inside each of the three corner markers (the eyes) of the QR code."
            />
          }
        />

        {/* Error correction */}
        <FormField
          control={(props) => (
            <SegmentedControl
              {...props}
              onChange={(v) => setErrorLevel(v as ErrorLevel)}
              options={ERROR_LEVELS.map((l) => ({ label: l, value: l }))}
              value={errorLevel}
            />
          )}
          label={
            <FormattedMessage
              defaultMessage="Error correction"
              description="Label for the choice of QR code error correction level, shown as the letters L, M, Q and H (not translated). A higher level lets the code still scan when part of it is covered or damaged."
            />
          }
        />

        {/* Logo */}
        <FormField
          control={(props) => (
            <SegmentedControl
              {...props}
              onChange={(v) => setShowLogo(v === "on")}
              options={[
                {
                  label: (
                    <FormattedMessage
                      defaultMessage="Off"
                      description="Option in the Logo setting that leaves the middle of the QR code without a logo. The opposite of On."
                    />
                  ),
                  value: "off",
                },
                {
                  label: (
                    <FormattedMessage
                      defaultMessage="On"
                      description="Option in the Logo setting that puts a logo image in the middle of the QR code. The opposite of Off."
                    />
                  ),
                  value: "on",
                },
              ]}
              value={showLogo ? "on" : "off"}
            />
          )}
          label={
            <FormattedMessage
              defaultMessage="Logo"
              description="Label (a noun) for the setting that turns a logo image in the middle of the QR code on or off."
            />
          }
        />

        {showLogo && (
          <FormField
            control={(props) => (
              <TextInput
                {...props}
                onChange={setLogoUrl}
                placeholder={LOGO_URL_EXAMPLE}
                value={logoUrl}
              />
            )}
            description={
              logoStatus === "checking"
                ? intl.formatMessage({
                    defaultMessage: "Checking the image…",
                    description:
                      "Help text under the Logo URL field while the app loads the image at the URL the user typed, to check that it can be used.",
                  })
                : intl.formatMessage(
                    {
                      defaultMessage: "Leave empty to use the {brand} logo.",
                      description:
                        "Help text under the Logo URL field. If the user doesn't enter a URL, the app's own logo goes in the middle of the QR code. {brand} is the product name QRdx, which is not translated.",
                    },
                    { brand: BRAND }
                  )
            }
            error={logoError}
            label={
              <FormattedMessage
                defaultMessage="Logo URL"
                description="Label for the text field where the user enters the URL of an image to use as the logo in the middle of the QR code."
              />
            }
          />
        )}

        {addFailed && (
          <Text size="small" tone="critical">
            <FormattedMessage
              defaultMessage="Couldn't add the QR code to your design. Please try again."
              description="Error shown above the Add to design button when adding the QR code image to the user's Canva design fails."
            />
          </Text>
        )}

        <Button
          disabled={!canAdd || isLoading}
          onClick={addToDesign}
          stretch
          variant="primary"
        >
          {isLoading
            ? intl.formatMessage({
                defaultMessage: "Adding to design…",
                description:
                  "Text of the main button while the QR code image is being added to the user's Canva design.",
              })
            : intl.formatMessage({
                defaultMessage: "Add to design",
                description:
                  "Text of the main button (a verb phrase) that adds the QR code as an image to the user's Canva design.",
              })}
        </Button>

        <Text alignment="center" size="small" tone="tertiary">
          <Link
            href={playgroundLink(url)}
            // Canva opens outside links itself, after asking the user.
            requestOpenExternalUrl={() =>
              requestOpenExternalUrl({ url: playgroundLink(url) })
            }
          >
            <FormattedMessage
              defaultMessage="More options in the {brand} playground"
              description="Link at the bottom of the app that opens the full QR code editor (the playground) on the QRdx website, after Canva asks the user to confirm. {brand} is the product name QRdx, which is not translated."
              values={{ brand: BRAND }}
            />
          </Link>
        </Text>
      </Rows>
    </div>
  );
};
