// What POST /v1/codes really answers matches what public/openapi.json says
// it answers, the document every SDK's mock serves: serializeCode's output is
// a `Code`, serializeMinimalCode's (`Prefer: return=minimal`) a
// `CodeSummary`, each with exactly its schema's fields, and createCodes' 201
// schema and examples take both. The SDKs once read minimal answers as full
// codes because the document said so; this keeps the two from drifting.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import type { QrCodeView } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import {
  serializeCode,
  serializeMinimalCode,
} from "@/app/api/v1/codes/_lib/api";

type Json = Record<string, any>;

const document = JSON.parse(
  readFileSync(
    join(import.meta.dirname, "..", "..", "public", "openapi.json"),
    "utf8",
  ),
) as Json;
const components = document.components.schemas as Record<string, Json>;

/** A validator for one of the document's JSON Schemas, `$ref`s resolved. */
function validator(schema: Json) {
  const text = JSON.stringify({ ...schema, $defs: components }).replaceAll(
    "#/components/schemas/",
    "#/$defs/",
  );
  return z.fromJSONSchema(JSON.parse(text));
}

const fieldsOf = (name: string) =>
  Object.keys(components[name]?.properties ?? {}).sort();

const createdMedia = document.paths["/codes"].post.responses["201"].content[
  "application/json"
] as Json;
const createdAnswer = validator(createdMedia.schema);
const code = validator({ $ref: "#/components/schemas/Code" });
const summary = validator({ $ref: "#/components/schemas/CodeSummary" });

const views: QrCodeView[] = [
  {
    id: "cm5code0spring0menu00001",
    slug: "aB3dE5f",
    shortLink: "https://qrdx.dev/q/aB3dE5f",
    defaultShortLink: "https://qrdx.dev/q/aB3dE5f",
    domain: null,
    destinationUrl: "https://example.com/menu",
    kind: "redirect",
    pageId: null,
    title: "Spring menu",
    contentType: "url",
    style: { fgColor: "#111827", bodyPattern: "circle" },
    status: "active",
    scanCount: 128,
    lastScannedAt: new Date("2026-01-12T18:04:11.000Z"),
    archivedAt: null,
    createdAt: new Date("2026-01-05T09:30:00.000Z"),
    updatedAt: new Date("2026-01-05T09:30:00.000Z"),
    organizationId: null,
    createdBy: "user_1",
  },
  // A back-half chosen on a custom domain: no qrdx.dev link, and every
  // other nullable field null or set the other way.
  {
    id: "cm5code0brand0page000002",
    slug: "menu",
    shortLink: "https://go.example.com/menu",
    defaultShortLink: null,
    domain: { id: "dom_1", hostname: "go.example.com", verified: true },
    destinationUrl: "https://qrdx.dev/p/menu",
    kind: "page",
    pageId: "page_1",
    title: null,
    contentType: "links",
    style: null,
    status: "archived",
    scanCount: 0,
    lastScannedAt: null,
    archivedAt: new Date("2026-02-01T00:00:00.000Z"),
    createdAt: new Date("2026-01-05T09:30:00.000Z"),
    updatedAt: new Date("2026-02-01T00:00:00.000Z"),
    organizationId: "org_1",
    createdBy: "user_1",
    preciseLocation: true,
    frozen: true,
  },
];

describe("POST /v1/codes answers match public/openapi.json", () => {
  it.each(views.map((view) => [view.id, view]))(
    "serializeCode(%s) is a Code with exactly the schema's fields",
    (_id, view) => {
      const json = JSON.parse(JSON.stringify(serializeCode(view)));
      expect(code.safeParse(json).error).toBeUndefined();
      expect(Object.keys(json).sort()).toEqual(fieldsOf("Code"));
      expect(createdAnswer.safeParse({ data: json }).success).toBe(true);
      expect(createdAnswer.safeParse({ data: [json, json] }).success).toBe(
        true,
      );
    },
  );

  it.each(views.map((view) => [view.id, view]))(
    "serializeMinimalCode(%s) is a CodeSummary with exactly the schema's fields",
    (_id, view) => {
      const json = JSON.parse(JSON.stringify(serializeMinimalCode(view)));
      expect(summary.safeParse(json).error).toBeUndefined();
      expect(Object.keys(json).sort()).toEqual(fieldsOf("CodeSummary"));
      expect(createdAnswer.safeParse({ data: json }).success).toBe(true);
      expect(createdAnswer.safeParse({ data: [json, json] }).success).toBe(
        true,
      );
      // It isn't a Code: reading it as one is the bug this file guards.
      expect(code.safeParse(json).success).toBe(false);
    },
  );

  it("CodeSummary is the part of Code a minimal answer keeps, field for field", () => {
    for (const field of fieldsOf("CodeSummary")) {
      expect(components.CodeSummary?.properties[field], field).toEqual(
        components.Code?.properties[field],
      );
    }
    expect(components.CodeSummary?.required.sort()).toEqual(
      fieldsOf("CodeSummary"),
    );
  });

  it("has an example of each answer, valid against the schema it stands for", () => {
    const examples = Object.fromEntries(
      Object.entries(createdMedia.examples as Json).map(([name, example]) => [
        name,
        example.value.data,
      ]),
    );
    expect(Object.keys(examples)).toEqual([
      "one",
      "several",
      "oneMinimal",
      "severalMinimal",
    ]);
    expect(code.safeParse(examples.one).success).toBe(true);
    expect(code.safeParse(examples.several[0]).success).toBe(true);
    for (const value of [examples.oneMinimal, examples.severalMinimal[0]]) {
      expect(summary.safeParse(value).success).toBe(true);
      expect(Object.keys(value).sort()).toEqual(fieldsOf("CodeSummary"));
    }
    for (const [name, value] of Object.entries(createdMedia.examples as Json)) {
      expect(createdAnswer.safeParse(value.value).success, name).toBe(true);
    }
  });
});
