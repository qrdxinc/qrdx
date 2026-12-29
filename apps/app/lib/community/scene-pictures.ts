import "server-only";

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { localStoreDir } from "@/lib/ready-art/images";
import {
  isStorageConfigured,
  presignDownload,
  publicUrl,
  putObject,
} from "@/lib/storage/r2";
import {
  SCENE_CARD_PICTURE_MAX_BYTES,
  SCENE_CARD_PICTURE_PX,
} from "./scene-items";

// A QR Sekai scene item's card picture: a still of the scene at an angle,
// taken by the publisher's browser (components/scene/community/capture.ts)
// with QRdx's own link on it, never theirs. The server checks it is an image
// of the fixed size and no heavier than allowed, writes it again as WebP
// (nothing else in the file survives) and stores it in the file store (R2)
// under a key made from the item's id, which never changes. Pages use the
// bucket's public URL when it has one, else this app's route
// (app/community-scenes/[id]/card/route.ts), which redirects to a signed
// URL. In development READY_ART_LOCAL_DIR can stand in for the bucket, as it
// does for the ready-made art. With neither, there is no picture: the card
// shows the palette's swatch.

export interface StoredScenePicture {
  key: string;
  type: "image/webp";
}

const KEY = /^community\/scenes\/[A-Za-z0-9_-]{1,40}\/card\.webp$/;

/** Where an item's picture lives in the store. */
export const scenePictureKey = (itemId: string) =>
  `community/scenes/${itemId}/card.webp`;

export const isScenePictureKey = (key: string) => KEY.test(key);

/** Whether pictures can be kept here (a bucket, or the local stand-in). */
export const scenePicturesStored = () =>
  isStorageConfigured || localStoreDir() !== null;

/** Why a picture was refused (logged, never shown: the card falls back). */
export class ScenePictureError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ScenePictureError";
  }
}

/**
 * The picture as it will be stored: checked (an image, SCENE_CARD_PICTURE_PX
 * square, at most SCENE_CARD_PICTURE_MAX_BYTES) and written again as WebP.
 */
export async function cleanScenePicture(bytes: Uint8Array): Promise<Buffer> {
  if (
    bytes.byteLength === 0 ||
    bytes.byteLength > SCENE_CARD_PICTURE_MAX_BYTES
  ) {
    throw new ScenePictureError(`size ${bytes.byteLength}`);
  }
  const { default: sharp } = await import("sharp");
  let meta: Awaited<ReturnType<ReturnType<typeof sharp>["metadata"]>>;
  try {
    meta = await sharp(bytes).metadata();
  } catch {
    throw new ScenePictureError("not an image");
  }
  if (meta.format !== "webp" && meta.format !== "jpeg") {
    throw new ScenePictureError(`format ${meta.format}`);
  }
  if (
    meta.width !== SCENE_CARD_PICTURE_PX ||
    meta.height !== SCENE_CARD_PICTURE_PX ||
    (meta.pages ?? 1) > 1
  ) {
    throw new ScenePictureError(`size ${meta.width}×${meta.height}`);
  }
  return sharp(bytes).rotate().webp({ quality: 84 }).toBuffer();
}

/** The local stand-in's path for a key, or null outside development. */
function localPath(key: string): string | null {
  const dir = localStoreDir();
  if (!(dir && isScenePictureKey(key))) return null;
  const path = resolve(join(dir, key));
  return path.startsWith(dir + sep) ? path : null;
}

/** Stores a cleaned picture under the item's key. */
export async function storeScenePicture(
  itemId: string,
  webp: Buffer,
): Promise<StoredScenePicture> {
  const key = scenePictureKey(itemId);
  const local = localPath(key);
  if (local) {
    await mkdir(dirname(local), { recursive: true });
    await writeFile(local, webp);
  } else {
    await putObject(key, new Uint8Array(webp), {
      mime: "image/webp",
      cacheControl: "public, max-age=31536000, immutable",
    });
  }
  return { key, type: "image/webp" };
}

/** A stored picture's address for a page. */
export function scenePictureUrl(itemId: string, key: string): string {
  if (isStorageConfigured && !localStoreDir()) {
    const url = publicUrl(key);
    if (url) return url;
  }
  return `/community-scenes/${encodeURIComponent(itemId)}/card`;
}

/** A key's bytes from the local stand-in, or null. */
export async function readLocalScenePicture(
  key: string,
): Promise<Uint8Array | null> {
  const path = localPath(key);
  if (!path) return null;
  try {
    return new Uint8Array(await readFile(path));
  } catch {
    return null;
  }
}

/** A short-lived signed address for a stored picture (the route's redirect). */
export const signedScenePictureUrl = (key: string) =>
  presignDownload(key, { expiresIn: 3600 });

/** The picture an item's facets name, when it's one of ours. */
export function pictureOf(
  facets: Record<string, unknown> | null | undefined,
): StoredScenePicture | null {
  const picture = (facets?.picture ?? null) as { key?: unknown } | null;
  return typeof picture?.key === "string" && isScenePictureKey(picture.key)
    ? { key: picture.key, type: "image/webp" }
    : null;
}
