// @vitest-environment jsdom
// The app's skeletons (components/clean/skeleton.tsx) in jsdom, which has no
// layout: nothing is measured, so a reveal is instant and the content is in
// the document as soon as its data is. While loading, the sample sits in an
// aria-hidden, inert copy and the region is busy; tests query by role.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  forgetSkeletonShapes,
  PageSkeleton,
  Skeleton,
  SkeletonProvider,
} from "@/components/clean/skeleton";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

interface Person {
  name: string;
}
const SAMPLE: Person = { name: "Sample Person" };

function Card({ person }: { person: Person }) {
  return <h2>{person.name}</h2>;
}

describe("skeletons", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  const view = (person: Person | null) =>
    act(async () =>
      root.render(
        <SkeletonProvider>
          <Skeleton data={person} label="Loading person" sample={SAMPLE}>
            {(loaded: Person) => <Card person={loaded} />}
          </Skeleton>
        </SkeletonProvider>,
      ),
    );

  it("keeps the sample out of reach while loading, and says so", async () => {
    await view(null);
    const busy = container.querySelector("[aria-busy='true']");
    expect(busy).not.toBeNull();
    expect(container.textContent).toContain("Loading person");
    // The sample is laid out to be measured, hidden from people and focus.
    const sample = [...container.querySelectorAll("h2")].find(
      (heading) => heading.textContent === SAMPLE.name,
    );
    expect(sample?.closest("[aria-hidden='true']")).not.toBeNull();
    expect(sample?.closest("[inert]")).not.toBeNull();
  });

  it("shows the content as soon as the data arrives", async () => {
    await view(null);
    await view({ name: "Noor Castellanos" });
    const headings = [...container.querySelectorAll("h2")].filter(
      (heading) => !heading.closest("[aria-hidden='true']"),
    );
    expect(headings.map((heading) => heading.textContent)).toEqual([
      "Noor Castellanos",
    ]);
    expect(container.querySelector("[aria-busy='true']")).toBeNull();
  });

  it("draws a route's loading view from plain children", async () => {
    await act(async () =>
      root.render(
        <PageSkeleton label="Loading…">
          <Card person={SAMPLE} />
        </PageSkeleton>,
      ),
    );
    expect(container.querySelector("[aria-busy='true']")).not.toBeNull();
    expect(container.textContent).toContain("Loading…");
  });

  it("forgets remembered shapes without throwing", () => {
    expect(() => forgetSkeletonShapes()).not.toThrow();
  });
});
