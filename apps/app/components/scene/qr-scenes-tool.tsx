"use client";

import { authClient } from "@repo/auth/client";
import { CANONICAL_HOST, CANONICAL_ORIGIN } from "@repo/config";
import { toast } from "@repo/design-system";
import { QrdxLogo } from "@repo/design-system/components/brand/qrdx-logo";
import { Button } from "@repo/design-system/components/ui/button";
import { Input } from "@repo/design-system/components/ui/input";
import { ScrollArea } from "@repo/design-system/components/ui/scroll-area";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@repo/design-system/components/ui/tabs";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@repo/design-system/components/ui/toggle-group";
import { cleanFonts } from "@repo/design-system/lib/clean-fonts";
import { cn } from "@repo/design-system/lib/utils";
import {
  ArrowLeft,
  Back,
  Brush2,
  Gallery,
  Import,
  Link21,
  Moon,
  RotateLeft,
  ScanBarcode,
  Share,
  Shuffle,
  Sun1,
  Sun as SunIcon,
} from "iconsax-reactjs";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { toggleTileClass } from "@/components/editor/control-sections/toggle-tile";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import type { CommunitySceneEntry } from "@/lib/community/scene-items";
import { useLocalizeHref } from "@/lib/i18n/use-localize-href";
import { playgroundHref } from "@/lib/playground-links";
import {
  decodeCommunityQuery,
  decodeSceneHash,
  decodeSceneOrigin,
  decodeSceneQuery,
  decodeSceneTab,
  encodeSceneHash,
  encodeSceneQuery,
  parseSceneLink,
  SCENE_LINK_MAX,
  type SceneLinkError,
} from "@/lib/scene-link";
import { soundEvent } from "@/lib/sound/emit";
import { useAuthStore } from "@/store/auth-store";
import { BACKDROP_LOOKS } from "./backdrops";
import {
  BACKDROP_IDS,
  type BackdropId,
  COMBINATION_COUNT,
  defaultChoice,
  generatedChoice,
  HERO_CHOICES,
  type HeroId,
  hasOwnWeather,
  isIslandHero,
  isPlainHero,
  LIGHT_BACKDROPS,
  LIGHT_IDS,
  type LightId,
  RELEASED_SCENES,
  type SceneChoice,
  SKY_IDS,
  type SkyId,
  shuffleChoice,
  toSafetyLevel,
} from "./catalog";
import {
  communityChoice,
  communitySlugOf,
  countCommunityUse,
  keepCommunityScene,
  loadCommunityScene,
} from "./community/community-scenes";
import { CommunityShelf } from "./community/community-shelf";
import {
  loadGeneratedScene,
  useGeneratedScene,
} from "./generate/generated-scenes";
import { checkSceneLocally } from "./generate/local-check";
import { useGenerate } from "./generate/use-generate";
import type { SceneSpec } from "./generated/spec";
import { SceneFallback } from "./qr-scenes-fallback";
import { ShareSheet } from "./qr-scenes-share";
import {
  SceneView,
  type SceneViewHandle,
  type TurnPhase,
} from "./qr-scenes-view";
import { SceneScorePill } from "./scene-score-pill";
import type { FrameRect } from "./stage";
import { SWATCHES } from "./swatches";

// QR Sekai (/sekai), the 3D scenes in the playground's shell: its top
// bar (the brand, the way back to the editor, Share and Download), its left
// panel of tabs (Link, Scene, Style) and the stage filling the rest, with
// the hint, the turn button and the scan score. On phones, the playground's
// phone layout: the stage on top, the panel in a sheet under it, Share and
// Download in a bottom bar. Nothing leaves the browser: the link lives in
// this page's state and its URL hash, the combination in its query
// (lib/scene-link.ts), both written with history.replaceState.

// Generate (AI-built scenes) at the top of the Scene tab: loaded only where
// the server offers it, so a deployment without it carries none of its code
const GenerateSection = dynamic(
  () => import("./generate/generate-section").then((m) => m.GenerateSection),
  { ssr: false },
);

// "Publish to community" (Share, and a "Your scenes" card): loaded once asked for
const PublishSceneDialog = dynamic(
  () =>
    import("./community/publish-scene-dialog").then(
      (m) => m.PublishSceneDialog,
    ),
  { ssr: false },
);

// The season's character on the stage's corner, as the playground has
const SeasonalEditorCanvas = dynamic(
  () =>
    import("@/components/seasonal/playground-layer").then(
      (m) => m.SeasonalEditorCanvas,
    ),
  { ssr: false },
);

const LIGHT_ICONS = { day: Sun1, golden: SunIcon, night: Moon } as const;

/** A small still of each scene at an angle (public/images/qr-scenes), for the Scene cards. */
export const sceneCardSrc = (scene: HeroId) =>
  `/images/qr-scenes/${scene}-card.webp`;

// The playground's panel tabs (components/qr-control-panel.tsx): the app's
// segmented cells edge to edge (styles/clean-playground.css .qp-tabs)
const listClass =
  "qp-tablist flex h-11 w-full gap-0 rounded-none bg-transparent p-0";
const triggerClass =
  "qp-tab text-muted-foreground hover:text-foreground data-[state=active]:border-foreground data-[state=active]:text-foreground dark:data-[state=active]:border-foreground h-full flex-auto gap-1.5 rounded-none border-0 border-b-2 border-transparent bg-transparent px-1 text-[13px] shadow-none transition-colors data-[state=active]:bg-transparent data-[state=active]:shadow-none dark:data-[state=active]:bg-transparent [&>svg]:@max-[19.5rem]:hidden";
