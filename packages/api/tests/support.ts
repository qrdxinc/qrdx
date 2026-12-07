import { afterEach, expect } from "vitest";
import { type ClientOptions, Qrdx } from "../src/index";
import { createMockApi, FAKE_KEY, type MockApi } from "./mock/mock-api";

export const BASE_URL = "https://api.qrdx.test/v1";

/** A client on a fresh mock API; every request must pass the document's rules. */
export function setup(options: ClientOptions = {}): {
  qrdx: Qrdx;
  mock: MockApi;
} {
  const mock = createMockApi();
  mocks.push(mock);
  const qrdx = new Qrdx({
    apiKey: FAKE_KEY,
    baseUrl: BASE_URL,
    fetch: mock.fetch,
    ...options,
  });
  return { qrdx, mock };
}

const mocks: MockApi[] = [];

afterEach(() => {
  const problems = mocks.flatMap((mock) => mock.problems);
  mocks.length = 0;
  expect(problems).toEqual([]);
});

export const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
