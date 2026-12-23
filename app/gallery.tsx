import { Art, fetchArtwork } from "./artwork";
import { playCopySound } from "./sounds";
import { useEffect, useState, useRef, type ReactNode } from "react";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  ZoomIn,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Compare } from "./compare";
import {
  design,
  variants,
  capture,
  media,
  type App,
  type View,
} from "./catalog";

async function renderStrip(paths: string[]) {
  const bitmaps: ImageBitmap[] = [];
  try {
    for (const path of paths) {
      const response = await fetchArtwork(path);
      if (!response.ok) throw Error();
      const blob = await response.blob();
      const bitmap = await createImageBitmap(blob);
      bitmaps.push(bitmap);
    }
    const canvas = document.createElement("canvas");
    const width = bitmaps.reduce((w, b) => w + b.width + 8, 0) - 8;
    const height = Math.max(...bitmaps.map((b) => b.height));
    // Limit large composites to a safe canvas area without shrinking every shot.
    const scale = Math.min(
      1,
      15000 / width,
      Math.sqrt(16_000_000 / (width * height)),
    );
    canvas.width = Math.ceil(width * scale);
    canvas.height = Math.ceil(height * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.scale(scale, scale);
    let x = 0;
    for (const bitmap of bitmaps) {
      ctx.drawImage(bitmap, x, 0);
      x += bitmap.width + 8;
    }
    return new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject()), "image/png"),
    );
  } finally {
    bitmaps.forEach((b) => b.close());
  }
}

