// The browser half of a passkey sign-in step (packages/auth/passkey-client.ts):
// switching to another method cancels it, also while its options are still
// on the way. Before, that cancel was lost: the prompt opened afterwards over
// the backup-code or authenticator-code screen, and its "Waiting for your
// passkey…" hid what that screen said (e2e/two-factor.e2e.ts, 11 Dec).
import { passkeyStep } from "@repo/auth/passkey-client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const OPTIONS = { challenge: "AAAAAAAA", rpId: "localhost" };

/** A promise and the function that resolves it. */
function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

/** Lets pending promise callbacks run. */
const settle = () => new Promise((done) => setTimeout(done, 0));

// The browser's passkey prompt: open until its request is aborted, as when
// nobody touches the authenticator.
const credentialsGet = vi.fn(
  (request: { signal?: AbortSignal }) =>
    new Promise((_, reject) => {
      request.signal?.addEventListener("abort", () =>
        reject(new DOMException("The request was aborted.", "AbortError")),
      );
    }),
);

beforeEach(() => {
  credentialsGet.mockClear();
  vi.stubGlobal("PublicKeyCredential", class {});
  vi.stubGlobal("navigator", { credentials: { get: credentialsGet } });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("passkeyStep cancel", () => {
  it("ends a run whose options are still loading, and no prompt opens", async () => {
    const options = deferred<{ data: typeof OPTIONS; error: null }>();
    const verify = vi.fn();
    const step = passkeyStep({ options: () => options.promise, verify });

    let result: unknown = null;
    const running = step.run().then((value) => {
      result = value;
    });
    await settle();
    step.cancel();
    await settle();
    // Over at once: the page can show the other method straight away.
    expect(result).toMatchObject({ ok: false, kind: "aborted" });

    // The options arrive after the switch: the prompt still doesn't open.
    options.resolve({ data: OPTIONS, error: null });
    await running;
    await settle();
    expect(credentialsGet).not.toHaveBeenCalled();
    expect(verify).not.toHaveBeenCalled();
  });

  it("still closes a prompt that is already open", async () => {
    const step = passkeyStep(
      { options: vi.fn(), verify: vi.fn() },
      { options: OPTIONS },
    );
    const running = step.run();
    await settle();
    expect(credentialsGet).toHaveBeenCalledTimes(1);
    step.cancel();
    expect(await running).toMatchObject({ ok: false, kind: "aborted" });
  });

  it("opens the next run's prompt after a cancel, with the options that came late", async () => {
    const options = deferred<{ data: typeof OPTIONS; error: null }>();
    const request = vi.fn(() => options.promise);
    const step = passkeyStep({ options: request, verify: vi.fn() });

    const first = step.run();
    await settle();
    step.cancel();
    expect(await first).toMatchObject({ ok: false, kind: "aborted" });
    options.resolve({ data: OPTIONS, error: null });
    await settle();

    const second = step.run();
    await settle();
    expect(credentialsGet).toHaveBeenCalledTimes(1);
    // The late answer was kept: no second request before the prompt.
    expect(request).toHaveBeenCalledTimes(1);
    step.cancel();
    expect(await second).toMatchObject({ ok: false, kind: "aborted" });
  });
});
