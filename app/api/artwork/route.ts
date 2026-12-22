import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import artwork from "../../apple-artwork.json";

const sources: Record<string, string> = artwork;
const directory = join(process.cwd(), ".petal", "artwork");
const pending = new Map<string, Promise<Buffer>>();

async function load(url: string, persist: boolean) {
  const file = join(directory, createHash("sha256").update(url).digest("hex"));
  if (persist) {
    const saved = await readFile(file).catch(() => null);
    if (saved) return saved;
  }
  const response = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
  if (
    !response.ok ||
    !response.headers.get("content-type")?.startsWith("image/")
  )
    throw Error("Missing Apple artwork");
  const data = Buffer.from(await response.arrayBuffer());
  if (persist) {
    const temp = file + randomUUID();
    try {
      await mkdir(directory, { recursive: true });
      await writeFile(temp, data);
      await rename(temp, file);
    } catch {
      // Read-only deployments still serve the original bytes.
    }
  }
  return data;
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const path = params.get("path") ?? "";
  if (!Object.hasOwn(sources, path)) return new Response(null, { status: 404 });
  const source = sources[path];
  const preview = params.has("preview");
  const header = source.endsWith("sr.webp");
  const landscape = /\/(800x500|406x228)bb\./.test(source);
  const small = header
    ? "2100x900sr"
    : landscape
      ? "1440x1080bb"
      : "828x1800bb";
  const full = header
    ? "3840x1646sr"
    : landscape
      ? "2880x2160bb"
      : "1320x2868bb";
  // Retry at the same dimensions. Never cache a thumbnail under the full URL.
  const files = preview
    ? [small + "-95.webp"]
    : [full + ".png", full + "-95.webp"];
  for (const file of files) {
    const url =
      "https://is1-ssl.mzstatic.com/image/thumb/" +
      source.replace(/[^/]+$/, file);
    try {
      let job = pending.get(url);
      if (!job) {
        job = load(url, !preview).finally(() => pending.delete(url));
        pending.set(url, job);
      }
      const bytes = await job;
      return new Response(new Uint8Array(bytes), {
        headers: {
          "Content-Type": file.endsWith(".png") ? "image/png" : "image/webp",
          "Cache-Control":
            "public, max-age=604800, stale-while-revalidate=86400",
        },
      });
    } catch {
      // Try the next Apple format before falling back to the local copy.
    }
  }
  return new Response(null, { status: 502 });
}