export function CopyGlyph({
  done,
  busy = false,
  size = 15,
}: {
  done: boolean;
  busy?: boolean;
  size?: number;
}) {
  return (
    <span className="copyGlyph" data-done={done} aria-hidden="true">
      {busy ? (
        <span className="loading loading-spinner loading-xs" />
      ) : (
        <Copy size={size} />
      )}
      <Check className="copyTick" size={size} />
    </span>
  );
}
function CopyButton({
  paths,
  icon,
  screenshot,
  all = false,
  notify,
}: {
  paths: string[];
  icon?: string;
  screenshot?: { name: string; current: boolean; select: () => void };
  all?: boolean;
  notify: (s: string) => void;
}) {
  const [state, set] = useState("idle");
  useEffect(() => {
    if (state === "done") {
      const token = setTimeout(() => set("idle"), 2400);
      return () => clearTimeout(token);
    }
  }, [state]);
  const label = icon
    ? "Copy icon to clipboard"
    : all
      ? "Copy all as strip"
      : "Copy to Clipboard";
  async function copy() {
    screenshot?.select();
    set("busy");
    try {
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": renderStrip(paths) }),
      ]);
    } catch {
      set("idle");
      notify(
        "Clipboard unavailable. Allow image copying or save the image manually.",
      );
      return;
    }
    set("done");
    playCopySound();
  }
  const text =
    state === "busy" ? "Copying…" : state === "done" ? "Copied!" : label;
  if (screenshot) {
    const copied = screenshot.current && state === "done";
    return (
      <button
        className="pick"
        aria-label={
          screenshot.name + (copied ? ", Copied!" : ", Copy screenshot")
        }
        aria-current={screenshot.current}
        aria-live="polite"
        aria-busy={state === "busy"}
        data-copied={copied}
        title="Copy screenshot to clipboard"
        data-sound="copy"
        onClick={copy}
      >
        <Art src={paths[0]} alt={screenshot.name} />
        <Check className="copyTick" aria-hidden="true" />
      </button>
    );
  }
  const glyph = (
    <CopyGlyph
      done={state === "done"}
      busy={state === "busy"}
      size={icon ? 26 : 16}
    />
  );
  return (
    <button
      className={icon ? "previews iconTile" : "chip"}
      data-copy-state={icon ? state : undefined}
      aria-live="polite"
      aria-label={icon ? icon + ", " + text : text}
      title={label}
      disabled={state === "busy"}
      data-sound="copy"
      onClick={copy}
    >
      {icon ? (
        <>
          <Art src={paths[0]} alt={icon} />
          <span className="iconCopy">{glyph}</span>
        </>
      ) : (
        <>
          {glyph}
          <span className="copyLabel" data-label={label}>
            {text}
          </span>
        </>
      )}
    </button>
  );
}
export function Preview({ src, poster }: { src: string; poster: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.muted = true;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    function sync() {
      if (!visible || document.hidden || motion.matches) {
        el.pause();
        return;
      }
      if (!el.hasAttribute("src")) el.src = src;
      void el.play().catch(() => {});
    }
    const watcher = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        sync();
      },
      { threshold: 0.1 },
    );
    watcher.observe(el);
    motion.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      watcher.disconnect();
      motion.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      el.pause();
      el.removeAttribute("src");
    };
  }, [src]);
  return (
    <video
      ref={ref}
      muted
      loop
      playsInline
      preload="none"
      poster={poster}
      aria-hidden="true"
    />
  );
}
function headerVideo(app: App) {
  const url = design(app)?.video;
  return typeof url === "string" ? url : "";
}
export function Card({
  notify,
  app,
  view,
  open,
  mark,
  variant,
}: {
  app: App;
  view: View;
  notify: (s: string) => void;
  open: () => void;
  mark: ReactNode;
  variant: string;
}) {
  const [index, setIndex] = useState(0);
  const paywall = view === "Paywalls";
  const mac = app.platform === "Mac" && view === "Screenshots";
  const images = media(app, view, variant);
  if (view === "App Icons") {
    return (
      <article className="relative group text-center">
        <CopyButton icon={app.name} paths={images} notify={notify} />
        <h3 className="mt-2 font-semibold">
          <button onClick={open}>{app.name}</button>
        </h3>
        {mark}
      </article>
    );
  }
  const video = view === "Headers" ? headerVideo(app) : "";
  return (
    <article className="relative group">
      <button className="block w-full text-left" onClick={open}>
        <div
          className={
            "previews " +
            (view === "Paywalls"
              ? "phoneTile"
              : view === "Headers"
                ? "bannerTile"
                : view === "iPhone Duo"
                  ? "duoTile " + variant
                  : mac
                    ? "macTile"
                    : "")
          }
        >
          {video ? (
            <Preview src={video} poster={images[0]} />
          ) : (
            (mac || paywall
              ? [images[index]]
              : images.slice(
                  0,
                  view === "iPhone Duo" && variant.endsWith("landscape")
                    ? 2
                    : 3,
                )
            ).map((src) => <Art preview key={src} src={src} />)
          )}
          {paywall && images.length > 1 && (
            <small className="tag">{images.length} screens</small>
          )}
          {view === "Headers" &&
            (video || media(app, "iPhone Duo").length > 0) && (
              <small className="tag">{video ? "Video" : "Duo"}</small>
            )}
        </div>
        <div className="flex gap-3 items-center mt-3 pr-8">
          <Image
            unoptimized
            className="rounded-[10px]"
            width={38}
            height={38}
            src={app.images[0]}
            alt=""
          />
          <div>
            <h3 className="font-semibold">{app.name}</h3>
            <p className="text-xs">
              {app.category}
              {view === "Onboarding" && (
                <>
                  {" "}
                  · {images.length} {images.length === 1 ? "screen" : "screens"}
                  {capture(app, view)?.feature && " · App Store preview"}
                </>
              )}
            </p>
          </div>
        </div>
      </button>
      {mac && (
        <div className="flex gap-2 items-center mt-2 text-xs">
          {images.map((src, i) => (
            <button
              key={src}
              className="dot"
              aria-label={"Screenshot " + (i + 1)}
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
            />
          ))}
          {index + 1} / {images.length}
        </div>
      )}
      {mark}
    </article>
  );
}
export function Detail({
  apps,
  variant,
  setVariant,
  app,
  initial,
  back,
  mark,
  notify,
  zoom,
}: {
  app: App;
  apps: App[];
  variant: string;
  setVariant: (v: string) => void;
  initial: View;
  back: () => void;
  mark: ReactNode;
  notify: (s: string) => void;
  zoom: (s: string) => void;
}) {
  const [more, setMore] = useState(false);
  const [tab, setTab] = useState<View>(
    ["Onboarding", "Paywalls", "Headers", "iPhone Duo"].includes(initial) &&
      media(app, initial).length
      ? initial
      : "Screenshots",
  );
  const [index, setIndex] = useState(0);
  const [compare, toggle] = useState(false);
  const active = media(app, "iPhone Duo", variant).length
    ? variant
    : (variants.find((k) => media(app, "iPhone Duo", k).length) ?? variant);
  const images = media(app, tab, active);
  const flow = capture(app, tab);
  const source = flow ? flow.source : app.store;
  const strip = useRef<HTMLDivElement>(null);
  function jump(i: number) {
    setIndex(i);
    const item = strip.current?.children[i];
    item?.scrollIntoView({ inline: "center", block: "nearest" });
  }
  return (
    <section className="min-w-0 detail">
      <button
        className="inline-flex items-center gap-2 mb-6 text-sm"
        onClick={back}
      >
        <ArrowLeft size={17} />
        <span className="md:hidden">Back home</span>
        <span className="hidden md:inline">Back to gallery</span>
      </button>
      <div className="appIdentity flex items-center gap-4 max-w-2xl">
        <Image
          unoptimized
          className="size-16 md:size-20 shrink-0 rounded-2xl"
          src={app.images[0]}
          width={80}
          height={80}
          alt=""
        />
        <div className="min-w-0 wrap-anywhere">
          <h1 className="galleryTitle">{app.name}</h1>
          <p>{app.category}</p>
        </div>
        {mark}
      </div>
      {app.description && (
        <p className="mt-5 max-w-2xl text-sm leading-6 whitespace-pre-line">
          {more ? app.description : app.description.slice(0, 145)}
          {app.description.length > 145 && (
            <button
              className="underline ml-1 text-[#fb6029]"
              onClick={() => setMore(!more)}
            >
              {more ? "Show less" : "… Read more"}
            </button>
          )}
        </p>
      )}
      <div className="appMeta flex gap-3 flex-wrap my-4 text-sm">
        {app.rating && <span>★ {app.rating}</span>}
        {app.price && <span>{app.price}</span>}
        {app.updated && <span>Updated {app.updated}</span>}
        {app.store && (
          <a
            href={app.store}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center underline text-[#fb6029]"
          >
            App Store
            <ArrowUpRight size={15} />
          </a>
        )}
      </div>
      <div className="flex flex-wrap gap-2 text-xs">
        {app.developer && <span className="credit">App · {app.developer}</span>}
        {flow?.feature && <span className="credit">{flow.feature}</span>}
        {source ? (
          <a
            className="credit underline"
            href={source}
            target="_blank"
            rel="noreferrer"
          >
            {tab === "Headers" ? "Header" : "Screens"} · App Store{" "}
            <ArrowUpRight size={14} />
          </a>
        ) : (
          <span className="credit">Screens · Uploaded</span>
        )}
      </div>
      <div className="detailControls flex gap-2 flex-wrap items-center mt-8 mb-4">
        {(
          [
            "Screenshots",
            "Onboarding",
            "Paywalls",
            "Headers",
            "iPhone Duo",
          ] as View[]
        )
          .filter((v) => media(app, v).length)
          .map((v) => (
            <button
              className="chip"
              key={v}
              aria-pressed={tab === v}
              onClick={() => {
                setTab(v);
                setIndex(0);
              }}
            >
              {v === "Screenshots" ? "ASO Images" : v}
            </button>
          ))}
        <button
          className="chip md:ml-auto"
          data-sound="toggle"
          aria-pressed={compare}
          onClick={() => toggle(!compare)}
        >
          Compare
        </button>
        {!compare && (
          <>
            {images.length > 1 && (
              <CopyButton
                key={tab + active}
                all
                paths={images}
                notify={notify}
              />
            )}
            <CopyButton
              key={images[index]}
              paths={[images[index]]}
              notify={notify}
            />
          </>
        )}
      </div>
      {tab === "iPhone Duo" && (
        <div className="flex gap-2 flex-wrap mb-4">
          {variants
            .filter((k) => media(app, tab, k).length)
            .map((k) => (
              <button
                key={k}
                className="chip capitalize"
                aria-pressed={k === active}
                onClick={() => {
                  setVariant(k);
                  setIndex(0);
                }}
              >
                {k.replace("-", " ")}
              </button>
            ))}
        </div>
      )}
      {compare ? (
        <Compare
          apps={apps}
          app={app}
          view={tab}
          variant={active}
          zoom={zoom}
        />
      ) : (
        <>
          {tab === "Paywalls" && (
            <p className="mb-3 text-sm">
              Prices shown reflect the captured screen and may have changed.
            </p>
          )}
          {tab === "Headers" && headerVideo(app) && (
            <video
              className="max-h-52 mb-4 rounded-xl"
              controls
              playsInline
              src={headerVideo(app)}
            />
          )}
          <div
            key={tab + active}
            ref={strip}
            data-phone-strip={
              (tab === "Screenshots" && app.platform === "iPhone") ||
              tab === "Onboarding" ||
              tab === "Paywalls"
                ? tab
                : undefined
            }
            className="strip flex overflow-x-auto snap-x"
            role="region"
            aria-label={app.name + " screenshots"}
            tabIndex={0}
            onKeyDown={(event) => {
              if (event.key !== "ArrowRight" && event.key !== "ArrowLeft")
                return;
              event.preventDefault();
              jump(
                Math.max(
                  0,
                  Math.min(
                    images.length - 1,
                    index + (event.key === "ArrowRight" ? 1 : -1),
                  ),
                ),
              );
            }}
          >
            {images.map((src, i) => (
              <div key={src} className="shrink-0 relative snap-start">
                <CopyButton
                  paths={[src]}
                  notify={notify}
                  screenshot={{
                    name: app.name + " " + tab + " " + (i + 1),
                    current: i === index,
                    select: () => setIndex(i),
                  }}
                />
                <button
                  aria-label="Enlarge"
                  className="enlarge"
                  onClick={() => zoom(src)}
                >
                  <ZoomIn size={18} />
                </button>
              </div>
            ))}
          </div>
          <div className="flex gap-4 items-center text-sm">
            <button
              aria-label="Previous screenshot"
              disabled={!index}
              onClick={() => jump(index - 1)}
            >
              <ChevronLeft />
            </button>
            {index + 1} / {images.length}
            <button
              aria-label="Next screenshot"
              disabled={index === images.length - 1}
              onClick={() => jump(index + 1)}
            >
              <ChevronRight />
            </button>
          </div>
        </>
      )}
    </section>
  );
}
