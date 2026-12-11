import { useId } from "react";

/** The colours of one theme, as the app paints it (styles/clean-app.css). */
export type SketchPalette = {
  page: string;
  side: string;
  line: string;
  selected: string;
  ink: string;
  text: string;
  muted: string;
  dim: string;
  blue: string;
};

export const LIGHT_SKETCH: SketchPalette = {
  page: "#ffffff",
  side: "#fafafa",
  line: "#e2e2e4",
  selected: "#f0f0f2",
  ink: "#0b0b0c",
  text: "#3a3a40",
  muted: "#a1a1aa",
  dim: "#d4d4d8",
  blue: "#155dfc",
};

export const DARK_SKETCH: SketchPalette = {
  page: "#0a0a0b",
  side: "#0f0f11",
  line: "#222226",
  selected: "#1b1b1e",
  ink: "#f4f4f5",
  text: "#d4d4d8",
  muted: "#52525b",
  dim: "#3f3f46",
  blue: "#155dfc",
};

/** The panel's ruled rows: label, help, and a control at the right. */
const ROWS = [47, 61, 75];

/** The app in one theme: side column, top bar, page head, a panel of rows. */
function Sketch({ p }: { p: SketchPalette }) {
  return (
    <g>
      <rect fill={p.page} height="99" width="176" />
      {/* side column with the brand row and the links, one selected */}
      <rect fill={p.side} height="99" width="44" />
      <rect fill={p.blue} height="5" width="5" x="5" y="4" />
      <rect fill={p.ink} height="5" width="5" x="14" y="4" />
      <rect fill={p.muted} height="2" width="14" x="22" y="5.5" />
      {[20, 28, 36, 44, 52].map((y, index) => (
        <g key={y}>
          {index === 1 && (
            <rect fill={p.selected} height="7" width="44" x="0" y={y - 2.5} />
          )}
          <rect
            fill={index === 1 ? p.ink : p.dim}
            height="3"
            width="3"
            x="5"
            y={y - 0.5}
          />
          <rect
            fill={index === 1 ? p.ink : p.muted}
            height="2"
            width={[18, 22, 14, 20, 16][index]}
            x="11"
            y={y}
          />
        </g>
      ))}
      {/* hairlines: the side column's edge, the brand row and the top bar */}
      <rect fill={p.line} height="99" width="0.6" x="44" />
      <rect fill={p.line} height="0.6" width="176" y="12.5" />
      {/* the top bar: search, the outlined New code, the avatar */}
      <rect
        fill="none"
        height="6"
        stroke={p.line}
        strokeWidth="0.6"
        width="40"
        x="100"
        y="3.5"
      />
      <rect
        fill="none"
        height="6"
        stroke={p.dim}
        strokeWidth="0.6"
        width="18"
        x="143"
        y="3.5"
      />
      <rect fill={p.ink} height="6" width="6" x="164" y="3.5" />
      {/* the page head and its one blue action */}
      <rect fill={p.ink} height="4" width="44" x="52" y="20" />
      <rect fill={p.muted} height="2" width="66" x="52" y="27" />
      <rect fill={p.blue} height="6" width="18" x="150" y="21" />
      {/* a panel of ruled rows */}
      <rect
        fill="none"
        height="57"
        stroke={p.line}
        strokeWidth="0.6"
        width="116"
        x="52"
        y="34"
      />
      <rect fill={p.text} height="2.5" width="24" x="57" y="38.5" />
      {ROWS.map((y, index) => (
        <g key={y}>
          <rect fill={p.line} height="0.6" width="116" x="52" y={y - 2.5} />
          <rect
            fill={p.text}
            height="2"
            width={[30, 22, 34][index]}
            x="57"
            y={y + 2}
          />
          <rect
            fill={p.muted}
            height="1.5"
            width={[46, 40, 50][index]}
            x="57"
            y={y + 6}
          />
          {index === 1 ? (
            <g>
              <rect fill={p.blue} height="5" width="9" x="154" y={y + 2.5} />
              <rect fill={p.page} height="3" width="3" x="159" y={y + 3.5} />
            </g>
          ) : (
            <rect
              fill="none"
              height="5"
              stroke={p.dim}
              strokeWidth="0.6"
              width="14"
              x="149"
              y={y + 2.5}
            />
          )}
        </g>
      ))}
    </g>
  );
}

/**
 * A theme's preview on Preferences: a drawing of the app in that theme, or
 * (`split`) the light one with the dark one across its lower right, for
 * "System".
 */
export function AppSketch({
  label,
  palette,
  split,
}: {
  label: string;
  palette: SketchPalette;
  /** Draw this palette over the lower right of the light one */
  split?: boolean;
}) {
  const clip = useId();
  return (
    <svg
      aria-label={label}
      className="block size-full"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      viewBox="0 0 176 99"
      xmlns="http://www.w3.org/2000/svg"
    >
      {split ? (
        <>
          <Sketch p={LIGHT_SKETCH} />
          <clipPath id={clip}>
            <polygon points="176,0 176,99 0,99" />
          </clipPath>
          <g clipPath={`url(#${clip})`}>
            <Sketch p={palette} />
          </g>
        </>
      ) : (
        <Sketch p={palette} />
      )}
    </svg>
  );
}
