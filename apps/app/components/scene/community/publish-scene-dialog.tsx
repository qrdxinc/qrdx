"use client";

import { Info, Tick } from "@repo/design-system/components/icons";
import { ModuleOrbit } from "@repo/design-system/components/loaders";
import { Button } from "@repo/design-system/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/design-system/components/ui/dialog";
import { Input } from "@repo/design-system/components/ui/input";
import { Label } from "@repo/design-system/components/ui/label";
import { Textarea } from "@repo/design-system/components/ui/textarea";
import { Copy, TickCircle } from "iconsax-reactjs";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useMemo, useState } from "react";
import {
  attachCommunityScenePicture,
  publishCommunityScene,
} from "@/actions/community-scenes";
import { LicenceConfirm } from "@/components/community/licence-confirm";
import { LocaleLink as Link } from "@/components/i18n/locale-link";
import {
  DESCRIPTION_MAX_LENGTH,
  NAME_MAX_LENGTH,
} from "@/lib/community/limits";
import { isOfficialLook } from "@/lib/community/scene-items";
import { itemPath } from "@/lib/community/types";
import { soundEvent } from "@/lib/sound/emit";
import { isReleasedScene, type SceneChoice, toSafetyLevel } from "../catalog";
import { generatedDefinition } from "../generate/generated-scenes";
import type { SceneSpec } from "../generated/spec";
import type { SceneDefinition } from "../scenes/types";
import { captureScenePicture } from "./capture";
import { communitySlugOf, newSceneSeed } from "./community-scenes";

// "Publish to community" from /sekai's Share sheet and from a "Your scenes"
// card (the scene is put on the stage first): the scene on the stage in its
// colour, light and backdrop, never the link. The dialog shows the picture
// its card will use (taken here, with QRdx's address in the code), a name,
// a description and the CC0 box; the server checks who may publish it and
// that it scans (actions/community-scenes.ts), then the picture follows.

type Picture =
  | { status: "taking" }
  | { status: "ready"; blob: Blob; url: string }
  | { status: "failed" };

