// @vitest-environment jsdom
// Settings → Preferences → Keyboard shortcuts. The Save button shows only
// while the switch differs from what the account holds, so once a change is
// saved it goes away (it used to stay until the page reloaded), and it comes
// back when the switch moves again. A failed save keeps it.
import { NextIntlClientProvider } from "next-intl";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/messages/en.json";

const save = vi.hoisted(() => ({ updateUserSettings: vi.fn() }));
const toasts = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock("@/actions/user-settings", () => save);
vi.mock("@repo/design-system", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@repo/design-system")>()),
  toast: toasts,
}));
vi.mock("@/lib/hooks/use-user-settings", () => ({
  useUserSettings: () => ({ refreshSettings: async () => undefined }),
}));

const { GeneralSettingsForm } = await import(
  "@/app/(app)/settings/general/components/general-settings-form"
);

let root: Root;
let container: HTMLDivElement;

beforeEach(() => {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  save.updateUserSettings.mockReset();
  toasts.success.mockReset();
  toasts.error.mockReset();
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const render = () =>
  act(() =>
    root.render(
      <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
        <GeneralSettingsForm initialSettings={{ keyboardShortcuts: true }} />
      </NextIntlClientProvider>,
    ),
  );

const saveButton = () =>
  [...container.querySelectorAll("button")].find(
    (button) => button.textContent === "Save Changes",
  );

const flip = () =>
  act(() => {
    container.querySelector<HTMLButtonElement>("#keyboard-shortcuts")?.click();
  });

const clickSave = async () => {
  await act(async () => {
    saveButton()?.click();
  });
};

describe("Preferences: the keyboard shortcuts' Save button", () => {
  it("shows only while the switch differs from what is saved", async () => {
    save.updateUserSettings.mockResolvedValue({ success: true });
    render();
    expect(saveButton()).toBeUndefined();

    flip();
    expect(saveButton()).toBeDefined();

    await clickSave();
    expect(save.updateUserSettings).toHaveBeenCalledWith({
      keyboardShortcuts: false,
    });
    expect(toasts.success).toHaveBeenCalled();
    expect(saveButton()).toBeUndefined();

    // Back to on: that differs from the saved "off" now.
    flip();
    expect(saveButton()).toBeDefined();
  });

  it("stays after a failed save", async () => {
    save.updateUserSettings.mockResolvedValue({ success: false });
    render();
    flip();
    await clickSave();
    expect(toasts.error).toHaveBeenCalled();
    expect(saveButton()).toBeDefined();
  });
});
