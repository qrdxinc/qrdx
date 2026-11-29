// A member change can change a workspace's plan with no billing event
// (packages/auth/workspace-plan-change.ts): the organization hooks notify
// what the app registered, and a listener's failure never fails the change.
import {
  clearWorkspacePlanChangeListeners,
  notifyWorkspacePlanChange,
  registerWorkspacePlanChangeListener,
} from "@repo/auth/workspace-plan-change";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  clearWorkspacePlanChangeListeners();
  vi.restoreAllMocks();
});

describe("notifyWorkspacePlanChange", () => {
  it("runs every listener with the workspace, once each", async () => {
    const seen: string[] = [];
    const listener = async (id: string) => {
      seen.push(id);
    };
    registerWorkspacePlanChangeListener(listener);
    registerWorkspacePlanChangeListener(listener);
    await notifyWorkspacePlanChange("ws_1");
    expect(seen).toEqual(["ws_1"]);
  });

  it("logs a failing listener and never throws, and skips a missing workspace", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const seen: string[] = [];
    registerWorkspacePlanChangeListener(async () => {
      throw new Error("boom");
    });
    registerWorkspacePlanChangeListener(async (id) => {
      seen.push(id);
    });
    await expect(notifyWorkspacePlanChange("ws_2")).resolves.toBeUndefined();
    expect(seen).toEqual(["ws_2"]);
    expect(error).toHaveBeenCalledTimes(1);
    await notifyWorkspacePlanChange(undefined);
    expect(seen).toEqual(["ws_2"]);
  });
});
