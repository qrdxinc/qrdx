import {
  Close,
  Play as PlayGlyph,
  Spinner,
  Star as StarGlyph,
  Tick,
} from "@repo/design-system/components/icons";
import { cn } from "@repo/design-system/lib/utils";
import {
  Add,
  ArrowDown2,
  ArrowLeft2,
  ArrowLeft as ArrowLeftGlyph,
  ArrowRight2,
  CloseCircle,
  Code,
  Coin1,
  Copy as CopyGlyph,
  CopySuccess,
  Danger,
  DocumentText,
  Edit2,
  Export,
  ExportSquare,
  Filter,
  FilterRemove,
  Folder2,
  FolderOpen as FolderOpenGlyph,
  Hashtag,
  Hierarchy3,
  Home2,
  type IconProps,
  Import,
  InfoCircle,
  Key,
  Lamp,
  LanguageSquare,
  Link1,
  Message,
  Monitor,
  Moon as MoonGlyph,
  Routing2,
  RowVertical,
  SearchNormal1,
  Send2,
  Setting4,
  ShieldTick,
  SidebarLeft,
  Sun1,
  TextalignLeft,
  TickCircle,
  Trash,
  Warning2,
} from "iconsax-reactjs";
import type { ComponentType, SVGProps } from "react";

// fumadocs-ui and fumadocs-openapi draw their icons with lucide-react. The
// docs' next.config.ts rewrites those two packages' `lucide-react` imports
// to this module (lib/fumadocs-icons-loader.cjs), so the sidebar, search,
// table of contents, callouts, code blocks and the API playground use the
// same iconsax set as the rest of QRdx. Only those two packages: the shadcn
// registry's components keep lucide, which is what people install.
//
// Each export keeps lucide's name and its `lucide lucide-<name>` classes, so
// the packages' markup and any CSS aimed at them still match. A name missing
// here fails the build; tests/lib/fumadocs-icons.test.ts lists every name
// the installed packages import, so an upgrade that adds one fails the tests
// first.

type LucideProps = SVGProps<SVGSVGElement> & {
  size?: number | string;
  absoluteStrokeWidth?: boolean;
};

function lucideName(Icon: ComponentType<IconProps>, name: string) {
  function FumadocsIcon({
    className,
    size = 24,
    absoluteStrokeWidth: _absolute,
    strokeWidth: _stroke,
    ...props
  }: LucideProps) {
    return (
      <Icon
        aria-hidden={props["aria-label"] ? undefined : true}
        className={cn("lucide", `lucide-${name}`, className)}
        size={size}
        {...(props as IconProps)}
      />
    );
  }
  FumadocsIcon.displayName = `FumadocsIcon(${name})`;
  return FumadocsIcon;
}

export const Airplay = lucideName(Monitor, "airplay");
export const ArrowLeft = lucideName(ArrowLeftGlyph, "arrow-left");
export const Braces = lucideName(Code, "braces");
export const Check = lucideName(Tick, "check");
export const CheckIcon = Check;
export const ChevronDown = lucideName(ArrowDown2, "chevron-down");
export const ChevronLeft = lucideName(ArrowLeft2, "chevron-left");
export const ChevronRight = lucideName(ArrowRight2, "chevron-right");
export const ChevronRightIcon = ChevronRight;
export const ChevronsUpDown = lucideName(ArrowDown2, "chevrons-up-down");
export const CircleAlert = lucideName(Warning2, "circle-alert");
export const CircleCheck = lucideName(TickCircle, "circle-check");
export const CircleX = lucideName(CloseCircle, "circle-x");
export const Clipboard = lucideName(CopyGlyph, "clipboard");
export const Cookie = lucideName(Coin1, "cookie");
export const Copy = lucideName(CopyGlyph, "copy");
export const CopyCheckIcon = lucideName(CopySuccess, "copy-check");
export const DownloadIcon = lucideName(Import, "download");
export const Edit = lucideName(Edit2, "pen-line");
export const ExternalLink = lucideName(ExportSquare, "external-link");
export const ExternalLinkIcon = ExternalLink;
export const FileIcon = lucideName(DocumentText, "file");
export const FilterIcon = lucideName(Filter, "funnel");
export const FilterXIcon = lucideName(FilterRemove, "funnel-x");
export const FolderIcon = lucideName(Folder2, "folder");
export const FolderOpen = lucideName(FolderOpenGlyph, "folder-open");
export const GitFork = lucideName(Hierarchy3, "git-fork");
export const Hash = lucideName(Hashtag, "hash");
export const HomeIcon = lucideName(Home2, "house");
export const Info = lucideName(InfoCircle, "info");
export const KeyRound = lucideName(Key, "key-round");
export const Languages = lucideName(LanguageSquare, "languages");
export const LanguagesIcon = Languages;
export const Lightbulb = lucideName(Lamp, "lightbulb");
export const LinkIcon = lucideName(Link1, "link");
export const Loader2Icon = lucideName(Spinner, "loader-circle");
export const MessageCircleIcon = lucideName(Message, "message-circle");
export const Moon = lucideName(MoonGlyph, "moon");
export const Play = lucideName(PlayGlyph, "play");
export const Plus = lucideName(Add, "plus");
export const PlusIcon = Plus;
export const Route = lucideName(Routing2, "route");
export const Rows3 = lucideName(RowVertical, "rows-3");
export const Search = lucideName(SearchNormal1, "search");
export const SearchIcon = Search;
export const SendHorizontal = lucideName(Send2, "send-horizontal");
export const ShieldCheck = lucideName(ShieldTick, "shield-check");
export const Sidebar = lucideName(SidebarLeft, "panel-left");
export const SidebarIcon = Sidebar;
export const SlidersHorizontal = lucideName(Setting4, "sliders-horizontal");
export const Star = lucideName(StarGlyph, "star");
export const Sun = lucideName(Sun1, "sun");
export const Text = lucideName(TextalignLeft, "text");
export const TextIcon = Text;
export const Trash2 = lucideName(Trash, "trash-2");
export const TriangleAlert = lucideName(Danger, "triangle-alert");
export const Upload = lucideName(Export, "upload");
export const X = lucideName(Close, "x");
export const XIcon = X;
