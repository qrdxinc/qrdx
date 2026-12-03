// A fake of Adobe Express's document API (the parts src/sandbox uses), for
// the tests: nodes remember what was set on them, and positions follow the
// documented rules (a path keeps the coordinates of its path data; a group's
// bounds are its children's; setPositionInParent moves the node so the given
// local point lands on the given parent point).

export interface Point {
  x: number;
  y: number;
}

export const FillRule = { nonZero: 0, evenOdd: 1 } as const;

export const constants = { FillRule };

interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export class FakeList {
  readonly items: FakeNode[] = [];
  readonly owner: FakeNode;

  constructor(owner: FakeNode) {
    this.owner = owner;
  }

  append(...nodes: FakeNode[]) {
    for (const node of nodes) {
      node.parent = this.owner;
      this.items.push(node);
    }
  }
}

export class FakeNode {
  readonly kind: string;
  parent: FakeNode | null = null;
  translation: Point = { x: 0, y: 0 };
  protected localBounds: Bounds = { x: 0, y: 0, width: 0, height: 0 };

  constructor(kind: string) {
    this.kind = kind;
  }

  get boundsLocal(): Bounds {
    return this.localBounds;
  }

  get topLeftLocal(): Point {
    return { x: this.boundsLocal.x, y: this.boundsLocal.y };
  }

  /** The node's bounds in its parent's coordinates */
  get boundsInParent(): Bounds {
    const local = this.boundsLocal;
    return {
      ...local,
      x: local.x + this.translation.x,
      y: local.y + this.translation.y,
    };
  }

  setPositionInParent(parentPoint: Point, localRegistrationPoint: Point) {
    this.translation = {
      x: parentPoint.x - localRegistrationPoint.x,
      y: parentPoint.y - localRegistrationPoint.y,
    };
  }
}

/** Bounds of every coordinate pair in M/L/C/Z path data (control points included). */
function pathBounds(d: string): Bounds {
  const numbers = (d.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi) ?? []).map(Number);
  const xs = numbers.filter((_, index) => index % 2 === 0);
  const ys = numbers.filter((_, index) => index % 2 === 1);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return {
    x,
    y,
    width: Math.max(...xs) - x,
    height: Math.max(...ys) - y,
  };
}

export class FakePath extends FakeNode {
  readonly path: string;
  fill: unknown;
  // createPath gives a path a default stroke and no fill.
  stroke: unknown = { type: "default-stroke" };
  fillRule: number = FillRule.nonZero;

  constructor(d: string) {
    super("path");
    if (!d.trim()) throw new Error("createPath: empty path data");
    this.path = d;
    this.localBounds = pathBounds(d);
  }
}

export class FakeGroup extends FakeNode {
  readonly children = new FakeList(this);

  constructor() {
    super("group");
  }

  override get boundsLocal(): Bounds {
    const boxes = this.children.items.map((child) => child.boundsInParent);
    const x = Math.min(...boxes.map((box) => box.x));
    const y = Math.min(...boxes.map((box) => box.y));
    return {
      x,
      y,
      width: Math.max(...boxes.map((box) => box.x + box.width)) - x,
      height: Math.max(...boxes.map((box) => box.y + box.height)) - y,
    };
  }
}

export class FakeImage extends FakeNode {
  readonly bitmap: FakeBitmap;

  constructor(bitmap: FakeBitmap, size: { width: number; height: number }) {
    super("image");
    this.bitmap = bitmap;
    this.localBounds = { x: 0, y: 0, ...size };
  }
}

export class FakeArtboard extends FakeNode {
  readonly children = new FakeList(this);
  width: number;
  height: number;

  constructor(width: number, height: number) {
    super("artboard");
    this.width = width;
    this.height = height;
  }
}

export interface FakeBitmap {
  blob: Blob;
}

interface FakeState {
  insertionParent: FakeArtboard;
  selection: unknown;
  /** Edits made outside keepContentActiveDuringAsync's callback after an await */
  log: string[];
  activeAsync: boolean;
}

export const state: FakeState = {
  insertionParent: new FakeArtboard(1080, 1080),
  selection: undefined,
  log: [],
  activeAsync: false,
};

export function resetFakeDocument(width = 1080, height = 1080) {
  state.insertionParent = new FakeArtboard(width, height);
  state.selection = undefined;
  state.log = [];
  state.activeAsync = false;
}

export const editor = {
  context: {
    get insertionParent() {
      return state.insertionParent;
    },
    get selection() {
      return state.selection;
    },
    set selection(nodes: unknown) {
      state.selection = nodes;
    },
  },
  createPath(d: string) {
    state.log.push("createPath");
    return new FakePath(d);
  },
  createGroup() {
    state.log.push("createGroup");
    return new FakeGroup();
  },
  makeColorFill(color: {
    red: number;
    green: number;
    blue: number;
    alpha: number;
  }) {
    for (const value of Object.values(color)) {
      if (value < 0 || value > 1) throw new Error("Color channels are 0–1");
    }
    return { type: "Color", color: { ...color } };
  },
  loadBitmapImage(blob: Blob): Promise<FakeBitmap> {
    state.log.push("loadBitmapImage");
    if (!(blob instanceof Blob)) {
      return Promise.reject(new Error("loadBitmapImage needs a Blob"));
    }
    return Promise.resolve({ blob });
  },
  createImageContainer(
    bitmap: FakeBitmap,
    options?: { initialSize?: { width: number; height: number } }
  ) {
    state.log.push(
      state.activeAsync ? "createImageContainer:active" : "createImageContainer"
    );
    return new FakeImage(
      bitmap,
      options?.initialSize ?? { width: 100, height: 100 }
    );
  },
  async keepContentActiveDuringAsync<T>(
    _target: unknown,
    asyncLambda: () => Promise<T>,
    afterAsyncCallback: (result: T) => void
  ) {
    const result = await asyncLambda();
    state.activeAsync = true;
    try {
      afterAsyncCallback(result);
    } finally {
      state.activeAsync = false;
    }
  },
};

export type ContainerNode = FakeArtboard | FakeGroup;
export type Node = FakeNode;
