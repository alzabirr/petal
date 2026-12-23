import Image from "next/image";
import { Search, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import type { App } from "./catalog";

const styles = [
  "Minimal", "Bold", "Colorful", "Dark", "Illustration", "Editorial",
  "Typography", "Gradient", "Monochrome", "Playful", "Pastel",
];
const dots = ["#999", "#ef4949", "#ed9900", "#76abfa", "#ac5eff", "#ff7713", "#6462ea", "#e74c93", "#0ab69c"];

function groupApps(apps: App[]) {
  const categories = new Map<string, App[]>();
  for (const app of apps) {
    if (!categories.has(app.category)) categories.set(app.category, []);
    categories.get(app.category)!.push(app);
  }
  return [
    ...styles.map((label) => ({
      label, kind: "style",
      items: apps.filter(a => a.tags.toLowerCase().split(/\s+/).includes(label.toLowerCase())),
    })).filter(group => group.items.length),
    ...Array.from(categories, ([label, items]) => ({ label, items, kind: "category" }))
      .sort((a, b) => b.items.length - a.items.length),
  ];
}

export function ExplorerSearch({ apps, select, close }: {
  apps: App[];
  select: (app: App) => void;
  close: () => void;
}) {
  const [text, setText] = useState("");
  const [group, setGroup] = useState("");
  const [index, setIndex] = useState(-1);
  const list = useRef<HTMLDivElement>(null);
  const groups = useMemo(() => groupApps(apps), [apps]);
  const query = text.trim().toLowerCase();
  const active = group || (!query ? groups[0]?.label : "");
  const results = groups.find(g => g.label === active)?.items ??
    apps.filter(a => [a.name, a.tags, a.category, a.developer].join(" ").toLowerCase().includes(query))
      .sort((a, b) => Number(b.name.toLowerCase().startsWith(query)) - Number(a.name.toLowerCase().startsWith(query)));

  function resetList(label: string) {
    setGroup(label);
    setIndex(-1);
    list.current?.scrollTo(0, 0);
  }

  return (
    <div className="modal-box explorerSearch">
      <div className="flex items-center gap-3 px-4 border-b border-[var(--line)]">
        <Search size={18} />
        <input
          autoFocus
          aria-label="Search apps, styles or categories"
          placeholder="Search apps, styles or categories…"
          className="flex-1 min-w-0 h-13 outline-none text-base"
          value={text}
          onChange={e => {
            setText(e.target.value);
            resetList("");
          }}
          onKeyDown={e => {
            if (e.key === "Enter") {
              list.current?.querySelectorAll("button")[Math.max(index, 0)]?.click();
            } else if (results.length && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
              e.preventDefault();
              const next = e.key === "ArrowDown" ? (index + 1) % results.length
                : index <= 0 ? results.length - 1 : index - 1;
              setIndex(next);
              list.current?.children[next]?.scrollIntoView({ block: "nearest" });
            }
          }}
        />
        <button aria-label="Close search" onClick={close}><X size={17} /></button>
      </div>
      {!query && (
        <div className="px-4 pt-3 pb-2">
          <p className="text-xs tracking-widest mb-2">OUR FAVS</p>
          <div className="flex gap-2 overflow-x-auto py-1">
            {apps.slice(0, 9).map(a => (
              <button key={a.name} title={a.name} className="shrink-0 hover:opacity-80" onClick={() => select(a)}>
                <Image unoptimized src={a.images[0] + (a.images[0].endsWith(".webp") ? "?v=2" : "")} alt={a.name} width={44} height={44} className="rounded-xl" />
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="searchColumns">
        <div aria-label="Filter apps">
          {["style", "category"].map(kind => {
            const rows = groups.filter(g => g.kind === kind && g.label.toLowerCase().includes(query));
            return rows.length > 0 && (
              <div key={kind}>
                {kind === "category" && <p className="px-4 pt-3 pb-1 text-xs tracking-wider">CATEGORIES</p>}
                {rows.map(({ label, items }, i) => (
                  <button key={label} aria-pressed={label === active}
                    onPointerEnter={event => {
                      if (event.pointerType === "mouse" && label !== active) resetList(label);
                    }}
                    onFocus={event => {
                      if (event.currentTarget.matches(":focus-visible") && label !== active) resetList(label);
                    }}
                    onClick={() => resetList(label)}>
                    <i className="size-2 shrink-0 rounded-full" style={{ background: dots[i % dots.length] }} />
                    {label}
                    <small className="ml-auto whitespace-nowrap">{items.length} {items.length === 1 ? "app" : "apps"}</small>
                  </button>
                ))}
              </div>
            );
          })}
          {query && !groups.some(g => g.label.toLowerCase().includes(query)) && (
            <p className="px-4 py-3 text-sm">No matching styles or categories</p>
          )}
        </div>
        <div ref={list} aria-label="Matching apps">
          {results.map((a, i) => (
            <button key={a.name} data-current={index === i} onClick={() => select(a)}>
              <Image unoptimized src={a.images[0] + (a.images[0].endsWith(".webp") ? "?v=2" : "")} alt="" width={36} height={36} className="rounded-xl shrink-0" />
              <span className="truncate">{a.name}</span>
            </button>
          ))}
          {!results.length && <p role="status" className="p-4">No apps found</p>}
        </div>
      </div>
      <div className="hidden sm:flex justify-end items-center gap-2 px-4 py-3 text-xs">
        <kbd>↑ ↓</kbd> navigate <kbd>↵</kbd> select <kbd>esc</kbd> close
      </div>
    </div>
  );
}
