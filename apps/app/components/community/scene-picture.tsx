// A QR Sekai scene on a card's stage or its item page (no "use client":
// cards render it on the server). Its picture when it has one: the still
// the publisher's browser took at an angle, or a built-in scene's own. Without
// one (a server that keeps no pictures) the scene's palette stands in: an
// island tile in its colours on its backdrop. Either way its palette shows
// as a row of chips, like a theme's.

import { cn } from "@repo/design-system/lib/utils";
import type { CSSProperties } from "react";
import { BACKDROP_LOOKS } from "@/components/scene/backdrops";
import type { CommunitySceneCard } from "@/lib/community/types";
import stage from "./stage.module.css";

export function ScenePicture({
  scene,
  eager = false,
  large = false,
  className,
}: {
  scene: CommunitySceneCard;
  eager?: boolean;
  /** The item page's: the larger still, no chips */
  large?: boolean;
  className?: string;
}) {
  const [inner, outer] = BACKDROP_LOOKS[scene.backdrop].swatch;
  const src = large ? (scene.still ?? scene.picture) : scene.picture;
  return (
    <div
      className={cn("absolute inset-0 overflow-hidden", className)}
      data-scene-picture=""
      style={{
        background: `radial-gradient(circle at 50% 45%, ${inner}, ${outer})`,
      }}
    >
      {src ? (
        <img
          alt=""
          className="absolute inset-0 size-full object-cover"
          decoding="async"
          height={large ? 960 : 480}
          loading={eager || large ? "eager" : "lazy"}
          src={src}
          width={large ? 960 : 480}
        />
      ) : (
        <SceneTile swatch={scene.swatch} />
      )}
      {!large && (
        <ul
          aria-hidden
          className="absolute inset-e-2.5 bottom-2.5 z-[1] flex items-center gap-1 rounded-full bg-white/90 p-1 ring-1 ring-black/[0.06] backdrop-blur-sm"
          data-swatch-colors=""
        >
          {scene.swatch.map((color, index) => (
            <li
              className={cn(
                "size-3.5 rounded-full ring-1 ring-black/15 ring-inset",
                stage.chip,
              )}
              key={`${color}-${index}`}
              style={
                { backgroundColor: color, "--chip": index } as CSSProperties
              }
            />
          ))}
        </ul>
      )}
    </div>
  );
}

/** An island tile in the palette: the pale floor on top, the dark sides, an accent block. */
function SceneTile({ swatch }: { swatch: [string, string, string] }) {
  const [dark, floor, accent] = swatch;
  return (
    <svg
      aria-hidden
      className="absolute inset-[16%] m-auto size-auto max-h-[68%]"
      viewBox="0 0 200 150"
    >
      <polygon fill={floor} points="100,20 180,60 100,100 20,60" />
      <polygon fill={dark} points="20,60 100,100 100,128 20,88" />
      <polygon
        fill={dark}
        opacity="0.82"
        points="180,60 100,100 100,128 180,88"
      />
      <polygon fill={dark} points="100,44 132,60 100,76 68,60" />
      <polygon fill={accent} points="100,50 112,56 100,62 88,56" />
    </svg>
  );
}
