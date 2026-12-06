// The mock refuses what the API would: a passing operation test means the
// request matched the document, not that the mock let everything through.
import { describe, expect, it } from "vitest";
import { createMockApi, FAKE_KEY } from "./mock/mock-api";

const BASE = "https://api.qrdx.test/v1";
const auth = { Authorization: `Bearer ${FAKE_KEY}` };

describe("the mock API", () => {
  it("refuses a body that breaks the schema", async () => {
    const mock = createMockApi();
    const response = await mock.fetch(`${BASE}/codes`, {
      method: "POST",
      headers: { ...auth, "Content-Type": "application/json" },
      body: JSON.stringify({ title: "no destination" }),
    });
    expect(response.status).toBe(400);
    expect(mock.problems.join("\n")).toMatch(/createCodes .*destinationUrl/);
  });

  it("refuses unknown query parameters and bad values", async () => {
    const mock = createMockApi();
    await mock.fetch(`${BASE}/codes?status=deleted&limit=500&quiet_zone=2`, {
      headers: auth,
    });
    const problems = mock.problems.join("\n");
    expect(problems).toMatch(/query status="deleted"/);
    expect(problems).toMatch(/query limit="500"/);
    expect(problems).toMatch(/unknown query parameter quiet_zone/);
  });

  it("refuses a bad header and a body sent as text", async () => {
    const mock = createMockApi();
    await mock.fetch(`${BASE}/codes`, {
      method: "POST",
      headers: { ...auth, Prefer: "return=full", "Content-Type": "text/plain" },
      body: JSON.stringify({ destinationUrl: "https://example.com" }),
    });
    const problems = mock.problems.join("\n");
    expect(problems).toMatch(/header Prefer/);
    expect(problems).toMatch(/body sent as text\/plain/);
  });

  it("answers 401 without a key where the operation needs one", async () => {
    const mock = createMockApi();
    const response = await mock.fetch(`${BASE}/codes`);
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ code: "UNAUTHORIZED" });
    expect(mock.problems).toEqual([]);
  });

  it("refuses paths the document doesn't have", async () => {
    const mock = createMockApi();
    await mock.fetch(`${BASE}/codez`, { headers: auth });
    await mock.fetch("https://api.qrdx.test/codes", { headers: auth });
    expect(mock.problems).toHaveLength(2);
  });
});
