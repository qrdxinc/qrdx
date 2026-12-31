import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  noteRedisIssue,
  redisQuotaBlocked,
  resetRedisIssueStateForTests,
} from "@/lib/redis-issue";

beforeEach(() => {
  resetRedisIssueStateForTests();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  resetRedisIssueStateForTests();
});

describe("noteRedisIssue", () => {
  it("logs a Redis failure once per event until the gap passes", () => {
    noteRedisIssue("cron.record_failed", new Error("fetch failed"));
    noteRedisIssue("cron.record_failed", new Error("fetch failed"));
    expect(console.error).toHaveBeenCalledTimes(1);
    expect(redisQuotaBlocked()).toBe(false);
  });

  it("skips later Redis bookkeeping after a quota refusal", () => {
    noteRedisIssue(
      "cron.record_failed",
      new Error(
        "ERR max requests limit exceeded. Limit: 500000, Usage: 500003",
      ),
    );
    expect(redisQuotaBlocked()).toBe(true);
    expect(console.error).toHaveBeenCalledTimes(1);
  });
});
