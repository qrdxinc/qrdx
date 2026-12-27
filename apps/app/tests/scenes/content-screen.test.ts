// The free screen in front of Generate (lib/scenes/content-screen.ts): a hit
// for each rule, before any AI call, and no hits on ordinary descriptions
// that merely contain a listed word inside another word.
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
    ["the star of David in gold", "religious", "star of david"],
    ["the god of rain over a field", "religious", "the god"],
    ["a god of thunder on a cloud", "religious", "a god"],
    ["god's light on the hills", "religious", "god's"],
    ["a little ॐ in the middle", "religious", "ॐ"],
    ["our national flag waving", "flag", "flag"],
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
    name: "Snowy Fir",
    line: "A calm fir under fresh snow.",
    palettes: [{ name: "Pine" }, { name: "Frost" }],
  };

  it("passes clean labels", () => {
    expect(screenSceneLabels(labels)).toEqual({ ok: true });
  });

  it("checks the name, the line and every palette name", () => {
    expect(screenSceneLabels({ ...labels, name: "Temple Fir" })).toMatchObject({
      ok: false,
      reason: "religious",
    });
    expect(
      screenSceneLabels({ ...labels, line: "A fir with a flag on top." }),
    ).toMatchObject({ ok: false, reason: "flag" });
    expect(
      screenSceneLabels({
        ...labels,
        palettes: [{ name: "Pine" }, { name: "Logo Blue" }],
      }),
    ).toMatchObject({ ok: false, reason: "brand" });
  });
});
