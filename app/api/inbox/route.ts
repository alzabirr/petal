import { mkdir, appendFile } from "node:fs/promises";
import { join } from "node:path";

export async function POST(request: Request) {
  const invalid = (error: string) => Response.json({ error }, { status: 400 });
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return invalid("Expected JSON.");
  const body = await request.json().catch(() => null);
  const value = typeof body?.value === "string" ? body.value.trim() : "";
  const type = body?.type;
  if (type === "Newsletter") {
    if (value.length > 254 || !/^\S+@[^@\s]+\.[^@\s]+$/.test(value))
      return invalid("Enter a valid email address.");
  } else if (type === "Request app" || type === "Submit yours") {
    if (
      value.length > 1000 ||
      !/^https:\/\/apps\.apple\.com\/(?:[a-z]{2}\/)?app\/(?:[^/?#]+\/)?id\d+(?:[/?#].*)?$/i.test(
        value,
      )
    )
      return invalid("Paste a full apps.apple.com app link.");
  } else return invalid("Unknown request.");
  const dir = join(process.cwd(), ".petal");
  await mkdir(dir, { recursive: true, mode: 0o700 });
  await appendFile(
    join(dir, "inbox.jsonl"),
    JSON.stringify({ type, value, date: new Date().toISOString() }) + "\n",
    { mode: 0o600 },
  );
  return Response.json({ ok: true });
}
