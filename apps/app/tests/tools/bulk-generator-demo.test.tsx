// The example above the bulk tool (components/sections/tools/bulk-generator-demo.tsx):
// a CSV becoming codes. The server HTML is its finished state, so the page
// shows the whole example without JavaScript or under reduced motion.

import { describe, expect, it } from "vitest";
import { BulkGeneratorDemo } from "@/components/sections/tools/bulk-generator-demo";
import { renderIntl } from "../support/intl";

const ROWS = 8;

describe("the bulk generator's example", () => {
  const html = renderIntl(<BulkGeneratorDemo />);

  it("renders the finished state on the server: every row, every code, the zip", () => {
    // The codes' cell runs from its label to the readout under it.
    const codes = html.slice(
      html.indexOf('role="img"'),
      html.indexOf(">Example<"),
    );
    expect(codes.match(/<svg/g)).toHaveLength(ROWS);
    expect(html.match(/<li /g)).toHaveLength(ROWS);
    expect(html).toContain(`${ROWS} codes · zip`);
    expect(html).toContain(`${ROWS} rows`);
  });

  it("draws one code per row from example.com links, and says so to screen readers", () => {
    expect(html.match(/example\.com\//g)).toHaveLength(ROWS);
    expect(html).toContain(
      `aria-label="An example: a CSV of ${ROWS} links becomes ${ROWS} QR codes, one for each row."`,
    );
  });

  it("marks no row as being read once the zip is ready", () => {
    expect(html).not.toMatch(/tabular-nums[^"]*text-primary/);
  });
});
