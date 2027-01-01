// Bookshelf — Outside of Work → Books I've Read.
//
// Deck + Swap Swatches: a fanned cover stack paired with a height-locked right
// pane that swaps in place between the 15-book index and the selected book's
// Kindle highlights (Swatches). Zero extra vertical scroll, zero overlays.
// Supports click/drag and horizontal wheel-flick on the cover fan, arrow-key
// browsing, Escape to return, attribution copy, cover-matched dark-mode glow,
// and shareable ?book=<slug>&notes=1 links.

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { books, type HighlightInk } from "../../data/outsideOfWork";
import { translate, useLang } from "../../lib/i18n";

const INKS: HighlightInk[] = ["yellow", "pink", "orange", "green", "blue", "coral"];
const INK_LABELS: Record<HighlightInk, string> = {
  yellow: "Yellow",
  pink: "Pink",
  orange: "Orange",
  green: "Green",
  blue: "Blue",
  coral: "Coral",
};
const INK_HEX: Record<HighlightInk, string> = {
  yellow: "#f4c842",
  pink: "#f4a3b8",
  orange: "#f09a4e",
  green: "#58b873",
  blue: "#4c93eb",
  coral: "#ec5b3f",
};

// Sampled RGB accents per book cover for the faint dark-mode ambient glow.
const COVER_GLOW: Record<string, string> = {
  "and-then-there-were-none": "116, 92, 86",
  "before-the-coffee-gets-cold": "101, 165, 164",
  "blue-sisters": "116, 168, 214",
  "flowers-for-algernon": "92, 114, 178",
  "i-who-have-never-known-men": "98, 108, 80",
  "mr-salary": "237, 153, 147",
  "never-lie": "201, 121, 118",
  "only-dull-people-are-brilliant-at-breakfast": "118, 124, 134",
  "recursion": "212, 205, 63",
  "the-devotion-of-suspect-x": "152, 68, 88",
  "the-family-experiment": "220, 154, 158",
  "the-picture-of-dorian-gray": "176, 142, 98",
  "the-silent-patient": "126, 148, 168",
  "the-vegetarian": "201, 130, 141",
  "white-nights": "138, 122, 88",
};

function CopyIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V6a2 2 0 0 1 2-2h9" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function readInitialDeckState(): { index: number; notes: boolean; fromUrl: boolean } {
  if (typeof window !== "undefined") {
    const params = new URLSearchParams(window.location.search);
    const slug = params.get("book");
    if (slug) {
      const idx = books.findIndex((b) => b.slug === slug);
      if (idx >= 0) {
        const wantsNotes = params.get("notes") === "1";
        const hasNotes = (books[idx].highlights?.length ?? 0) > 0;
        return { index: idx, notes: wantsNotes && hasNotes, fromUrl: true };
      }
    }
  }
  const fallback = Math.max(
    0,
    books.findIndex((b) => (b.highlights?.length ?? 0) > 0)
  );
  return { index: fallback, notes: false, fromUrl: false };
}

function syncDeckUrl(slug: string, notes: boolean) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  url.searchParams.set("book", slug);
  if (notes) url.searchParams.set("notes", "1");
  else url.searchParams.delete("notes");
  window.history.replaceState(null, "", url.pathname + url.search + url.hash);
}

function fanStyle(offset: number, total: number, ratio: number, dragX = 0): CSSProperties {
  if (offset === 0) {
    const rot = dragX * 0.08;
    return {
      "--ratio": ratio,
      transform: `translate3d(${dragX.toFixed(1)}px, -4px, 0) scale(1) rotate(${rot.toFixed(2)}deg)`,
      opacity: 1,
      zIndex: 20,
      filter: "brightness(1)",
    } as CSSProperties;
  }
  const half = Math.floor(total / 2);
  const wrapped = ((offset + total + half) % total) - half;
  const abs = Math.abs(wrapped);
  const sign = wrapped < 0 ? -1 : 1;
  if (abs > 2) {
    return {
      "--ratio": ratio,
      transform: `translate3d(${sign * 42}px, 10px, 0) scale(0.84) rotate(${sign * 9}deg)`,
      opacity: 0,
      zIndex: 1,
      pointerEvents: "none",
    } as CSSProperties;
  }
  const parallax = dragX * (abs === 1 ? 0.16 : 0.08);
  const x = sign * (abs === 1 ? 27 : 47) + parallax;
  const y = abs === 1 ? 4 : 8;
  const scale = abs === 1 ? 0.92 : 0.85;
  const rot = sign * (abs === 1 ? 6 : 11) + dragX * (abs === 1 ? 0.015 : 0.008);
  return {
    "--ratio": ratio,
    transform: `translate3d(${x.toFixed(1)}px, ${y}px, 0) scale(${scale}) rotate(${rot.toFixed(2)}deg)`,
    opacity: abs === 1 ? 0.82 : 0.5,
    zIndex: 15 - abs,
    filter: `brightness(${abs === 1 ? 0.72 : 0.52})`,
  } as CSSProperties;
}

