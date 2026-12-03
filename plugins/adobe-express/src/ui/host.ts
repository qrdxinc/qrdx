// Everything the panel needs from Adobe Express, behind one small interface:
// the theme, the add-on's storage, the two ways to insert (through the
// document sandbox) and drag and drop. `adobeHost` wires it to the real SDK;
// the local harness (harness/main.tsx) passes a mock instead, so the panel
// runs in a plain browser tab for screenshots.
// https://developer.adobe.com/express/add-ons/docs/references/addonsdk/

import type addOnUISdk from "https://new.express.adobe.com/static/add-on-sdk/sdk.js";
import type {
  AppDragEndEventData,
  AppEvent,
} from "https://new.express.adobe.com/static/add-on-sdk/sdk.js";
import type { SandboxApi } from "../core/api";
import type { VectorArt } from "../core/vector";

export type Theme = "light" | "dark";

export interface HostStorage {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
  remove(key: string): Promise<void>;
}

export interface DragSource {
  /** The image shown under the pointer while dragging */
  preview: () => URL;
  /** The PNG that lands on the page */
  png: () => Promise<Blob>;
  /** Called when Adobe Express drops nothing, with its reason */
  onCancel?: (reason: string) => void;
}

export interface Host {
  theme: Theme;
  onThemeChange(listener: (theme: Theme) => void): void;
  storage: HostStorage;
  insertVector(art: VectorArt): Promise<void>;
  insertImage(png: Blob, width: number, height: number): Promise<void>;
  /** Lets the element be dragged onto the page; returns the undo. */
  enableDrag(element: HTMLElement, source: DragSource): () => void;
}

type Sdk = typeof addOnUISdk;

/** Adobe Express's themes ("light", "dark", "lightest", "darkest") as the panel's two. */
export function toTheme(value: unknown): Theme {
  return value === "dark" || value === "darkest" ? "dark" : "light";
}

/** The host for the panel inside Adobe Express, once `sdk.ready` has resolved. */
export async function adobeHost(sdk: Sdk): Promise<Host> {
  const { runtime, clientStorage } = sdk.instance;
  if (!runtime.apiProxy) {
    throw new Error("Adobe Express didn't connect the panel to the document.");
  }
  const sandbox = await runtime.apiProxy<SandboxApi>(
    sdk.constants.RuntimeType.documentSandbox
  );
  return {
    theme: toTheme(sdk.app.ui.theme),
    onThemeChange(listener) {
      // The event's name; the SDK has no runtime constant for it.
      const themechange = "themechange" as AppEvent.themechange;
      sdk.app.on(themechange, (event) => {
        listener(toTheme(event.theme));
      });
    },
    storage: {
      get: (key) => clientStorage.getItem(key),
      set: (key, value) => clientStorage.setItem(key, value),
      remove: (key) => clientStorage.removeItem(key),
    },
    async insertVector(art) {
      await sandbox.insertVector(art);
    },
    async insertImage(png, width, height) {
      await sandbox.insertImage(png, width, height);
    },
    enableDrag(element, source) {
      // Adobe's examples pass a plain <img>, which the browser lets you
      // drag; the panel's preview keeps that (see app.tsx). A drop Adobe
      // Express refuses ends the drag with a reason, passed on here.
      // The event's name; the SDK has no runtime constant for it.
      const dragend = "dragend" as AppEvent.dragend;
      const onDragEnd = (event: AppDragEndEventData) => {
        if (event.element !== element || !event.dropCancelled) return;
        source.onCancel?.(
          event.dropCancelReason || "Adobe Express didn't say why."
        );
      };
      sdk.app.on(dragend, onDragEnd);
      const disable = sdk.app.enableDragToDocument(element, {
        previewCallback: () => source.preview(),
        completionCallback: async () => [{ blob: await source.png() }],
      });
      return () => {
        disable();
        sdk.app.off(dragend, onDragEnd);
      };
    },
  };
}
