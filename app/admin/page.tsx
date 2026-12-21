"use client";
import { useRef, useState, useEffect, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Upload,
  Plus,
  Search,
  X,
  Link2,
  ChevronLeft,
  ChevronRight,
  Settings2,
} from "lucide-react";
import { capture, type App } from "../catalog";
import { useLibrary } from "../use-library";
import "./admin.css";

const sections = ["Onboarding", "Paywalls"] as const;
type Section = (typeof sections)[number];
type Frame = { src: string; index?: number; file?: File };
type Uploads = Record<Section, Frame[]>;
function frames(app?: App): Uploads {
  const read = (key: Section) =>
    app
      ? (capture(app, key)?.images || []).map((src, index) => ({ src, index }))
      : [];
  return { Onboarding: read("Onboarding"), Paywalls: read("Paywalls") };
}

export default function Admin() {
  const { apps, setApps, error } = useLibrary();
  const [draft, setDraft] = useState<App>();
  const [original, select] = useState("");
  const [link, setLink] = useState("");
  const [importLink, setImport] = useState("");
  const [uploads, setUploads] = useState<Uploads>(frames);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [published, setPublished] = useState("");
  const [password, setPassword] = useState("");
  const [query, setQuery] = useState("");
  const [dirty, mark] = useState(false);
  const [locked, lock] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (
      dirty ||
      !/^https:\/\/apps\.apple\.com\/(?:[a-z]{2}\/)?app\/(?:[^/]+\/)?id\d{6,12}(?:[?/#].*)?$/i.test(
        link.trim(),
      )
    )
      return;
    const timeout = window.setTimeout(
      () => formRef.current?.requestSubmit(),
      650,
    );
    return () => window.clearTimeout(timeout);
  }, [link, dirty]);
  const urls = useRef(new Set<string>());
  useEffect(() => {
    const active = urls.current;
    return () => active.forEach((url) => URL.revokeObjectURL(url));
  }, []);
  const matches = apps.filter((a) =>
    (a.name + " " + a.category + " " + a.platform)
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  function reset(app?: App) {
    urls.current.forEach((url) => URL.revokeObjectURL(url));
    urls.current.clear();
    setUploads(frames(app));
    setDraft(app);
    select(app?.name || "");
    setLink("");
    setImport("");
    setMessage("");
    setPublished("");
    mark(false);
  }
  function edit(app?: App) {
    if (dirty && !confirm("Discard the unpublished changes?")) return;
    reset(app);
    window.scrollTo(0, 0);
  }
  function change(key: Section, next: Frame[]) {
    setUploads({ ...uploads, [key]: next });
    mark(true);
    setPublished("");
    setMessage("");
  }
  function add(key: Section, files: File[]) {
    if (
      files.some(
        (f) =>
          f.size > 12 * 1024 * 1024 ||
          !["image/webp", "image/jpeg", "image/png"].includes(f.type),
      )
    ) {
      setMessage("Choose PNG, JPEG or WebP files up to 12 MB each.");
      return;
    }
    if (!files.length) return;
    change(key, [
      ...uploads[key],
      ...files.map((file) => {
        const src = URL.createObjectURL(file);
        urls.current.add(src);
        return { src, file };
      }),
    ]);
  }
  async function submit(action: "preview" | "publish") {
    const form = new FormData();
    form.set("action", action);
    form.set("link", action === "preview" ? link.trim() : importLink);
    form.set("existing", original);
    if (action === "publish") {
      for (const key of sections) {
        const before = original
          ? frames(apps.find((a) => a.name === original))[key]
          : [];
        if (
          before.length === uploads[key].length &&
          before.every((item, i) => item.src === uploads[key][i].src)
        )
          continue;
        form.set(
          key,
          JSON.stringify(
            uploads[key].map((item, i) => {
              if (!item.file) return item.index;
              const name = "upload-" + key + i;
              form.set(name, item.file);
              return name;
            }),
          ),
        );
      }
    }
    setBusy(action);
    setMessage("");
    setPublished("");
    try {
      const r = await fetch("/api/admin", {
        method: "POST",
        body: form,
        headers: {
          "X-Petal": "admin",
          ...(password ? { Authorization: "Bearer " + password } : {}),
        },
      });
      if (r.status === 403) lock(true);
      if (r.status === 413) throw Error("Upload fewer images at once.");
      const data = await r.json();
      if (!r.ok) throw Error(data.error || "Please try again.");
      const app: App = data.app;
      if (action === "preview") {
        reset(app);
        select(data.existing || "");
        setLink(link.trim());
        setImport(link.trim());
        mark(true);
      } else {
        setApps((list) => [app, ...list.filter((a) => a.name !== app.name)]);
        reset(app);
        setPublished(app.name);
        window.scrollTo(0, 0);
      }
    } catch (e) {
      window.scrollTo(0, 0);
      setMessage(
        e instanceof Error ? e.message : "Import failed. Please try again.",
      );
    } finally {
      setBusy("");
    }
  }
  function preview(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (
      dirty &&
      !confirm("Load a new preview and discard unpublished changes?")
    )
      return;
    submit("preview");
  }
  const editedLink = link.trim() !== importLink;
  return (
    <main className="admin mx-auto w-[92%] max-w-[1240px] pb-20">
      <header className="flex justify-between items-center">
        <Link href="/" className="brand flex items-center gap-2">
          <Image src="/petal.svg" width={34} height={34} alt="" />
          Petal
        </Link>
        <Link href="/" className="chip">
          <ArrowLeft size={15} />
          Back to gallery
        </Link>
      </header>
      <div className="adminBanner heroPanel relative isolate overflow-hidden">
        <div className="flower rightFlower" />
        <h1>
          App <em>library</em>
        </h1>
        <p>Manage {apps.length} apps across iPhone and Mac.</p>
      </div>
      <div className="adminLayout">
        <aside>
          <button
            className="btn btn-primary rounded-full w-full"
            disabled={!!busy}
            onClick={() => edit()}
          >
            <Plus size={16} />
            Add an app
          </button>
          <label className="adminSearch">
            <Search size={16} />
            <input
              placeholder="Find an app…"
              aria-label="Find an app"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div className="entries">
            {matches.map((a) => (
              <button
                key={a.name}
                disabled={!!busy}
                onClick={() => edit(a)}
                aria-pressed={a.name === original}
              >
                <Image
                  src={a.images[0]}
                  unoptimized
                  alt=""
                  width={32}
                  height={32}
                />
                <span className="truncate">
                  {a.name}
                  <small>{a.platform}</small>
                </span>
              </button>
            ))}
            {!matches.length && <p className="p-3 text-sm">No matching apps</p>}
          </div>
        </aside>
        <section className="min-w-0">
          <fieldset disabled={!!busy} className="min-w-0">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="galleryTitle">
                {original ? "Edit app" : "Add an app"}
              </h2>
              <button className="chip" onClick={() => lock(!locked)}>
                <Settings2 size={15} />
                Admin access
              </button>
            </div>
            {locked && (
              <input
                className="field"
                type="password"
                autoComplete="current-password"
                aria-label="Admin password"
                placeholder="Admin password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            )}
            <form ref={formRef} onSubmit={preview} className="my-5">
              <label htmlFor="url">App Store link</label>
              <div className="flex items-center gap-2 flex-wrap mt-2">
                <div className="urlBox">
                  <Link2 size={17} />
                  <input
                    type="url"
                    required
                    id="url"
                    placeholder="https://apps.apple.com/…"
                    value={link}
                    onChange={(e) => setLink(e.target.value)}
                  />
                </div>
                <button className="btn btn-primary rounded-full">
                  {busy === "preview" ? "Fetching…" : "Fetch app"}
                  <ArrowRight size={16} />
                </button>
              </div>
              <p className="mt-2 text-sm">
                {original && !importLink
                  ? draft?.archive
                    ? "Archived listing from before.click. Paste its matching Apple link to refresh."
                    : "Keep the current listing or paste its App Store link to refresh."
                  : "Import the name, icon, category and screenshots from Apple."}
              </p>
            </form>
            {error && (
              <p role="alert">
                Saved apps could not be loaded. Refresh this page.
              </p>
            )}
            {message && (
              <p className="feedback" role="alert">
                {message}
              </p>
            )}
            {published && (
              <div className="feedback flex items-center gap-2" role="status">
                <Check size={17} />
                Published
                <a
                  className="underline"
                  href={"/#app/" + encodeURIComponent(published)}
                >
                  View {published}
                </a>
              </div>
            )}
            {draft ? (
              <>
                <div className="appPreview">
                  <div className="flex items-center gap-4 mb-5">
                    <Image
                      unoptimized
                      src={draft.images[0]}
                      alt=""
                      width={60}
                      height={60}
                      className="rounded-2xl"
                    />
                    <div>
                      <h2 className="text-xl font-semibold">{draft.name}</h2>
                      <p className="text-sm">
                        {draft.category} · {draft.platform} ·{" "}
                        {draft.images.length - 1} screenshots
                      </p>
                    </div>
                  </div>
                  <div className="film">
                    {draft.images.slice(1).map((src, i) => (
                      <Image
                        key={i}
                        src={src}
                        alt={"Store screenshot " + (i + 1)}
                        unoptimized
                        width={200}
                        height={400}
                      />
                    ))}
                  </div>
                </div>
                {sections.map((key) => (
                  <section className="uploadSection" key={key}>
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <h3>
                        {key} <small>{uploads[key].length}</small>
                      </h3>
                      <label className="chip cursor-pointer relative">
                        <Upload size={15} />
                        Upload images
                        <input
                          type="file"
                          className="absolute inset-0 w-full opacity-0 cursor-pointer"
                          aria-label={"Upload " + key}
                          multiple
                          accept="image/png,image/webp,image/jpeg"
                          onChange={(e) => {
                            add(key, Array.from(e.target.files || []));
                            e.target.value = "";
                          }}
                        />
                      </label>
                    </div>
                    <div
                      className="film"
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (!busy) add(key, Array.from(e.dataTransfer.files));
                      }}
                    >
                      {!uploads[key].length && (
                        <p className="p-6 text-center w-full">
                          Drop {key.toLowerCase()} images here · PNG, JPEG or
                          WebP
                        </p>
                      )}
                      {uploads[key].map((item, i) => {
                        function shift(delta: number) {
                          const next = [...uploads[key]];
                          next.splice(i, 1);
                          next.splice(i + delta, 0, item);
                          change(key, next);
                        }
                        return (
                          <div key={item.src + i}>
                            <Image
                              unoptimized
                              width={180}
                              height={360}
                              src={item.src}
                              alt={key + " " + (i + 1)}
                            />
                            <div className="flex items-center justify-between text-xs mt-2">
                              <button
                                aria-label="Move earlier"
                                disabled={!i}
                                onClick={() => shift(-1)}
                              >
                                <ChevronLeft size={17} />
                              </button>
                              {i + 1}
                              <button
                                aria-label="Move later"
                                disabled={i === uploads[key].length - 1}
                                onClick={() => shift(1)}
                              >
                                <ChevronRight size={17} />
                              </button>
                              <button
                                aria-label={"Remove " + key + " " + (i + 1)}
                                onClick={() =>
                                  change(
                                    key,
                                    uploads[key].filter((_, n) => n !== i),
                                  )
                                }
                              >
                                <X size={16} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                ))}
                <div className="publishBar">
                  {editedLink
                    ? "Fetch this link first"
                    : dirty
                      ? "Unpublished changes"
                      : "Published"}
                  <button
                    disabled={!dirty || editedLink || error}
                    className="btn btn-primary rounded-full"
                    onClick={() => submit("publish")}
                  >
                    {busy === "publish"
                      ? "Saving…"
                      : original
                        ? "Save changes"
                        : "Publish app"}
                  </button>
                </div>
              </>
            ) : (
              <div className="welcome">
                <h3>Library highlights</h3>
                {apps.slice(0, 5).map((a) => (
                  <button key={a.name} onClick={() => edit(a)}>
                    <Image
                      unoptimized
                      width={40}
                      height={40}
                      alt=""
                      src={a.images[0]}
                    />
                    <span>
                      {a.name}
                      <small>{a.category}</small>
                    </span>
                    <ArrowRight className="ml-auto" size={17} />
                  </button>
                ))}
              </div>
            )}
          </fieldset>
        </section>
      </div>
    </main>
  );
}