export function Bookshelf() {
  const lang = useLang();
  const initialRef = useRef<{ index: number; notes: boolean; fromUrl: boolean } | null>(null);
  if (initialRef.current === null) initialRef.current = readInitialDeckState();

  const [selected, setSelected] = useState(initialRef.current.index);
  const [showNotes, setShowNotes] = useState(initialRef.current.notes);
  const [filterInk, setFilterInk] = useState<"all" | HighlightInk>("all");
  const [underline, setUnderline] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const copyTimer = useRef<number | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const fanRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const rowRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const shouldRestoreFocusRef = useRef(false);
  const didDragRef = useRef(false);
  const pointerRef = useRef<{
    active: boolean;
    id: number;
    startX: number;
    startY: number;
    startTime: number;
    captured: boolean;
    dx: number;
  }>({ active: false, id: -1, startX: 0, startY: 0, startTime: 0, captured: false, dx: 0 });
  const wheelAccumRef = useRef(0);
  const wheelLockUntilRef = useRef(0);
  const wheelResetTimerRef = useRef<number | null>(null);
  const stepBookRef = useRef<(delta: 1 | -1) => void>(() => {});

  useEffect(() => {
    return () => {
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
      if (wheelResetTimerRef.current !== null) window.clearTimeout(wheelResetTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const fan = fanRef.current;
    if (!fan) return;
    function onWheel(e: WheelEvent) {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) * 1.15 || Math.abs(e.deltaX) <= 4) return;
      e.preventDefault();
      if (wheelResetTimerRef.current !== null) window.clearTimeout(wheelResetTimerRef.current);
      wheelResetTimerRef.current = window.setTimeout(() => {
        wheelAccumRef.current = 0;
      }, 150);

      const now = performance.now();
      if (now < wheelLockUntilRef.current) return;

      wheelAccumRef.current += e.deltaX;
      if (Math.abs(wheelAccumRef.current) >= 48) {
        const delta: 1 | -1 = wheelAccumRef.current > 0 ? 1 : -1;
        wheelAccumRef.current = 0;
        wheelLockUntilRef.current = now + 260;
        stepBookRef.current(delta);
      }
    }
    fan.addEventListener("wheel", onWheel, { passive: false });
    return () => fan.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    if (initialRef.current?.fromUrl && rootRef.current) {
      rootRef.current.scrollIntoView({ behavior: "auto", block: "center" });
    }
  }, []);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = 0;
  }, [selected, filterInk, showNotes]);

  useEffect(() => {
    if (!showNotes && shouldRestoreFocusRef.current) {
      shouldRestoreFocusRef.current = false;
      rowRefs.current[selected]?.focus({ preventScroll: true });
    }
  }, [showNotes, selected]);

  if (books.length === 0) return null;

  const active = books[selected] ?? books[0];
  const highlights = (active.highlights ?? []).map((h, origIdx) => ({
    ...h,
    ink: (h.ink ?? "yellow") as HighlightInk,
    origIdx,
  }));
  const presentInks = INKS.filter((ink) => highlights.some((h) => h.ink === ink));
  const filtered =
    filterInk === "all" ? highlights : highlights.filter((h) => h.ink === filterInk);
  const notesOpen = showNotes && highlights.length > 0;
  const glowRgb = COVER_GLOW[active.slug] ?? "140, 140, 140";

  function selectBook(index: number, openNotes?: boolean) {
    const nextBook = books[index];
    if (!nextBook) return;
    const nextHasNotes = (nextBook.highlights?.length ?? 0) > 0;
    const nextOpen =
      openNotes === true ? nextHasNotes : openNotes === false ? false : showNotes && nextHasNotes;
    setSelected(index);
    setFilterInk("all");
    setCopiedIdx(null);
    setShowNotes(nextOpen);
    syncDeckUrl(nextBook.slug, nextOpen);
  }

  stepBookRef.current = (delta: 1 | -1) => {
    const next = (selected + delta + books.length) % books.length;
    selectBook(next, notesOpen);
  };

  function closeNotes(restoreFocus = false) {
    shouldRestoreFocusRef.current = restoreFocus;
    setShowNotes(false);
    syncDeckUrl(active.slug, false);
  }

  function handleCopy(text: string, page: string | undefined, idx: number) {
    const cite = page ? `${active.author}, ${active.title} (${page})` : `${active.author}, ${active.title}`;
    const formatted = `"${text}" — ${cite}`;
    navigator.clipboard?.writeText(formatted).catch(() => {});
    setCopiedIdx(idx);
    if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopiedIdx(null), 1100);
  }

  function handleFanPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    pointerRef.current = {
      active: true,
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: performance.now(),
      captured: false,
      dx: 0,
    };
  }

  function handleFanPointerMove(e: PointerEvent<HTMLDivElement>) {
    const st = pointerRef.current;
    if (!st.active || e.pointerId !== st.id) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    st.dx = dx;

    if (!st.captured) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        st.active = false;
        return;
      }
      if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) {
        st.captured = true;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Pointer capture may fail on synthetic events.
        }
        setIsDragging(true);
      } else {
        return;
      }
    }

    const visual =
      Math.abs(dx) <= 80 ? dx : Math.sign(dx) * (80 + (Math.abs(dx) - 80) * 0.25);
    setDragX(visual);
  }

  function handleFanPointerEnd(e: PointerEvent<HTMLDivElement>) {
    const st = pointerRef.current;
    if (!st.active || e.pointerId !== st.id) return;
    const dx = st.dx;
    const dt = performance.now() - st.startTime;
    const wasCaptured = st.captured;
    st.active = false;
    st.captured = false;
    st.dx = 0;

    if (wasCaptured) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if already released.
      }
      setIsDragging(false);
      setDragX(0);
    }

    if (Math.abs(dx) > 8) {
      didDragRef.current = true;
      window.setTimeout(() => {
        didDragRef.current = false;
      }, 0);
    }

    if (e.type === "pointerup") {
      const velocity = Math.abs(dx) / Math.max(dt, 16);
      if (Math.abs(dx) >= 42 || (velocity > 0.45 && Math.abs(dx) >= 22)) {
        stepBookRef.current(dx < 0 ? 1 : -1);
      }
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    if (e.key === "Escape" && notesOpen) {
      e.preventDefault();
      e.stopPropagation();
      closeNotes(true);
      return;
    }

    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      if (notesOpen && e.key === "ArrowDown") return;
      e.preventDefault();
      const next = (selected + 1) % books.length;
      selectBook(next, notesOpen);
      if (!notesOpen) rowRefs.current[next]?.focus({ preventScroll: true });
      return;
    }

    if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      if (notesOpen && e.key === "ArrowUp") return;
      e.preventDefault();
      const prev = (selected - 1 + books.length) % books.length;
      selectBook(prev, notesOpen);
      if (!notesOpen) rowRefs.current[prev]?.focus({ preventScroll: true });
      return;
    }

    if (e.key === "Enter" && !notesOpen && highlights.length > 0 && target === e.currentTarget) {
      e.preventDefault();
      selectBook(selected, true);
    }
  }

  return (
    <div
      ref={rootRef}
      className="book-deck"
      role="group"
      tabIndex={0}
      style={{ "--cover-glow": glowRgb } as CSSProperties}
      aria-label={translate(lang, "objects.booksAria", { n: books.length })}
      onKeyDown={handleKeyDown}
    >
      <div className="book-deck__top">
        <div className="book-deck__left">
          <div
            ref={fanRef}
            className={`book-deck__fan${isDragging ? " is-dragging" : ""}`}
            onPointerDown={handleFanPointerDown}
            onPointerMove={handleFanPointerMove}
            onPointerUp={handleFanPointerEnd}
            onPointerCancel={handleFanPointerEnd}
          >
            <span className="book-deck__glow" aria-hidden="true" />
            {books.map((book, i) => {
              const isFront = i === selected;
              const ratio = Number((book.w / book.h).toFixed(3));
              return (
                <button
                  key={book.slug}
                  type="button"
                  data-pf-sound="press"
                  className={`book-deck__card${isFront ? " is-front" : ""}`}
                  style={fanStyle(i - selected, books.length, ratio, dragX)}
                  aria-label={`${book.title} by ${book.author}`}
                  onClick={() => {
                    if (didDragRef.current) {
                      didDragRef.current = false;
                      return;
                    }
                    selectBook(isFront ? (selected + 1) % books.length : i);
                  }}
                >
                  <img
                    src={book.src}
                    alt={isFront ? `Cover of ${book.title} by ${book.author}` : ""}
                    width={book.w}
                    height={book.h}
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                  />
                </button>
              );
            })}
          </div>
          <div className="book-deck__cap">
            <span className="book-deck__title">{active.title}</span>
            <span className="book-deck__author">{active.author}</span>
          </div>
          <div className="book-deck__action-slot">
            {!notesOpen && highlights.length > 0 && (
              <button
                type="button"
                data-pf-sound="press"
                className="book-deck__open-btn"
                onClick={() => selectBook(selected, true)}
              >
                <span className="book-deck__open-dots" aria-hidden="true">
                  {presentInks.map((ink) => (
                    <span key={ink} style={{ background: INK_HEX[ink] }} />
                  ))}
                </span>
                <span>Highlights ({highlights.length}) →</span>
              </button>
            )}
          </div>
        </div>

        <div
          key={notesOpen ? `notes-${active.slug}` : "index"}
          className="book-deck__pane-anim"
        >
          {notesOpen ? (
            <div className="book-swap">
              <div className="book-swap__head">
                <button
                  type="button"
                  data-pf-sound="press"
                  className="book-swap__back"
                  onClick={() => closeNotes(true)}
                >
                  ← All {books.length} books
                </button>
                <div className="book-swatch__bar" role="group" aria-label="Filter highlights by color">
                  <button
                    type="button"
                    className={`book-swatch__all${filterInk === "all" ? " is-on" : ""}`}
                    aria-pressed={filterInk === "all"}
                    onClick={() => setFilterInk("all")}
                  >
                    All ({highlights.length})
                  </button>
                  {presentInks.length > 1 && (
                    <>
                      <span className="book-swatch__sep" aria-hidden="true" />
                      <div className="book-swatch__dots">
                        {presentInks.map((ink) => (
                          <button
                            key={ink}
                            type="button"
                            className={`book-swatch__dot book-swatch__dot--${ink}${filterInk === ink ? " is-on" : ""}`}
                            aria-pressed={filterInk === ink}
                            aria-label={`Filter ${INK_LABELS[ink]} highlights`}
                            onClick={() => setFilterInk(ink)}
                          />
                        ))}
                      </div>
                    </>
                  )}
                  <span className="book-swatch__sep" aria-hidden="true" />
                  <button
                    type="button"
                    className={`book-swatch__u${underline ? " is-on" : ""}`}
                    aria-pressed={underline}
                    aria-label="Toggle underline style"
                    onClick={() => setUnderline((v) => !v)}
                  >
                    U
                  </button>
                </div>
              </div>

              <div className="book-swap__pane" ref={listRef}>
                <div className="book-swatch__list" role="list" aria-label={`${active.title} highlights`}>
                  {filtered.map((item) => (
                    <div
                      key={`${active.slug}-${item.origIdx}`}
                      role="listitem"
                      className="book-swatch__row"
                      data-ink={item.ink}
                    >
                      <span className="book-swatch__page">
                        <span className="book-swatch__pip" aria-hidden="true" />
                        {item.page ?? ""}
                      </span>
                      <p className="book-swatch__text">
                        <span className={`book-swatch__mark${underline ? " is-u" : ""}`}>
                          {item.text}
                        </span>
                        <button
                          type="button"
                          className={`book-swatch__copy-icon${copiedIdx === item.origIdx ? " is-copied" : ""}`}
                          aria-label={
                            copiedIdx === item.origIdx
                              ? "Copied highlight with attribution"
                              : "Copy highlight with attribution"
                          }
                          title={copiedIdx === item.origIdx ? "Copied" : "Copy with attribution"}
                          onClick={() => handleCopy(item.text, item.page, item.origIdx)}
                        >
                          {copiedIdx === item.origIdx ? <CheckIcon /> : <CopyIcon />}
                        </button>
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="book-deck__index" role="list" aria-label={translate(lang, "oow.booksHeading")}>
              {books.map((book, i) => {
                const isActive = i === selected;
                const hlCount = book.highlights?.length ?? 0;
                return (
                  <button
                    key={book.slug}
                    ref={(el) => {
                      rowRefs.current[i] = el;
                    }}
                    type="button"
                    role="listitem"
                    data-pf-sound="press"
                    className={`book-deck__row${isActive ? " is-active" : ""}`}
                    aria-pressed={isActive}
                    onClick={(e) => {
                      const hitBadge = Boolean((e.target as HTMLElement).closest(".book-swatch__count"));
                      selectBook(i, hitBadge || (isActive && hlCount > 0));
                    }}
                  >
                    <span className="book-deck__num">{pad2(i + 1)}</span>
                    <span className="book-deck__rtext">
                      <span className="book-deck__rtitle">{book.title}</span>
                      <span className="book-deck__rauthor">{book.author}</span>
                    </span>
                    {hlCount > 0 && (
                      <span
                        className="book-swatch__count"
                        aria-label={`${hlCount} highlights`}
                        title={`View ${hlCount} highlights`}
                      >
                        {hlCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
