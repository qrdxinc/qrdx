// @vitest-environment jsdom
// Generate on the scenes page (components/scene/generate): the section in
// every state of the generate spec's table (section 1), drawn from a mocked
// GET /api/scenes/allowance and POST /api/scenes/generate through the
// page's own controller (use-generate.ts), and the page's local check
// (local-check.ts) with stand-in tools. No network, no AI, no WebGL.
import type { Locale } from "@repo/i18n/config";
import { NextIntlClientProvider } from "next-intl";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LocalCheckTools } from "@/components/scene/generate/local-check";
import type { SceneSpec } from "@/components/scene/generated/spec";
import { SCENE_GENERATE_PER_MONTH } from "@/lib/plan-allowances";
import type {
  GeneratedSceneView,
  SceneAllowanceResponse,
} from "@/lib/scenes/types";
import en from "@/messages/en.json";

const sounds = vi.hoisted(() => [] as string[]);

// Generate as built, with its release switch on (packages/availability/
// releases.ts SCENE_GENERATE_RELEASED, on since its release), forced so these
// tests hold either way; tests/scenes/generate-off.test.ts holds it off
vi.mock("@repo/availability/releases", () => ({
  SCENE_GENERATE_RELEASED: true,
}));
vi.mock("@repo/design-system/components/hairline/hairline", () => ({
  HairlineFigure: ({ figure }: { figure: string }) => (
    <span data-figure={figure} />
  ),
}));
vi.mock("@/lib/sound/emit", () => ({
  soundEvent: (name: string) => {
    sounds.push(name);
  },
}));

const { GenerateSection } = await import(
  "@/components/scene/generate/generate-section"
);
const { PROMPT_STORAGE_KEY, generateErrorFor, useGenerate } = await import(
  "@/components/scene/generate/use-generate"
);
const { checkSceneLocally, localScanBar } = await import(
  "@/components/scene/generate/local-check"
);
const { LONG_LINK, SCAN_BARS, SHORT_LINK } = await import(
  "@/components/scene/generated/scan-bars"
);
const { getSceneMatrix } = await import("@/components/scene/matrix");
const { useAuthStore } = await import("@/store/auth-store");

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const RESETS = "2027-01-01T00:00:00.000Z";
const WORKSPACE = { id: "ws-a", name: "Acme Studio" };

type Allowance = NonNullable<SceneAllowanceResponse["allowance"]>;
const allowance = (patch: Partial<Allowance> = {}): Allowance => ({
  plan: "pro",
  limit: SCENE_GENERATE_PER_MONTH.pro,
  used: 2,
  remaining: SCENE_GENERATE_PER_MONTH.pro - 2,
  resetsAt: RESETS,
  workspace: WORKSPACE,
  canGenerate: true,
  unpaidPlan: null,
  ...patch,
});
const answer = (
  patch: Partial<SceneAllowanceResponse> = {},
): SceneAllowanceResponse => ({
  available: true,
  paused: false,
  signedIn: true,
  allowance: allowance(),
  ...patch,
});

const SPEC = {
  palettes: [{ family: ["#204030", "#2f5a44", "#3c7357"], name: "Pine" }],
  safety: 0,
} as unknown as SceneSpec;
const SCENE: GeneratedSceneView = {
  createdAt: "2026-12-20T10:00:00.000Z",
  id: "Gen0Scene001",
  line: "A fir in the snow",
  name: "Snowy Fir",
  spec: SPEC,
} as GeneratedSceneView;

