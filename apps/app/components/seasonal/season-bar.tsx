/** biome-ignore-all lint/security/noDangerouslySetInnerHtml: static pre-paint script, no user input */
"use client";

import { cn } from "@repo/design-system/lib/utils";
import { ArrowRight } from "iconsax-reactjs";
import {
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { useCspNonce } from "@/components/csp-nonce";
import { getClientSeason, ringInYear, type Season } from "@/lib/seasonal";
import { MIDNIGHT_EVENT } from "./events";
import { HalloweenPresetLink as PresetLink } from "./halloween-preset-link";
import { SEASON_BAR_PRE_PAINT_SCRIPT } from "./pre-paint-script";
import styles from "./seasonal.module.css";
import { Sprite, type SpriteName, spriteGrid } from "./sprite";

const noopSubscribe = () => () => {};

/** Seasons with an announcement bar (winter has none). */
export type BarSeason = "halloween" | "christmas" | "new-year";
export const isBarSeason = (season: Season | null): season is BarSeason =>
  season === "halloween" || season === "christmas" || season === "new-year";

function Cta({
  preset,
  short,
  long,
}: {
  preset: string;
  short: string;
  long: string;
}) {
  return (
    <PresetLink preset={preset} className={styles.barLink}>
      <span className="sm:hidden">{short}</span>
      <span className="hidden sm:inline">{long}</span>
      <ArrowRight size={14} aria-hidden className="rtl:-scale-x-100" />
    </PresetLink>
  );
}

/** The season's art at 1× and its name, as the row's eyebrow. */
function Eyebrow({ art, name }: { art: SpriteName; name: string }) {
  return (
    <>
      <Sprite name={art} width={spriteGrid(art).columns} className="shrink-0" />
      <span className={cn(styles.barEye, "hidden sm:inline")}>{name}</span>
    </>
  );
}

/** Live countdown to midnight on 1 January, in the visitor's local time. */
function Countdown({ year }: { year: number }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const target = new Date(year, 0, 1).getTime();
    let previous = Date.now();
    setNow(previous);
    const timer = window.setInterval(() => {
      const current = Date.now();
      // Only when midnight passes while the page is open.
      if (previous < target && current >= target) {
        window.dispatchEvent(new Event(MIDNIGHT_EVENT));
      }
      previous = current;
      setNow(current);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [year]);
  if (now === null) return null;
  const left = Math.max(0, new Date(year, 0, 1).getTime() - now);
  if (left === 0) return null;
  const total = Math.floor(left / 1000);
  const days = Math.floor(total / 86_400);
  const pad = (value: number) => String(value).padStart(2, "0");
  const clock = `${pad(Math.floor((total % 86_400) / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
  return (
    <span className="hidden text-[color:var(--hc-mute,var(--muted-foreground))] tabular-nums sm:inline">
      {days > 0 ? `${days}d ${clock}` : clock}
    </span>
  );
}

function NewYearMessage() {
  const year = ringInYear();
  const [arrived, setArrived] = useState(false);
  useEffect(() => {
    const check = () =>
      setArrived(Date.now() >= new Date(year, 0, 1).getTime());
    check();
    window.addEventListener(MIDNIGHT_EVENT, check);
    return () => window.removeEventListener(MIDNIGHT_EVENT, check);
  }, [year]);
  return (
    <>
      <Eyebrow art="star" name="New Year" />
      <span className="truncate">
        <span className="sm:hidden">
          {arrived ? `Happy ${year}` : `Ring in ${year}`}
        </span>
        <span className="hidden sm:inline">
          {arrived
            ? `Happy New Year ${year}`
            : `Ring in ${year} with New Year QR styles`}
        </span>
      </span>
      {!arrived && <Countdown year={year} />}
      <Cta preset="newYearChampagne" short="Try one" long="Try one" />
    </>
  );
}

const MESSAGES: Record<BarSeason, () => ReactNode> = {
  halloween: () => (
    <>
      <Eyebrow art="pumpkin" name="Halloween" />
      <span className="truncate">
        <span className="sm:hidden">Halloween QR styles</span>
        <span className="hidden sm:inline">Halloween QR styles are here</span>
      </span>
      <Cta
        preset="halloweenPumpkin"
        short="Try one"
        long="Make a spooky QR code"
      />
    </>
  ),
  christmas: () => (
    <>
      <Eyebrow art="treeMini" name="Christmas" />
      <span className="truncate">
        <span className="sm:hidden">Christmas QR styles</span>
        <span className="hidden sm:inline">Christmas QR styles are here</span>
      </span>
      <Cta
        preset="christmasCandyCane"
        short="Try one"
        long="Make a festive QR code"
      />
    </>
  ),
  "new-year": () => <NewYearMessage />,
};

// The settled snow's pixels, one 48 px tile (x, y, width) on a 3 px row.
const LEDGE = [
  [0, 2, 48],
  [2, 1, 9],
  [4, 0, 4],
  [17, 1, 5],
  [27, 1, 12],
  [30, 0, 3],
  [35, 0, 2],
  [44, 1, 3],
] as const;

/** A thin cap of settled snow along the bar's bottom edge, in the snow's pixels. */
function SnowLedge() {
  const id = useId();
  return (
    <svg
      aria-hidden
      shapeRendering="crispEdges"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] w-full text-[rgb(21_93_252/0.24)] dark:text-white/40"
    >
      <defs>
        <pattern id={id} width="48" height="3" patternUnits="userSpaceOnUse">
          {LEDGE.map(([x, y, w]) => (
            <rect
              key={`${x}-${y}`}
              x={x}
              y={y}
              width={w}
              height="1"
              fill="currentColor"
            />
          ))}
        </pattern>
      </defs>
      <rect width="100%" height="3" fill={`url(#${id})`} />
    </svg>
  );
}

/**
 * Slim, seasonal announcement for the marketing layout (Halloween, Christmas,
 * New Year): a row of the clean kit above the header with the season's pixel
 * art, its name as a mono eyebrow, one line and a link to its styles.
 */
export function SeasonBar({
  serverSeason,
}: {
  serverSeason: BarSeason | null;
}) {
  const nonce = useCspNonce();
  const [season, setSeason] = useState<BarSeason | null>(serverSeason);
  // True only while hydrating server HTML, so the script is never created client-side.
  const hydrating = useSyncExternalStore(
    noopSubscribe,
    () => false,
    () => true,
  );
  // Layout effect: decide before paint on client navigations and previews.
  useLayoutEffect(() => {
    const next = getClientSeason();
    setSeason(isBarSeason(next) ? next : null);
  }, []);

  return (
    <>
      {hydrating && serverSeason && (
        <script
          dangerouslySetInnerHTML={{ __html: SEASON_BAR_PRE_PAINT_SCRIPT }}
          nonce={nonce}
          suppressHydrationWarning
        />
      )}
      {season && (
        <aside
          aria-label="Seasonal QR styles"
          className={cn(styles.bar, "[html[data-season-bar=off]_&]:hidden")}
        >
          <div className={styles.barIn}>{MESSAGES[season]()}</div>
          {season === "christmas" && <SnowLedge />}
        </aside>
      )}
    </>
  );
}
