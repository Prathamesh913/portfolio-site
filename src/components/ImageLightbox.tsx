import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { play } from "../lib/portfolio-sound";
import { translate, useLang } from "../lib/i18n";
import { effectiveReducedMotion } from "../lib/preferences";

// Shared lightbox used by both the Archive gallery and case-study images.
// Each caller supplies its own entry set and trigger buttons, so navigation
// never crosses from one gallery/project into another.
export type LightboxEntry = {
  src: string;
  alt: string;
  w?: number;
  h?: number;
  title?: string;
  meta?: string;
  description?: string;
  details?: { label: string; text: string }[];
};

export function ImageLightbox({
  entries,
  index,
  onClose,
  onNavigate,
}: {
  entries: LightboxEntry[];
  index: number;
  onClose: () => void;
  onNavigate: (index: number) => void;
}) {
  const lang = useLang();
  const entry = entries[index];
  const dialogRef = useRef<HTMLDivElement>(null);
  const hasMany = entries.length > 1;
  const prevIndex = (index - 1 + entries.length) % entries.length;
  const nextIndex = (index + 1) % entries.length;

  // Entry/exit is a CSS fade + slight rise. Closing is intercepted so the exit
  // can play before the caller unmounts the dialog.
  const [shown, setShown] = useState(false);
  const closingRef = useRef(false);
  const closeTimer = useRef<number | null>(null);
  const [switching, setSwitching] = useState(false);
  const swapTimer = useRef<number | null>(null);
  const unblurTimer = useRef<number | null>(null);

  // Pointer nav crossfades through a blur mask (like the exp memo stage);
  // arrow keys stay instant — keyboard navigation must not lag.
  const navigateAnimated = useCallback((next: number) => {
    if (effectiveReducedMotion()) {
      onNavigate(next);
      return;
    }
    if (swapTimer.current !== null) window.clearTimeout(swapTimer.current);
    if (unblurTimer.current !== null) window.clearTimeout(unblurTimer.current);
    setSwitching(true);
    swapTimer.current = window.setTimeout(() => {
      onNavigate(next);
      unblurTimer.current = window.setTimeout(() => setSwitching(false), 40);
    }, 130);
  }, [onNavigate]);

  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(
    () => () => {
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
      if (swapTimer.current !== null) window.clearTimeout(swapTimer.current);
      if (unblurTimer.current !== null) window.clearTimeout(unblurTimer.current);
    },
    []
  );

  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    const reduced =
      effectiveReducedMotion();
    if (reduced) {
      onClose();
      return;
    }
    setShown(false);
    closeTimer.current = window.setTimeout(onClose, 220);
  }, [onClose]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); requestClose(); }
      else if (hasMany && e.key === "ArrowRight") { e.preventDefault(); onNavigate(nextIndex); }
      else if (hasMany && e.key === "ArrowLeft") { e.preventDefault(); onNavigate(prevIndex); }
      else if (e.key === "Tab" && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>("button, [href], [tabindex]:not([tabindex='-1'])")
        ).filter((el) => !el.hasAttribute("disabled"));
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.querySelector<HTMLElement>("button")?.focus();
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [index, entries.length, hasMany, prevIndex, nextIndex, requestClose, onNavigate]);

  if (!entry) return null;

  // Portalled to document.body: callers render inside scroll containers and
  // reveal-animated sections (whose `translate` traps `position: fixed` and
  // sizes the overlay to the section instead of the viewport — the "cut
  // modal"). The portal keeps one true fullscreen overlay for every caller.
  return createPortal(
    <div
      className={`gallery-lightbox${shown ? " is-shown" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={translate(lang, "lightbox.viewerAria", { title: entry.title ?? entry.alt })}
      onClick={requestClose}
    >
      <div className="gallery-lightbox__panel" ref={dialogRef} onClick={(e) => e.stopPropagation()}>
        <div className="gallery-lightbox__bar">
          {hasMany && <p className="gallery-lightbox__count">{index + 1} / {entries.length}</p>}
          <button type="button" className="gallery-lightbox__btn" onClick={requestClose} aria-label={translate(lang, "lightbox.closeAria")} data-pf-sound="dismiss" data-pf-effect="whisper">{translate(lang, "lightbox.close")} ✕</button>
        </div>
        <div className={`gallery-lightbox__stage${switching ? " is-switching" : ""}`}>
        <img
          className="gallery-lightbox__img"
          src={entry.src}
          alt={entry.alt}
          width={entry.w}
          height={entry.h}
          decoding="async"
        />
        {entry.title && <h3 className="gallery-lightbox__title">{entry.title}</h3>}
        {entry.meta && <p className="gallery-lightbox__meta">{entry.meta}</p>}
        {entry.description && <p className="gallery-lightbox__desc">{entry.description}</p>}
        {entry.details && entry.details.length > 0 && (
          <dl className="gallery-lightbox__points">
            {entry.details.map((point) => (
              <div key={point.label}>
                <dt>{point.label}</dt>
                <dd>{point.text}</dd>
              </div>
            ))}
          </dl>
        )}
        </div>
        {hasMany && (
          <div className="gallery-lightbox__nav">
            <button
              type="button"
              className="gallery-lightbox__btn"
              onClick={() => {
                play("pick", { effect: "whisper" });
                navigateAnimated(prevIndex);
              }}
              aria-label={translate(lang, "lightbox.prevAria", { title: entries[prevIndex].title ?? entries[prevIndex].alt })}
            >
              ← Prev
            </button>
            <button
              type="button"
              className="gallery-lightbox__btn"
              onClick={() => {
                play("pick", { effect: "whisper" });
                navigateAnimated(nextIndex);
              }}
              aria-label={translate(lang, "lightbox.nextAria", { title: entries[nextIndex].title ?? entries[nextIndex].alt })}
            >
              Next →
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

// Manages open/index state and restores focus to the trigger button (matched by
// `${idPrefix}-${index}`) after the dialog closes.
export function useImageLightbox(idPrefix: string) {
  const [index, setIndex] = useState<number | null>(null);
  const close = () => {
    if (index === null) return;
    const opened = index;
    setIndex(null);
    requestAnimationFrame(() => document.getElementById(`${idPrefix}-${opened}`)?.focus());
  };
  return { index, open: (i: number) => setIndex(i), close, navigate: setIndex };
}
