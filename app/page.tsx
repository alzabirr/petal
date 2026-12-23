"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import WordmarkFooter from "@/components/ui/wordmark-footer";
import { SunMoonThemeToggle } from "@/components/ui/sun-moon-theme-toggle";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  ChevronDown,
  Coffee,
  Ellipsis,
  Flame,
  FolderPlus,
  Link2,
  Mail,
  Monitor,
  Plus,
  Search,
  Shuffle,
  SlidersHorizontal,
  Smartphone,
  X,
  Clock3,
} from "lucide-react";
import {
  views,
  keyFor,
  variants,
  names,
  storePosts,
  postKinds,
  colors,
  media,
  capture,
  type App,
  type Folder,
  type View,
} from "./catalog";
import { handleGalleryClick, playCopySound, playPop } from "./sounds";
import { useLibrary } from "./use-library";
import { CategoryIcon } from "./category-icon";
import { Art } from "./artwork";
import { ExplorerSearch } from "./explorer-search";
import { Card, Detail } from "./gallery";

const initial: Folder = { id: "saved", name: "Saved", color: 0, items: [] };

type Panel =
  | "Search"
  | "Request app"
  | "Submit yours"
  | "New collection"
  | "Rename"
  | "Delete"
  | "Save"
  | "Image"
  | "Post"
  | "Filters"
  | "Share";
const encode = encodeURIComponent;
function viewKey(view: View) {
  return view === "App Icons"
    ? "icons"
    : view === "iPhone Duo"
      ? "duo"
      : view.toLowerCase();
}
function readRoute() {
  const app = new URLSearchParams(location.search).get("app");
  if (location.pathname === "/explore") return ["explore", app ?? ""];
  try {
    return location.hash.slice(1).split("/").map(decodeURIComponent);
  } catch {
    return [];
  }
}
function snapshot(raw: string, apps: App[]): Folder | undefined {
  try {
    const [name, color, items] = JSON.parse(raw);
    if (
      typeof name === "string" &&
      Number.isInteger(color) &&
      colors[color] &&
      Array.isArray(items)
    )
      return {
        id: "shared",
        name: name.slice(0, 50),
        color,
        items: apps.filter((a) => items.includes(a.name)).map((a) => a.name),
      };
  } catch {}
}
function Inbox({
  type,
  close,
}: {
  type: "Request app" | "Submit yours" | "Newsletter";
  close: () => void;
}) {
  const mail = type === "Newsletter";
  const [status, message] = useState("");
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const value = new FormData(e.currentTarget).get("value");
        message("Sending…");
        try {
          const response = await fetch("/api/inbox", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ type, value }),
          });
          const data = await response.json();
          message(data.ok ? "Done" : data.error);
        } catch {
          message("Could not save. Please try again.");
        }
      }}
    >
      <h2 className="galleryTitle">{type}</h2>
      {status === "Done" ? (
        <p role="status">
          {mail
            ? "Your email was added to the newsletter list."
            : "Thanks! Your app is in the review queue."}
        </p>
      ) : (
        <>
          <label className="block text-sm">
            {mail ? "Email address" : "App Store URL"}
            <input
              className="field"
              name="value"
              required
              type={mail ? "email" : "url"}
              placeholder={
                mail ? "you@example.com" : "https://apps.apple.com/…"
              }
            />
          </label>
          {status && <p role="status">{status}</p>}
          <div className="flex justify-end gap-3">
            <button type="button" className="chip" onClick={close}>
              Cancel
            </button>
            <button
              className="btn btn-primary rounded-full"
              disabled={status === "Sending…"}
            >
              {mail ? "Subscribe" : "Submit"}
            </button>
          </div>
        </>
      )}
    </form>
  );
}

// Give each category a turn before showing its next app.
function mixCategories(rows: App[]) {
  const groups = new Map<string, App[]>();
  for (const app of rows) {
    const group = groups.get(app.category);
    if (group) group.push(app);
    else groups.set(app.category, [app]);
  }
  const mixed: App[] = [];
  for (let i = 0; mixed.length < rows.length; i++) {
    for (const group of groups.values()) if (group[i]) mixed.push(group[i]);
  }
  return mixed;
}

