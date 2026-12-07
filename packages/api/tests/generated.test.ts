// src/generated/openapi.ts is exactly what openapi-typescript writes from
// today's apps/app/public/openapi.json. After the document changes, run
// `bun run --filter @qrdx/api generate` and commit the result.
import { readFileSync } from "node:fs";
import { expect, it as test } from "vitest";
import { generateTypes, OUTPUT } from "../scripts/openapi-types.ts";

test("the generated types match the OpenAPI document", async () => {
  const committed = readFileSync(OUTPUT, "utf8");
  const fresh = await generateTypes();
  expect(
    committed === fresh,
    "src/generated/openapi.ts is stale: run `bun run --filter @qrdx/api generate`"
  ).toBe(true);
});
