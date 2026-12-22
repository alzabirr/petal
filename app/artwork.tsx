import bundled from "./bundled-artwork.json";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

// Bundled App Store shots use one-based indices. Icons, Duo and uploads
// already have their own local originals.
function hasArtwork(path: string) {
  return (
    !/-(?:un)?folded-(portrait|landscape)-/.test(path) &&
    /(?:-[1-9]\d*|-header|^\/headers\/\d+)\.webp$/.test(path)
  );
}

const originals = new Set(bundled);
function bundledUrl(path: string, preview: boolean) {
  return (preview ? "/hd/preview" : "/hd/full") + path;
}

function artworkUrl(path: string, preview = false) {
  return (
    "/api/artwork?v=2&path=" +
    encodeURIComponent(path) +
    (preview ? "&preview=1" : "")
  );
}

export async function fetchArtwork(path: string) {
  try {
    if (originals.has(path)) return fetch(bundledUrl(path, false));
    if (hasArtwork(path)) {
      const url = artworkUrl(path);
      const response = await fetch(url, { signal: AbortSignal.timeout(31500) });
      if (response.ok) return response;
    }
  } catch {
    // The bundled copy remains available when the CDN is unreachable.
  }
  return fetch(path);
}

export function Art({
  src,
  alt = "",
  preview = false,
  className,
}: {
  src: string;
  alt?: string;
  preview?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLImageElement>(null);
  const [ready, setReady] = useState<{ path: string; url: string }>();
  useEffect(() => {
    const element = ref.current;
    if (!element || originals.has(src) || !hasArtwork(src)) return;
    let active = true;
    // Keep the local image visible until the sharper version has decoded.
    const observer = new IntersectionObserver(
      async ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        try {
          const url = artworkUrl(src, preview);
          const image = new window.Image();
          image.src = url;
          await image.decode();
          if (active) setReady({ path: src, url });
        } catch {
          // Keep the local preview if Apple no longer serves this asset.
        }
      },
      { rootMargin: "180px" },
    );
    observer.observe(element);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [src, preview]);
  return (
    <Image
      ref={ref}
      unoptimized
      src={
        originals.has(src)
          ? bundledUrl(src, preview)
          : ready?.path === src
            ? ready.url
            : src
      }
      width={390}
      height={844}
      alt={alt}
      className={className}
      onError={() => setReady(undefined)}
      onLoad={({ currentTarget: image }) => {
        image.classList.toggle(
          "wideArtwork",
          image.naturalWidth > image.naturalHeight * 0.49,
        );
        image.classList.add("loaded");
      }}
    />
  );
}
