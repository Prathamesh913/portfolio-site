import { isEnabled, play, preloadBloodSound, registerMaterial, type PlayOptions } from "./portfolio-sound";

export const BENCH_MATERIAL = "bench";

let initialized = false;

export function initPortfolioSound(): void {
  if (initialized) return;
  initialized = true;
  registerMaterial({
    name: BENCH_MATERIAL,
    brightness: 1.08,
    warmth: 0.98,
    clickiness: 1.2,
    revealSound: "reveal",
    revealVariant: "bench",
  });
  void preloadBloodSound();
}

/** @deprecated */
export const initRuidoPortfolio = initPortfolioSound;
/** @deprecated */
export const PORTFOLIO_LAB_THEME = BENCH_MATERIAL;

export function playUi(sound: Parameters<typeof play>[0], options?: PlayOptions): void {
  if (!isEnabled()) return;
  try {
    play(sound, options);
  } catch {
    // Audio may still be locked before the first user gesture.
  }
}

export function playCaseStudyEnter(): void {
  playUi("reveal", { variant: "folio" });
}
