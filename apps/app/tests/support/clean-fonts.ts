// next/font only works inside Next: the clean look's faces
// (packages/design-system/lib/clean-fonts.ts) as empty classes, for tests
// that render a page in a clean frame (components/clean/account-frame.tsx).
// vi.mock("@repo/design-system/lib/clean-fonts", () => import("../support/clean-fonts"));
const face = (variable: string) => ({
  className: "",
  variable,
  style: { fontFamily: "" },
});

export const funnelDisplay = face("font-funnel-display");
export const funnelSans = face("font-funnel-sans");
export const fragmentMono = face("font-fragment-mono");
export const doto = face("font-doto");
export const cleanFonts = "";
