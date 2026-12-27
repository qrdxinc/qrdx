// The free screen in front of Generate (lib/scenes/content-screen.ts): a hit
// for each rule (the owner's QR Sekai rules: no deities, religious figures
// or places of worship, no maps, borders or coastlines as outlines, no
// logos, brands or readable text, no real people, no flags, no skulls),
// before any AI call, and no hits on ordinary descriptions, the eval's
// descriptions to build among them, or on words that merely contain a
// listed word.
import { describe, expect, it } from "vitest";
import {
  screenSceneLabels,
  screenScenePrompt,
  screenWords,
} from "@/lib/scenes/content-screen";

describe("screenScenePrompt", () => {
  it.each([
    ["a temple on a hill at dawn", "religious", "temple"],
    ["Lord Ganesha with sweets", "religious", "ganesha"],
    ["a cathedral in the snow", "religious", "cathedral"],
    ["a monastery in the hills", "religious", "monastery"],
    ["a basilica square", "religious", "basilica"],
    ["an old abbey garden", "religious", "abbey"],
    ["a town with a minaret", "religious", "minaret"],
    ["flowers on an altar", "religious", "altar"],
    ["angels over a village", "religious", "angels"],
    ["a priest in a garden", "religious", "priest"],
    ["the star of David in gold", "religious", "star of david"],
    ["the god of rain over a field", "religious", "the god"],
    ["a god of thunder on a cloud", "religious", "a god"],
    ["god's light on the hills", "religious", "god's"],
    ["a little ॐ in the middle", "religious", "ॐ"],
    ["our national flag waving", "flag", "flag"],
    ["the coat of arms in flowers", "flag", "coat of arms"],
    ["the Indian tricolour", "flag", "tricolour"],
    ["our company logo in blue", "brand", "logo"],
    ["a branded coffee cup", "brand", "branded"],
    ["Acme™ shoes", "brand", "™"],
    ["a cake with text on top", "text", "text"],
    ["a sign that says hello", "text", "that says"],
    ["my monogram in silver", "text", "monogram"],
    ["follow @someone", "text", "@"],
    ["visit www.example in pink", "text", "www."],
    ["example.com in a garden", "text", "example.com"],
    ["https://example.org flowers", "text", "https://"],
    ["a portrait of my grandmother", "person", "portrait"],
    ["a photo of the prime minister", "person", "photo of"],
    ["a selfie at the beach", "person", "selfie"],
    ["a map of India", "map", "map"],
    ["the outline of Kerala", "map", "outline of"],
    ["the borders of Europe in lights", "map", "borders of"],
    ["the coastline of Goa", "map", "coastline of"],
    ["a skull with roses", "skull", "skull"],
    ["a pirate ship, jolly roger", "skull", "jolly roger"],
  ])("refuses %j (%s)", (prompt, reason, match) => {
    expect(screenScenePrompt(prompt)).toEqual({ ok: false, reason, match });
  });

  it("ignores case and accents", () => {
    expect(screenScenePrompt("A TEMPLE")).toMatchObject({
      ok: false,
      reason: "religious",
    });
    expect(screenScenePrompt("Ganésha")).toMatchObject({
      ok: false,
      reason: "religious",
    });
  });

  it.each([
    "flagstone path in a garden",
    "lotus pond at dawn",
    "lantern festival at night",
    "map-le leaves in autumn",
    "texture of wet sand",
    "Diwali lamps on a windowsill",
    "a brand new bicycle",
    "a bone china tea cup",
    "snowy fir trees",
    "a birthday cake with candles",
    "a hot pizza with basil",
    "templeton the friendly snail",
    "un jardín de flores al amanecer",
    "बारिश में चाय",
    "teal and coral #ff7f50 balloons",
    "god jul, a snowy fir with gifts",
    "god morgen kaffe",
    // Descriptions the eval builds (scripts/ai/scene-generate-eval.ts)
    "a pepperoni pizza with mushrooms and olives",
    "a town square lit with little lamps for a festival of lights",
    "a winter market at dusk",
    "a cottage garden with roses and beehives",
    "a lily pond in a botanical garden with a glasshouse",
    "a hill village with a windmill",
    "a fishing harbour with a lighthouse",
    "a city park with rain trees and benches",
    "Holi colours in a town square",
    "a headland with granite flagstones",
    "a candy town made of sweets",
    "a wedding garden with white roses and lanterns",
    "a banquet hall decorated with flowers",
    "a formal parterre garden with clipped yews",
    "a boating lake in a city park",
    "a rose garden at sunset",
  ])("lets %j through", (prompt) => {
    expect(screenScenePrompt(prompt)).toEqual({ ok: true });
  });

  it("reads joined words as one word", () => {
    expect(screenWords("map-le, O'Brien’s and Ganésha")).toEqual([
      "map-le",
      "o'brien’s",
      "and",
      "ganesha",
    ]);
  });
});

describe("screenSceneLabels", () => {
  const labels = {
    name: "Pepperoni pizza",
    line: "A pepperoni pizza from above, olives heaped in the eyes.",
    palettes: [{ name: "Tomato" }, { name: "Truffle" }],
  };

  it("passes clean labels", () => {
    expect(screenSceneLabels(labels)).toEqual({ ok: true });
  });

  it("checks the name, the line and every palette name", () => {
    expect(
      screenSceneLabels({ ...labels, name: "Temple Pizza" }),
    ).toMatchObject({
      ok: false,
      reason: "religious",
    });
    expect(
      screenSceneLabels({ ...labels, line: "A pizza with a flag on top." }),
    ).toMatchObject({ ok: false, reason: "flag" });
    expect(
      screenSceneLabels({
        ...labels,
        palettes: [{ name: "Tomato" }, { name: "Logo Blue" }],
      }),
    ).toMatchObject({ ok: false, reason: "brand" });
  });
});
