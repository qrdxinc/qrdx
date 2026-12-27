// The generated_scene table's defaults (packages/database/schema.ts) match
// what the app writes (the spec version and the kit, from their constants),
// and the fake table the scene tests use (./fixtures.ts sceneDefaults)
// matches the schema, so a default that moves fails here first.
import { generatedScene } from "@repo/database/schema";
import { getTableConfig } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import { SCENE_SPEC_VERSION } from "@/components/scene/generated/spec";
import { SCENE_KIT } from "@/lib/scenes/config";
import { sceneDefaults } from "./fixtures";

const columns = getTableConfig(generatedScene).columns;
const column = (name: string) => {
  const found = columns.find((c) => c.name === name);
  if (!found) throw new Error(`generated_scene has no ${name}`);
  return found;
};

describe("generated_scene's defaults", () => {
  it("default to the spec version and kit the app writes", () => {
    expect(column("spec_version").default).toBe(SCENE_SPEC_VERSION);
    expect(column("kit").default).toBe(SCENE_KIT);
    expect([SCENE_SPEC_VERSION, SCENE_KIT]).toEqual([2, "sekai"]);
  });

  it("are the fake table's, column by column", () => {
    const fake = sceneDefaults();
    for (const c of columns) {
      const key = Object.entries(generatedScene).find(
        ([, value]) => value === c,
      )?.[0];
      if (!key) throw new Error(`No key for ${c.name}`);
      if (c.hasDefault && typeof c.default !== "object") {
        // A plain value: the fake must give the same
        expect([c.name, fake[key]]).toEqual([c.name, c.default]);
      } else if (c.hasDefault) {
        // defaultNow() (an SQL default): the fake gives a time
        expect([c.name, fake[key] instanceof Date]).toEqual([c.name, true]);
      } else if (!(c.notNull || c.primary)) {
        // Nullable with no default: Postgres writes null
        expect([c.name, fake[key]]).toEqual([c.name, null]);
      }
    }
  });
});
