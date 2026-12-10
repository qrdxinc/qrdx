"use client";

import { type Anchor, HangingCharacter } from "./rope";
import styles from "./seasonal.module.css";
import { spriteRatio } from "./sprite";

export type { Anchor };

/** Halloween spider on its silk: drops when the cursor comes near, spins up on click. */
export function SpiderRope({
  stage,
  anchor,
  rest,
  width = 22,
}: {
  stage: HTMLElement;
  anchor: Anchor;
  rest: number;
  width?: number;
}) {
  return (
    <HangingCharacter
      stage={stage}
      anchor={anchor}
      rest={rest}
      sprite="spider"
      label="Spider"
      cue="spider"
      width={width}
      ratio={spriteRatio("spider")}
      className={styles.wiggle}
    />
  );
}
