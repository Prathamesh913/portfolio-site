// Keyboard shortcuts for the home page — instruments, not decoration.
//
//   w  work        a  archive        e  experience
//   c  contact     o  outside of work
//   p  preferences panel (owned by Preferences.tsx, which mounts this hook's
//      sibling listener)    ←/→  lightbox images
//
// Deliberately quiet: no modifier chords, nothing hijacked while the visitor
// is in the lightbox (that dialog owns Escape and the arrows), nothing fired
// from a text field. Section jumps use the page's own smooth scrolling.

import { useEffect } from "react";
import { translate, useLang } from "./i18n";
import { playIfEnabled } from "./sound";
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
      if (key === "o") {
        // Outside of Work is a route, not a home section — navigate to it.
        event.preventDefault();
        playIfEnabled("reveal", { variant: "base" });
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
        playIfEnabled("signal", { variant: "soft" });
        target.scrollIntoView({ behavior: effectiveReducedMotion() ? "auto" : "smooth", block: "start" });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lang]);
}
