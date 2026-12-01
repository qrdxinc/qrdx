// ServerSnapshot puts the real UI in the server HTML (inert, since the
// browser never hydrates it), and the editor uses it (components/editor.tsx):
// the page's first HTML has the real form instead of a skeleton.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ServerSnapshot } from "@/components/server-snapshot";

describe("ServerSnapshot", () => {
  it("renders its children on the server, inert, without the fallback", () => {
    const html = renderToStaticMarkup(
      <ServerSnapshot fallback={<p>skeleton</p>}>
        <input aria-label="name" />
      </ServerSnapshot>,
    );
    expect(html).toContain('<div class="contents" inert="">');
    expect(html).toContain('<input aria-label="name"/>');
    expect(html).not.toContain("skeleton");
  });
});
