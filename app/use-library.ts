"use client";
import { useState, useEffect } from "react";
import { apps as seed, type App } from "./catalog";
export function useLibrary() {
  const [apps, setApps] = useState<App[]>(seed);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    let version: string | null = null;
    const controller = new AbortController();
    let loading = false;
    async function load() {
      if (loading) return;
      loading = true;
      try {
        const response = await fetch("/api/catalog", {
          signal: controller.signal,
        });
        if (!response.ok) throw Error();
        const etag = response.headers.get("etag");
        if (etag && version === etag) {
          if (active) setError(false);
          return;
        }
        const rows: App[] = await response.json();
        version = etag;
        if (active) {
          setApps(rows);
          setError(false);
        }
      } catch {
        if (active) setError(true);
      } finally {
        loading = false;
      }
    }
    load();
    window.addEventListener("focus", load);
    return () => {
      active = false;
      controller.abort();
      window.removeEventListener("focus", load);
    };
  }, []);
  return { apps, setApps, error };
}
