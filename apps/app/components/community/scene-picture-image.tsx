"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";

// A scene's still on its card. A picture that doesn't load (an item removed
// while a cached list still shows it, or a store that lost the file) gives
// way to the palette's tile instead of a broken image.

export function ScenePictureImage({
  eager,
  fallback,
  large,
  src,
}: {
  eager: boolean;
  /** What shows when the picture fails: the palette's tile */
  fallback: ReactNode;
  large: boolean;
  src: string;
}) {
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  // It may have failed before this page could listen for it
  useEffect(() => {
    const image = ref.current;
    if (image?.complete && image.naturalWidth === 0) setFailed(true);
  }, []);
  if (failed) return fallback;
  return (
    <img
      alt=""
      className="absolute inset-0 size-full object-cover"
      decoding="async"
      height={large ? 960 : 480}
      loading={eager || large ? "eager" : "lazy"}
      onError={() => setFailed(true)}
      ref={ref}
      src={src}
      width={large ? 960 : 480}
    />
  );
}
