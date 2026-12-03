// What the document sandbox (src/sandbox/code.ts) offers the panel: the two
// ways a code goes into the document. The panel calls them through
// `addOnUISdk.instance.runtime.apiProxy("documentSandbox")`; Adobe Express
// copies the arguments across (plain objects and Blobs both cross).
// https://developer.adobe.com/express/add-ons/docs/references/document-sandbox/communication/

import type { VectorArt } from "./vector";

export interface SandboxApi {
  /**
   * Draws the code as filled paths (one per color), grouped when there's more
   * than one, in the middle of the page, and selects it.
   */
  insertVector(art: VectorArt): void;
  /**
   * Adds the PNG as an image `width` × `height` (document units) in the
   * middle of the page, and selects it.
   */
  insertImage(png: Blob, width: number, height: number): Promise<void>;
}
