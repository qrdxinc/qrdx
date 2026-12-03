// What the document sandbox does for the panel: draws the code into the
// document as paths, or adds its PNG. code.ts hands this to the panel; the
// tests run it against a fake of Adobe's document API (test/fakes).
// https://developer.adobe.com/express/add-ons/docs/references/document-sandbox/document-apis/
// https://developer.adobe.com/express/add-ons/docs/guides/learn/how-to/use-geometry
// https://developer.adobe.com/express/add-ons/docs/guides/learn/how-to/use-images

// biome-ignore lint/correctness/noUndeclaredDependencies: Adobe Express provides it at runtime
import type { ContainerNode, Node, Point } from "express-document-sdk";
// biome-ignore lint/correctness/noUndeclaredDependencies: Adobe Express provides it at runtime
import { constants, editor } from "express-document-sdk";
import type { SandboxApi } from "../core/api";
import type { VectorArt } from "../core/vector";

/**
 * Where a node `width` × `height` goes: the middle of the page (the
 * insertion parent: the artboard the person is on), or its corner when the
 * parent has no size of its own.
 */
function centerIn(parent: ContainerNode, width: number, height: number): Point {
  const size = parent as unknown as { width?: unknown; height?: unknown };
  if (typeof size.width !== "number" || typeof size.height !== "number") {
    return { x: 0, y: 0 };
  }
  return { x: (size.width - width) / 2, y: (size.height - height) / 2 };
}

function insertVector(art: VectorArt): void {
  if (art.layers.length === 0) throw new Error("The code has nothing to draw.");
  const parent = editor.context.insertionParent;
  // Each path keeps the code's own coordinates (createPath doesn't move the
  // shapes it's given), so the paths line up with each other as drawn.
  const paths = art.layers.map((layer) => {
    const path = editor.createPath(layer.d);
    path.fill = editor.makeColorFill(layer.color);
    path.stroke = undefined;
    path.fillRule = constants.FillRule.nonZero;
    return path;
  });
  let node: Node;
  if (paths.length === 1) {
    node = paths[0] as Node;
    parent.children.append(node);
  } else {
    const group = editor.createGroup();
    parent.children.append(group);
    group.children.append(...paths);
    node = group;
  }
  // The code's box is 0,0 to width,height; place that box, not the bounds
  // of what's drawn (a transparent background leaves its corners empty).
  const left = Math.min(...art.layers.map((layer) => layer.bounds.x));
  const top = Math.min(...art.layers.map((layer) => layer.bounds.y));
  const corner = centerIn(parent, art.width, art.height);
  node.setPositionInParent(
    { x: corner.x + left, y: corner.y + top },
    node.topLeftLocal
  );
  editor.context.selection = node;
}

async function insertImage(
  png: Blob,
  width: number,
  height: number
): Promise<void> {
  const bitmap = await editor.loadBitmapImage(png);
  const parent = editor.context.insertionParent;
  await editor.keepContentActiveDuringAsync(
    parent,
    async () => {
      // Nothing more to wait for: the edits go in the callback below.
    },
    () => {
      const image = editor.createImageContainer(bitmap, {
        initialSize: { width, height },
      });
      parent.children.append(image);
      image.setPositionInParent(
        centerIn(parent, width, height),
        image.topLeftLocal
      );
      editor.context.selection = image;
    }
  );
}

export const sandboxApi: SandboxApi = { insertVector, insertImage };
