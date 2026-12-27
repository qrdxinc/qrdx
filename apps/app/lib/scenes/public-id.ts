// A generated scene's public id: 12 base62 characters from the Web Crypto
// CSPRNG (about 71 bits, the alphabet of lib/short-links.ts generateSlug),
// so share links can't be guessed or walked. Uniqueness is the database's
// (generated_scene_public_id_unique): a collision is retried.

const BASE62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
export const SCENE_PUBLIC_ID_LENGTH = 12;

export function newScenePublicId(): string {
  let id = "";
  while (id.length < SCENE_PUBLIC_ID_LENGTH) {
    for (const byte of crypto.getRandomValues(
      new Uint8Array(SCENE_PUBLIC_ID_LENGTH),
    )) {
      // 248 = 62 * 4: skipping larger bytes keeps every character equally likely.
      if (byte < 248 && id.length < SCENE_PUBLIC_ID_LENGTH) {
        id += BASE62[byte % 62];
      }
    }
  }
  return id;
}
