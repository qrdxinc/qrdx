// QR Sekai's (/sekai) link rules (lib/scene-link.ts): which links a scene
// takes, and the share link's hash, which carries the link so it never
// reaches a server.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  BACKDROP_IDS,
  COMBINATION_COUNT,
  countCombinations,
  DEFAULT_HERO,
  defaultChoice,
  generatedChoice,
  HERO_CHOICES,
  HERO_IDS,
  hasOwnWeather,
  ISLAND_HEROES,
  isIslandHero,
  isPlainHero,
  isReleasedScene,
  LIGHT_IDS,
  PLAIN_HEROES,
  RELEASED_SCENE_MESSAGES,
  RELEASED_SCENES,
  SKY_IDS,
  shuffleChoice,
} from "@/components/scene/catalog";
import { SCENES } from "@/components/scene/scenes";
import {
  DEFAULT_SCENE,
  decodeSceneHash,
  decodeSceneQuery,
  encodeSceneHash,
  encodeSceneQuery,
  isSceneId,
  parseSceneLink,
  SCENE_IDS,
  SCENE_LINK_MAX,
} from "@/lib/scene-link";

// Generate's release switch (packages/availability/releases.ts; it ships
// on): forced off for the built-in scenes' links, so they hold either way,
// and on where a test reads a generated scene's link
const release = vi.hoisted(() => ({ generate: false }));
vi.mock("@repo/availability/releases", () => ({
  get SCENE_GENERATE_RELEASED() {
    return release.generate;
  },
}));

/**
 * A released scene other than the default: the last on the list. (The list
 * may shrink to the castle and Diwali for a release; these tests take
 * whatever it holds.)
 */
const OTHER_SCENE = RELEASED_SCENES.at(-1) ?? DEFAULT_HERO;

/** An https link of exactly `length` characters. */
const linkOf = (length: number) => {
  const head = "https://example.com/";
  return head + "a".repeat(length - head.length);
};

describe("parseSceneLink", () => {
  it("takes http and https links exactly as typed", () => {
    for (const link of [
      "https://qrdx.dev",
      "http://example.com/menu?table=4#top",
      "https://example.com:8443/path",
      "http://localhost:3000/a",
      "https://user@example.com/x",
      "https://[::1]:8080/",
      "https://example.com/a%20b?q=1&r=two",
      "https://example.com/UpperCase/Path",
    ]) {
      expect(parseSceneLink(link), link).toEqual({ ok: true, link });
    }
  });

  it("trims the whitespace around a link and nothing else", () => {
    expect(parseSceneLink("  https://qrdx.dev/a  ")).toEqual({
      ok: true,
      link: "https://qrdx.dev/a",
    });
    expect(parseSceneLink("\n\thttps://qrdx.dev\r\n")).toEqual({
      ok: true,
      link: "https://qrdx.dev",
    });
  });

  it("keeps an uppercase scheme as typed", () => {
    expect(parseSceneLink("HTTPS://EXAMPLE.COM/Menu")).toEqual({
      ok: true,
      link: "HTTPS://EXAMPLE.COM/Menu",
    });
    expect(parseSceneLink("Http://example.com")).toEqual({
      ok: true,
      link: "Http://example.com",
    });
  });

  it("keeps unicode as typed, never punycoded or escaped", () => {
    for (const link of [
      "https://bücher.example/straße",
      "https://example.com/日本語",
      "https://example.com/🎁",
    ]) {
      expect(parseSceneLink(link), link).toEqual({ ok: true, link });
    }
  });

  it("refuses nothing at all as empty", () => {
    for (const input of ["", " ", "\n\t "]) {
      expect(parseSceneLink(input), JSON.stringify(input)).toEqual({
        ok: false,
        reason: "empty",
      });
    }
  });

  it("refuses words, paths and addresses that aren't written out as links", () => {
    for (const input of [
      "hello",
      "qrdx.dev",
      "www.example.com/menu",
      "/relative/path",
      "../up",
      "?q=1",
      "#hash",
      "https://",
      "https://exa mple.com",
      "https://example.com/a b",
      "https:example.com",
      "https:/example.com",
      "https:///example.com",
    ]) {
      expect(parseSceneLink(input), input).toEqual({
        ok: false,
        reason: "not-a-link",
      });
    }
  });

  it("refuses every scheme but http and https", () => {
    for (const input of [
      "javascript:alert(1)",
      "JAVASCRIPT:alert(1)",
      "data:text/html,<p>hi</p>",
      "mailto:someone@example.com",
      "ftp://example.com/file",
      "file:///etc/passwd",
      "tel:+15550100",
      "ws://example.com",
      "localhost:3000",
    ]) {
      expect(parseSceneLink(input), input).toEqual({
        ok: false,
        reason: "not-http",
      });
    }
  });

  it(`takes ${SCENE_LINK_MAX} characters and refuses one more`, () => {
    expect(SCENE_LINK_MAX).toBe(300);
    const longest = linkOf(SCENE_LINK_MAX);
    expect(longest).toHaveLength(300);
    expect(parseSceneLink(longest)).toEqual({ ok: true, link: longest });
    expect(parseSceneLink(linkOf(SCENE_LINK_MAX + 1))).toEqual({
      ok: false,
      reason: "too-long",
    });
    // The whitespace trimmed off doesn't count.
    expect(parseSceneLink(`  ${longest}  `)).toEqual({
      ok: true,
      link: longest,
    });
  });

  it("counts characters, so an emoji is one", () => {
    const head = "https://example.com/";
    const emoji = head + "🎁".repeat(SCENE_LINK_MAX - head.length);
    expect(Array.from(emoji)).toHaveLength(300);
    expect(parseSceneLink(emoji).ok).toBe(true);
    expect(parseSceneLink(`${emoji}🎁`)).toEqual({
      ok: false,
      reason: "too-long",
    });
  });
});

