import {
  BookOpen,
  BookOpenText,
  BriefcaseBusiness,
  Camera,
  Clapperboard,
  CloudSun,
  CodeXml,
  Coffee,
  Gamepad2,
  GraduationCap,
  HeartPulse,
  LayoutGrid,
  Library,
  ListChecks,
  MessagesSquare,
  Music,
  Navigation,
  Newspaper,
  Palette,
  Plane,
  ShoppingBag,
  Stethoscope,
  Tag,
  Trophy,
  Utensils,
  Wallet,
  Wrench,
  type LucideIcon,
} from "lucide-react";

type CategoryStyle = [icon: LucideIcon, light: string, dark: string];

const icons: Record<string, CategoryStyle> = {
  "All categories": [LayoutGrid, "#d65123", "#ff9466"],
  "Health & Fitness": [HeartPulse, "#dc305c", "#ff7999"],
  Travel: [Plane, "#087bc5", "#69c9ff"],
  Productivity: [ListChecks, "#14865f", "#63dbab"],
  Music: [Music, "#ce328c", "#ff82cc"],
  "Photo & Video": [Camera, "#8a42cc", "#c698ff"],
  "Developer Tools": [CodeXml, "#4e57ce", "#9daafa"],
  News: [Newspaper, "#2768cd", "#83b7ff"],
  Games: [Gamepad2, "#7946dc", "#b89aff"],
  Lifestyle: [Coffee, "#c15c20", "#ffac72"],
  "Social Networking": [MessagesSquare, "#008496", "#5ad6ec"],
  Education: [GraduationCap, "#485aca", "#adbaff"],
  Navigation: [Navigation, "#137abb", "#76c9ff"],
  Reference: [Library, "#9a5a39", "#ecb18b"],
  "Graphics & Design": [Palette, "#b333a4", "#f292e3"],
  Utilities: [Wrench, "#536e93", "#a3bfdf"],
  Business: [BriefcaseBusiness, "#3862a4", "#90baff"],
  "Food & Drink": [Utensils, "#da4827", "#ff9075"],
  Sports: [Trophy, "#a66b00", "#ffca50"],
  Entertainment: [Clapperboard, "#cf3863", "#ff83a7"],
  Weather: [CloudSun, "#b97008", "#ffd36b"],
  Book: [BookOpen, "#398044", "#8dd991"],
  Books: [BookOpen, "#398044", "#8dd991"],
  Medical: [Stethoscope, "#01847c", "#65dbd0"],
  Finance: [Wallet, "#16834a", "#71df9c"],
  "Magazines & Newspapers": [BookOpenText, "#a34874", "#f49ec8"],
  Shopping: [ShoppingBag, "#d33175", "#ff89bc"],
};

export function CategoryIcon({ name }: { name: string }) {
  const [Icon, light, dark] = icons[name] ?? [Tag, "#b45c39", "#ffa880"];
  return (
    <Icon
      size={16}
      strokeWidth={2.2}
      className="shrink-0"
      style={{ color: `light-dark(${light}, ${dark})` }}
      aria-hidden="true"
    />
  );
}
