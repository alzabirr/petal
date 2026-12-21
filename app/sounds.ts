import type { MouseEvent } from "react";

let audio: AudioContext | undefined;
function prepareAudio() {
  try {
    audio ??= new AudioContext();
    if (audio.state !== "running") void audio.resume().catch(() => {});
    return audio;
  } catch {
    return undefined;
  }
}

function note(
  ctx: AudioContext,
  start: number,
  from: number,
  to: number,
  volume: number,
  duration: number,
) {
  const tone = ctx.createOscillator();
  const gain = ctx.createGain();
  tone.frequency.setValueAtTime(from, start);
  tone.frequency.exponentialRampToValueAtTime(to, start + 0.065);
  gain.gain.setValueAtTime(0.001, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.009);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration - 0.005);
  tone.connect(gain).connect(ctx.destination);
  tone.start(start);
  tone.stop(start + duration);
}

export function playPop() {
  const ctx = prepareAudio();
  if (ctx) note(ctx, ctx.currentTime, 420, 850, 0.065, 0.11);
}

export function playCopySound() {
  if (!audio) return;
  const t = audio.currentTime;
  note(audio, t, 660, 660, 0.045, 0.115);
  note(audio, t + 0.078, 988, 988, 0.04, 0.165);
}

export function handleGalleryClick(event: MouseEvent<HTMLElement>) {
  if (!(event.target instanceof Element)) return;
  const control = event.target.closest("button, summary, a[href]");
  if (!control || control.matches(":disabled")) return;
  const sound = control.getAttribute("data-sound");
  if (sound === "copy") {
    // Unlock audio during the gesture, but wait for clipboard success to play.
    prepareAudio();
    return;
  }
  if (sound !== "toggle" && control.getAttribute("aria-pressed") === "true")
    return;
  playPop();
}