/** What the fake server answers, and what it was asked */
const server = {
  allowance: answer() as SceneAllowanceResponse,
  /** The next answers to POST /api/scenes/generate, in order */
  generate: [] as (() => Promise<Response>)[],
  posts: [] as { body: unknown; signal?: AbortSignal | null }[],
  allowanceAsks: 0,
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

/** A generate request that waits until it's answered or aborted */
function pendingGenerate(signalOf: () => AbortSignal | null | undefined) {
  let settle: (response: Response) => void = () => undefined;
  const promise = new Promise<Response>((resolve, reject) => {
    settle = resolve;
    queueMicrotask(() => {
      const signal = signalOf();
      signal?.addEventListener("abort", () =>
        reject(new DOMException("The request was aborted", "AbortError")),
      );
    });
  });
  return { answer: (response: Response) => settle(response), promise };
}

let container: HTMLDivElement;
let root: Root;
let reveal: (scene: GeneratedSceneView, signal: AbortSignal) => Promise<void>;

function Harness() {
  const controller = useGenerate({ reveal: (s, signal) => reveal(s, signal) });
  return (
    <GenerateSection
      controller={controller}
      current={null}
      currentId={null}
      onDeleted={() => undefined}
      onPick={() => undefined}
    />
  );
}

const flush = async () => {
  for (let i = 0; i < 6; i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
};

async function show(next: SceneAllowanceResponse, locale: Locale = "en") {
  server.allowance = next;
  act(() => {
    root.render(
      <NextIntlClientProvider locale={locale} messages={en} timeZone="UTC">
        <Harness />
      </NextIntlClientProvider>,
    );
  });
  await flush();
}

const state = () =>
  container
    .querySelector("[data-generate-state]")
    ?.getAttribute("data-generate-state") ?? null;
const text = () => container.textContent ?? "";
const box = () =>
  container.querySelector(
    "[data-generate-state] textarea:not([id$='-sample'])",
  ) as HTMLTextAreaElement | null;
const button = (label: RegExp) =>
  [...container.querySelectorAll("button")].find((b) =>
    label.test(b.textContent ?? ""),
  ) as HTMLButtonElement | undefined;

async function type(value: string) {
  const area = box();
  if (!area) throw new Error("No description box");
  const setter = Object.getOwnPropertyDescriptor(
    HTMLTextAreaElement.prototype,
    "value",
  )?.set;
  act(() => {
    setter?.call(area, value);
    area.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await flush();
}

async function submit() {
  const send = button(/^Generate$/);
  if (!send) throw new Error("No Generate button");
  act(() => send.click());
  await flush();
}

beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  sounds.length = 0;
  server.allowance = answer();
  server.generate = [];
  server.posts = [];
  server.allowanceAsks = 0;
  sessionStorage.clear();
  reveal = async () => undefined;
  useAuthStore.setState({ isOpen: false });
  vi.stubGlobal(
    "fetch",
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "/api/scenes/allowance") {
        server.allowanceAsks++;
        return json(server.allowance);
      }
      if (url.startsWith("/api/scenes/mine")) {
        return json({ items: [], nextCursor: null });
      }
      if (url === "/api/scenes/generate" && init?.method === "POST") {
        server.posts.push({
          body: JSON.parse(String(init.body)),
          signal: init.signal,
        });
        const next = server.generate.shift();
        if (!next) throw new Error("No answer set for this generate request");
        return next();
      }
      throw new Error(`Unexpected request ${url}`);
    },
  );
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

describe("the Generate section's states", () => {
  it("not offered: nothing at all", async () => {
    await show(answer({ available: false, allowance: null, signedIn: false }));
    expect(container.innerHTML).toBe("");
  });

  it("paused: one quiet line with the date, no box", async () => {
    await show(answer({ paused: true }));
    expect(state()).toBe("paused");
    expect(text()).toBe(
      "Generate is paused until January 1. The built-in scenes work as always.",
    );
    expect(container.querySelector("textarea")).toBeNull();
  });

  it("signed out: the faded gate with the plans' numbers and a Sign in button", async () => {
    await show(answer({ signedIn: false, allowance: null }));
    expect(state()).toBe("signed-out");
    const { pro, business } = SCENE_GENERATE_PER_MONTH;
    expect(text()).toContain("Generate your own 3D scenes");
    expect(text()).toContain(
      `Pro includes ${pro} a month, Business ${business}.`,
    );
    expect(text()).not.toContain("It starts with your first payment.");
    expect(button(/^Upgrade to generate$/)).toBeDefined();
    const preview = container.querySelector(
      "[data-upgrade-gate-preview]",
    ) as HTMLElement;
    expect(preview.getAttribute("aria-hidden")).toBe("true");
    expect(preview.hasAttribute("inert")).toBe(true);
    // The preview's box holds an example and can't be used
    const sample = preview.querySelector("textarea") as HTMLTextAreaElement;
    expect(sample.disabled).toBe(true);
    expect(sample.value).toBe(en.qrScenes.generate.examples.a);
    // No Generate button in the picture: faded behind the copy, its blue
    // showed through next to the gate's own button
    expect(preview.querySelector("button[type=submit]")).toBeNull();
    expect(container.querySelector("[data-figure='Prompt']")).not.toBeNull();
  });

  it("signed out: Sign in keeps the description and opens the auth dialog back to this page", async () => {
    sessionStorage.setItem(PROMPT_STORAGE_KEY, "A lantern on a pier");
    const open = vi.fn();
    const real = useAuthStore.getState().openAuthDialog;
    useAuthStore.setState({ openAuthDialog: open });
    await show(answer({ signedIn: false, allowance: null }));
    // It came back from storage and left it
    expect(sessionStorage.getItem(PROMPT_STORAGE_KEY)).toBeNull();
    window.history.replaceState(null, "", "/sekai?gen=x#link=y");
    act(() => button(/^Sign in$/)?.click());
    expect(sessionStorage.getItem(PROMPT_STORAGE_KEY)).toBe(
      "A lantern on a pier",
    );
    expect(open).toHaveBeenCalledWith("nav", {
      callbackURL: "/sekai?gen=x#link=y",
    });
    useAuthStore.setState({ openAuthDialog: real });
  });

  it("Free, and a Pro preview (no payment coming, so the same answer): the faded gate, no trial line", async () => {
    await show(
      answer({
        allowance: allowance({ plan: "free", limit: 0, used: 0, remaining: 0 }),
      }),
    );
    expect(state()).toBe("free");
    expect(text()).toContain(
      "Describe a scene and AI builds it for your code.",
    );
    expect(text()).not.toContain("It starts with your first payment.");
    expect(text()).not.toContain("Sign in");
  });

  it("a trial: the gate says it starts with the first payment", async () => {
    await show(
      answer({
        allowance: allowance({
          plan: "free",
          limit: 0,
          used: 0,
          remaining: 0,
          unpaidPlan: "pro",
        }),
      }),
    );
    expect(state()).toBe("free");
    expect(text()).toContain("It starts with your first payment.");
  });

  it("a role that can't: the box disabled and who can", async () => {
    await show(answer({ allowance: allowance({ canGenerate: false }) }));
    expect(state()).toBe("forbidden");
    expect(box()?.disabled).toBe(true);
    expect(text()).toContain(
      "Only owners, admins and members of Acme Studio can generate scenes.",
    );
  });

  it("allowance left: the box, three examples and what's left", async () => {
    await show(answer());
    expect(state()).toBe("ready");
    expect(box()?.disabled).toBe(false);
    expect(text()).toContain(
      `3 of ${SCENE_GENERATE_PER_MONTH.pro} left this month in Acme Studio. More on January 1.`,
    );
    const { a, b, c } = en.qrScenes.generate.examples;
    for (const example of [a, b, c]) expect(text()).toContain(example);
    // Generate waits for 3 characters
    expect(button(/^Generate$/)?.disabled).toBe(true);
    act(() => button(new RegExp(`^${b}$`))?.click());
    await flush();
    expect(box()?.value).toBe(b);
    expect(button(/^Generate$/)?.disabled).toBe(false);
  });

  it("used up on Pro: the box disabled and the upgrade to Business", async () => {
    await show(answer({ allowance: allowance({ used: 5, remaining: 0 }) }));
    expect(state()).toBe("used-pro");
    expect(box()?.disabled).toBe(true);
    expect(text()).toContain(
      `You've used all ${SCENE_GENERATE_PER_MONTH.pro} this month. More on January 1.`,
    );
    expect(text()).toContain(
      `Business includes ${SCENE_GENERATE_PER_MONTH.business} a month.`,
    );
    const upgrade = container.querySelector(
      "a[href*='pricing']",
    ) as HTMLAnchorElement;
    expect(upgrade.getAttribute("href")).toContain("scenes_generate");
    expect(upgrade.textContent).toContain("Business");
  });

  it("used up on Business: the box disabled, no upgrade", async () => {
    const limit = SCENE_GENERATE_PER_MONTH.business;
    await show(
      answer({
        allowance: allowance({
          plan: "business",
          limit,
          used: limit,
          remaining: 0,
        }),
      }),
    );
    expect(state()).toBe("used-business");
    expect(box()?.disabled).toBe(true);
    expect(text()).toContain(`You've used all ${limit} this month.`);
    expect(container.querySelector("a[href*='pricing']")).toBeNull();
  });
});

describe("a try", () => {
  it("generating: read-only box, the building label and Cancel, which aborts", async () => {
    await show(answer());
    await type("A lantern on a pier");
    let pending: ReturnType<typeof pendingGenerate> | null = null;
    server.generate.push(() => {
      pending = pendingGenerate(() => server.posts.at(-1)?.signal);
      return pending.promise;
    });
    await submit();
    expect(server.posts[0]?.body).toEqual({
      locale: "en",
      prompt: "A lantern on a pier",
    });
    expect(state()).toBe("generating");
    expect(box()?.readOnly).toBe(true);
    expect(text()).toContain("Building your scene…");
    const asked = server.allowanceAsks;
    act(() => button(/^Cancel$/)?.click());
    await flush();
    expect(server.posts[0]?.signal?.aborted).toBe(true);
    expect(state()).toBe("ready");
    // The description stays for another try; the allowance is asked again
    expect(box()?.value).toBe("A lantern on a pier");
    expect(server.allowanceAsks).toBeGreaterThan(asked);
    expect(sounds).not.toContain("error");
  });

  it("sends the page's language, so the scene's labels are written in it", async () => {
    await show(answer(), "fr");
    await type("A lantern on a pier");
    server.generate.push(async () => json({ code: "SCENE_NOT_DRAWABLE" }, 422));
    await submit();
    expect(server.posts[0]?.body).toEqual({
      locale: "fr",
      prompt: "A lantern on a pier",
    });
  });

  it.each([
    [422, "SCENE_CONTENT_NOT_ALLOWED", "content", "We can't build that."],
    [422, "SCENE_NOT_DRAWABLE", "cantDraw", "We can't draw that yet."],
    [422, "SCENE_NOT_SCANNABLE", "notScannable", "didn't come out right"],
    [502, "SCENE_GENERATE_FAILED", "failed", "didn't come out right"],
    [504, "SCENE_GENERATE_TIMEOUT", "timeout", "It took too long"],
    [429, "SCENE_GENERATE_ATTEMPTS", "attempts", "Try again tomorrow."],
    [429, "RATE_LIMITED", "rateLimited", "Wait a moment"],
  ])(
    "%i %s: says so under the box, with the error sound",
    async (status, code, kind, words) => {
      await show(answer());
      await type("A lantern on a pier");
      server.generate.push(async () => json({ code, message: "x" }, status));
      await submit();
      expect(state()).toBe(`error-${kind}`);
      expect(container.querySelector("[role='alert']")?.textContent).toContain(
        words,
      );
      expect(sounds).toEqual(["error"]);
      // Typing again clears it
      await type("A lantern on a pier at night");
      expect(state()).toBe("ready");
    },
  );

  it("402: the allowance answers, and the section shows it used up", async () => {
    await show(answer());
    await type("A lantern on a pier");
    server.generate.push(async () => {
      server.allowance = answer({
        allowance: allowance({ used: 5, remaining: 0 }),
      });
      return json({ code: "SUBSCRIPTION_REQUIRED" }, 402);
    });
    await submit();
    expect(state()).toBe("used-pro");
  });

  it("the reveal waits for the page's local check, then the box empties and the sound plays", async () => {
    await show(answer());
    await type("A snowy fir");
    let release: () => void = () => undefined;
    const revealed: string[] = [];
    reveal = (scene) =>
      new Promise<void>((resolve) => {
        revealed.push(scene.id);
        release = resolve;
      });
    server.generate.push(async () =>
      json({ scene: SCENE, allowance: allowance({ used: 3, remaining: 2 }) }),
    );
    await submit();
    expect(revealed).toEqual([SCENE.id]);
    expect(state()).toBe("checking");
    expect(text()).toContain("Checking that it scans…");
    expect(button(/^Cancel$/)).toBeUndefined();
    expect(sounds).toEqual([]);
    // The new scene is in "Your scenes" already
    expect(text()).toContain("Your scenes");
    expect(text()).toContain("Snowy Fir");
    await act(async () => release());
    await flush();
    expect(state()).toBe("ready");
    expect(box()?.value).toBe("");
    expect(sounds).toEqual(["ai-done"]);
  });

  it("kept but not shown: says the scene can't be shown, never that nothing was used", async () => {
    await show(answer());
    await type("A snowy fir");
    reveal = async () => {
      throw new Error("Generated scenes are not built yet");
    };
    const errors = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    server.generate.push(async () => json({ scene: SCENE }));
    await submit();
    errors.mockRestore();
    expect(state()).toBe("error-cantShow");
    const alert = container.querySelector("[role='alert']")?.textContent ?? "";
    expect(alert).toContain("can't be shown");
    expect(alert).not.toContain("Nothing was used");
  });
});

describe("generateErrorFor", () => {
  it("leaves the allowance to tell signed out, role, used up, paused and not offered", () => {
    for (const [status, code] of [
      [401, "UNAUTHORIZED"],
      [402, "SUBSCRIPTION_REQUIRED"],
      [403, "FORBIDDEN"],
      [429, "SCENE_GENERATE_USED"],
      [503, "SCENE_GENERATE_PAUSED"],
      [503, "AI_NOT_CONFIGURED"],
    ] as const) {
      expect(generateErrorFor(status, code)).toBe("refresh");
    }
    expect(generateErrorFor(500, undefined)).toBe("failed");
  });
});

describe("the page's local check", () => {
  // Modules across each link's code: the short reference link's size, and
  // the person's link a bigger code (the long bar) unless a test says so
  const SHORT_MODULES = 29;
  const tools = (
    scoreAt: (safety: number, colour: string, light: string) => number,
    modulesOf: (link: string) => number = (link) =>
      link === SHORT_LINK ? SHORT_MODULES : 41,
  ) => {
    const built: number[] = [];
    const lights: string[] = [];
    // The stub's "pixels" are only the palette, the light and the level's key
    const stub = (pixels: unknown) =>
      pixels as { colour: string; key: string; light: string };
    const t: LocalCheckTools = {
      build: (_id, _spec, safety) => {
        built.push(safety);
        return { id: "gen:x", key: `s${safety}` } as never;
      },
      modules: modulesOf,
      pixels: (definition, _link, colour, light) => {
        lights.push(light);
        return { colour, key: definition.key, light } as never;
      },
      score: async (pixels) =>
        scoreAt(
          Number(stub(pixels).key.slice(1)),
          stub(pixels).colour,
          stub(pixels).light,
        ),
    };
    return { built, lights, tools: t };
  };
  const base = {
    colour: "p0",
    from: 0 as const,
    id: "Gen0Scene001",
    light: "day" as const,
    link: "https://example.com/menu?table=12",
    spec: SPEC,
  };

  it("holds the person's link to the server's own bars", () => {
    expect(SCAN_BARS).toEqual({ short: 92, long: 65 });
    expect(localScanBar(SHORT_MODULES, SHORT_MODULES)).toBe(SCAN_BARS.short);
    expect(localScanBar(SHORT_MODULES - 4, SHORT_MODULES)).toBe(
      SCAN_BARS.short,
    );
    expect(localScanBar(SHORT_MODULES + 4, SHORT_MODULES)).toBe(SCAN_BARS.long);
    // The real codes: the long reference link is the bigger code
    const short = getSceneMatrix(SHORT_LINK).size;
    expect(localScanBar(short, short)).toBe(SCAN_BARS.short);
    expect(localScanBar(getSceneMatrix(LONG_LINK).size, short)).toBe(
      SCAN_BARS.long,
    );
  });

  it("keeps the server's level when the person's link scores the bar", async () => {
    const { built, tools: t } = tools(() => SCAN_BARS.long);
    expect(await checkSceneLocally(base, t)).toEqual({
      bar: SCAN_BARS.long,
      passed: true,
      safety: 0,
      score: SCAN_BARS.long,
    });
    expect(built).toEqual([0]);
  });

  it("passes a long link the server would keep (no 75 line of its own)", async () => {
    const { built, tools: t } = tools((safety) => (safety === 0 ? 70 : 100));
    expect(await checkSceneLocally(base, t)).toMatchObject({
      passed: true,
      safety: 0,
      score: 70,
    });
    expect(built).toEqual([0]);
  });

  it("holds a link as small as the short one to the short bar", async () => {
    const { built, tools: t } = tools(
      (safety) => (safety === 0 ? SCAN_BARS.short - 1 : SCAN_BARS.short),
      () => SHORT_MODULES,
    );
    expect(await checkSceneLocally(base, t)).toEqual({
      bar: SCAN_BARS.short,
      passed: true,
      safety: 1,
      score: SCAN_BARS.short,
    });
    expect(built).toEqual([0, 1]);
  });

  it("raises s by one while the score is low, from the server's level", async () => {
    const { built, tools: t } = tools((safety) => (safety < 2 ? 60 : 90));
    expect(await checkSceneLocally({ ...base, from: 1 }, t)).toEqual({
      bar: SCAN_BARS.long,
      passed: true,
      safety: 2,
      score: 90,
    });
    expect(built).toEqual([1, 2]);
  });

  it("stops at level 3 and says it didn't pass", async () => {
    const { built, tools: t } = tools(() => 30);
    expect(await checkSceneLocally(base, t)).toEqual({
      bar: SCAN_BARS.long,
      passed: false,
      safety: 3,
      score: 30,
    });
    expect(built).toEqual([0, 1, 2, 3]);
  });

  it("scores the palette on the stage", async () => {
    const { tools: t } = tools((_, colour) => (colour === "p2" ? 100 : 0));
    expect((await checkSceneLocally({ ...base, colour: "p2" }, t)).safety).toBe(
      0,
    );
  });

  it("scores the light on the stage", async () => {
    const { lights, tools: t } = tools((_, __, light) =>
      light === "night" ? 100 : 0,
    );
    expect(
      await checkSceneLocally({ ...base, light: "night" }, t),
    ).toMatchObject({ passed: true, safety: 0 });
    expect(lights).toEqual(["night"]);
    const day = tools((_, __, light) => (light === "night" ? 100 : 0));
    expect(await checkSceneLocally(base, day.tools)).toMatchObject({
      passed: false,
      safety: 3,
    });
    expect(day.lights).toEqual(["day", "day", "day", "day"]);
  });

  it("stops on its signal", async () => {
    const controller = new AbortController();
    const { tools: t } = tools(() => {
      controller.abort(new Error("gone"));
      return 10;
    });
    await expect(
      checkSceneLocally({ ...base, signal: controller.signal }, t),
    ).rejects.toThrow("gone");
  });
});