const scrollAreaClass =
  "h-full [&_[data-slot=scroll-area-viewport]>div]:!block";

type Tab = "link" | "scene" | "style";

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    const gl = (canvas.getContext("webgl2") ??
      canvas.getContext("webgl")) as WebGLRenderingContext | null;
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function useMedia(query: string): boolean {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener("change", update);
    return () => list.removeEventListener("change", update);
  }, [query]);
  return matches;
}

/**
 * Where the scene goes on the stage: clear of the hint row along its top
 * and the scan score along its bottom, at an angle and facing you.
 */
function framesFor(stage: HTMLElement): {
  angled: FrameRect;
  faced: FrameRect;
} {
  const box = stage.getBoundingClientRect();
  const phone = box.width < 640;
  const top = phone ? 40 : 56;
  // On phones the panel's sheet overlaps the stage's foot by 12 px
  const bottom = Math.max(top + 120, box.height - 64);
  const side = phone ? 12 : 32;
  const rect = {
    x: side,
    y: top,
    width: Math.max(1, box.width - side * 2),
    height: bottom - top,
  };
  return { angled: rect, faced: rect };
}

/** How many changes Undo can go back through. */
const HISTORY_LIMIT = 50;

const sameChoice = (a: SceneChoice, b: SceneChoice) =>
  a.gen === b.gen &&
  a.safety === b.safety &&
  a.scene === b.scene &&
  a.colour === b.colour &&
  a.frame === b.frame &&
  a.light === b.light &&
  a.sky === b.sky &&
  a.backdrop === b.backdrop;

/** A generated scene, a link, a palette and a light: what the page's local check scores. */
const checkKey = (gen: string, link: string, colour: string, light: string) =>
  `${gen}\u0000${link}\u0000${colour}\u0000${light}`;

const sameRect = (a: FrameRect | null, b: FrameRect) =>
  a !== null &&
  ["x", "y", "width", "height"].every(
    (k) => Math.abs(a[k as keyof FrameRect] - b[k as keyof FrameRect]) < 1,
  );

/** The way back to the site: the mark and the name, linking home (the playground's own). */
function BrandLink() {
  return (
    <Link
      className="focus-visible:ring-ring/50 flex shrink-0 items-center gap-2 rounded-full outline-none focus-visible:ring-[3px]"
      href="/"
    >
      <QrdxLogo className="fill-secondary-foreground size-6" />
      <span className="text-secondary-foreground text-base font-semibold">
        QRdx
      </span>
    </Link>
  );
}

/** A small label over a group of choices, as the playground's panel writes them. */
function GroupLabel({ children, id }: { children: string; id?: string }) {
  return (
    <p className="text-muted-foreground mb-2 text-xs font-medium" id={id}>
      {children}
    </p>
  );
}

