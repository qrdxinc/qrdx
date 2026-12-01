// Content that loads as it nears the screen (components/infinite/deferred):
// one request for every chunk asked for at once, results kept for the
// session, and every chunk of the /community wall loaded exactly once.
import { describe, expect, it, vi } from "vitest";
import { createChunkLoader } from "@/components/infinite/deferred";
import {
  COMMUNITY_WALL,
  chunkRows,
  findWallChunk,
  WALL_ROWS_PER_CHUNK,
  wallChunkKey,
  wallPlacements,
  wallShape,
} from "@/lib/landing/showcase-wall";

describe("createChunkLoader", () => {
  it("asks for every chunk wanted at once in one request", async () => {
    const loadMany = vi.fn(async (keys: string[]) =>
      Object.fromEntries(keys.map((key) => [key, `node ${key}`])),
    );
    const loader = createChunkLoader(loadMany);
    const results = await Promise.all([
      loader.load("a"),
      loader.load("b"),
      loader.load("a"),
    ]);
    expect(results).toEqual(["node a", "node b", "node a"]);
    expect(loadMany).toHaveBeenCalledTimes(1);
    expect(loadMany).toHaveBeenCalledWith(["a", "b"]);
    // Kept for the session: Back shows it without a request.
    expect(loader.cached("a")).toBe("node a");
    expect(loader.cached("c")).toBeUndefined();
  });

  it("fails the chunks that didn't come back, and all of them on an error", async () => {
    const loader = createChunkLoader(async () => ({ a: "node a" }));
    const [a, b] = await Promise.allSettled([
      loader.load("a"),
      loader.load("b"),
    ]);
    expect(a.status).toBe("fulfilled");
    expect(b.status).toBe("rejected");

    const broken = createChunkLoader(async () => {
      throw new Error("offline");
    });
    await expect(broken.load("a")).rejects.toThrow("offline");
    expect(broken.cached("a")).toBeUndefined();
  });
});

describe("/community wall chunks", () => {
  it("cover every row once, in order", () => {
    for (const section of COMMUNITY_WALL) {
      const chunks = chunkRows(section.rows);
      expect(chunks.flat()).toEqual(section.rows);
      expect(chunks.every((rows) => rows.length <= WALL_ROWS_PER_CHUNK)).toBe(
        true,
      );
      chunks.forEach((rows, index) => {
        expect(findWallChunk(wallChunkKey(section.band, index))).toEqual(rows);
      });
      expect(
        findWallChunk(wallChunkKey(section.band, chunks.length)),
      ).toBeUndefined();
    }
    expect(findWallChunk("nope:0")).toBeUndefined();
  });

  it("give placeholders each tile's shape", () => {
    const rows = COMMUNITY_WALL[0]?.rows ?? [];
    const shape = wallShape(rows);
    expect(shape.flatMap((row) => row.halves.flat()).length).toBe(
      wallPlacements(rows).length,
    );
    expect(
      shape.every((row, index) => row.compact === rows[index]?.compact),
    ).toBe(true);
  });
});
