"use client";

import { CANONICAL_HOST } from "@repo/config";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import type { SceneId } from "./scenes";

/** A still picture of each scene (public/images/qr-scenes, 1200 × 1200), drawn for qrdx.dev. */
export const sceneExampleSrc = (scene: SceneId) =>
  `/images/qr-scenes/${scene}-example.webp`;

/**
 * The /sekai stage without WebGL: the visitor's own plain code (an SVG
 * of their link, from the engine) and a still picture of the scene, which
 * is an example drawn for qrdx.dev and says so. Side by side on the stage,
 * one above the other on phones. A generated scene (`scene` null) has no
 * still: the plain code and the scene's name.
 */
export function SceneFallback({
  accent,
  link,
  scene,
  sceneName,
}: {
  /** The frame's colour: the plain code is drawn inside a flat frame of it */
  accent: string;
  link: string;
  /** The built-in scene; null for a generated one */
  scene: SceneId | null;
  sceneName: string;
}) {
  const t = useTranslations("qrScenes.tool");
  const [code, setCode] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setCode(null);
    import("./qr-scenes-code")
      .then(({ getQRCodeDataUrl, plainCodeProps }) =>
        getQRCodeDataUrl(plainCodeProps(link), "svg", {
          width: 1024,
          height: 1024,
        }),
      )
      .then(
        (url) => {
          if (!cancelled) setCode(url);
        },
        (error: unknown) => {
          console.error("qr-scenes: the plain code wasn't drawn", error);
        },
      );
    return () => {
      cancelled = true;
    };
  }, [link]);

  return (
    <div className="qs-fallback" data-scene-fallback="">
      <div className="qs-fallback-pair">
        <figure>
          {code ? (
            <span className="qs-fallback-frame" style={{ borderColor: accent }}>
              <img
                alt={t("fallbackCode")}
                data-plain-code=""
                height={1024}
                src={code}
                width={1024}
              />
            </span>
          ) : (
            <div aria-hidden className="qs-fallback-blank" />
          )}
          <figcaption>{t("fallbackCode")}</figcaption>
        </figure>
        {scene ? (
          <figure>
            <img
              alt={sceneName}
              decoding="async"
              height={1200}
              src={sceneExampleSrc(scene)}
              width={1200}
            />
            <figcaption>
              {t("fallbackExample", { host: CANONICAL_HOST })}
            </figcaption>
          </figure>
        ) : null}
      </div>
      <p>
        {scene
          ? t("fallbackNote")
          : t("fallbackNoteGenerated", {
              name: sceneName,
              named: sceneName ? "yes" : "no",
            })}
      </p>
    </div>
  );
}
