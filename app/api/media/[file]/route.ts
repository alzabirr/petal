import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { mediaDir } from "../../../storage";
export async function GET(_: Request, ctx: RouteContext<"/api/media/[file]">) {
  const { file } = await ctx.params;
  if (!/^[a-f0-9]{64}\.webp$/.test(file))
    return new Response(null, { status: 404 });
  try {
    return new Response(new Uint8Array(await readFile(join(mediaDir, file))), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}
