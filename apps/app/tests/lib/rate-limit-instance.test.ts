// Instance-scoped limiters (createRateLimiter's `instance`) judge in this
// process's memory and never call Upstash, even when credentials are set.
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

const upstash = vi.hoisted(() => {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://upstash.test.invalid");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "test-token");
  return { calls: 0 };
});

vi.mock("../../../../packages/rate-limit/node_modules/@upstash/redis", () => ({
  Redis: class {
    async evalsha() {
      upstash.calls++;
      return [1, 10];
    }
    eval() {
      return this.evalsha();
    }
  },
}));

const { createRateLimiter, slidingWindow } = await import("@repo/rate-limit");

beforeEach(() => {
  upstash.calls = 0;
});

afterAll(() => {
  vi.unstubAllEnvs();
});

describe("instance rate limiters", () => {
  it("enforces the window in memory without calling Upstash", async () => {
    const limiter = createRateLimiter({
      prefix: "qrdx:test-instance",
      limiter: slidingWindow(2, "60 s"),
      instance: true,
    });
    expect((await limiter.limit("ip:1")).success).toBe(true);
    expect((await limiter.limit("ip:1")).success).toBe(true);
    expect((await limiter.limit("ip:1")).success).toBe(false);
    expect((await limiter.limit("ip:2")).success).toBe(true);
    expect(upstash.calls).toBe(0);
  });

  it("still counts a JSON-RPC batch as several requests", async () => {
    const limiter = createRateLimiter({
      limiter: slidingWindow(5, "60 s"),
      instance: true,
    });
    expect(await limiter.limit("mcp:ip:1", 4)).toMatchObject({
      success: true,
      remaining: 1,
    });
    expect((await limiter.limit("mcp:ip:1", 2)).success).toBe(false);
    expect(upstash.calls).toBe(0);
  });
});
