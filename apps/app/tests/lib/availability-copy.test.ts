// Editor copy names only the providers this deployment offers, and a line
// whose list is empty is dropped.
import { describe, expect, it } from "vitest";
import {
  linkSourcesHint,
  listNames,
  sourcesHint,
} from "@/lib/availability-copy";

const shortener = (name: string) => ({
  name,
  capability: "short-links" as const,
});
const picker = (name: string) => ({ name, capability: "files" as const });

describe("listNames", () => {
  it("joins one, two or more names", () => {
    expect(listNames([])).toBe("");
    expect(listNames(["Bitly"])).toBe("Bitly");
    expect(listNames(["Bitly", "Rebrandly"])).toBe("Bitly or Rebrandly");
    expect(listNames(["A", "B", "C"], "and")).toBe("A, B and C");
  });
});

describe("linkSourcesHint", () => {
  it("names every offered shortener and file picker", () => {
    expect(
      linkSourcesHint([
        shortener("Bitly"),
        shortener("Rebrandly"),
        shortener("Short.io"),
        picker("Dropbox"),
        picker("OneDrive"),
        picker("Notion"),
      ]),
    ).toBe(
      "Shorten with Bitly, Rebrandly or Short.io, or pick a file from Dropbox, OneDrive or Notion",
    );
  });

  it("names only what production offers", () => {
    expect(
      linkSourcesHint([
        shortener("Bitly"),
        shortener("Rebrandly"),
        shortener("Short.io"),
        picker("Dropbox"),
      ]),
    ).toBe(
      "Shorten with Bitly, Rebrandly or Short.io, or pick a file from Dropbox",
    );
  });

  it("drops the half with nothing in it, and the line when both are empty", () => {
    expect(linkSourcesHint([shortener("Bitly")])).toBe("Shorten with Bitly");
    expect(linkSourcesHint([picker("Dropbox")])).toBe(
      "Pick a file from Dropbox",
    );
    expect(linkSourcesHint([])).toBeNull();
  });
});

describe("sourcesHint", () => {
  it("names the offered sources, or drops the line", () => {
    expect(sourcesHint(["Stripe", "Shopify"])).toBe(
      "Pick from Stripe or Shopify",
    );
    expect(sourcesHint(["Cal.com"])).toBe("Pick from Cal.com");
    expect(sourcesHint([])).toBeNull();
  });
});
