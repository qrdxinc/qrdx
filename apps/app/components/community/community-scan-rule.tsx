"use client";

import { useSelectedLayoutSegments } from "next/navigation";
import { viewOf } from "./community-views";

// The licence line's last sentence, for the view on screen. Frames, themes
// and the other types must scan Great with the gate samples; a scene is held
// to QR Sekai's own bar instead (a generated copy is checked over every
// colour and light, a built-in scene's look is one of the live ones), so
// the QR Sekai tab says that, and the views that mix the types say both.

export function CommunityScanRule({ minScore }: { minScore: number }) {
  const view = viewOf(useSelectedLayoutSegments());
  if (view === "sekai") {
    return "A new scene must scan in its colours and light as well as QR Sekai's own scenes do.";
  }
  if (view === "home" || view === "all") {
    return `New items must scan Great (${minScore}+) to be published, and a new scene as well as QR Sekai's own scenes do.`;
  }
  return `New items must scan Great (${minScore}+) to be published.`;
}
