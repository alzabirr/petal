"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";

type SunMoonTheme = "Light" | "Dark";

type CelestialBody = { side: -1 | 1; spin: number };

const MOON: CelestialBody = { side: -1, spin: 25 };
const SUN: CelestialBody = { side: 1, spin: 120 };
const ARC_RADIUS = 115;
const QUARTER_TURN = Math.PI / 2;
const KEYFRAME_STEPS = 30;
const BODY_CLASS =
  "pointer-events-none absolute inset-0 flex items-center justify-center";
// Both bodies ride one circle centered below the button, like a sky dome:
// angle 0 is the middle of the button, a quarter turn is past the lower corner.
function arcPoint(side: number, angle: number) {
  return {
    x: side * ARC_RADIUS * Math.sin(angle),
    y: ARC_RADIUS * (1 - Math.cos(angle)),
  };
}

function easeInCubic(t: number) {
  return t * t * t;
}

function easeOutBack(t: number) {
  const overshoot = 1.4;
  return 1 + (overshoot + 1) * (t - 1) ** 3 + overshoot * (t - 1) ** 2;
}

function settingKeyframes({ side, spin }: CelestialBody): Keyframe[] {
  return Array.from({ length: KEYFRAME_STEPS + 1 }, (_, i) => {
    const t = i / KEYFRAME_STEPS;
    const travelled = easeInCubic(t);
    const { x, y } = arcPoint(side, travelled * QUARTER_TURN);
    return {
      offset: t,
      transform: `translate(${x}%, ${y}%) rotate(${side * spin * travelled}deg)`,
      opacity: t < 0.55 ? 1 : (1 - t) / 0.45,
    };
  });
}

function risingKeyframes({ side, spin }: CelestialBody): Keyframe[] {
  return Array.from({ length: KEYFRAME_STEPS + 1 }, (_, i) => {
    const t = i / KEYFRAME_STEPS;
    const remaining = 1 - easeOutBack(t);
    const { x, y } = arcPoint(side, remaining * QUARTER_TURN);
    return {
      offset: t,
      transform: `translate(${x}%, ${y}%) rotate(${side * spin * remaining}deg) scale(${1 - 0.28 * remaining})`,
      opacity: Math.min(1, t / 0.3),
    };
  });
}

const KEYFRAMES = {
  moonSets: settingKeyframes(MOON),
  moonRises: risingKeyframes(MOON),
  sunSets: settingKeyframes(SUN),
  sunRises: risingKeyframes(SUN),
};

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function swapBodies(
  moon: HTMLElement | null,
  sun: HTMLElement | null,
  flight: { current: Animation[] },
  next: SunMoonTheme,
  duration: number,
) {
  // Toggling again mid-flight asks for the previous theme, which is exactly
  // the running swap played backwards from where it is now.
  if (flight.current.length > 0) {
    for (const animation of flight.current) animation.reverse();
    return;
  }
  if (
    !moon ||
    !sun ||
    typeof moon.animate !== "function" ||
    prefersReducedMotion()
  )
    return;
  const toLight = next === "Light";
  const setting = (toLight ? moon : sun).animate(
    toLight ? KEYFRAMES.moonSets : KEYFRAMES.sunSets,
    {
      duration: duration * 0.65,
      endDelay: duration * 0.35,
      fill: "both",
    },
  );
  const rising = (toLight ? sun : moon).animate(
    toLight ? KEYFRAMES.sunRises : KEYFRAMES.moonRises,
    {
      duration: duration * 0.64,
      delay: duration * 0.36,
      fill: "both",
    },
  );
  const pair = [setting, rising];
  flight.current = pair;
  Promise.all(pair.map((animation) => animation.finished)).then(
    () => {
      if (flight.current !== pair) return;
      flight.current = [];
      for (const animation of pair) animation.cancel();
    },
    (error: unknown) => {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        throw error;
    },
  );
}

function readTheme(): SunMoonTheme {
  return document.documentElement.dataset.mode === "Dark" ? "Dark" : "Light";
}

function subscribe(update: () => void) {
  const observer = new MutationObserver(update);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-mode"],
  });
  return () => observer.disconnect();
}

export function SunMoonThemeToggle({
  duration = 1740,
  size = 40,
}: {
  duration?: number;
  size?: number;
}) {
  const theme = React.useSyncExternalStore(subscribe, readTheme, () => "Light");
  const moonRef = React.useRef<HTMLSpanElement>(null);
  const sunRef = React.useRef<HTMLSpanElement>(null);
  const flight = React.useRef<Animation[]>([]);

  const cleanup = React.useRef<number | undefined>(undefined);
  React.useEffect(() => {
    const animations = flight;
    return () => {
      window.clearTimeout(cleanup.current);
      document.documentElement.style.removeProperty("--theme-fade");
      for (const animation of animations.current) animation.cancel();
    };
  }, []);

  function toggle() {
    const root = document.documentElement;
    const next = readTheme() === "Dark" ? "Light" : "Dark";
    window.clearTimeout(cleanup.current);
    if (!prefersReducedMotion()) {
      root.style.setProperty("--theme-fade", duration + "ms");
      cleanup.current = window.setTimeout(
        () => root.style.removeProperty("--theme-fade"),
        duration + 100,
      );
    }
    swapBodies(moonRef.current, sunRef.current, flight, next, duration);
    root.dataset.mode = next;
    try {
      localStorage.setItem("petal.theme", next);
    } catch {}
  }

  const restingStyle = (
    body: CelestialBody,
    visible: boolean,
  ): React.CSSProperties => ({
    transform: visible
      ? "none"
      : `translate(${body.side * ARC_RADIUS}%, ${ARC_RADIUS}%)`,
    opacity: visible ? 1 : 0,
  });

  return (
    <button
      type="button"
      data-slot="theme-toggle"
      data-state={theme}
      aria-label={
        theme === "Dark" ? "Switch to light theme" : "Switch to dark theme"
      }
      className="inline-flex min-h-10 min-w-10 shrink-0 cursor-pointer items-center justify-center rounded-full hover:brightness-110"
      onClick={toggle}
    >
      <span
        className="relative isolate block overflow-hidden rounded-full"
        style={{ width: size, height: size }}
      >
        <span
          ref={moonRef}
          aria-hidden
          data-body="moon"
          className={BODY_CLASS + " text-amber-200"}
          style={restingStyle(MOON, theme === "Dark")}
        >
          <Moon size={19} fill="currentColor" />
        </span>
        <span
          ref={sunRef}
          aria-hidden
          data-body="sun"
          className={BODY_CLASS + " text-orange-400"}
          style={restingStyle(SUN, theme === "Light")}
        >
          <Sun size={19} />
        </span>
      </span>
    </button>
  );
}