export function PublishSceneDialog({
  choice,
  onOpenChange,
  onSignIn,
  open,
  origin,
  sceneName,
  spec,
}: {
  choice: SceneChoice;
  onOpenChange: (open: boolean) => void;
  /** Signed out (the session ended while it was open): the sign-in prompt */
  onSignIn: () => void;
  open: boolean;
  /** The member's item a built-in combination came from: publishing credits it */
  origin: string | null;
  /** The scene's name on the stage: the name field starts with it */
  sceneName: string;
  /** The generated scene's spec, when the stage shows one */
  spec: SceneSpec | null;
}) {
  const t = useTranslations("qrScenes.community.publish");
  const names = useTranslations("qrScenes.scenes");
  // The server answers in this page's language (lib/i18n/action-locale.ts)
  const locale = useLocale();
  const nameId = useId();
  const descriptionId = useId();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [pending, setPending] = useState(false);
  const [refusal, setRefusal] = useState<{
    message: string;
    href?: string;
    signIn?: boolean;
  } | null>(null);
  const [published, setPublished] = useState<{
    href: string;
    url: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [picture, setPicture] = useState<Picture>({ status: "taking" });

  const generated = Boolean(choice.gen);
  // A copy from the community goes again by its item (a remix); one of the
  // workspace's own scenes gets a new seed: the picture is drawn from it
  const communitySlug = communitySlugOf(choice.gen);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new seed each time it opens
  const seed = useMemo(() => newSceneSeed(), [open, choice.gen]);
  const ownLook =
    !generated &&
    isReleasedScene(choice.scene) &&
    isOfficialLook({
      scene: { kind: "built-in", id: choice.scene },
      colour: choice.colour,
      light: choice.light,
      backdrop: choice.backdrop,
    });

  // Each time it opens it starts again, with the scene's own name
  useEffect(() => {
    if (!open) return;
    setName(sceneName.slice(0, NAME_MAX_LENGTH));
    setDescription("");
    setAccepted(false);
    setRefusal(null);
    setPublished(null);
    setPending(false);
    setCopied(false);
  }, [open, sceneName]);

  /** The definition the picture draws: the copy's, from its seed and level. */
  const definition = async (
    safety: number,
  ): Promise<SceneDefinition | undefined> => {
    if (!choice.gen) return undefined;
    if (communitySlug) {
      const found = await generatedDefinition(
        choice.gen,
        toSafetyLevel(safety),
      );
      if (!found) throw new Error("The community scene isn't loaded");
      return found;
    }
    if (!spec) throw new Error("The generated scene isn't loaded");
    const { generatedScene } = await import("../generated/adapter");
    return generatedScene(seed, spec, safety);
  };
  const take = async (safety: number) =>
    captureScenePicture({ choice, scene: await definition(safety) });

  // The picture, taken once it opens (the scene as it will be drawn)
  // biome-ignore lint/correctness/useExhaustiveDependencies: taken again only when the scene or its look changes
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let url: string | null = null;
    setPicture({ status: "taking" });
    // A scene from "Your scenes" opens it while its spec is still loading:
    // the picture waits for it
    if (generated && !communitySlug && !spec) return;
    take(choice.safety ?? 0).then(
      (blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setPicture({ status: "ready", blob, url });
      },
      (error: unknown) => {
        console.error("qr-scenes: the card's picture wasn't taken", error);
        if (!cancelled) setPicture({ status: "failed" });
      },
    );
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [
    open,
    seed,
    choice.gen,
    choice.scene,
    choice.colour,
    choice.light,
    choice.backdrop,
    choice.safety,
    spec,
  ]);

  const submit = async () => {
    setPending(true);
    setRefusal(null);
    try {
      const result = await publishCommunityScene(
        {
          source: choice.gen
            ? communitySlug
              ? { kind: "community", slug: communitySlug }
              : { kind: "generated", id: choice.gen, seed }
            : { kind: "built-in", id: choice.scene, from: origin },
          look: {
            colour: choice.colour,
            light: choice.light,
            backdrop: choice.backdrop,
          },
          name,
          description,
          acceptLicense: accepted,
        },
        locale,
      );
      if (!result.ok) {
        setRefusal({
          message: result.message,
          href: result.href,
          signIn: result.code === "UNAUTHORIZED",
        });
        return;
      }
      // The server settled the copy's level for every colour and light: a
      // different one draws a different picture
      let blob = picture.status === "ready" ? picture.blob : null;
      if (
        result.data.safety !== null &&
        result.data.safety !== (choice.safety ?? 0)
      ) {
        blob = await take(result.data.safety).catch(() => null);
      }
      if (blob) {
        const form = new FormData();
        form.set("item", result.data.id);
        form.set(
          "picture",
          new File([blob], "card", { type: blob.type || "image/webp" }),
        );
        await attachCommunityScenePicture(form).catch(() => null);
      }
      setPublished({
        href: result.data.href,
        url: `${window.location.origin}${result.data.href}`,
      });
      soundEvent("success");
    } catch (error) {
      console.error("qr-scenes: publishing the scene failed", error);
      setRefusal({ message: t("failed") });
    } finally {
      setPending(false);
    }
  };

  const copyLink = async () => {
    if (!published) return;
    try {
      await navigator.clipboard.writeText(published.url);
      soundEvent("copy");
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-lg">
        {published ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Tick aria-hidden className="size-5" />
                {t("publishedTitle")}
              </DialogTitle>
              <DialogDescription>
                {t("published", { name: name.trim() })}
              </DialogDescription>
            </DialogHeader>
            <div className="flex items-center gap-2">
              <Input
                aria-label={t("itemLink")}
                className="font-mono text-xs"
                dir="ltr"
                onFocus={(event) => event.currentTarget.select()}
                readOnly
                value={published.url}
              />
              <Button onClick={copyLink} type="button" variant="outline">
                {copied ? (
                  <TickCircle className="size-4" />
                ) : (
                  <Copy className="size-4" />
                )}
                {copied ? t("copied") : t("copyLink")}
              </Button>
            </div>
            <DialogFooter>
              <Button onClick={() => onOpenChange(false)} variant="outline">
                {t("done")}
              </Button>
              <Button asChild>
                <Link href={published.href}>{t("viewIt")}</Link>
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{t("title")}</DialogTitle>
              <DialogDescription>{t("intro")}</DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <figure className="flex items-center gap-3">
                <span className="bg-muted relative block size-24 shrink-0 overflow-hidden border">
                  {picture.status === "ready" ? (
                    <img
                      alt={t("pictureAlt")}
                      className="absolute inset-0 size-full object-cover"
                      height={96}
                      src={picture.url}
                      width={96}
                    />
                  ) : picture.status === "taking" ? (
                    <ModuleOrbit
                      aria-hidden
                      className="absolute inset-0 m-auto size-5"
                    />
                  ) : null}
                </span>
                <figcaption className="text-muted-foreground text-xs leading-relaxed text-pretty">
                  {picture.status === "failed"
                    ? t("pictureFailed")
                    : t("picture")}
                </figcaption>
              </figure>

              {ownLook ? (
                <p className="bg-muted/60 flex gap-2 border p-3 text-xs leading-relaxed">
                  <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                  <span>
                    {t("ownLook", { scene: names(`${choice.scene}.name`) })}{" "}
                    <Link
                      className="underline underline-offset-2"
                      href={itemPath("scene", choice.scene)}
                    >
                      {t("seeIt")}
                    </Link>
                  </span>
                </p>
              ) : null}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor={nameId}>{t("name")}</Label>
                  <span className="text-muted-foreground text-xs tabular-nums">
                    {name.length}/{NAME_MAX_LENGTH}
                  </span>
                </div>
                <Input
                  disabled={pending}
                  id={nameId}
                  maxLength={NAME_MAX_LENGTH}
                  onChange={(event) => setName(event.target.value)}
                  value={name}
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor={descriptionId}>{t("description")}</Label>
                  <span className="text-muted-foreground text-xs tabular-nums">
                    {description.length}/{DESCRIPTION_MAX_LENGTH}
                  </span>
                </div>
                <Textarea
                  disabled={pending}
                  id={descriptionId}
                  maxLength={DESCRIPTION_MAX_LENGTH}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder={t("descriptionPlaceholder")}
                  rows={3}
                  value={description}
                />
              </div>

              <div className="text-muted-foreground space-y-2 text-xs leading-relaxed">
                <p className="flex gap-2">
                  <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                  <span>
                    {generated ? t("checkGenerated") : t("checkBuiltIn")}
                  </span>
                </p>
                {generated && (
                  <p className="flex gap-2">
                    <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                    <span>{t("madeWithAi")}</span>
                  </p>
                )}
              </div>

              <LicenceConfirm
                checked={accepted}
                disabled={pending}
                onCheckedChange={setAccepted}
              />

              {refusal && (
                <p className="text-destructive text-sm" role="alert">
                  {refusal.message}{" "}
                  {refusal.signIn ? (
                    <button
                      className="underline underline-offset-2"
                      onClick={onSignIn}
                      type="button"
                    >
                      {t("signIn")}
                    </button>
                  ) : refusal.href ? (
                    <Link
                      className="underline underline-offset-2"
                      href={refusal.href}
                    >
                      {t("seeIt")}
                    </Link>
                  ) : null}
                </p>
              )}
            </div>

            <DialogFooter>
              <Button onClick={() => onOpenChange(false)} variant="outline">
                {t("cancel")}
              </Button>
              <Button
                disabled={
                  !(accepted && name.trim()) ||
                  pending ||
                  ownLook ||
                  picture.status === "taking"
                }
                onClick={submit}
              >
                {pending && <ModuleOrbit aria-hidden className="size-4" />}
                {pending ? t("publishing") : t("publish")}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default PublishSceneDialog;
