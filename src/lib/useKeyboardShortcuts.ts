// Keyboard shortcuts for the home page — instruments, not decoration.
//
//   t  toggle theme        w  work        a  archive
//   e  experience          c  contact     ←/→  lightbox images
//
// Deliberately quiet: no modifier chords, nothing hijacked while the visitor
// is in the lightbox (that dialog owns Escape and the arrows), nothing fired
// from a text field. Section jumps use the page's own smooth scrolling.
//
// The theme flip goes through applyTheme (localStorage + View Transition
// crossfade) and announces itself, so the lamp toggle stays in sync.

import { useEffect } from "react";
import { emitBackdropRipple } from "../components/PlasmaBackdrop";
import { applyTheme } from "./theme";

type SectionKey = "w" | "a" | "e" | "c";

const SECTIONS: Record<SectionKey, string> = {
  w: "#work",
  a: "#archive",
  e: "#experience",
  c: "#contact",
};

export function useKeyboardShortcuts(): void {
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
        const lamp = document.querySelector<HTMLElement>(".lamp-toggle");
        if (lamp) {
          const rect = lamp.getBoundingClientRect();
          emitBackdropRipple(rect.left + rect.width / 2, rect.top + rect.height / 2, 240, 5);
        }
        const current = document.documentElement.dataset.theme === "light" ? "light" : "dark";
        applyTheme(current === "light" ? "dark" : "light");
        return;
      }
      const hash = SECTIONS[key as SectionKey];
      if (hash) {
        // Only own the key when the section exists on this route; subpages
        // (case study, outside, system) have no home sections.
        const target = document.querySelector(hash);
        if (!target) return;
        event.preventDefault();
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