export function QrScenesTool({ heading }: { heading: string }) {
  const t = useTranslations("qrScenes.tool");
  const e = useTranslations("qrScenes.editor");
  // Colour and frame names, keyed by ids from the catalog (a scene test
  // checks that each one has its English message)
  const optionName = e as unknown as (key: string) => string;
  const names = useTranslations("qrScenes.scenes");
  const s = useTranslations("qrScenes.share");
  // Generate's words, read only on its own paths: the page sends them to
  // the browser only once Generate is released (page.tsx)
  const scenesCopy = useTranslations("qrScenes");
  const g = useCallback(
    (key: "errors.cantShow" | "errors.missing" | "yours.deleted") =>
      scenesCopy(`generate.${key}`),
    [scenesCopy],
  );
  const cs = useTranslations("qrScenes.community");
  const u = useTranslations("editor.actionBar.undoRedoButtons");
  const { data: session } = authClient.useSession();
  const openAuthDialog = useAuthStore((state) => state.openAuthDialog);
  const localize = useLocalizeHref();
  const ids = {
    input: useId(),
    message: useId(),
    hint: useId(),
    colour: useId(),
    light: useId(),
    backdrop: useId(),
    frame: useId(),
    sky: useId(),
  };
  const [tab, setTab] = useState<Tab>("link");
  const [sheet, setSheet] = useState(false);
  const [input, setInput] = useState("");
  const [link, setLink] = useState<string | null>(null);
  const [choice, setChoice] = useState<SceneChoice>(defaultChoice());
  const [error, setError] = useState<SceneLinkError | null>(null);
  const [webgl, setWebgl] = useState<"checking" | "yes" | "no">("checking");
  const [canShare, setCanShare] = useState(false);
  const [copied, setCopied] = useState(false);
  const [ready, setReady] = useState(false);
  const [phase, setPhase] = useState<TurnPhase>("angle");
  const [frame, setFrame] = useState<FrameRect | null>(null);
  const [facedFrame, setFacedFrame] = useState<FrameRect | null>(null);
  const [shown, setShown] = useState(0);
  // A member's built-in combination the stage came from (`from`, or the
  // shelf): publishing it again credits theirs
  const [origin, setOrigin] = useState<string | null>(null);
  // A share link's community scene (`c`) being loaded: the address waits
  const [pendingCommunity, setPendingCommunity] = useState<string | null>(null);
  // A shelf item whose scan check is running
  const [shelfBusy, setShelfBusy] = useState<string | null>(null);
  const [publishOpen, setPublishOpen] = useState(false);
  const [history, setHistory] = useState<{
    future: SceneChoice[];
    past: SceneChoice[];
  }>({ future: [], past: [] });
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const touch = useMedia("(pointer: coarse)");
  const view = useRef<SceneViewHandle | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const drawnLink = link ?? CANONICAL_ORIGIN;
  // A generated scene the choice names: its spec, once loaded and drawable
  const generated = useGeneratedScene(choice.gen, choice.safety ?? 0);
  const genScene = generated?.status === "ready" ? generated.scene : null;
  const sceneName = choice.gen
    ? (genScene?.name ?? "")
    : names(`${choice.scene}.name`);
  const faced = phase === "facing";
  /**
   * The generated scene, link and palette whose safety level is known: the
   * share link's own (`s`, drawn as it says, never scored here) or one the
   * page's local check settled. Another one is checked before it's trusted.
   */
  const settled = useRef<string | null>(null);
  /** A generated scene whose link names no light: it opens in its spec's */
  const lightFromSpec = useRef<string | null>(null);

  useEffect(() => {
    setWebgl(hasWebGL() ? "yes" : "no");
    setCanShare(typeof navigator.share === "function");
    return () => clearTimeout(copiedTimer.current);
  }, []);

  // A share link opens on its combination (query) and link (hash). A
  // community scene's (`c`) loads its item first: one taken out of the
  // community says so and shows the castle, same link
  // biome-ignore lint/correctness/useExhaustiveDependencies: reads the address once, then on hash changes
  useEffect(() => {
    let first = true;
    let cancelled = false;
    const openCommunity = (
      ref: NonNullable<ReturnType<typeof decodeCommunityQuery>>,
      link: string,
    ) => {
      setPendingCommunity(ref.slug);
      loadCommunityScene(ref.slug).then((loaded) => {
        if (cancelled) return;
        setPendingCommunity(null);
        if (loaded.status !== "ready") {
          toast.error(
            loaded.status === "missing" ? cs("missing") : cs("cantShow"),
          );
          setChoice({
            ...defaultChoice(),
            backdrop: ref.backdrop ?? defaultChoice().backdrop,
          });
          return;
        }
        keepCommunityScene(loaded.entry);
        const next = communityChoice(loaded.entry, ref);
        if (next.gen) {
          settled.current = checkKey(next.gen, link, next.colour, next.light);
        } else {
          setOrigin(loaded.entry.slug);
        }
        setChoice(next);
        countCommunityUse(loaded.entry.slug);
      });
    };
    const read = () => {
      const search = window.location.search;
      const fromQuery = decodeSceneQuery(search);
      const shared = decodeSceneHash(window.location.hash);
      const params = new URLSearchParams(search);
      const hasQuery = params.has("scene") || Boolean(fromQuery.gen);
      if (first) {
        first = false;
        const tab = decodeSceneTab(search);
        if (tab) setTab(tab);
        // A member's built-in combination ("Use this scene" on its page)
        const from = decodeSceneOrigin(search);
        if (from && params.has("scene") && !fromQuery.gen) {
          setOrigin(from);
          countCommunityUse(from);
        }
      }
      if (shared.link) {
        setLink(shared.link);
        setInput(shared.link);
        setError(null);
      }
      const community = decodeCommunityQuery(search);
      if (community) {
        // A community scene names its own light
        lightFromSpec.current = null;
        openCommunity(community, shared.link ?? CANONICAL_ORIGIN);
        return;
      }
      lightFromSpec.current =
        fromQuery.gen && !params.has("light") ? fromQuery.gen : null;
      if (fromQuery.gen) {
        settled.current = checkKey(
          fromQuery.gen,
          shared.link ?? CANONICAL_ORIGIN,
          fromQuery.colour,
          fromQuery.light,
        );
      }
      setChoice(
        hasQuery
          ? fromQuery
          : shared.scene
            ? defaultChoice(shared.scene)
            : fromQuery,
      );
    };
    read();
    setReady(true);
    window.addEventListener("hashchange", read);
    return () => {
      cancelled = true;
      window.removeEventListener("hashchange", read);
    };
  }, []);

  // The address keeps the combination and the link, so it can be shared as
  // it is: history.replaceState, no navigation, nothing re-rendered by the router
  useEffect(() => {
    if (!ready || pendingCommunity) return;
    const { pathname } = window.location;
    const next = `${pathname}${encodeSceneQuery(choice, communitySlugOf(choice.gen))}${encodeSceneHash({ link: link ?? undefined })}`;
    if (
      `${pathname}${window.location.search}${window.location.hash}` !== next
    ) {
      window.history.replaceState(window.history.state, "", next);
    }
  }, [ready, pendingCommunity, choice, link]);

  // The link applies on its own once it's a valid one (a short pause after typing)
  useEffect(() => {
    if (!input.trim()) {
      setError(null);
      return;
    }
    const timer = setTimeout(() => {
      const parsed = parseSceneLink(input);
      if (parsed.ok) {
        setError(null);
        setLink(parsed.link);
      } else {
        setError(parsed.reason);
      }
    }, 650);
    return () => clearTimeout(timer);
  }, [input]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: re-measures when the stage swaps between the 3D canvas and the plain code
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const update = () => {
      const next = framesFor(stage);
      setFrame((p) => (sameRect(p, next.angled) ? p : next.angled));
      setFacedFrame((p) => (sameRect(p, next.faced) ? p : next.faced));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [webgl]);

  // Space turns the scene from anywhere on the page, as the hint says
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== " " || event.repeat) return;
      const target = event.target as HTMLElement | null;
      if (target && target !== document.body) return;
      event.preventDefault();
      view.current?.toggle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const onUnavailable = useCallback(() => setWebgl("no"), []);
  const onShown = useCallback(() => setShown((n) => n + 1), []);
  // Each change the person makes can be undone and redone, as the
  // playground's can (the address bar's own reads don't count)
  const commit = (next: SceneChoice) => {
    if (sameChoice(next, choice)) return;
    setHistory({
      past: [...history.past, choice].slice(-HISTORY_LIMIT),
      future: [],
    });
    setChoice(next);
  };
  const undo = () => {
    const previous = history.past.at(-1);
    if (!previous) return;
    setHistory({
      past: history.past.slice(0, -1),
      future: [...history.future, choice],
    });
    setChoice(previous);
    soundEvent("back");
  };
  const redo = () => {
    const next = history.future.at(-1);
    if (!next) return;
    setHistory({
      past: [...history.past, choice],
      future: history.future.slice(0, -1),
    });
    setChoice(next);
    soundEvent("forward");
  };
  const pick = (next: Partial<SceneChoice>) => commit({ ...choice, ...next });
  // A light brings the backdrop it suggests; the backdrop can be changed after
  const pickLight = (light: LightId) =>
    pick({ light, backdrop: LIGHT_BACKDROPS[light] });
  const pickScene = (scene: HeroId) => {
    if (!choice.gen && choice.scene === scene) return;
    setOrigin(null);
    commit({
      ...defaultChoice(scene),
      light: choice.light,
      sky: choice.sky,
      backdrop: choice.backdrop,
    });
  };

  // Undo and redo from the keyboard, as in the playground (not while typing)
  const undoRef = useRef(undo);
  const redoRef = useRef(redo);
  useEffect(() => {
    undoRef.current = undo;
    redoRef.current = redo;
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable=true]")) return;
      const key = event.key.toLowerCase();
      if (key === "z" && !event.shiftKey) {
        event.preventDefault();
        undoRef.current();
      } else if ((key === "z" && event.shiftKey) || key === "y") {
        event.preventDefault();
        redoRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // The latest choice, link and commit for Generate's awaits
  const latest = useRef({ choice, commit, drawnLink, faced });
  useEffect(() => {
    latest.current = { choice, commit, drawnLink, faced };
  });

  /**
   * Shows a generated scene once the page's local check has scored it on
   * this link (the server checked only its reference links): the lowest
   * safety level from the server's that reaches the bar goes into the
   * choice, and from there into the share link as `s`.
   */
  const showGenerated = useCallback(
    async (scene: { id: string; spec: SceneSpec }, signal?: AbortSignal) => {
      const { choice: before, drawnLink: forLink } = latest.current;
      // Checked in the light it will be drawn in: its spec's opening
      // light, else the stage's
      const forLight = scene.spec.lighting ?? before.light;
      const { safety } = await checkSceneLocally({
        colour: "p0",
        from: toSafetyLevel(scene.spec.safety),
        id: scene.id,
        light: forLight,
        link: forLink,
        signal,
        spec: scene.spec,
      });
      settled.current = checkKey(scene.id, forLink, "p0", forLight);
      const now = latest.current;
      now.commit(
        generatedChoice(scene.id, {
          backdrop: now.choice.backdrop,
          colour: "p0",
          light: forLight,
          safety,
        }),
      );
      // The new scene at its angle, as it cross-fades in
      if (now.faced) view.current?.toggle();
    },
    [],
  );
  const generate = useGenerate({ reveal: showGenerated });

  /** A scene from "Your scenes"; false when it couldn't be shown */
  const pickGenerated = async (id: string): Promise<boolean> => {
    if (choice.gen === id) return true;
    const loaded = await loadGeneratedScene(id);
    if (loaded.status !== "ready") {
      toast.error(
        loaded.status === "missing"
          ? g("errors.missing")
          : g("errors.cantShow"),
      );
      return false;
    }
    try {
      await showGenerated(loaded.scene);
      setOrigin(null);
      return true;
    } catch (error) {
      console.error("qr-scenes: the generated scene can't be shown", error);
      toast.error(g("errors.cantShow"));
      return false;
    }
  };

  /**
   * A member's scene from the shelf, in its colours, light and backdrop
   * with the person's link: a built-in combination at once, a copy of a
   * generated scene once the page's local check has scored it on the link
   * (from its stored safety level up), as "Your scenes" does. Counts a use.
   */
  const pickCommunity = async (entry: CommunitySceneEntry) => {
    keepCommunityScene(entry);
    const next = communityChoice(entry);
    if (!next.gen) {
      commit(next);
      setOrigin(entry.slug);
      countCommunityUse(entry.slug);
      return;
    }
    if (entry.payload.scene.kind !== "generated") return;
    const { spec } = entry.payload.scene;
    setShelfBusy(entry.slug);
    try {
      const { drawnLink: forLink } = latest.current;
      const { safety } = await checkSceneLocally({
        colour: next.colour,
        from: toSafetyLevel(entry.payload.scene.safety),
        id: next.gen,
        light: next.light,
        link: forLink,
        spec,
      });
      settled.current = checkKey(next.gen, forLink, next.colour, next.light);
      latest.current.commit({ ...next, safety });
      setOrigin(null);
      countCommunityUse(entry.slug);
    } catch (error) {
      console.error("qr-scenes: the community scene can't be shown", error);
      toast.error(cs("cantShow"));
    } finally {
      setShelfBusy(null);
    }
  };

  // "Publish to community": signed out, the sign-in prompt first
  const signIn = () =>
    openAuthDialog("nav", {
      callbackURL: `${window.location.pathname}${window.location.search}${window.location.hash}`,
    });
  const openPublish = () => {
    setSheet(false);
    if (!session?.user) {
      signIn();
      return;
    }
    setPublishOpen(true);
  };
  /** From a "Your scenes" card: the scene goes on the stage, then the dialog */
  const publishFromYours = async (id: string) => {
    if (await pickGenerated(id)) openPublish();
  };

  // A generated scene that can't be shown (deleted, or not drawable here):
  // say so, and the built-in scene its choice falls back to, same link
  useEffect(() => {
    const gen = choice.gen;
    const status = generated?.status;
    if (!gen || status === "loading" || status === "ready") return;
    toast.error(
      status === "missing" ? g("errors.missing") : g("errors.cantShow"),
    );
    setChoice((current) =>
      current.gen === gen
        ? {
            ...defaultChoice(current.scene),
            backdrop: current.backdrop,
          }
        : current,
    );
  }, [choice.gen, generated?.status, g]);

  // A link that names no light opens the generated scene in its spec's
  // (left out, day: as the link reads)
  useEffect(() => {
    const gen = lightFromSpec.current;
    if (!(gen && genScene && choice.gen === gen)) return;
    lightFromSpec.current = null;
    const light = genScene.spec.lighting;
    if (!light) return;
    setChoice((current) =>
      current.gen === gen ? { ...current, light } : current,
    );
  }, [choice.gen, genScene]);

  // A generated scene on another link, palette or light than the one
  // checked: the local check again (no AI), from the server's safety level up
  useEffect(() => {
    const gen = choice.gen;
    if (!(gen && genScene)) return;
    const colour = choice.colour;
    const light = choice.light;
    const key = checkKey(gen, drawnLink, colour, light);
    if (settled.current === key) return;
    const controller = new AbortController();
    checkSceneLocally({
      colour,
      from: toSafetyLevel(genScene.spec.safety),
      id: gen,
      light,
      link: drawnLink,
      signal: controller.signal,
      spec: genScene.spec,
    }).then(
      ({ safety }) => {
        settled.current = key;
        setChoice((current) =>
          current.gen === gen &&
          current.colour === colour &&
          current.light === light
            ? { ...current, safety }
            : current,
        );
      },
      (error: unknown) => {
        if (!controller.signal.aborted) {
          console.error("qr-scenes: the local scan check failed", error);
        }
      },
    );
    return () => controller.abort();
  }, [choice.gen, choice.colour, choice.light, drawnLink, genScene]);

  // A community copy goes by its item (`c`), so the link opens it anywhere
  const sceneQuery = encodeSceneQuery(choice, communitySlugOf(choice.gen));
  const shareUrl = () =>
    `${window.location.origin}${window.location.pathname}${sceneQuery}${encodeSceneHash({ link: link ?? undefined })}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl());
      soundEvent("copy");
      setCopied(true);
      clearTimeout(copiedTimer.current);
      copiedTimer.current = setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error(t("copyFailed"));
    }
  };
  const share = async () => {
    try {
      await navigator.share({ title: t("shareTitle"), url: shareUrl() });
    } catch (shareError) {
      if (
        shareError instanceof DOMException &&
        shareError.name === "AbortError"
      )
        return;
      toast.error(t("shareFailed"));
    }
  };
  const errorMessage = (reason: SceneLinkError) =>
    reason === "empty"
      ? t("errors.empty")
      : reason === "not-a-link"
        ? t("errors.notALink")
        : reason === "not-http"
          ? t("errors.notHttp")
          : t("errors.tooLong", { max: SCENE_LINK_MAX });
  const live = webgl === "yes";
  const host = useMemo(() => {
    try {
      return new URL(drawnLink).host;
    } catch {
      return CANONICAL_HOST;
    }
  }, [drawnLink]);
  const { colours, frames } = HERO_CHOICES[choice.scene];
  // A generated scene offers its palettes, the light and a backdrop (no frame
  // or sky); the server's scan check held every light before it was kept
  const plain =
    !choice.gen && (isPlainHero(choice.scene) || hasOwnWeather(choice.scene));
  const genPalettes = genScene?.spec.palettes ?? [];
  // A sky island offers the light, and draws its own sky
  const island = !choice.gen && isIslandHero(choice.scene);
  // The iframe snippet for "Embed on your site": the embed in this page's
  // language (app/[lang]/(stage)/sekai/embed, /sekai/embed in English)
  const embedCode =
    typeof window === "undefined"
      ? null
      : `<iframe src="${window.location.origin}${localize("/sekai/embed")}${sceneQuery}${encodeSceneHash({ link: link ?? undefined })}" width="600" height="600" title="${s("embedTitle")}" style="border:0" loading="lazy"></iframe>`;
  // Back to the editor with this link in it (the playground reads #url=)
  const editorHref = link ? playgroundHref({ url: link }) : "/playground";
  const segment = <T extends string>(
    value: T,
    onChange: (next: T) => void,
    options: readonly T[],
    label: (id: T) => string,
    labelledBy: string,
    icon?: (id: T) => ReactNode,
  ) => (
    <ToggleGroup
      aria-labelledby={labelledBy}
      className="w-full flex-wrap"
      onValueChange={(next) => {
        if (next) onChange(next as T);
      }}
      spacing={2}
      type="single"
      value={value}
    >
      {options.map((id) => (
        <ToggleGroupItem
          className={cn(toggleTileClass, "h-9 flex-1 gap-1.5 px-2.5 text-xs")}
          key={id}
          value={id}
        >
          {icon?.(id)}
          {label(id)}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );

  const panel = (
    <Tabs
      className="flex min-h-0 w-full flex-1 flex-col gap-0"
      onValueChange={(next) => setTab(next as Tab)}
      value={tab}
    >
      <div className="qp-tabs @container border-b px-3">
        <TabsList aria-label={e("tabsLabel")} className={listClass}>
          <TabsTrigger className={triggerClass} value="link">
            <Link21 className="size-4" />
            {e("tabs.link")}
          </TabsTrigger>
          <TabsTrigger className={triggerClass} value="scene">
            <Gallery className="size-4" />
            {e("tabs.scene")}
          </TabsTrigger>
          <TabsTrigger className={triggerClass} value="style">
            <Brush2 className="size-4" />
            {e("tabs.style")}
          </TabsTrigger>
        </TabsList>
      </div>

      <TabsContent
        className="mt-0 min-h-0 overflow-hidden data-[state=inactive]:hidden"
        value="link"
      >
        <ScrollArea className={scrollAreaClass}>
          <section className="space-y-2 px-4 py-4">
            <label className="text-sm font-medium" htmlFor={ids.input}>
              {t("linkLabel")}
            </label>
            <Input
              aria-describedby={ids.message}
              aria-invalid={error ? true : undefined}
              autoCapitalize="none"
              autoComplete="url"
              autoCorrect="off"
              className="mt-2"
              dir="ltr"
              id={ids.input}
              inputMode="url"
              onChange={(event) => setInput(event.target.value)}
              placeholder={t("linkPlaceholder")}
              spellCheck={false}
              type="url"
              value={input}
            />
            <p
              aria-live="polite"
              className={cn(
                "text-xs",
                error ? "text-destructive" : "text-muted-foreground",
              )}
              id={ids.message}
            >
              {error
                ? errorMessage(error)
                : link
                  ? e("scansOpen", { host })
                  : t("example", { host: CANONICAL_HOST })}
            </p>
            <p className="text-muted-foreground text-xs">
              {t("linkHint", { max: SCENE_LINK_MAX })}
            </p>
          </section>
        </ScrollArea>
      </TabsContent>

      <TabsContent
        className="mt-0 min-h-0 overflow-hidden data-[state=inactive]:hidden"
        value="scene"
      >
        <ScrollArea className={scrollAreaClass}>
          {generate.offered && (
            <GenerateSection
              controller={generate}
              current={genScene ? { name: genScene.name } : null}
              currentId={choice.gen ?? null}
              onDeleted={(id) => {
                if (latest.current.choice.gen === id) {
                  setChoice((current) =>
                    current.gen === id
                      ? {
                          ...defaultChoice(current.scene),
                          backdrop: current.backdrop,
                        }
                      : current,
                  );
                }
                toast.success(g("yours.deleted"));
              }}
              onPick={pickGenerated}
              onPublish={publishFromYours}
            />
          )}
          <section className="grid grid-cols-2 gap-2 px-4 py-4">
            {RELEASED_SCENES.map((id) => (
              <button
                aria-pressed={!choice.gen && choice.scene === id}
                className="qp-look flex flex-col items-stretch text-start"
                key={id}
                onClick={() => pickScene(id)}
                type="button"
              >
                <img
                  alt=""
                  className="bg-muted aspect-square w-full object-cover"
                  decoding="async"
                  height={240}
                  loading="lazy"
                  // A still that hasn't been made yet leaves a plain tile
                  onError={(event) => {
                    event.currentTarget.style.visibility = "hidden";
                  }}
                  src={sceneCardSrc(id)}
                  width={240}
                />
                <span className="px-1 pt-1.5 text-xs font-medium">
                  {names(`${id}.name`)}
                </span>
                <span className="text-muted-foreground line-clamp-2 px-1 text-[11px] leading-snug">
                  {names(`${id}.line`)}
                </span>
              </button>
            ))}
          </section>
          <CommunityShelf
            busy={shelfBusy}
            current={
              communitySlugOf(choice.gen) ?? (choice.gen ? null : origin)
            }
            onPick={pickCommunity}
          />
        </ScrollArea>
      </TabsContent>

      <TabsContent
        className="mt-0 min-h-0 overflow-hidden data-[state=inactive]:hidden"
        value="style"
      >
        <ScrollArea className={scrollAreaClass}>
          <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
            <span className="text-muted-foreground text-xs tabular-nums">
              {e("combinations", { count: COMBINATION_COUNT })}
            </span>
            <Button
              onClick={() => commit(shuffleChoice())}
              size="sm"
              type="button"
              variant="outline"
            >
              <Shuffle className="size-4" />
              {e("shuffle")}
            </Button>
          </div>
          <fieldset className="min-w-0 border-b px-4 py-4">
            <legend className="sr-only">{e("colour")}</legend>
            <GroupLabel>{e("colour")}</GroupLabel>
            <div className="grid grid-cols-3 gap-2">
              {choice.gen
                ? genPalettes.map((palette, index) => {
                    const id = `p${index}`;
                    return (
                      <button
                        aria-pressed={choice.colour === id}
                        className="qp-look flex flex-col items-center"
                        key={id}
                        onClick={() => pick({ colour: id })}
                        type="button"
                      >
                        <span aria-hidden className="flex h-7 w-full">
                          {palette.family.map((c, place) => (
                            <i
                              className="flex-1"
                              key={place}
                              style={{ background: c }}
                            />
                          ))}
                        </span>
                        {/* The scene's own words, never translated */}
                        <span className="qp-look-name text-muted-foreground">
                          {palette.name}
                        </span>
                      </button>
                    );
                  })
                : null}
              {choice.gen
                ? null
                : colours.map((id) => (
                    <button
                      aria-pressed={choice.colour === id}
                      className="qp-look flex flex-col items-center"
                      key={id}
                      onClick={() => pick({ colour: id })}
                      type="button"
                    >
                      <span aria-hidden className="flex h-7 w-full">
                        {SWATCHES[choice.scene][id].map((c) => (
                          <i
                            className="flex-1"
                            key={c}
                            style={{ background: c }}
                          />
                        ))}
                      </span>
                      <span className="qp-look-name text-muted-foreground">
                        {optionName(`colours.${choice.scene}.${id}`)}
                      </span>
                    </button>
                  ))}
            </div>
          </fieldset>
          {plain ? null : (
            <section className="border-b px-4 py-4">
              <GroupLabel id={ids.light}>{e("light")}</GroupLabel>
              {segment<LightId>(
                choice.light,
                pickLight,
                LIGHT_IDS,
                (id) => e(`lights.${id}`),
                ids.light,
                (id) => {
                  const Icon = LIGHT_ICONS[id];
                  return <Icon className="size-4" />;
                },
              )}
            </section>
          )}
          <fieldset className="min-w-0 border-b px-4 py-4">
            <legend className="sr-only">{e("backdrop")}</legend>
            <GroupLabel>{e("backdrop")}</GroupLabel>
            <div className="grid grid-cols-6 gap-2">
              {BACKDROP_IDS.map((id: BackdropId) => {
                const [from, to] = BACKDROP_LOOKS[id].swatch;
                return (
                  <button
                    aria-label={e(`backdrops.${id}`)}
                    aria-pressed={choice.backdrop === id}
                    className="qp-look flex flex-col items-center"
                    key={id}
                    onClick={() => pick({ backdrop: id })}
                    title={e(`backdrops.${id}`)}
                    type="button"
                  >
                    <span
                      aria-hidden
                      className="block aspect-square w-full"
                      style={{
                        background: `radial-gradient(circle at 50% 40%, ${from}, ${to})`,
                      }}
                    />
                  </button>
                );
              })}
            </div>
          </fieldset>
          {choice.gen ? null : (
            <section className="border-b px-4 py-4">
              <GroupLabel id={ids.frame}>{e("frame")}</GroupLabel>
              {segment<string>(
                choice.frame,
                (id) => pick({ frame: id }),
                frames,
                (id) => optionName(`frames.${choice.scene}.${id}`),
                ids.frame,
              )}
            </section>
          )}
          {plain || island || choice.gen ? null : (
            <section className="px-4 py-4">
              <GroupLabel id={ids.sky}>{e("sky")}</GroupLabel>
              {segment<SkyId>(
                choice.sky,
                (id) => pick({ sky: id }),
                SKY_IDS,
                (id) => e(`skies.${id}`),
                ids.sky,
              )}
            </section>
          )}
        </ScrollArea>
      </TabsContent>
    </Tabs>
  );

  return (
    <div
      className={cn(
        cleanFonts,
        "qx-clean qx-app qa-calm qx-play ph-no-capture relative isolate flex h-svh flex-col overflow-hidden",
      )}
      data-qr-scenes=""
      data-turn-phase={phase}
    >
      <main className="isolate flex flex-1 flex-col overflow-hidden">
        {/* The top bar, as the playground's (components/editor/action-bar.tsx) */}
        <div className="border-b">
          <div className="flex h-14 items-center gap-2 px-3 md:gap-3 md:ps-5 md:pe-4">
            <BrandLink />
            <span aria-hidden className="bg-border mx-1 h-5 w-px shrink-0" />
            <h1 className="min-w-0 truncate text-sm font-medium">{heading}</h1>
            <div className="ms-auto flex shrink-0 items-center gap-2">
              <div className="flex items-center gap-1">
                <Button
                  aria-label={u("undo")}
                  disabled={history.past.length === 0}
                  onClick={undo}
                  size="icon"
                  title={u("undo")}
                  type="button"
                  variant="ghost"
                >
                  <Back className="size-4 rtl:-scale-x-100" />
                </Button>
                <Button
                  aria-label={u("redo")}
                  disabled={history.future.length === 0}
                  onClick={redo}
                  size="icon"
                  title={u("redo")}
                  type="button"
                  variant="ghost"
                >
                  <Back className="size-4 -scale-x-100 rtl:scale-x-100" />
                </Button>
              </div>
              <Button asChild size="sm" variant="ghost">
                <Link href={editorHref}>
                  <ArrowLeft className="size-4 rtl:-scale-x-100" />
                  <span className="hidden sm:inline">{e("backToEditor")}</span>
                  <span className="sr-only sm:hidden">{e("backToEditor")}</span>
                </Link>
              </Button>
              <span
                aria-hidden
                className="bg-border hidden h-7 w-px shrink-0 md:block"
              />
              <Button
                className="hidden md:inline-flex"
                onClick={() => setSheet(true)}
                size="sm"
                type="button"
                variant="outline"
              >
                <Share className="size-4" />
                {t("share")}
              </Button>
              <Button
                className="hidden gap-1.5 md:inline-flex"
                onClick={() => setSheet(true)}
                size="sm"
                type="button"
              >
                <Import className="size-4" />
                {s("download")}
              </Button>
            </div>
          </div>
        </div>

        <div className="relative isolate flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
          {/* The panel: a sheet under the stage on phones, the left column on wider screens */}
          <aside className="qp-sheet bg-background relative z-10 order-2 -mt-3 flex min-h-0 flex-1 flex-col overflow-hidden rounded-t-[calc(var(--radius)+0.25rem)] border-t shadow-[0_-8px_24px_-12px_rgba(0,0,0,0.25)] md:order-1 md:mt-0 md:w-[30%] md:max-w-[34rem] md:min-w-[22rem] md:flex-none md:rounded-none md:border-t-0 md:border-e md:shadow-none">
            <div
              aria-hidden
              className="bg-muted-foreground/25 mx-auto mt-2 mb-1 h-1 w-10 shrink-0 rounded-full md:hidden"
            />
            {panel}
          </aside>

          <div
            className="relative order-1 h-[34svh] min-h-52 shrink-0 overflow-hidden md:order-2 md:h-auto md:min-w-0 md:flex-1"
            data-season-canvas=""
            ref={stageRef}
          >
            {webgl === "no" ? (
              <div className="absolute inset-0 p-6">
                <SceneFallback
                  accent={
                    choice.gen
                      ? (genPalettes[Number(choice.colour.slice(1))]?.eye ??
                        "#155dfc")
                      : (SWATCHES[choice.scene][choice.colour]?.[2] ??
                        "#155dfc")
                  }
                  link={drawnLink}
                  scene={choice.gen ? null : choice.scene}
                  sceneName={sceneName}
                />
              </div>
            ) : live &&
              !(choice.gen && !genScene && shown === 0) &&
              !(pendingCommunity && shown === 0) ? (
              <SceneView
                choice={choice}
                faced={facedFrame}
                frame={frame}
                handleRef={view}
                hintId={ids.hint}
                link={drawnLink}
                onPhase={setPhase}
                onShown={onShown}
                onUnavailable={onUnavailable}
                prebuild
                reduced={reduced}
                sceneName={sceneName}
              />
            ) : null}
            {live && (
              <div className="pointer-events-none absolute inset-x-0 top-0 z-[6] flex items-center gap-3 px-3 pt-2.5 md:px-4 md:pt-3">
                {/* On the backdrop, whatever its tone: a pill like the scan score's */}
                <p
                  aria-live="polite"
                  className="bg-background/90 text-muted-foreground inline-flex h-8 min-w-0 items-center gap-1.5 truncate rounded-full border px-3 text-xs shadow-sm backdrop-blur"
                  id={ids.hint}
                >
                  {faced ? (
                    <>
                      <ScanBarcode aria-hidden className="size-4 shrink-0" />
                      {t("scanNow")}
                    </>
                  ) : touch ? (
                    t("hintTouch")
                  ) : (
                    t("hint")
                  )}
                </p>
                <Button
                  className="bg-background/90 pointer-events-auto ms-auto shrink-0 backdrop-blur"
                  onClick={() => view.current?.toggle()}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  <RotateLeft className="size-4" />
                  {faced ? t("turnBack") : e("seeCode")}
                </Button>
              </div>
            )}
            {live && (
              <SceneScorePill
                choice={choice}
                className="absolute bottom-6 left-1/2 z-[6] -translate-x-1/2 md:bottom-4"
                link={drawnLink}
                shown={shown}
                view={view}
              />
            )}
            {/* What the scene draws, kept clear of the season's character */}
            {live && (faced ? facedFrame : frame) && (
              <div
                aria-hidden
                className="pointer-events-none absolute"
                data-season-keep-clear=""
                style={(() => {
                  const rect = (faced ? facedFrame : frame) as FrameRect;
                  return {
                    left: rect.x,
                    top: rect.y,
                    width: rect.width,
                    height: rect.height,
                  };
                })()}
              />
            )}
          </div>

          {/* The phone's bottom bar: Share, and Download as the main action */}
          <div className="bg-background order-3 flex shrink-0 items-center gap-2 border-t px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] md:hidden">
            <Button
              className="h-10 px-4"
              onClick={() => setSheet(true)}
              type="button"
              variant="outline"
            >
              <Share className="size-4" />
              {t("share")}
            </Button>
            <Button
              className="h-10 flex-1 gap-1.5"
              onClick={() => setSheet(true)}
              type="button"
            >
              <Import className="size-4" />
              {s("download")}
            </Button>
          </div>
        </div>
      </main>
      <SeasonalEditorCanvas />
      <ShareSheet
        canShare={canShare}
        choice={choice}
        copied={copied}
        drawnLink={drawnLink}
        embedCode={embedCode}
        onCopy={copy}
        onOpenChange={setSheet}
        onPublish={openPublish}
        onShare={share}
        open={sheet}
        view={view}
      />
      {publishOpen && (
        <PublishSceneDialog
          choice={choice}
          onOpenChange={setPublishOpen}
          onSignIn={() => {
            setPublishOpen(false);
            signIn();
          }}
          open={publishOpen}
          origin={origin}
          sceneName={sceneName}
          spec={genScene?.spec ?? null}
        />
      )}
      <span aria-live="polite" className="sr-only">
        {copied ? t("copied") : ""}
      </span>
    </div>
  );
}
