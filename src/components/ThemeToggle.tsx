import { useEffect, useState } from "react";
import { emitBackdropRipple } from "./PlasmaBackdrop";
import { applyTheme, getInitialTheme, getSystemTheme, getStoredTheme, STORAGE_KEY, type Theme } from "../lib/theme";

function nextTheme(theme: Theme): Theme {
  return theme === "dark" ? "light" : "dark";
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const isOn = theme === "dark";

  // Apply on mount (covers the no-JS pre-paint fallback) and on every change.
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  // Follow the OS while the user hasn't picked explicitly; stay in sync across tabs.
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: light)");
    const onMedia = () => {
      if (!getStoredTheme()) setTheme(getSystemTheme());
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && (e.newValue === "light" || e.newValue === "dark")) {
        setTheme(e.newValue);
      }
    };
    // Keyboard shortcut (or another tab) applied the theme — sync to the
    // theme the event carries, not a DOM read (which would race the deferred
    // View Transition swap and revert the toggle's own click).
    const onThemeChanged = (event: Event) => {
      const applied = (event as CustomEvent<Theme>).detail;
      const resolved =
        applied === "light" || applied === "dark"
          ? applied
          : document.documentElement.dataset.theme === "light"
            ? "light"
            : "dark";
      setTheme(resolved);
    };
    media.addEventListener("change", onMedia);
    window.addEventListener("storage", onStorage);
    window.addEventListener("theme-changed", onThemeChanged);
    return () => {
      media.removeEventListener("change", onMedia);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("theme-changed", onThemeChanged);
    };
  }, []);

  return (
    <button
      type="button"
      className={`lamp-toggle${isOn ? " is-on" : ""}`}
      aria-pressed={isOn}
      aria-keyshortcuts="t"
      data-shortcut="t"
      aria-label={isOn ? "Switch to light mode" : "Switch to dark mode"}
      title={isOn ? "Switch to light mode" : "Switch to dark mode"}
      data-cuelume-toggle
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        emitBackdropRipple(rect.left + rect.width / 2, rect.top + rect.height / 2, 240, 5);
        setTheme(nextTheme);
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <circle className="lamp-glow" cx="12" cy="14" r="7" />
        {/* cord */}
        <line className="lamp-stroke" x1="12" y1="1" x2="12" y2="5.5" />
        {/* shade */}
        <path className="lamp-shade" d="M8.2 11 L10.3 5.5 H13.7 L15.8 11 Z" />
        <line className="lamp-stroke" x1="7" y1="11" x2="17" y2="11" />
        {/* pull chain */}
        <line className="lamp-stroke lamp-pull" x1="15.4" y1="11" x2="15.4" y2="14" />
        <circle className="lamp-knob" cx="15.4" cy="15" r="1" />
        {/* bulb */}
        <circle className="lamp-bulb" cx="12" cy="14" r="2" />
        {/* rays — only visible when the lamp is on */}
        <g className="lamp-rays">
          <line x1="4.2" y1="14" x2="5.8" y2="14" />
          <line x1="18.2" y1="14" x2="19.8" y2="14" />
          <line x1="6.4" y1="19.4" x2="7.5" y2="18.3" />
          <line x1="17.6" y1="19.4" x2="16.5" y2="18.3" />
        </g>
      </svg>
    </button>
  );
}