describe("the scenes' ids", () => {
  it("are every scene in code, in their order", () => {
    expect([...HERO_IDS]).toEqual(Object.keys(SCENES));
    expect([...HERO_IDS]).toEqual([
      "seasons",
      "flowers",
      "village",
      "cake",
      "lighthouse",
      "samosa",
      "pizza",
      "diwali",
      "bengaluru",
      "backwaters",
      "bonsai",
      "biryani",
      "dosa",
      "chai",
      "burger",
      "ramen",
      "sweets",
      "holi",
      "eid",
      "pongal",
      "onam",
      "lunar",
      "halloween",
      "wedding",
      "balloons",
      "monsoon",
      "beach",
      "sunflower",
      "lotus",
      "cactus",
      "banyan",
      "rajasthan",
      "kashmir",
      "goa",
      "gujarat",
      "tamil-nadu",
      "punjab",
      "sikkim-tea",
      "himachal",
      "delhi",
      "west-bengal",
      "mumbai",
      "jaipur",
      "paris",
      "new-york",
      "tokyo",
      "london",
      "carousel",
      "hot-air-balloons",
      "castle",
      "rocket",
      "treasure-island",
    ]);
    for (const id of HERO_IDS) expect(SCENES[id].id).toBe(id);
  });

  it("on the page are the released ones: the castle first, then those ready of pizza, Diwali, the cake and chai", () => {
    expect(RELEASED_SCENES[0]).toBe("castle");
    expect(new Set(RELEASED_SCENES).size).toBe(RELEASED_SCENES.length);
    for (const id of RELEASED_SCENES) {
      expect(
        [
          "castle",
          "pizza",
          "diwali",
          "cake",
          "lighthouse",
          "flowers",
          "village",
          "chai",
          "bengaluru",
          "rocket",
        ],
        id,
      ).toContain(id);
    }
    expect([...SCENE_IDS]).toEqual([...RELEASED_SCENES]);
    for (const id of SCENE_IDS) {
      expect(HERO_IDS).toContain(id);
      expect(isSceneId(id)).toBe(true);
    }
    // The page opens on the castle
    expect(DEFAULT_SCENE).toBe("castle");
    expect(DEFAULT_HERO).toBe("castle");
    expect(defaultChoice().scene).toBe("castle");
  });

  it("send the browser only the released scenes' copy", () => {
    expect(RELEASED_SCENE_MESSAGES).toEqual(
      RELEASED_SCENES.map((id) => `qrScenes.scenes.${id}`),
    );
    expect(RELEASED_SCENE_MESSAGES[0]).toBe("qrScenes.scenes.castle");
  });

  it("refuse anything else", () => {
    // The first round's scenes are gone; so are the pixel tree, maple and
    // blossom, which seasons covers
    for (const value of [
      "",
      "rooftops",
      "tree",
      "maple",
      "blossom",
      "Village",
      "Castle",
      "toString",
      null,
      1,
    ]) {
      expect(isSceneId(value), String(value)).toBe(false);
    }
  });

  it("refuse every scene that's in code but not released", () => {
    const hidden = HERO_IDS.filter((id) => !isReleasedScene(id));
    expect(hidden.length).toBe(HERO_IDS.length - RELEASED_SCENES.length);
    for (const id of hidden) expect(isSceneId(id), id).toBe(false);
  });
});

