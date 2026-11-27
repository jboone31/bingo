"use client";

/** Where the "Sound on my turn" choice is remembered on this device. */
export const SOUND_KEY = "bingo.draft.sound";

let context: AudioContext | null = null;

/**
 * Prepare audio. Browsers only allow sound after the user has interacted with the
 * page, so call this from the toggle's click.
 */
export function unlockAudio(): void {
  if (typeof window === "undefined") return;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return;
  context ??= new Ctor();
  void context.resume?.();
}

/** A short two-note tone. Silent if audio is unavailable or not unlocked yet. */
export function playTurnTone(): void {
  if (!context) return;
  const now = context.currentTime;
  for (const [i, freq] of [660, 880].entries()) {
    const start = now + i * 0.18;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.2, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
    osc.connect(gain).connect(context.destination);
    osc.start(start);
    osc.stop(start + 0.17);
  }
}

const listeners = new Set<() => void>();
let fallback: boolean | null = null;

export function readSoundChoice(): boolean {
  if (fallback !== null) return fallback;
  try {
    return window.localStorage.getItem(SOUND_KEY) === "on";
  } catch {
    return false;
  }
}

/** For `useSyncExternalStore`: changes from this tab and from others. */
export function subscribeSound(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function saveSoundChoice(on: boolean): void {
  try {
    window.localStorage.setItem(SOUND_KEY, on ? "on" : "off");
    fallback = null;
  } catch {
    // Private mode or storage disabled: the choice lasts for this page only.
    fallback = on;
  }
  for (const listener of listeners) listener();
}
