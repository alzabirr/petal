import { image, library, lookup, save, storeId } from "../../storage";
import { capture, type App } from "../../catalog";
import { timingSafeEqual, createHash } from "node:crypto";

function allowed(req: Request) {
  const origin = req.headers.get("origin");
  if (
    !origin ||
    URL.parse(origin)?.host !== req.headers.get("host") ||
    req.headers.get("x-petal") !== "admin"
  )
    return false;
  const password = process.env.PETAL_ADMIN_PASSWORD;
  if (!password)
    return (
      process.env.NODE_ENV === "development" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname)
    );
  const hash = (v: string) => createHash("sha256").update(v).digest();
  return timingSafeEqual(
    hash(password),
    hash(req.headers.get("authorization")?.slice(7) || ""),
  );
}
const fail = (error: string, status = 400) =>
  Response.json({ error }, { status });
async function download(src: string, index: number) {
  const hd =
    index === 0
      ? src
      : src.replace(/\/\d+x\d+bb\.(jpg|png|webp)$/i, "/2560x2868bb-95.webp");
  const r = await fetch(hd, {
    signal: AbortSignal.timeout(25000),
    redirect: "error",
  })
    .then((res) => {
      if (!res.ok) throw Error();
      return res;
    })
    .catch(() =>
      fetch(src, { signal: AbortSignal.timeout(25000), redirect: "error" }),
    );
  if (!r.ok)
    throw Error("An Apple image could not be downloaded. Retry the import.");
  return image(Buffer.from(await r.arrayBuffer()), index === 0);
}
export async function POST(req: Request) {
  if (!allowed(req))
    return fail(
      process.env.PETAL_ADMIN_PASSWORD
        ? "Enter the admin password."
        : "Set PETAL_ADMIN_PASSWORD on the server to enable remote edits.",
      403,
    );
  if (Number(req.headers.get("content-length")) > 80 * 1024 * 1024)
    return fail("Upload less than 80 MB at a time.");
  try {
    const form = await req.formData();
    const link = String(form.get("link") || "");
    const existing = String(form.get("existing") || "");
    const action = form.get("action");
    const apps = await library();
    const imported = link ? await lookup(link) : undefined;
    const match =
      imported &&
      apps.find(
        (a) =>
          storeId(a.store) === storeId(imported.store) &&
          a.platform === imported.platform,
      );
    if (existing && match && existing !== match.name)
      return fail(
        "This link belongs to " +
          match.name +
          ". Select that app to update it.",
      );
    const prior = match || apps.find((a) => a.name === existing);
    if (prior && imported && prior.platform !== imported.platform)
      return fail("Select an app on the same platform.");
    if (prior && imported && !match && storeId(prior.store))
      return fail("This entry is already linked to another App Store ID.");
    if (!prior && !imported)
      return fail("Choose an app or paste an App Store link.");
    if (prior && imported && !match && !prior.archive)
      return fail("Check the App Store ID.");
    const app: App = {
      ...(prior || imported!),
      ...imported,
      name: prior?.name ?? imported!.name,
      header: prior?.header || "",
      uploads: { ...prior?.uploads },
    };
    if (imported) delete app.archive;
    if (!prior && apps.some((a) => a.name === app.name))
      app.name += " · " + storeId(app.store);
    if (action === "preview")
      return Response.json({ app, existing: prior?.name });
    if (action !== "publish") return fail("Unknown action.");
    if (imported) {
      const local: string[] = [];
      for (let i = 0; i < imported.images.length; i += 4)
        local.push(
          ...(await Promise.all(
            imported.images
              .slice(i, i + 4)
              .map((src, k) => download(src, i + k)),
          )),
        );
      app.images = local;
    }
    for (const key of ["Onboarding", "Paywalls"] as const) {
      const current = prior ? capture(prior, key)?.images || [] : [];
      const order = form.get(key);
      if (typeof order !== "string") continue;
      const indexes = JSON.parse(order);
      if (!Array.isArray(indexes) || indexes.length > 100)
        return fail("Invalid screen order.");
      const next: string[] = [];
      for (const entry of indexes) {
        if (
          typeof entry === "number" &&
          Number.isInteger(entry) &&
          current[entry]
        )
          next.push(current[entry]);
        else if (typeof entry === "string" && entry.startsWith("upload-")) {
          const file = form.get(entry);
          if (!(file instanceof File)) return fail("Missing image.");
          next.push(await image(Buffer.from(await file.arrayBuffer())));
        } else return fail("Invalid screenshot.");
      }
      app.uploads![key] = next;
    }
    app.published = new Date().toISOString();
    await save(app);
    return Response.json({ app });
  } catch (e) {
    return fail(
      e instanceof Error &&
        !/sharp|vips|file|path|input buffer/i.test(e.message)
        ? e.message
        : "Could not save. Check the uploaded files and try again.",
    );
  }
}
