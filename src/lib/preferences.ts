// Display preferences beyond theme/language/sound: motion override, text
// size, backdrop intensity, high contrast, underlined links, strong focus.
// Each preference is a dataset attribute on <html> (CSS reads those) plus a
// localStorage key, announced with a window event for JS consumers.

export type MotionPref = "auto" | "reduced" | "full";
export type BackdropPref = "full" | "calm" | "off";
export type TextSizePref = 100 | 112 | 125;

const MOTION_KEY = "portfolio-motion";
const TEXT_SIZE_KEY = "portfolio-text-size";
const BACKDROP_KEY = "portfolio-backdrop";
const CONTRAST_KEY = "portfolio-contrast";
const LINKS_KEY = "portfolio-links";
const FOCUS_KEY = "portfolio-focus";

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Private mode — the preference still applies for this session.
  }
}

// --- Motion ---------------------------------------------------------------

export function getMotionPref(): MotionPref {
  const value = readStorage(MOTION_KEY);
  return value === "reduced" || value === "full" ? value : "auto";
}

export function systemReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** The single source of truth every JS motion check should consult. */
export function effectiveReducedMotion(): boolean {
  const pref = getMotionPref();
  if (pref === "reduced") return true;
  if (pref === "full") return false;
  return systemReducedMotion();
}

export function applyMotionPref(pref: MotionPref): void {
  document.documentElement.dataset.motionPref = pref;
  writeStorage(MOTION_KEY, pref === "auto" ? null : pref);
  window.dispatchEvent(new CustomEvent("motion-pref-changed"));
}

// --- Text size --------------------------------------------------------------

export function getTextSizePref(): TextSizePref {
  const value = Number(readStorage(TEXT_SIZE_KEY) ?? 100);
  return value === 112 || value === 125 ? value : 100;
}

export function applyTextSizePref(pref: TextSizePref): void {
  if (pref === 100) delete document.documentElement.dataset.textSize;
  else document.documentElement.dataset.textSize = String(pref);
  writeStorage(TEXT_SIZE_KEY, pref === 100 ? null : String(pref));
  window.dispatchEvent(new CustomEvent("text-size-changed"));
}

// --- Backdrop intensity -----------------------------------------------------

export function getBackdropPref(): BackdropPref {
  const value = readStorage(BACKDROP_KEY);
  return value === "calm" || value === "off" ? value : "full";
}

export function applyBackdropPref(pref: BackdropPref): void {
  document.documentElement.dataset.backdrop = pref;
  writeStorage(BACKDROP_KEY, pref === "full" ? null : pref);
  window.dispatchEvent(new CustomEvent("backdrop-pref-changed"));
}

// --- Boolean display flags ----------------------------------------------------

export function getContrastPref(): boolean {
  return readStorage(CONTRAST_KEY) === "high";
}

export function applyContrastPref(high: boolean): void {
  if (high) document.documentElement.dataset.contrast = "high";
  else delete document.documentElement.dataset.contrast;
  writeStorage(CONTRAST_KEY, high ? "high" : null);
  window.dispatchEvent(new CustomEvent("contrast-pref-changed"));
}

export function getLinksPref(): boolean {
  return readStorage(LINKS_KEY) === "underline";
}

export function applyLinksPref(underline: boolean): void {
  if (underline) document.documentElement.dataset.links = "underline";
  else delete document.documentElement.dataset.links;
  writeStorage(LINKS_KEY, underline ? "underline" : null);
  window.dispatchEvent(new CustomEvent("links-pref-changed"));
}

export function getFocusPref(): boolean {
  return readStorage(FOCUS_KEY) === "strong";
}

export function applyFocusPref(strong: boolean): void {
  if (strong) document.documentElement.dataset.focus = "strong";
  else delete document.documentElement.dataset.focus;
  writeStorage(FOCUS_KEY, strong ? "strong" : null);
  window.dispatchEvent(new CustomEvent("focus-pref-changed"));
}

/** Re-apply every stored preference to <html> (post-boot safety net; the
 *  inline boot script in index.html already did this pre-paint). */
export function initPreferences(): void {
  const root = document.documentElement;
  const motion = getMotionPref();
  if (motion !== "auto") root.dataset.motionPref = motion;
  const size = getTextSizePref();
  if (size !== 100) root.dataset.textSize = String(size);
  const backdrop = getBackdropPref();
  if (backdrop !== "full") root.dataset.backdrop = backdrop;
  if (getContrastPref()) root.dataset.contrast = "high";
  if (getLinksPref()) root.dataset.links = "underline";
  if (getFocusPref()) root.dataset.focus = "strong";
}
