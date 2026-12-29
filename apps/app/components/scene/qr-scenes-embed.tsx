"use client";

import { CANONICAL_ORIGIN } from "@repo/config";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useLocalizeHref } from "@/lib/i18n/use-localize-href";
import {
  decodeCommunityQuery,
  decodeSceneHash,
  decodeSceneQuery,
  encodeSceneHash,
  encodeSceneQuery,
} from "@/lib/scene-link";
import { defaultChoice, type SceneChoice } from "./catalog";
import {
  communityChoice,
  communitySlugOf,
  keepCommunityScene,
  loadCommunityScene,
} from "./community/community-scenes";
import { useGeneratedScene } from "./generate/generated-scenes";
import {
  SceneView,
  type SceneViewHandle,
  type TurnPhase,
} from "./qr-scenes-view";
import type { FrameRect } from "./stage";

// The framed scene (app/[lang]/(stage)/sekai/embed): the stage filling the
// frame, a click or Space turns it, and a small link back to the editor. A
// generated scene that's gone (deleted) or can't be drawn here shows the
// plain code of the link instead: the frame still scans. So does a
// community scene (`c`) that's been taken out of the community.

/** The link's plain code, centred in the frame */
function EmbedPlainCode({ label, link }: { label: string; link: string }) {
  const [code, setCode] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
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
    <div className="qs-embed-code" data-plain-code-embed="">
      {code ? <img alt={label} height={1024} src={code} width={1024} /> : null}
    </div>
  );
}

export function SceneEmbed() {
  const t = useTranslations("qrScenes.tool");
  const s = useTranslations("qrScenes.share");
  const names = useTranslations("qrScenes.scenes");
  const localize = useLocalizeHref();
  const hintId = useId();
  const [choice, setChoice] = useState<SceneChoice>(defaultChoice());
  const [link, setLink] = useState<string>(CANONICAL_ORIGIN);
  const [ready, setReady] = useState(false);
  const [phase, setPhase] = useState<TurnPhase>("angle");
  const [frame, setFrame] = useState<FrameRect | null>(null);
  const [reduced, setReduced] = useState(false);
  // A community scene (`c`): loading, or gone (the plain code)
  const [community, setCommunity] = useState<"loading" | "gone" | null>(null);
  const view = useRef<SceneViewHandle | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const read = () => {
      const shared = decodeSceneHash(window.location.hash);
      if (shared.link) setLink(shared.link);
      const ref = decodeCommunityQuery(window.location.search);
      if (ref) {
        setCommunity("loading");
        loadCommunityScene(ref.slug).then((loaded) => {
          if (loaded.status !== "ready") {
            setCommunity("gone");
            return;
          }
          keepCommunityScene(loaded.entry);
          setChoice(communityChoice(loaded.entry, ref));
          setCommunity(null);
        });
      } else {
        setChoice(decodeSceneQuery(window.location.search));
      }
      setReady(true);
    };
    read();
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  // The whole frame, less a strip for the link back
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const update = () => {
      const box = stage.getBoundingClientRect();
      setFrame({ x: 8, y: 8, width: box.width - 16, height: box.height - 36 });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  // Space turns it when the frame has focus. The canvas turns itself on
  // Space and Enter when the focus is on it (and marks the event handled):
  // turning it here as well would turn it straight back
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== " " || event.repeat || event.defaultPrevented) return;
      event.preventDefault();
      view.current?.toggle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const generated = useGeneratedScene(choice.gen, choice.safety ?? 0);
  const plainOnly =
    community === "gone" ||
    (generated !== null &&
      generated.status !== "loading" &&
      generated.status !== "ready");
  const sceneName = choice.gen
    ? generated?.status === "ready"
      ? generated.scene.name
      : ""
    : names(`${choice.scene}.name`);
  const onUnavailable = useCallback(() => undefined, []);
  // Back to QR Sekai, in the embed's language
  const editor = `${CANONICAL_ORIGIN}${localize("/sekai")}${encodeSceneQuery(choice, communitySlugOf(choice.gen))}${encodeSceneHash({ link })}`;

  return (
    <div className="qs-embed" data-turn-phase={phase} ref={stageRef}>
      {ready && plainOnly ? (
        <EmbedPlainCode label={t("fallbackCode")} link={link} />
      ) : null}
      {ready && !plainOnly && community !== "loading" && (
        <SceneView
          choice={choice}
          faced={frame}
          frame={frame}
          handleRef={view}
          hintId={hintId}
          link={link}
          onPhase={setPhase}
          onUnavailable={onUnavailable}
          reduced={reduced}
          sceneName={sceneName}
        />
      )}
      <p className="sr-only" id={hintId}>
        {t("hint")}
      </p>
      <a className="qs-made" href={editor} rel="noopener" target="_blank">
        {s("madeWith")}
      </a>
    </div>
  );
}
