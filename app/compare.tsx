import { playPop } from "./sounds";
import { useState } from "react";
import { media, type App, type View } from "./catalog";
import Image from "next/image";

export function Compare({
  apps,
  app,
  view,
  variant,
  zoom,
}: {
  apps: App[];
  app: App;
  view: View;
  variant: string;
  zoom: (src: string) => void;
}) {
  const [choice, choose] = useState("");
  const options = apps
    .filter(
      (a) =>
        a !== app &&
        a.platform === app.platform &&
        media(a, view, variant).length,
    )
    .sort(
      (a, b) =>
        Number(b.category === app.category) -
          Number(a.category === app.category) || a.name.localeCompare(b.name),
    );
  const other = options.find((a) => a.name === choice) ?? options[0];
  if (!other) return <p>No other apps have this view.</p>;
  const pair = [app, other];
  const rows = pair.map((a) => media(a, view, variant));
  return (
    <section className="comparison">
      <div className="comparisonBar">
        <strong>{app.name}</strong>
        <select
          className="field min-w-0"
          aria-label="Compare with"
          value={other.name}
          onChange={(e) => {
            choose(e.target.value);
            playPop();
          }}
        >
          {options.map((a) => (
            <option key={a.name}>{a.name}</option>
          ))}
        </select>
      </div>
      {Array.from(
        { length: Math.max(...rows.map((r) => r.length)) },
        (_, i) => (
          <div key={i} className="comparisonRow">
            {rows.map((r, j) =>
              r[i] ? (
                <button key={j} onClick={() => zoom(r[i])}>
                  <Image
                    unoptimized
                    width={390}
                    height={844}
                    src={r[i]}
                    alt={pair[j].name + " screen " + (i + 1)}
                  />
                </button>
              ) : (
                <span key={j}>—</span>
              ),
            )}
          </div>
        ),
      )}
    </section>
  );
}
