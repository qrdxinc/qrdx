// The image API's SVG response as a tree the /qr-code-api demo can draw one
// element at a time (api-request-demo.tsx): the request streams the real
// response's elements down the left cell while the same elements fill the
// code in the right cell, in the order the engine wrote them. Pure, so the
// page can parse on the server and the test can parse a fixture.

export interface SvgNode {
  /** Pre-order index: the step the element appears at. */
  n: number;
  tag: string;
  attrs: Record<string, string>;
  children: SvgNode[];
  /** The element's opening tag as the response text has it. */
  text: string;
}

const TAG = /<(\/?)([a-zA-Z][\w-]*)([^>]*?)(\/?)>/g;
const ATTR = /([a-zA-Z_:][\w:.-]*)="([^"]*)"/g;

/** The SVG's elements, in document order, as a tree with pre-order indexes. */
export function parseSvg(svg: string): SvgNode {
  const root: SvgNode = { n: -1, tag: "", attrs: {}, children: [], text: "" };
  const stack: SvgNode[] = [root];
  let n = 0;
  for (const match of svg.matchAll(TAG)) {
    const [text, closing, tag, rawAttrs, selfClosing] = match;
    const parent = stack.at(-1) ?? root;
    if (closing) {
      if (stack.length > 1) stack.pop();
      continue;
    }
    const attrs: Record<string, string> = {};
    for (const attr of (rawAttrs ?? "").matchAll(ATTR)) {
      attrs[attr[1] as string] = attr[2] as string;
    }
    const node: SvgNode = {
      n: n++,
      tag: tag as string,
      attrs,
      children: [],
      text,
    };
    parent.children.push(node);
    if (!selfClosing) stack.push(node);
  }
  return root;
}

/** How many elements the tree holds. */
export function countNodes(node: SvgNode): number {
  return node.children.reduce(
    (total, child) => total + countNodes(child),
    node.n >= 0 ? 1 : 0,
  );
}

/** Every element's opening tag, in document order: the lines the demo streams. */
export function svgLines(node: SvgNode): string[] {
  const lines: string[] = [];
  const walk = (current: SvgNode) => {
    if (current.n >= 0) lines.push(current.text);
    for (const child of current.children) walk(child);
  };
  walk(node);
  return lines;
}

/** The `<svg>` element's viewBox, or a square of its width. */
export function viewBoxOf(root: SvgNode): string {
  const svg = root.children.find((child) => child.tag === "svg");
  const size = svg?.attrs.width ?? "512";
  return svg?.attrs.viewBox ?? `0 0 ${size} ${size}`;
}