describe("the share link's hash", () => {
  it("carries the link alone, escaped", () => {
    expect(encodeSceneHash({ link: "https://qrdx.dev/a?b=1&c=2" })).toBe(
      "#link=https%3A%2F%2Fqrdx.dev%2Fa%3Fb%3D1%26c%3D2",
    );
    expect(encodeSceneHash({})).toBe("");
  });

  it("comes back as it went in", () => {
    for (const link of [
      "https://qrdx.dev",
      "http://example.com/menu?table=4&lang=en#top",
      "HTTPS://EXAMPLE.COM/a+b%20c",
      "https://bücher.example/straße?q=🎁",
      linkOf(SCENE_LINK_MAX),
    ]) {
      const hash = encodeSceneHash({ link });
      expect(decodeSceneHash(hash), hash).toEqual({ link });
      expect(decodeSceneHash(hash.slice(1))).toEqual({ link });
    }
  });

  it("still reads a scene from an older share link's hash", () => {
    expect(
      decodeSceneHash(`#scene=${OTHER_SCENE}&link=https%3A%2F%2Fqrdx.dev`),
    ).toEqual({
      scene: OTHER_SCENE,
      link: "https://qrdx.dev",
    });
    // A scene that's gone, or hidden in this release: the link alone
    for (const scene of ["rooftops", "samosa", "bonsai"]) {
      expect(
        decodeSceneHash(`#scene=${scene}&link=https%3A%2F%2Fqrdx.dev`),
      ).toEqual({
        link: "https://qrdx.dev",
      });
    }
  });

  it("reads nothing from an empty or foreign hash", () => {
    for (const hash of ["", "#", "#top", "#a=1&b=2", "#link=&scene="]) {
      expect(decodeSceneHash(hash), hash).toEqual({});
    }
  });

  it("drops a link that a scene wouldn't take", () => {
    for (const link of [
      "javascript:alert(1)",
      "data:text/html,hi",
      "mailto:a@example.com",
      "qrdx.dev",
      "/relative",
      linkOf(SCENE_LINK_MAX + 1),
    ]) {
      expect(
        decodeSceneHash(`#${new URLSearchParams({ link })}`),
        link,
      ).toEqual({});
    }
  });

  it("trims a link written into the hash by hand", () => {
    expect(decodeSceneHash("#link=%20https%3A%2F%2Fqrdx.dev%20")).toEqual({
      link: "https://qrdx.dev",
    });
  });
});

