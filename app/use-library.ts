"use client";
import { useState, useEffect } from "react";
import { apps as seed, type App } from "./catalog";
export function useLibrary() {
  const [apps, setApps] = useState<App[]>(seed);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await fetch("/api/catalog", { cache: "no-store" });
        if (!response.ok) throw Error();
        const rows: App[] = await response.json();
        if (active) {
          setApps(rows);
          setError(false);
        }
      } catch {
        if (active) setError(true);
      }
    }
    load();
    window.addEventListener("focus", load);
    return () => {
      active = false;
      window.removeEventListener("focus", load);
    };
  }, []);
  return { apps, setApps, error };
}
