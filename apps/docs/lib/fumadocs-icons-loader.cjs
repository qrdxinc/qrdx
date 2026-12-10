// A Turbopack loader that next.config.ts runs on fumadocs-ui's and
// fumadocs-openapi's built files only: it points their `lucide-react`
// imports at lib/fumadocs-icons.tsx (through the FUMADOCS_ICONS alias), the
// same names drawn with iconsax. Every other package, the shadcn registry's
// components among them, keeps lucide.

const FUMADOCS_ICONS = "@qrdx-docs/fumadocs-icons";
const FROM_LUCIDE = /(\bfrom\s*)(["'])lucide-react\2/g;

function fumadocsIconsLoader(source) {
  return source.replace(FROM_LUCIDE, `$1"${FUMADOCS_ICONS}"`);
}

module.exports = fumadocsIconsLoader;
module.exports.FUMADOCS_ICONS = FUMADOCS_ICONS;
