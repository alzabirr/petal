import designs from "./designs.json";
import inspiration from "./posts.json";
import apps from "./apps.json";
import captures from "./captures.json";
import {
  GalleryHorizontal,
  Layers,
  CreditCard,
  PanelTop,
  Columns2,
  LayoutGrid,
  Sparkles,
} from "lucide-react";
export { apps };
export type App = (typeof apps)[number] & {
  archive?: string;
  slug?: string;
  uploads?: Partial<Record<"Onboarding" | "Paywalls", string[]>>;
  published?: string;
};
export const views = {
  Screenshots: GalleryHorizontal,
  Onboarding: Layers,
  Paywalls: CreditCard,
  Headers: PanelTop,
  "iPhone Duo": Columns2,
  "App Icons": LayoutGrid,
  Inspiration: Sparkles,
};
export type View = keyof typeof views;
export const names = Object.keys(views) as View[];
const inspirationApps = [
  "Headspace",
  "Flighty",
  "Craft",
  "Spotify",
  "Things 3",
  "Medito",
];
type Capture = { source: string; images: string[] };
const library: Record<
  string,
  Partial<Record<"Onboarding" | "Paywalls", Capture>>
> = captures;
export function capture(a: App, view: View) {
  if (view === "Onboarding" || view === "Paywalls")
    return a.uploads?.[view]
      ? { source: "", images: a.uploads[view] }
      : library[a.name]?.[view];
}
const showcase: Record<string, Record<string, string | string[]>> = designs;
export function design(a: App) {
  return a.platform === "iPhone" ? showcase[a.name] : undefined;
}
export const variants = [
  "unfolded-landscape",
  "unfolded-portrait",
  "folded-portrait",
  "folded-landscape",
];
export function media(a: App, v: View, variant?: string): string[] {
  if (v === "Onboarding" || v === "Paywalls")
    return capture(a, v)?.images ?? [];
  if (v === "App Icons") return a.images.slice(0, 1);
  if (v === "iPhone Duo")
    return (variant ? [variant] : variants).flatMap((k) => {
      const row = design(a)?.[k];
      return Array.isArray(row) ? row : [];
    });
  if (v === "Headers") {
    const header = design(a)?.header || a.header;
    return typeof header === "string" && header ? [header] : [];
  }
  return a.images.slice(1);
}
const originals = inspirationApps.map((name, i) => {
  const app = apps.find((a) => a.name === name)!;
  const kind = ["Code", "Shipped", "Concept", "Shipped", "Concept", "Concept"][
    i
  ];
  const video = i === 0;
  return {
    link: app.store,
    handle: app.name,
    avatar: kind === "Shipped" ? app.images[0] : "/petal.svg",
    date: kind === "Shipped" ? app.updated : "2026-12-21",
    poster: video ? "/apps/study-0-0.png" : "",
    kind,
    video,
    creator: kind === "Shipped" ? app.developer : "Petal Studio",
    src: video
      ? "/apps/motion.mp4"
      : kind === "Shipped"
        ? app.images[2]
        : `/apps/study-${i}-${i === 4 ? 3 : 1}.png`,
    caption: [
      "A rotating bloom marks the start of a meditation session. A motion study made with procedural SVG.",
      "Flight tracking, set against a night sky. A bright route line draws the eye to the destination.",
      "A workspace picker that leads with what you want to write.",
      "Album artwork takes the lead above an understated player.",
      "A two-plan subscription study with the annual option selected.",
      "A simple daily practice starts with a choice of session length.",
    ][i],
  };
});
export const posts = [...inspiration, ...originals];
export type Folder = {
  id: string;
  name: string;
  color: number;
  items: string[];
};
export const colors = [
  "#e99277",
  "#89b3d0",
  "#a1b98b",
  "#e3b861",
  "#ba9ddb",
  "#db94b4",
];
export const command = "npx skills add alexszczurek/before-skills";

export function keyFor(app: App) {
  if (app.platform === "Mac") return "mac-" + app.name.toLowerCase();
  if (app.slug) return app.slug;
  return (
    app.images[0].match(/^\/catalog\/app-(.+)-0\.webp$/)?.[1] ||
    app.name.toLowerCase().replace(/[^a-z0-9]+/g, "") ||
    app.name
  );
}
