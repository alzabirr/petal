import { createHash } from "node:crypto";
import { library } from "../../storage";

export async function GET(request: Request) {
  const body = JSON.stringify(await library());
  const etag = `W/"${createHash("sha256").update(body).digest("hex")}"`;
  const headers = { "Cache-Control": "private, no-cache", ETag: etag };
  if (request.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers });
  }
  return new Response(body, {
    headers: { ...headers, "Content-Type": "application/json" },
  });
}
