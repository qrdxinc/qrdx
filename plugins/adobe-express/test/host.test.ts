// adobeHost wires the panel to the add-on SDK; here against a fake SDK.

import { describe, expect, it, vi } from "vitest";
import type { VectorArt } from "../src/core/vector";
import { adobeHost, toTheme } from "../src/ui/host";

function fakeSdk(theme = "light") {
  const storage = new Map<string, unknown>();
  const sandbox = {
    insertVector: vi.fn(async (_art: VectorArt) => undefined),
    insertImage: vi.fn(
      async (_png: Blob, _width: number, _height: number) => undefined
    ),
  };
  const listeners = new Map<string, (event: unknown) => void>();
  const drag = vi.fn(
    (
      _element: unknown,
      _callbacks: {
        previewCallback: (element: unknown) => URL;
        completionCallback: (element: unknown) => Promise<{ blob: Blob }[]>;
      }
    ) =>
      () =>
        undefined
  );
  const apiProxy = vi.fn(async (_runtime: string) => sandbox);
  const sdk = {
    constants: { RuntimeType: { documentSandbox: "documentSandbox" } },
    instance: {
      runtime: { apiProxy },
      clientStorage: {
        getItem: (key: string) => Promise.resolve(storage.get(key)),
        setItem: (key: string, value: unknown) => {
          storage.set(key, value);
          return Promise.resolve();
        },
        removeItem: (key: string) => {
          storage.delete(key);
          return Promise.resolve();
        },
      },
    },
    app: {
      ui: { theme },
      on: (name: string, listener: (event: unknown) => void) => {
        listeners.set(name, listener);
      },
      off: (name: string, listener: (event: unknown) => void) => {
        if (listeners.get(name) === listener) listeners.delete(name);
      },
      enableDragToDocument: drag,
    },
  };
  return { sdk, sandbox, storage, listeners, drag, apiProxy };
}

type Sdk = Parameters<typeof adobeHost>[0];

describe("adobeHost", () => {
  it("connects to the document sandbox and forwards both inserts", async () => {
    const fake = fakeSdk();
    const host = await adobeHost(fake.sdk as unknown as Sdk);
    expect(fake.apiProxy).toHaveBeenCalledWith("documentSandbox");

    const art: VectorArt = { width: 10, height: 10, layers: [] };
    await host.insertVector(art);
    expect(fake.sandbox.insertVector).toHaveBeenCalledWith(art);

    const png = new Blob([new Uint8Array([1])], { type: "image/png" });
    await host.insertImage(png, 400, 458);
    expect(fake.sandbox.insertImage).toHaveBeenCalledWith(png, 400, 458);
  });

  it("fails loudly when Adobe Express gives no way to reach the document", async () => {
    const fake = fakeSdk();
    const sdk = {
      ...fake.sdk,
      instance: { ...fake.sdk.instance, runtime: {} },
    };
    await expect(adobeHost(sdk as unknown as Sdk)).rejects.toThrow(
      /didn't connect the panel to the document/
    );
  });

  it("passes insert failures through", async () => {
    const fake = fakeSdk();
    fake.sandbox.insertVector.mockRejectedValueOnce(new Error("Path too long"));
    const host = await adobeHost(fake.sdk as unknown as Sdk);
    await expect(
      host.insertVector({ width: 1, height: 1, layers: [] })
    ).rejects.toThrow("Path too long");
  });

  it("stores settings in the add-on's client storage", async () => {
    const fake = fakeSdk();
    const host = await adobeHost(fake.sdk as unknown as Sdk);
    await host.storage.set("size", 400);
    expect(fake.storage.get("size")).toBe(400);
    expect(await host.storage.get("size")).toBe(400);
    await host.storage.remove("size");
    expect(fake.storage.has("size")).toBe(false);
  });

  it("follows Adobe Express's theme", async () => {
    const fake = fakeSdk("darkest");
    const host = await adobeHost(fake.sdk as unknown as Sdk);
    expect(host.theme).toBe("dark");
    const seen: string[] = [];
    host.onThemeChange((theme) => seen.push(theme));
    fake.listeners.get("themechange")?.({ theme: "light" });
    fake.listeners.get("themechange")?.({ theme: "dark" });
    expect(seen).toEqual(["light", "dark"]);
    expect(toTheme("lightest")).toBe("light");
    expect(toTheme(undefined)).toBe("light");
  });

  it("drags a PNG onto the page", async () => {
    const fake = fakeSdk();
    const host = await adobeHost(fake.sdk as unknown as Sdk);
    const png = new Blob([new Uint8Array([1])], { type: "image/png" });
    const element = {} as HTMLElement;
    host.enableDrag(element, {
      preview: () => new URL("data:image/png;base64,AA=="),
      png: async () => png,
    });
    const [target, callbacks] = fake.drag.mock.calls[0] ?? [];
    expect(target).toBe(element);
    expect(callbacks?.previewCallback(element).href).toBe(
      "data:image/png;base64,AA=="
    );
    expect(await callbacks?.completionCallback(element)).toEqual([
      { blob: png },
    ]);
  });

  it("says why Adobe Express refused a drop, and stops listening on undo", async () => {
    const fake = fakeSdk();
    const undo = vi.fn();
    fake.drag.mockReturnValueOnce(undo);
    const host = await adobeHost(fake.sdk as unknown as Sdk);
    const element = {} as HTMLElement;
    const reasons: string[] = [];
    const disable = host.enableDrag(element, {
      preview: () => new URL("data:image/png;base64,AA=="),
      png: async () => new Blob([]),
      onCancel: (reason) => reasons.push(reason),
    });
    const dragend = fake.listeners.get("dragend");
    // A drop that landed, another element's drag, then two refused drops
    dragend?.({ element, dropCancelled: false });
    dragend?.({ element: {}, dropCancelled: true, dropCancelReason: "x" });
    dragend?.({ element, dropCancelled: true, dropCancelReason: "Too big" });
    dragend?.({ element, dropCancelled: true });
    expect(reasons).toEqual(["Too big", "Adobe Express didn't say why."]);

    disable();
    expect(undo).toHaveBeenCalledOnce();
    expect(fake.listeners.has("dragend")).toBe(false);
  });
});