describe("the combination in the query", () => {
  it("is readable and comes back as it went in, for every combination the page offers", () => {
    let count = 0;
    for (const scene of RELEASED_SCENES) {
      for (const colour of HERO_CHOICES[scene].colours) {
        for (const frame of HERO_CHOICES[scene].frames) {
          // A plain hero offers no light or sky: only its own; so does one
          // that brings its own weather
          const plain = isPlainHero(scene) || hasOwnWeather(scene);
          const lights = plain
            ? [HERO_CHOICES[scene].defaults.light]
            : LIGHT_IDS;
          // A sky island offers the light but no sky
          const skies =
            plain || isIslandHero(scene)
              ? [HERO_CHOICES[scene].defaults.sky]
              : SKY_IDS;
          for (const light of lights) {
            for (const sky of skies) {
              for (const backdrop of BACKDROP_IDS) {
                const choice = { scene, colour, frame, light, sky, backdrop };
                const query = encodeSceneQuery(choice);
                expect(decodeSceneQuery(query)).toEqual(choice);
                count++;
              }
            }
          }
        }
      }
    }
    expect(count).toBe(COMBINATION_COUNT);
    expect(
      encodeSceneQuery({
        scene: "cake",
        colour: "berry",
        light: "night",
        frame: "fine",
        sky: "petals",
        backdrop: "night",
      }),
    ).toBe(
      "?scene=cake&colour=berry&light=night&frame=fine&sky=petals&backdrop=night",
    );
  });

  it("falls back to the defaults, value by value", () => {
    expect(decodeSceneQuery("")).toEqual(defaultChoice());
    expect(
      decodeSceneQuery(
        `?scene=${OTHER_SCENE}&colour=moss&light=dusk&frame=wall&sky=hail`,
      ),
    ).toEqual(defaultChoice(OTHER_SCENE));
    expect(decodeSceneQuery("scene=rooftops&light=night")).toEqual({
      ...defaultChoice(),
      light: "night",
      // An older link has no backdrop: the one its light suggests
      backdrop: "night",
    });
    expect(
      decodeSceneQuery(`?scene=${OTHER_SCENE}&light=night&backdrop=sage`)
        .backdrop,
    ).toBe("sage");
  });

  it("opens the default scene for a scene that's in code but not released", () => {
    const hidden = HERO_IDS.filter((id) => !isReleasedScene(id));
    for (const scene of hidden) {
      const { colours, frames, defaults } = HERO_CHOICES[scene];
      const decoded = decodeSceneQuery(
        `?scene=${scene}&colour=${colours[0]}&light=night&frame=${frames[0]}&sky=${defaults.sky}&backdrop=sage`,
      );
      expect(decoded.scene, scene).toBe(DEFAULT_SCENE);
      // Its other values stay only where the default scene has them
      expect(HERO_CHOICES[DEFAULT_SCENE].colours).toContain(decoded.colour);
      expect(HERO_CHOICES[DEFAULT_SCENE].frames).toContain(decoded.frame);
      expect(decoded.light).toBe("night");
      expect(decoded.backdrop).toBe("sage");
    }
    expect(decodeSceneQuery("?scene=bonsai")).toEqual(defaultChoice());
  });

  it("shuffles only among the released scenes", () => {
    const seen = new Set<string>();
    for (let k = 0; k < 300; k++) {
      let n = k;
      // A spread of values in [0, 1), without Math.random
      const rand = () => {
        n = (n * 9301 + 49_297) % 233_280;
        return n / 233_280;
      };
      seen.add(shuffleChoice(rand).scene);
    }
    expect([...seen].sort()).toEqual([...RELEASED_SCENES].sort());
  });

  it("counts the page's combinations from the released scenes", () => {
    // Every released scene is an island: 3 looks, 1 frame, 3 lights and 6
    // backdrops each
    expect(COMBINATION_COUNT).toBe(countCombinations(RELEASED_SCENES));
    expect(COMBINATION_COUNT).toBe(RELEASED_SCENES.length * 3 * 1 * 3 * 6);
  });

  it("counts every scene's combinations from the lists", () => {
    const plain = HERO_IDS.filter(isPlainHero).length;
    expect(plain).toBe(PLAIN_HEROES.length);
    // The leafy scenes bring their own light and air
    const weather = HERO_IDS.filter(hasOwnWeather);
    expect(weather).toEqual([
      "seasons",
      "samosa",
      "backwaters",
      "bonsai",
      "biryani",
      "dosa",
      "burger",
      "ramen",
      "sweets",
      "holi",
      "eid",
      "pongal",
      "onam",
      "lunar",
      "halloween",
      "wedding",
      "balloons",
      "monsoon",
      "beach",
      "sunflower",
      "lotus",
      "cactus",
      "banyan",
      "rajasthan",
      "kashmir",
      "goa",
      "gujarat",
      "tamil-nadu",
      "punjab",
      "sikkim-tea",
      "himachal",
      "west-bengal",
      "carousel",
      "hot-air-balloons",
      "treasure-island",
    ]);
    // The sky islands offer the light, and no sky
    const islands = HERO_IDS.filter(isIslandHero);
    expect(islands).toEqual([
      "flowers",
      "village",
      "cake",
      "lighthouse",
      "pizza",
      "diwali",
      "bengaluru",
      "chai",
      "castle",
      "rocket",
    ]);
    expect(islands.length).toBe(ISLAND_HEROES.length);
    // Their own looks: 4 seasons, 3 each for the rest
    const choices = weather.map((id) => HERO_CHOICES[id].colours.length);
    expect(choices).toEqual([4, ...new Array(34).fill(3)]);
    // Every other scene: 6 palettes, 3 frames, 3 lights, 5 skies, 6 backdrops.
    // A plain one: 6 palettes, 1 frame, 6 backdrops.
    // One in the organic look brings its own weather and offers its own
    // looks, 1 frame and 6 backdrops.
    // An island: its 3 looks, 1 frame, 3 lights and 6 backdrops.
    expect(countCombinations(HERO_IDS)).toBe(
      (HERO_IDS.length - plain - weather.length - islands.length) *
        6 *
        3 *
        3 *
        5 *
        6 +
        plain * 6 * 6 +
        (34 * 3 + 4) * 6 +
        islands.length * 3 * 3 * 6,
    );
  });
});

