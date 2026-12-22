import { readFile, mkdir, rename, writeFile, readdir } from "node:fs/promises";
import path from "node:path";
import { randomUUID, createHash } from "node:crypto";
import sharp from "sharp";
import { keyFor, type App } from "./catalog";
import base from "./apps.json";
import imports from "./imports.json";

export const root = path.join(process.cwd(), ".petal");
const records = path.join(root, "catalog");
export const mediaDir = path.join(root, "media");
const digest = (input: string | Buffer) =>
  createHash("sha256").update(input).digest("hex");
export async function library() {
  const rows = new Map<string, App>(
    [...base, ...(imports as App[])].map((a) => [a.name, a]),
  );
  const files = await readdir(records).catch((err: NodeJS.ErrnoException) => {
    if (err.code === "ENOENT") return [];
    throw err;
  });
  for (const file of files.filter((f) => f.endsWith(".json"))) {
    const item: App = JSON.parse(
      await readFile(path.join(records, file), "utf8"),
    );
    const original = rows.get(item.name);
    item.slug = original ? keyFor(original) : item.name;
    rows.set(item.name, item);
  }
  return [...rows.values()].sort((a, b) =>
    (b.published || "").localeCompare(a.published || ""),
  );
}
export async function save(app: App) {
  await mkdir(records, { recursive: true });
  const temp = path.join(records, randomUUID() + ".tmp");
  await writeFile(temp, JSON.stringify(app));
  await rename(temp, path.join(records, digest(app.name) + ".json"));
}
export async function image(bytes: Buffer, icon = false) {
  if (bytes.length > 12 * 1024 * 1024)
    throw Error("Images must be under 12 MB each.");
  const input = sharp(bytes, { limitInputPixels: 40000000, failOn: "error" });
  if (!["jpeg", "png", "webp"].includes((await input.metadata()).format))
    throw Error("Choose a JPEG, PNG or WebP image.");
  const data = await input
    .rotate()
    .resize({ width: icon ? 512 : 2560, withoutEnlargement: true })
    .webp({ quality: 95, smartSubsample: true })
    .toBuffer();
  const file = digest(data) + ".webp";
  await mkdir(mediaDir, { recursive: true });
  await writeFile(path.join(mediaDir, file), data);
  return "/api/media/" + file;
}
export function storeId(link: string) {
  return link.match(/\/id(\d+)(?:[/?#]|$)/)?.[1];
}
export async function lookup(link: string): Promise<App> {
  const url = URL.parse(link);
  const id = url && storeId(url.pathname);
  if (
    !url ||
    !id ||
    url.protocol !== "https:" ||
    url.hostname !== "apps.apple.com" ||
    !/^\/(?:[a-z]{2}\/)?app\//i.test(url.pathname)
  )
    throw Error("Paste an Apple App Store URL containing the app ID.");
  const country = url.pathname.match(/^\/([a-z]{2})\//i)?.[1] || "us";
  const request = () =>
    fetch("https://itunes.apple.com/lookup?id=" + id + "&country=" + country, {
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
  const response = await request().catch(() => request());
  if (!response.ok) throw Error("Apple lookup failed. Try again later.");
  const a = (await response.json()).results?.find(
    (r: { trackId: number }) => String(r.trackId) === id,
  );
  if (!a || !["software", "mac-software"].includes(a.kind))
    throw Error(
      "No app found in this storefront. Check the country and app link.",
    );
  const screens: string[] = a.screenshotUrls?.length
    ? a.screenshotUrls
    : a.ipadScreenshotUrls || [];
  const images = [a.artworkUrl512 || a.artworkUrl100, ...screens];
  if (!screens.length)
    throw Error(
      "Apple returned no screenshots for this storefront. Try another regional link.",
    );
  if (
    !images.every((src) => /^https:\/\/[a-z0-9.-]+\.mzstatic\.com\//i.test(src))
  )
    throw Error("Unexpected image source from Apple.");
  return {
    name: a.trackName,
    store: url.origin + url.pathname,
    category: a.primaryGenreName,
    platform: a.kind === "mac-software" ? "Mac" : "iPhone",
    developer: a.sellerName || a.artistName,
    updated: a.currentVersionReleaseDate?.slice(0, 10) || "",
    rating: a.averageUserRating?.toFixed(1) || "",
    price: a.formattedPrice || "",
    description: a.description?.slice(0, 1400) || "",
    tags: a.trackName,
    header: "",
    images,
  };
}
