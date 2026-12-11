// @vitest-environment jsdom
// A skeleton's sample is laid out but never shown, so its links must not
// prefetch (components/clean/skeleton.tsx): Next's <Link> prefetches what its
// one IntersectionObserver reports in view, so a link inside a sample must
// never be handed to an observer. This renders Next's own app-router <Link>
// (what `next/link` is in app/ pages) inside and outside skeletons.
import Module from "node:module";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

// Before Next's link module loads: it creates its observer once, at import.
const observed = vi.hoisted(() => {
  const targets: Element[] = [];
  class RecordingObserver {
    observe(target: Element) {
      targets.push(target);
    }
    unobserve() {
      // Nothing to stop: nothing is ever reported.
    }
    disconnect() {
      // As above.
    }
    takeRecords() {
      return [];
    }
  }
  globalThis.IntersectionObserver =
    RecordingObserver as unknown as typeof IntersectionObserver;
  return targets;
});

// The app-router <Link> loads React's server-components client by its bare
// name, which only Next's bundler maps (build/create-compiler-aliases.js, the
// browser build); map it the same way for this file. That client reads
// webpack's chunk-name helper as it loads; nothing here loads a chunk.
const webpackGlobal = globalThis as { __webpack_require__?: unknown };
webpackGlobal.__webpack_require__ = { u: () => "" };
const nodeModule = Module as unknown as {
  _resolveFilename: (request: string, ...rest: unknown[]) => string;
};
const resolveFilename = nodeModule._resolveFilename;
nodeModule._resolveFilename = function resolveLikeNext(request, ...rest) {
  return resolveFilename.call(
    this,
    request === "react-server-dom-webpack/client"
      ? "next/dist/compiled/react-server-dom-webpack/client.browser"
      : request,
    ...rest,
  );
};
afterAll(() => {
  nodeModule._resolveFilename = resolveFilename;
  webpackGlobal.__webpack_require__ = undefined;
});

// What `next/link` is in app/ pages; typed as the public component it is.
const Link = (await import("next/dist/client/app-dir/link"))
  .default as unknown as typeof import("next/link").default;
const { PageSkeleton, Skeleton } = await import("@/components/clean/skeleton");

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

// <Link> only needs a mounted router to prefetch; nothing here navigates.
const ROUTER = {} as NonNullable<React.ContextType<typeof AppRouterContext>>;

interface Code {
  id: string;
  name: string;
}
const SAMPLE: Code = { id: "sample-3", name: "Spring menu" };

function CodeRow({ code }: { code: Code }) {
  return <Link href={`/dashboard/harbor/codes/${code.id}`}>{code.name}</Link>;
}

/** A part that watches itself scroll into view, as an animation or a lazy list does. */
const tileSeen = vi.fn();
function Tile() {
  return (
    <div
      data-tile="sample"
      ref={(element) => {
        if (element) {
          new IntersectionObserver(tileSeen).observe(element);
          tileSeen(element.dataset.tile);
        }
      }}
    />
  );
}

const observedHrefs = () =>
  observed.map((target) => target.getAttribute("href"));

describe("links inside a skeleton's sample", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    observed.length = 0;
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  const render = (children: ReactNode) =>
    act(async () =>
      root.render(
        <AppRouterContext.Provider value={ROUTER}>
          {children}
        </AppRouterContext.Provider>,
      ),
    );

  it("are never watched for prefetching; links outside are", async () => {
    await render(
      <>
        <Link href="/dashboard/harbor/codes">All codes</Link>
        <PageSkeleton label="Loading…">
          <CodeRow code={SAMPLE} />
        </PageSkeleton>
      </>,
    );
    const sampleLink = container.querySelector("a[href$='/codes/sample-3']");
    // The sample's link is there (it's measured), inside the hidden copy.
    expect(sampleLink?.closest("[skullet-loading]")).not.toBeNull();
    expect(observedHrefs()).toEqual(["/dashboard/harbor/codes"]);
  });

  it("are left out while loading, and the content's links are watched once it arrives", async () => {
    const view = (code: Code | null) =>
      render(
        <Skeleton data={code} label="Loading codes" sample={SAMPLE}>
          {(loaded: Code) => <CodeRow code={loaded} />}
        </Skeleton>,
      );
    await view(null);
    expect(observedHrefs()).toEqual([]);
    await view({ id: "c_8f2k", name: "Holiday menu" });
    expect(observedHrefs()).toEqual(["/dashboard/harbor/codes/c_8f2k"]);
  });

  it("still lets every other observer see what's inside a sample", async () => {
    await render(
      <PageSkeleton label="Loading…">
        <Tile />
      </PageSkeleton>,
    );
    expect(tileSeen).toHaveBeenCalledWith("sample");
    expect(observed.map((target) => target.getAttribute("data-tile"))).toEqual([
      "sample",
    ]);
  });
});
