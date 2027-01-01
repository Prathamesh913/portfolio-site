// Sound preferences — the app owns the toggle, gain, and persistence;
// portfolio-sound only plays.

import {
  getVolume,
  isEnabled,
  MASTER_VOLUME_MAX,
  play,
  setEnabled,
  setVolume,
  type PlayOptions,
} from "./portfolio-sound";

/** Programmatic cues respect the interface-sounds toggle. */
export function playIfEnabled(
  cue: Parameters<typeof play>[0],
  options?: PlayOptions
): void {
  if (!isEnabled()) return;
  try {
    play(cue, options);
  } catch {
    // Audio may still be locked before the first user gesture.
  }
}

export const SOUND_KEY = "portfolio-sound";
export const SOUND_GAIN_KEY = "portfolio-sound-gain";

const DEFAULT_GAIN = 1.15;

export function getInitialSoundEnabled(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== "off";
  } catch {
    return true;
  }
}

export function applySoundEnabled(enabled: boolean): void {
  setEnabled(enabled);
  try {
    localStorage.setItem(SOUND_KEY, enabled ? "on" : "off");
  } catch {
    // Private mode / storage blocked — the in-memory toggle still works.
  }
}

export function getInitialSoundGain(): number {
  try {
    const raw = localStorage.getItem(SOUND_GAIN_KEY);
    if (raw === null) return DEFAULT_GAIN;
    const value = Number(raw);
    if (!Number.isFinite(value)) return DEFAULT_GAIN;
    return Math.min(MASTER_VOLUME_MAX, Math.max(0, value));
  } catch {
    return DEFAULT_GAIN;
  }
}

export function applySoundGain(gain: number): void {
  const clamped = Math.min(MASTER_VOLUME_MAX, Math.max(0, gain));
  setVolume(clamped);
  try {
    localStorage.setItem(SOUND_GAIN_KEY, String(clamped));
  } catch {
    // Storage blocked — in-memory gain still applies.
  }
}

/** Apply stored on/off + master gain (call once at boot). */
export function initSoundPreferences(): void {
  applySoundEnabled(getInitialSoundEnabled());
  applySoundGain(getInitialSoundGain());
}

export { getVolume };
