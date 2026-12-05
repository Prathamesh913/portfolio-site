export type Theme = "light" | "dark";

export const STORAGE_KEY = "portfolio-theme";

export function getSystemTheme(): Theme {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return "dark";
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export function getStoredTheme(): Theme | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null;
  }
}

export function getInitialTheme(): Theme {
  return getStoredTheme() ?? getSystemTheme();
}

export function applyTheme(theme: Theme): void {
  const swap = () => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  };
  // Bridge the full-page variable swap with a cross-fade; fall back to an
  // instant swap when View Transitions are unsupported or motion is reduced.
  const vt = (
    document as Document & {
      startViewTransition?: (update: () => void) => {
        finished?: Promise<unknown>;
        ready?: Promise<unknown>;
      } | undefined;
    }
  ).startViewTransition;
  const reduced =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduced && typeof vt === "function") {
    const transition = vt.call(document, swap);
    // A second toggle (or a resize) aborts the previous transition. That is
    // expected, not an error — consume the rejection so the console stays clean.
    transition?.finished?.catch(() => undefined);
    transition?.ready?.catch(() => undefined);
  } else {
    swap();
  }
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Private mode — theme still applies for this session.
  }
  // Keep the OS chrome (status bar / toolbar) matched to the page
  // background — the accent orange must never paint the browser UI.
  try {
    document
      .querySelector<HTMLMetaElement>('meta[name="theme-color"]')
      ?.setAttribute("content", theme === "light" ? "#f8f8f8" : "#000000");
  } catch {
    // Non-critical chrome hint; the page theme still applies.
  }
  // Announce the change WITH the applied theme. Reading it back from the DOM
  // here would be a race: with View Transitions, `swap` runs asynchronously
  // after the browser captures the old state, so dataset.theme is still the
  // previous value at this point — which made the toggle revert its own click.
  window.dispatchEvent(new CustomEvent<Theme>("theme-changed", { detail: theme }));
}