export default function Home() {
  const { apps, error } = useLibrary();
  const categories = [
    "All categories",
    ...new Set(apps.map((a) => a.category)),
  ];
  const [gridSize, setGridSize] = useState(36);
  const [route, setRoute] = useState<string[]>([]);
  const [query, searchFor] = useState("");
  const [platform, setPlatform] = useState("iPhone");
  const [sort, setSort] = useState("Hot Picks");
  const [category, setCategory] = useState(categories[0]);
  const [view, setView] = useState<View>("Screenshots");
  const [kind, setKind] = useState("All");
  const [preferredVariant, setVariant] = useState(variants[0]);
  const [online, setOnline] = useState(true);
  const [folders, setFolders] = useState<Folder[]>([initial]);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [target, setTarget] = useState("");
  const [image, setImage] = useState("");
  const [position, move] = useState(0);
  const [toast, tell] = useState("");
  const [shareLink, setShare] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const newsletter = useRef<HTMLDivElement>(null);
  const timer = useRef<number>(0);
  const scroll = useRef(0);
  const previousPage = useRef("");
  const [page, id] = route;
  const app =
    page === "explore"
      ? (apps.find((a) => keyFor(a) === id) ?? apps.find((a) => a.name === id))
      : page === "app"
        ? apps.find((a) => a.name === id)
        : undefined;
  const appRail = useRef<HTMLElement>(null);
  useEffect(() => {
    const rail = appRail.current;
    if (!app || !rail) return;
    const mobile = window.matchMedia("(max-width: 767px)");
    const centerApp = () => {
      if (!mobile.matches) return;
      const item = rail.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
      if (!item) return;
      const left = item.offsetLeft + (item.offsetWidth - rail.clientWidth) / 2;
      const near = Math.abs(left - rail.scrollLeft) < rail.clientWidth;
      rail.scrollTo({
        left,
        behavior: near && !window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "smooth" : "instant",
      });
    };
    centerApp();
    mobile.addEventListener("change", centerApp);
    return () => mobile.removeEventListener("change", centerApp);
  }, [app]);
  const folder =
    page === "shared"
      ? snapshot(id, apps)
      : page === "collections"
        ? folders.find((f) => f.id === id)
        : undefined;
  const library = page === "collections" && !folder;
  const gallery = !app && !folder && !library;
  const showHomeFooter =
    page === "" &&
    view === "Screenshots" &&
    platform === "iPhone" &&
    sort === "Hot Picks" &&
    category === categories[0] &&
    !query.trim();
  const inspiration = gallery && view === "Inspiration";
  const mode = gallery ? view : "Screenshots";
  const saved = new Set(folders.flatMap((f) => f.items));
  const normalized = query.trim().toLowerCase();
  const match = (a: App) =>
    [a.name, a.category, a.tags, a.developer]
      .join(" ")
      .toLowerCase()
      .includes(normalized);
  const matches = apps.filter(
    (a) =>
      match(a) &&
      (folder ? folder.items.includes(a.name) : a.platform === platform),
  );
  const available = matches.filter(
    (a) => folder || category === categories[0] || category === a.category,
  );
  const categoryCounts = new Map<string, number>();
  const duoCounts =
    mode === "iPhone Duo"
      ? variants.map(
          (key) => available.filter((a) => media(a, mode, key).length).length,
        )
      : [];
  const variant =
    mode === "iPhone Duo" && !duoCounts[variants.indexOf(preferredVariant)]
      ? (variants.find((_, i) => duoCounts[i]) ?? preferredVariant)
      : preferredVariant;
  const visibleApps = matches.filter((a) => media(a, mode, variant).length);
  for (const a of visibleApps) {
    categoryCounts.set(a.category, (categoryCounts.get(a.category) ?? 0) + 1);
  }
  categoryCounts.set(categories[0], visibleApps.length);
  const filtered =
    folder || category === categories[0]
      ? visibleApps
      : visibleApps.filter((a) => category === a.category);
  const list =
    (mode === "Onboarding" ||
      mode === "Paywalls" ||
      mode === "Headers" ||
      mode === "iPhone Duo") &&
    sort === "Hot Picks"
      ? mixCategories(filtered)
      : filtered;
  if (sort === "Latest" && gallery)
    list.sort((a, b) => b.updated.localeCompare(a.updated));
  const hasStoreScreens =
    mode === "Headers" || mode === "iPhone Duo"
      ? list.length > 0
      : list.some((row) => capture(row, mode)?.source);
  const posts = useMemo(() => storePosts(apps), [apps]);
  const feed = posts.filter(
    (p) =>
      (kind === "All" || p.kind === kind) &&
      [p.handle, p.creator, p.caption, p.kind]
        .join(" ")
        .toLowerCase()
        .includes(normalized),
  );
  const post = feed[position];
  function notify(s: string) {
    tell(s);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      tell("");
    }, 2300);
  }
  function close() {
    const modal = dialog.current;
    if (!modal?.open) return;
    if (panel === "Search") {
      if (modal.hasAttribute("data-closing")) return;
      modal.setAttribute("data-closing", "");
      const transitions = modal.getAnimations();
      if (transitions.length) {
        Promise.allSettled(transitions.map(animation => animation.finished)).then(() => {
          if (modal.hasAttribute("data-closing")) modal.close();
        });
        return;
      }
    }
    modal.close();
  }
  function show(p: Panel) {
    newsletter.current?.hidePopover();
    document
      .querySelectorAll("details.tools")
      .forEach((el) => el.removeAttribute("open"));
    setPanel(p);
    requestAnimationFrame(() => dialog.current?.showModal());
  }
  function go(path: string) {
    close();
    if (!app) scroll.current = window.scrollY;
    history.pushState(
      null,
      "",
      path.startsWith("/") ? path : path ? "/#" + path.replace(/^#/, "") : "/",
    );
    setRoute(readRoute());
    window.scrollTo(0, 0);
  }
  function reset() {
    setView("Screenshots");
    setPlatform("iPhone");
    setSort("Hot Picks");
    setCategory(categories[0]);
    searchFor("");
    setKind("All");
    go("");
  }
  function update(next: Folder[]) {
    setFolders(next);
    try {
      localStorage.setItem("petal.folders", JSON.stringify(next));
    } catch {
      notify("Storage unavailable. Changes are temporary.");
    }
  }
  function edit(changes: Partial<Folder>) {
    update(
      folders.map((f) => (f.id === folder?.id ? { ...f, ...changes } : f)),
    );
  }
  function toggle(f: Folder, name: string) {
    const items = f.items.includes(name)
      ? f.items.filter((n) => n !== name)
      : [...f.items, name];
    update(folders.map((item) => (item.id === f.id ? { ...f, items } : item)));
  }
  function save(a: App) {
    setTarget(a.name);
    if (!saved.has(a.name)) toggle(folders[0], a.name);
    show("Save");
  }
  function bookmark(a: App) {
    return <BookmarkButton active={saved.has(a.name)} app={a} save={save} />;
  }

  function step(delta: number) {
    move((n) => (n + delta + feed.length) % feed.length);
  }
  useEffect(() => {
    const change = () => {
      const args = new URLSearchParams(location.search);
      setView(
        names.find((v) => viewKey(v) === args.get("view")) ?? "Screenshots",
      );
      setPlatform(args.get("platform") === "mac" ? "Mac" : "iPhone");
      setCategory(args.get("cat") || "All categories");
      setKind("All");
      setRoute(readRoute());
      dialog.current?.close();
    };
    const network = () => setOnline(navigator.onLine);
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        if (searchButton.current && !dialog.current?.open) {
          e.preventDefault();
          searchButton.current.click();
          return;
        }
        if (!search.current) return;
        e.preventDefault();
        dialog.current?.close();
        search.current.focus();
        search.current.select();
      }
      if (e.key === "Escape")
        document.querySelector("details.tools")?.removeAttribute("open");
    };
    const outside = (e: PointerEvent) => {
      const menu = document.querySelector("details.tools");
      if (!menu?.contains(e.target as Node)) menu?.removeAttribute("open");
    };
    const frame = requestAnimationFrame(() => {
      change();
      network();
      try {
        const data = JSON.parse(
          localStorage.getItem("petal.folders") || "null",
        );
        setFolders(
          data?.length
            ? data
            : [
                {
                  ...initial,
                  items: JSON.parse(localStorage.getItem("petal") || "[]"),
                },
              ],
        );
      } catch {}
    });
    window.addEventListener("popstate", change);
    window.addEventListener("hashchange", change);
    window.addEventListener("keydown", key);
    window.addEventListener("pointerdown", outside);
    window.addEventListener("online", network);
    window.addEventListener("offline", network);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("popstate", change);
      window.removeEventListener("hashchange", change);
      window.removeEventListener("keydown", key);
      window.removeEventListener("pointerdown", outside);
      window.removeEventListener("online", network);
      window.removeEventListener("offline", network);
    };
  }, []);
  function filters(next: View, cat: string, device = platform) {
    const params = new URLSearchParams();
    if (next !== "Screenshots") params.set("view", viewKey(next));
    if (cat !== categories[0]) params.set("cat", cat);
    if (device === "Mac") params.set("platform", "mac");
    const url = params.size ? "/?" + params : "/";
    if (location.pathname + location.search !== url)
      history.pushState(null, "", url);
    setView(next);
    setCategory(cat);
    setPlatform(device);
    close();
  }
  function selectCategory(next: string) {
    filters(view, next);
  }
  function openApp(a: App) {
    const args = new URLSearchParams({ app: keyFor(a) });
    if (a.platform === "Mac") args.set("platform", "mac");
    if (view !== "Screenshots") args.set("view", viewKey(view));
    const url = "/explore?" + args;
    if (app) {
      history.replaceState(null, "", url);
      setRoute(readRoute());
      window.scrollTo(0, 0);
      close();
    } else {
      previousPage.current =
        location.pathname + location.search + location.hash;
      go(url);
    }
  }
  function back() {
    const previous = previousPage.current;
    if (previous) {
      const args = new URL(previous, location.origin).searchParams;
      setCategory(args.get("cat") || categories[0]);
      setView(
        names.find((v) => viewKey(v) === args.get("view")) ?? "Screenshots",
      );
      setPlatform(args.get("platform") === "mac" ? "Mac" : "iPhone");
      go(previous);
    } else {
      reset();
    }
    requestAnimationFrame(() =>
      requestAnimationFrame(() => window.scrollTo(0, scroll.current)),
    );
  }
  function searchChange(value: string) {
    searchFor(value);
    if (app || library) {
      const device = app?.platform ?? "iPhone";
      setPlatform(device);
      setView("Screenshots");
      setCategory(categories[0]);
      go(device === "Mac" ? "/?platform=mac" : "");
    }
    if (value) window.scrollTo(0, 0);
  }
  function selectView(v: View) {
    setGridSize(36);
    const keepCategory =
      v === "Inspiration" || available.some((a) => media(a, v).length);
    filters(v, keepCategory ? category : categories[0]);
    setKind("All");
  }
  const foldersMenu = (
    <details open>
      <summary>
        Collections
        <ChevronDown size={15} />
      </summary>
      {folders.map((f) => (
        <button
          key={f.id}
          aria-pressed={folder?.id === f.id}
          onClick={() => {
            searchFor("");
            go("collections/" + f.id);
          }}
        >
          <span
            className="miniFolder"
            style={{ background: colors[f.color] }}
          />
          {f.name}
          <span className="ml-auto">{f.items.length}</span>
        </button>
      ))}
      <button
        onClick={() => {
          setTarget("");
          show("New collection");
        }}
      >
        <FolderPlus size={16} />
        New collection
      </button>
    </details>
  );
  const sidebar = (
    <div className={app ? "sidebar explorerList" : "sidebar"}>
      {app ? (
        <>
          <h2>Applications</h2>
          {apps.map((a) => (
            <button
              key={a.name}
              aria-label={a.name}
              aria-pressed={a === app}
              onClick={() => openApp(a)}
            >
              <Image
                unoptimized
                width={32}
                height={32}
                className="size-8 rounded-lg shrink-0"
                alt=""
                src={a.images[0]}
              />
              <span className="truncate" title={a.name}>
                {a.name}
              </span>
            </button>
          ))}
        </>
      ) : gallery ? (
        <>
          <h2>Platform</h2>
          <div className="segment">
            {["iPhone", "Mac"].map((p) => (
              <button
                key={p}
                aria-pressed={platform === p && !inspiration}
                onClick={() => {
                  filters(
                    inspiration ||
                      (p === "Mac" &&
                        !["Screenshots", "App Icons"].includes(view))
                      ? "Screenshots"
                      : view,
                    categories[0],
                    p,
                  );
                }}
              >
                {p === "Mac" ? <Monitor size={15} /> : <Smartphone size={15} />}
                {p}
              </button>
            ))}
          </div>
          {!inspiration && (
            <>
              <h2>Sort</h2>
              <div className="segment">
                {["Hot Picks", "Latest"].map((s) => (
                  <button
                    key={s}
                    aria-pressed={s === sort}
                    onClick={() => {
                      setSort(s);
                      close();
                    }}
                  >
                    {s === "Latest" ? (
                      <Clock3 size={14} />
                    ) : (
                      <Flame size={14} />
                    )}
                    {s}
                  </button>
                ))}
              </div>
            </>
          )}
          <h2>Browse</h2>
          <button onClick={() => openApp(list[0] ?? apps[0])}>
            <Search size={15} />
            Open Explorer
            <ArrowRight className="ml-auto" size={15} />
          </button>
          {names
            .filter(
              (v) =>
                v === "Inspiration" ||
                platform === "iPhone" ||
                ["Screenshots", "App Icons"].includes(v),
            )
            .map((v) => {
              const Icon = views[v];
              return (
                <div key={v}>
                  {v === "Inspiration" && <h2 className="mt-4!">Posts</h2>}
                  <button
                    className="viewButton"
                    aria-pressed={v === view}
                    onClick={() => selectView(v)}
                  >
                    <Icon size={16} />
                    {v}
                    <span className="ml-auto text-xs">
                      {v === "Inspiration"
                        ? posts.length
                        : available.filter((a) => media(a, v).length).length}
                    </span>
                  </button>
                </div>
              );
            })}
          {inspiration ? (
            <details open>
              <summary>
                Design type
                <ChevronDown size={15} />
              </summary>
              {postKinds.map((k) => (
                <button
                  key={k}
                  aria-pressed={k === kind}
                  onClick={() => {
                    setKind(k);
                    close();
                  }}
                >
                  {k}
                </button>
              ))}
            </details>
          ) : (
            <details open>
              <summary>
                Categories
                <ChevronDown size={15} />
              </summary>
              {categories
                .filter((c, i) => !i || categoryCounts.has(c))
                .map((c) => (
                  <button
                    key={c}
                    aria-pressed={c === category}
                    onClick={() => selectCategory(c)}
                  >
                    <CategoryIcon name={c} />
                    {c}
                    <span
                      aria-hidden="true"
                      className="ml-auto text-xs tabular-nums"
                    >
                      {categoryCounts.get(c)}
                    </span>
                  </button>
                ))}
            </details>
          )}
          {foldersMenu}
        </>
      ) : (
        <>
          <button onClick={reset}>
            <ArrowLeft size={16} />
            Explore
          </button>
          {foldersMenu}
        </>
      )}
    </div>
  );
  const request = (
    <button onClick={() => show("Request app")}>
      <Plus size={16} />
      Request app
    </button>
  );
  const news = (
    <button
      popoverTarget="news"
      onClick={() =>
        document.querySelector("details.tools")?.removeAttribute("open")
      }
    >
      <Mail size={16} />
      Newsletter
    </button>
  );
  const coffee = process.env.NEXT_PUBLIC_COFFEE_URL;
  const saveForm = (
    <form
      className="flex flex-wrap gap-2 mt-4"
      onSubmit={(e) => {
        e.preventDefault();
        const name = String(new FormData(e.currentTarget).get("name")).trim();
        if (!name) return;
        if (panel === "Rename") edit({ name });
        else {
          const f = {
            id: crypto.randomUUID(),
            color: folders.length % colors.length,
            name,
            items: target ? [target] : [],
          };
          update([...folders, f]);
          if (!target) go("collections/" + f.id);
        }
        close();
      }}
    >
      <input
        className="field flex-1 min-w-32"
        aria-label="Collection name"
        name="name"
        required
        pattern=".*\S.*"
        maxLength={40}
        defaultValue={panel === "Rename" ? folder?.name : ""}
        placeholder="Collection name"
      />
      <button className="btn btn-primary rounded-full self-end">
        {panel === "Rename" ? "Rename" : "Create"}
      </button>
    </form>
  );
  return (
    <main onClickCapture={handleGalleryClick} className="galleryShell" data-explorer={app ? true : undefined}>
      <header className="flex items-center justify-between sticky top-0 z-20">
        <button className="brand flex items-center gap-2" onClick={reset}>
          <Image src="/petal.svg" width={34} height={34} alt="" />
          Petal
        </button>
        {gallery && (
          <div className="input rounded-full flex items-center gap-2">
            <Search size={17} />
            <input
              ref={search}
              aria-label="Search apps"
              value={query}
              onChange={(e) => searchChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") searchChange("");
              }}
              placeholder="Search apps, styles or categories…"
            />
            {query ? (
              <button aria-label="Clear search" onClick={() => searchChange("")}>
                <X size={17} />
              </button>
            ) : (
              <kbd className="hidden lg:block">⌘ K</kbd>
            )}
          </div>
        )}
        <span className="hidden xl:flex items-center gap-1.5 text-xs">
          <i
            className={
              "size-2 rounded-full " + (online ? "bg-green-600" : "bg-gray-400")
            }
          />
          {online ? "Online" : "Offline"}
        </span>
        {app && (
          <button
            className="explorerSearchButton flex items-center gap-2"
            ref={searchButton}
            aria-haspopup="dialog"
            aria-label="Search apps"
            aria-keyshortcuts="Meta+K Control+K"
            onClick={() => show("Search")}
          >
            <Search className="md:hidden shrink-0" size={18} />
            <span className="hidden md:inline">/search</span>
            <span className="md:hidden truncate">Search apps, styles, or categories…</span>
            <kbd className="hidden lg:block">⌘ K</kbd>
          </button>
        )}
        <div className="primaryTools hidden lg:flex">
          {news}
          {request}
        </div>
        <button
          className="flex items-center gap-1.5"
          aria-label="Collections"
          onClick={() => {
            searchFor("");
            go("collections");
          }}
        >
          <Bookmark size={17} />
          <span className="hidden sm:inline">Collections</span>
          {saved.size || ""}
        </button>
        <SunMoonThemeToggle size={30} />
        <details className="tools relative">
          <summary aria-label="More options">
            <Ellipsis size={20} />
          </summary>
          <div className="popup">
            <a href="/admin">
              <Plus size={16} />
              Admin panel
            </a>
            <div className="lg:hidden">
              {news}
              {request}
            </div>
            {showHomeFooter && (
              <button
                onClick={(event) => {
                  event.currentTarget
                    .closest("details")
                    ?.removeAttribute("open");
                  const footer = document.getElementById("petal-footer");
                  footer?.focus({ preventScroll: true });
                  footer?.scrollIntoView();
                }}
              >
                Jump to footer
              </button>
            )}
            {coffee && (
              <a href={coffee} target="_blank" rel="noreferrer">
                <Coffee size={16} />
                Buy me a coffee
              </a>
            )}
          </div>
        </details>
        <button
          className="btn btn-primary rounded-full"
          aria-label="Inspire me"
          onClick={() => {
            const pool = list.length ? list : apps;
            openApp(
              pool[crypto.getRandomValues(new Uint32Array(1))[0] % pool.length],
            );
          }}
        >
          <Shuffle size={16} />
          <span className="hidden sm:inline">Inspire me</span>
        </button>
      </header>
      <div id="news" popover="auto" ref={newsletter} className="popup">
        <Inbox
          type="Newsletter"
          close={() => newsletter.current?.hidePopover()}
        />
      </div>
      {error && (
        <p role="alert">
          Could not load the full library. Showing the starter apps.
        </p>
      )}
      {gallery && !query && (
        <section className="galleryHero heroPanel relative isolate overflow-hidden flex flex-col justify-center items-center text-center">
          <div className="flower leftFlower" />
          <div className="flower rightFlower" />
          <h1>
            App design <em>inspiration</em>
          </h1>
          <p>
            Explore screenshots, onboarding, paywalls and icons for iPhone and
            Mac.
          </p>
        </section>
      )}
      <div className="workspace">
        <aside
          ref={appRail}
          className={app ? "appRail" : "hidden md:block"}
          aria-label={app ? "Applications" : "Gallery navigation"}
          data-gallery={gallery || undefined}
          onScroll={({ currentTarget }) => {
            currentTarget.toggleAttribute("data-scrolled", currentTarget.scrollTop > 0);
          }}
        >
          {sidebar}
        </aside>
        <div className="min-w-0">
          {!app && (
            <button
              className="chip mb-4 md:hidden!"
              onClick={() => show("Filters")}
            >
              <SlidersHorizontal size={15} />
              {gallery ? platform + " · " + view : "Collections"}
              <ChevronDown size={15} />
            </button>
          )}
          {app ? (
            <Detail
              key={app.name}
              apps={apps}
              variant={variant}
              setVariant={setVariant}
              app={app}
              initial={view}
              back={back}
              mark={bookmark(app)}
              notify={notify}
              zoom={(src) => {
                setImage(src);
                show("Image");
              }}
            />
          ) : library ? (
            <>
              <div className="toolbar">
                <h2 className="galleryTitle">Collections</h2>
                <button
                  className="chip"
                  onClick={() => {
                    setTarget("");
                    show("New collection");
                  }}
                >
                  <Plus size={15} />
                  New collection
                </button>
              </div>
              <p className="text-sm mb-6">Saved in this browser</p>
              <div className="cards">
                {folders.map((f) => (
                  <button
                    className="folder"
                    key={f.id}
                    onClick={() => go("collections/" + f.id)}
                  >
                    <span style={{ background: colors[f.color] }}>
                      {f.items.slice(0, 3).map((name) => {
                        const a = apps.find((a) => a.name === name);
                        return (
                          a && (
                            <Image
                              key={name}
                              unoptimized
                              width={38}
                              height={38}
                              src={a.images[0]}
                              alt=""
                            />
                          )
                        );
                      })}
                    </span>
                    <strong>{f.name}</strong>
                    <p>{f.items.length} items</p>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              {folder && (
                <button
                  className="flex items-center gap-2 mb-4 text-sm"
                  onClick={() => go("collections")}
                >
                  <ArrowLeft size={15} />
                  All collections
                </button>
              )}
              <div className="toolbar">
                <h2
                  className="galleryTitle flex items-center gap-3"
                  aria-live="polite"
                >
                  {folder && (
                    <span
                      className="miniFolder"
                      style={{ background: colors[folder.color] }}
                    />
                  )}
                  {folder?.name ?? mode}
                  <small>
                    {inspiration ? feed.length : list.length}
                    {query ? " results" : ""}
                  </small>
                </h2>
                {folder ? (
                  folder.id === "shared" ? (
                    <p>Shared snapshot</p>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      {colors.map((color, i) => (
                        <button
                          key={color}
                          aria-label={"Folder color " + (i + 1)}
                          aria-pressed={folder.color === i}
                          className="swatch"
                          style={{ background: color }}
                          onClick={() => edit({ color: i })}
                        />
                      ))}
                      <button className="chip" onClick={() => show("Rename")}>
                        Rename
                      </button>
                      <button className="chip" onClick={() => show("Delete")}>
                        Delete
                      </button>
                      <button
                        className="chip"
                        aria-pressed
                        data-sound="copy"
                        onClick={async () => {
                          const url =
                            location.origin +
                            location.pathname +
                            "#shared/" +
                            encode(
                              JSON.stringify([
                                folder.name,
                                folder.color,
                                folder.items,
                              ]),
                            );
                          try {
                            await navigator.clipboard.writeText(url);
                            playCopySound();
                            notify("Collection link copied");
                          } catch {
                            setShare(url);
                            show("Share");
                          }
                        }}
                      >
                        <Link2 size={15} />
                        Share link
                      </button>
                    </div>
                  )
                ) : mode === "iPhone Duo" ? (
                  <div className="flex flex-wrap gap-2">
                    {variants.map((t, i) => (
                      <button
                        key={t}
                        className="chip capitalize"
                        aria-pressed={variant === t}
                        disabled={!duoCounts[i]}
                        onClick={() => {
                          setGridSize(36);
                          setVariant(t);
                        }}
                      >
                        {t.replace("-", " ")} · {duoCounts[i]}
                      </button>
                    ))}
                  </div>
                ) : mode === "Onboarding" || mode === "Paywalls" ? (
                  <button className="chip" onClick={() => show("Submit yours")}>
                    Submit yours <Plus size={14} />
                  </button>
                ) : inspiration ? (
                  <div className="flex gap-1 flex-wrap">
                    {postKinds.map((k) => (
                      <button
                        key={k}
                        className="chip"
                        aria-pressed={k === kind}
                        onClick={() => setKind(k)}
                      >
                        {k}
                      </button>
                    ))}
                  </div>
                ) : (
                  <span className="text-sm opacity-70">
                    {platform} · {sort}
                  </span>
                )}
              </div>
              {gallery && !inspiration && category !== categories[0] && (
                <button
                  className="chip mb-4"
                  onClick={() => selectCategory(categories[0])}
                >
                  {category}
                  <X size={14} />
                </button>
              )}
              {["Onboarding", "Paywalls", "Headers", "iPhone Duo"].includes(
                mode,
              ) && (
                <p className="text-sm mb-4">
                  {" "}
                  {list.reduce(
                    (total, a) => total + media(a, mode, variant).length,
                    0,
                  )}{" "}
                  {mode === "Headers" ? "headers" : "screens"} across{" "}
                  {list.length} {list.length === 1 ? "app" : "apps"}
                  {mode === "Paywalls" &&
                    hasStoreScreens &&
                    " · Subscription & upgrade previews"}
                  {mode === "Onboarding" &&
                    hasStoreScreens &&
                    " · Welcome & setup previews"}
                  {hasStoreScreens && (
                    <>
                      {" "}
                      ·{" "}
                      <a
                        className="underline"
                        href="https://apps.apple.com/"
                        target="_blank"
                        rel="noreferrer"
                      >
                        App Store
                      </a>
                    </>
                  )}
                </p>
              )}
              {inspiration ? (
                <div className="cards">
                  <AppGrid
                    list={feed}
                    limit={gridSize}
                    more={() => setGridSize((size) => size + 36)}
                    render={(p, i) => (
                      <button
                        key={p.src}
                        onClick={() => {
                          move(i);
                          show("Post");
                        }}
                      >
                        <div className="postArt">
                          <Art preview src={p.src} alt={p.handle} />
                        </div>
                        <div className="flex gap-2 text-left items-center mt-3 text-sm">
                          <Image
                            unoptimized
                            width={32}
                            height={32}
                            src={p.avatar}
                            onError={(e) => {
                              e.currentTarget.src = "/petal.svg";
                            }}
                            alt=""
                            className="rounded-full"
                          />
                          {p.creator}
                          <p className="ml-auto">{p.kind}</p>
                        </div>
                      </button>
                    )}
                  />
                </div>
              ) : (
                <div
                  className={
                    "cards " +
                    (mode === "App Icons"
                      ? "icons"
                      : mode === "Headers"
                        ? "headers"
                        : "")
                  }
                >
                  <AppGrid
                    limit={gridSize}
                    more={() => setGridSize((size) => size + 36)}
                    list={list}
                    render={(a) => (
                      <Card
                        key={mode + a.name}
                        notify={notify}
                        app={a}
                        view={mode}
                        mark={bookmark(a)}
                        open={() => openApp(a)}
                        variant={variant}
                      />
                    )}
                  />
                </div>
              )}
              {!(inspiration ? feed : list).length && (
                <div className="text-center py-12">
                  <p className="mb-4">
                    {folder && !folder.items.length
                      ? "This folder is empty. Bookmark an app to add it."
                      : "No results for these filters."}
                  </p>
                  <button className="chip" onClick={reset}>
                    Explore all apps
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
      {showHomeFooter && <WordmarkFooter />}
      <dialog
        className={"modal " + (panel === "Filters" ? "modal-start" : "")}
        ref={dialog}
        onClose={event => {
          event.currentTarget.removeAttribute("data-closing");
          setPanel(null);
        }}
        aria-label={panel ?? undefined}
        onClick={(e) => {
          if (e.target === dialog.current) close();
        }}
        onKeyDown={(e) => {
          if (panel === "Search" && e.key === "Escape") {
            e.preventDefault();
            close();
          }
          if (panel === "Post" && !(e.target instanceof HTMLVideoElement)) {
            if (e.key === "ArrowRight") step(1);
            if (e.key === "ArrowLeft") step(-1);
          }
        }}
      >
        {panel === "Search" ? (
          <ExplorerSearch apps={apps} select={openApp} close={close} />
        ) : panel && (
          <div
            className={
              "modal-box " +
              (panel === "Filters"
                ? "w-72 h-full max-h-full rounded-r-3xl"
                : panel === "Post" || panel === "Image"
                  ? "max-w-5xl"
                  : "max-w-md")
            }
            key={panel}
          >
            <button className="closeBtn" aria-label="Close" onClick={close}>
              <X size={19} />
            </button>
            {panel === "Filters" ? (
              sidebar
            ) : panel === "Request app" || panel === "Submit yours" ? (
              <Inbox type={panel} close={close} />
            ) : panel === "Image" ? (
              <Art
                full
                src={image}
                alt="Enlarged screenshot"
                className="w-auto max-h-[80vh] object-contain mx-auto"
              />
            ) : panel === "Post" && post ? (
              <div className="postLayout">
                <div className="postArt" key={post.src}>
                  <Art full src={post.src} alt={post.handle} />
                </div>
                <div className="flex flex-col gap-5 justify-center">
                  <small>
                    {post.kind} · {post.date}
                  </small>
                  <h2 className="galleryTitle">{post.creator}</h2>
                  <p>{post.caption}</p>
                  <a
                    className="underline"
                    target="_blank"
                    rel="noreferrer"
                    href={post.link}
                  >
                    View on App Store ↗
                  </a>
                  <div className="flex items-center gap-4">
                    <button
                      className="chip"
                      aria-label="Previous post"
                      onClick={() => step(-1)}
                    >
                      <ArrowLeft size={17} />
                    </button>
                    {position + 1} / {feed.length}
                    <button
                      className="chip"
                      aria-label="Next post"
                      onClick={() => step(1)}
                    >
                      <ArrowRight size={17} />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <h2 className="galleryTitle">
                  {panel === "Save" ? "Save " + target : panel}
                </h2>
                {panel === "Delete" ? (
                  <>
                    <p className="my-5">
                      Delete “{folder?.name}” and its saved list? Other folders
                      will stay intact.
                    </p>
                    <div className="flex gap-2">
                      <button className="chip" onClick={close}>
                        Cancel
                      </button>
                      <button
                        className="chip"
                        aria-pressed
                        data-sound="toggle"
                        onClick={() => {
                          const next = folders.filter(
                            (f) => f.id !== folder?.id,
                          );
                          update(next.length ? next : [initial]);
                          go("collections");
                        }}
                      >
                        Delete folder
                      </button>
                    </div>
                  </>
                ) : panel === "Share" ? (
                  <input
                    className="field"
                    readOnly
                    value={shareLink}
                    onFocus={(e) => e.target.select()}
                  />
                ) : (
                  <>
                    {panel === "Save" && (
                      <div className="mt-5">
                        {folders.map((f) => (
                          <label
                            key={f.id}
                            className="flex gap-3 items-center py-2"
                          >
                            <input
                              type="checkbox"
                              className="checkbox checkbox-sm"
                              checked={f.items.includes(target)}
                              onChange={() => {
                                toggle(f, target);
                                playPop();
                              }}
                            />
                            {f.name}
                          </label>
                        ))}
                        <button className="chip mt-2" onClick={close}>
                          Done
                        </button>
                      </div>
                    )}
                    {saveForm}
                  </>
                )}
              </>
            )}
          </div>
        )}
      </dialog>
      {toast && (
        <div
          role="status"
          className="fixed bottom-7 left-1/2 -translate-x-1/2 rounded-full bg-primary text-primary-content px-5 py-3 text-sm z-50"
        >
          {toast}
        </div>
      )}
    </main>
  );
}

function BookmarkButton({
  app,
  active,
  save,
}: {
  app: App;
  active: boolean;
  save: (a: App) => void;
}) {
  return (
    <button
      className="mark"
      data-sound="toggle"
      aria-label={(active ? "Edit collections for " : "Save ") + app.name}
      aria-pressed={active}
      onClick={() => save(app)}
    >
      <Bookmark size={19} fill={active ? "currentColor" : "none"} />
      <span className="saveLabel">{active ? "Saved" : "Save"}</span>
    </button>
  );
}

function AppGrid<T>({
  list,
  render,
  limit,
  more,
}: {
  list: T[];
  render: (item: T, index: number) => React.ReactNode;
  limit: number;
  more: () => void;
}) {
  const next = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!next.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (
          entry.isIntersecting &&
          !document.querySelector("#petal-footer:focus-within")
        )
          more();
      },
      { rootMargin: "450px" },
    );
    observer.observe(next.current);
    return () => observer.disconnect();
  }, [list.length, limit, more]);
  return (
    <>
      {list.slice(0, limit).map(render)}
      {list.length > limit && (
        <button
          ref={next}
          className="chip col-span-full justify-self-center"
          onClick={more}
        >
          Load more apps
        </button>
      )}
    </>
  );
}