describe("a generated scene in the query, once Generate is released", () => {
  const id = "a1B2c3D4e5F6";
  beforeAll(() => {
    release.generate = true;
  });
  afterAll(() => {
    release.generate = false;
  });

  it("names it by id, safety level, palette, light and backdrop, and nothing else", () => {
    const choice = generatedChoice(id, {
      backdrop: "sage",
      colour: "p2",
      light: "golden",
      safety: 3,
    });
    const query = encodeSceneQuery(choice);
    expect(query).toBe(`?gen=${id}&s=3&colour=p2&light=golden&backdrop=sage`);
    expect(query).not.toMatch(/scene=|frame=|sky=/);
    expect(decodeSceneQuery(query)).toEqual(choice);
  });

  it("comes back as it went in, for every level, palette, light and backdrop", () => {
    for (const safety of [0, 1, 2, 3] as const) {
      for (const colour of ["p0", "p1", "p2"]) {
        for (const light of LIGHT_IDS) {
          for (const backdrop of BACKDROP_IDS) {
            const choice = generatedChoice(id, {
              backdrop,
              colour,
              light,
              safety,
            });
            expect(choice.light).toBe(light);
            expect(decodeSceneQuery(encodeSceneQuery(choice))).toEqual(choice);
          }
        }
      }
    }
  });

  it("falls back value by value: level 0, the first palette, day, the default backdrop", () => {
    const plain = generatedChoice(id);
    expect(decodeSceneQuery(`?gen=${id}`)).toEqual(plain);
    expect(plain).toMatchObject({
      colour: "p0",
      gen: id,
      light: "day",
      safety: 0,
      sky: "none",
    });
    expect(
      decodeSceneQuery(`?gen=${id}&s=4&colour=p3&light=dusk&backdrop=moon`),
    ).toEqual(plain);
    expect(decodeSceneQuery(`?gen=${id}&s=-1`).safety).toBe(0);
    expect(decodeSceneQuery(`?gen=${id}&s=1.5`).safety).toBe(0);
    expect(decodeSceneQuery(`?gen=${id}&colour=berry`).colour).toBe("p0");
  });

  it("reads gen only when it is a public id; otherwise the link decodes as before", () => {
    for (const bad of [
      "",
      "a1B2c3D4e5F",
      "a1B2c3D4e5F6a",
      "a1B2c3D4e5F-",
      "../../etc/pas",
      "a1B2c3D4e5F%",
    ]) {
      const query = `?gen=${encodeURIComponent(bad)}&s=2&scene=cake&colour=berry`;
      const decoded = decodeSceneQuery(query);
      expect(decoded.gen).toBeUndefined();
      expect(decoded.safety).toBeUndefined();
      expect(decoded).toEqual(decodeSceneQuery("?scene=cake&colour=berry"));
    }
  });

  it("wins over a built-in scene named next to it, keeping its own light", () => {
    const decoded = decodeSceneQuery(
      `?scene=cake&gen=${id}&colour=berry&light=night&sky=snow`,
    );
    expect(decoded).toEqual(generatedChoice(id, { light: "night" }));
  });

  it("leaves a built-in scene's link exactly as it was", () => {
    const choice = defaultChoice(OTHER_SCENE);
    expect(encodeSceneQuery(choice)).not.toContain("gen=");
    expect(encodeSceneQuery(choice)).not.toContain("s=");
    expect(decodeSceneQuery(encodeSceneQuery(choice))).toEqual(choice);
    expect(decodeSceneQuery(encodeSceneQuery(choice)).gen).toBeUndefined();
  });
});

describe("the editor's option names", () => {
  it("have an English message for every scene, colour, frame, light and sky", async () => {
    const { default: messages } = await import("@/messages/en.json");
    const editor = messages.qrScenes.editor as unknown as Record<
      string,
      Record<string, unknown>
    >;
    const scenes = messages.qrScenes.scenes as unknown as Record<
      string,
      unknown
    >;
    const missing: string[] = [];
    for (const scene of HERO_IDS) {
      if (!scenes[scene]) missing.push(`scenes.${scene}`);
      const { colours, frames } = HERO_CHOICES[scene];
      for (const id of colours) {
        if (!(editor.colours[scene] as Record<string, string>)?.[id])
          missing.push(`colours.${scene}.${id}`);
      }
      for (const id of frames) {
        if (!(editor.frames[scene] as Record<string, string>)?.[id])
          missing.push(`frames.${scene}.${id}`);
      }
    }
    for (const id of LIGHT_IDS) {
      if (!editor.lights[id]) missing.push(`lights.${id}`);
    }
    for (const id of SKY_IDS) {
      if (!editor.skies[id]) missing.push(`skies.${id}`);
    }
    for (const id of BACKDROP_IDS) {
      if (!editor.backdrops[id]) missing.push(`backdrops.${id}`);
    }
    expect(missing).toEqual([]);
  });
});
