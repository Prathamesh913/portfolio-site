// Keyboard shortcuts for the home page — instruments, not decoration.
//
//   t  toggle theme        w  work        a  archive
//   e  experience          c  contact     o  outside of work
//   p  preferences panel (owned by Preferences.tsx, which mounts this hook's
//      sibling listener)    ←/→  lightbox images
//
// Deliberately quiet: no modifier chords, nothing hijacked while the visitor
// is in the lightbox (that dialog owns Escape and the arrows), nothing fired
// from a text field. Section jumps use the page's own smooth scrolling.
//
// The theme flip goes through applyThemePref (localStorage + View Transition
// crossfade) and announces itself, so the Preferences panel stays in sync.

import { useEffect } from "react";
import { emitBackdropRipple } from "../components/PlasmaBackdrop";
import { translate, useLang } from "./i18n";
import { applyThemePref } from "./theme";
import { effectiveReducedMotion } from "./preferences";

type SectionKey = "w" | "a" | "e" | "c";

const SECTIONS: Record<SectionKey, string> = {
  w: "#work",
  a: "#archive",
  e: "#experience",
  c: "#contact",
};

const SECTION_LABEL_KEYS: Record<SectionKey, "nav.work" | "nav.archive" | "nav.experience" | "nav.contact"> = {
  w: "nav.work",
  a: "nav.archive",
  e: "nav.experience",
  c: "nav.contact",
};

export function useKeyboardShortcuts(): void {
  const lang = useLang();
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.isContentEditable || /^(input|textarea|select)$/i.test(target.tagName))
      ) {
        return;
      }
      // The lightbox owns its keys while it is open.
      if (document.querySelector('[role="dialog"]')) return;
      // The platformer owns its keys while it is running.
      if (document.body.classList.contains("is-game-playing")) return;

      const key = event.key.toLowerCase();
      if (key === "t") {
        event.preventDefault();
        const current = document.documentElement.dataset.theme === "light" ? "light" : "dark";
        const prefToggle = document.querySelector<HTMLElement>(".pref-toggle");
        if (prefToggle) {
          const rect = prefToggle.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          emitBackdropRipple(cx, cy, 240, 5);
          applyThemePref(current === "light" ? "dark" : "light", { revealFrom: { x: cx, y: cy } });
        } else {
          applyThemePref(current === "light" ? "dark" : "light");
        }
        return;
      }
      if (key === "o") {
        // Outside of Work is a route, not a home section — navigate to it.
        event.preventDefault();
        window.location.hash = "#/outside";
        return;
      }
      const hash = SECTIONS[key as SectionKey];
      if (hash) {
        // Section jumps only exist on the home page. On subpages (case study,
        // outside, system) don't silently swallow the key — say where the
        // section lives, via the site's cmdline toast.
        const target = document.querySelector(hash);
        if (!target) {
          event.preventDefault();
          const label = translate(lang, SECTION_LABEL_KEYS[key as SectionKey]);
          window.dispatchEvent(
            new CustomEvent<string>("shortcut-notice", {
              detail: translate(lang, "shortcut.homeOnly", { section: label }),
            })
          );
          return;
        }
        event.preventDefault();
        target.scrollIntoView({ behavior: effectiveReducedMotion() ? "auto" : "smooth", block: "start" });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lang]);
}
