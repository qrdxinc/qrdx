"use client";

import { type ReactNode, Suspense } from "react";
import { loadCommunityChunks } from "@/app/(app)/(home)/community/actions";
import { Skeleton } from "@/components/clean/skeleton";
import {
  createChunkLoader,
  DeferredButton,
  type DeferredLabels,
  useDeferredChunk,
} from "@/components/infinite/deferred";
import { WallPlaceholder } from "@/components/showcase/wall-placeholder";
import type { WallShapeRow } from "@/lib/landing/showcase-wall";
import { SampleRow } from "./community-skeletons";

// Community content past the first screen, loaded as it nears the screen,
// all that does so at once in one request
// (app/(app)/(home)/community/actions.tsx): the overview's lower rows of
// cards, and the "Made with QRdx" wall's later rows. Until then each is a
// skeleton of its exact size (components/clean/skeleton.tsx), measured from
// a sample row (./community-skeletons.tsx, shared with the overview's
// skeleton) or the wall's tiles, and the content comes in over it. As
// components/infinite/deferred.tsx's Deferred, with the reveal: the button
// that loads it by hand (and says when it failed) sits on the skeleton.

const loader = createChunkLoader(loadCommunityChunks);

/** A loaded chunk, as the skeleton holds it (its sample is one too). */
interface Chunk {
  node: ReactNode;
  /** The sample's: measured as it is, never waited on */
  sample?: true;
}

function DeferredSkeleton({
  chunkKey,
  sample,
  labels,
}: {
  chunkKey: string;
  /** Laid out unseen, the size the content will be, and drawn as bars */
  sample: ReactNode;
  labels: DeferredLabels;
}) {
  const { content, status, ref, load } = useDeferredChunk<HTMLDivElement>(
    chunkKey,
    loader,
  );
  return (
    <div
      className="relative"
      data-deferred={chunkKey}
      data-deferred-status={content ? "loaded" : status}
      ref={ref}
    >
      <Skeleton<Chunk>
        data={content}
        label={labels.loading}
        sample={{ node: sample, sample: true }}
      >
        {(chunk) =>
          chunk.sample ? (
            chunk.node
          ) : (
            // A chunk can name browser code not loaded yet (a frame's
            // drawing): it waits here, under the same skeleton, rather
            // than at the page's loading boundary, which would fold the
            // page away until it came.
            <Suspense
              fallback={
                <Skeleton label={labels.loading} loading>
                  {sample}
                </Skeleton>
              }
            >
              {chunk.node}
            </Suspense>
          )
        }
      </Skeleton>
      {!content && (
        <DeferredButton labels={labels} load={load} status={status} />
      )}
    </div>
  );
}

/** A chunk of the wall's rows. */
export function DeferredWallRows({
  chunkKey,
  shape,
  labels,
}: {
  /** "<band>:<index>" (lib/landing/showcase-wall.ts, wallChunkKey) */
  chunkKey: string;
  shape: WallShapeRow[];
  labels: DeferredLabels;
}) {
  return (
    <DeferredSkeleton
      chunkKey={`wall:${chunkKey}`}
      labels={labels}
      sample={<WallPlaceholder shape={shape} />}
    />
  );
}

/** One of the overview's rows (lib/community/home.ts). */
export function DeferredRow({
  row,
  count,
  kind,
  labels,
}: {
  row: string;
  /** How many cards the row has, for its skeleton */
  count: number;
  kind: "cards" | "ranked" | "makers";
  labels: DeferredLabels;
}) {
  return (
    <DeferredSkeleton
      chunkKey={`row:${row}`}
      labels={labels}
      sample={<SampleRow count={count} kind={kind} />}
    />
  );
}
