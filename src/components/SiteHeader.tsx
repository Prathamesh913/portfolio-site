import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { play, start } from "../lib/portfolio-sound";
import { playIfEnabled } from "../lib/sound";
import { Preferences } from "./Preferences";
import { ShortcutNotice } from "./CmdlineToast";
import { translate, useLang } from "../lib/i18n";
import { effectiveReducedMotion } from "../lib/preferences";

type SiteHeaderProps = {
  wordmarkHref: string;
  wordmarkLabel: string;
  wordmarkText: ReactNode;
  navLabel: string;
  /** Omit when the page has no nav links: nav + menu button stay hidden. */
  children?: ReactNode;
};

function MenuIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M4 7h16M4 12h16M4 17h16"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M6 6l12 12M18 6L6 18"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

// Shared header: display name + Preferences button always visible; below 600px the
// nav links collapse behind a menu icon. Used by home and case-study pages.

// Quiet top-edge scroll progress: a 2px hairline in the accent color. Driven
// by direct style mutation inside rAF (no re-renders, transform-only), hidden
// when the page has nothing to scroll. Decorative — position is available to
// assistive tech via the scrollbar, so it stays aria-hidden.
export function ScrollProgress() {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      el.style.transform = `scaleX(${progress})`;
      el.style.opacity = max > 0 ? "1" : "0";
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return <span ref={ref} className="scroll-progress" aria-hidden="true" />;
}

// Floating "back to top" — appears once the visitor is a full viewport down,
// which adapts to every viewport (a short landscape phone gets a shorter
// runway than a desktop monitor). Hidden again at the top, and untabbable
// while hidden so the keyboard never meets an invisible control.
export function GoToTop() {
  const lang = useLang();
  const ref = useRef<HTMLButtonElement>(null);
  const holdRef = useRef<ReturnType<typeof start> | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  const stopHold = () => {
    cleanupRef.current?.();
    cleanupRef.current = null;
    holdRef.current?.release();
    holdRef.current = null;
  };

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const show = max > 0 && window.scrollY > window.innerHeight;
      el.classList.toggle("is-visible", show);
      el.tabIndex = show ? 0 : -1;
      el.setAttribute("aria-hidden", show ? "false" : "true");
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (raf) cancelAnimationFrame(raf);
      stopHold();
    };
  }, []);

  const onClick = () => {
    if (window.scrollY <= 1) return;
    if (effectiveReducedMotion()) {
      window.scrollTo({ top: 0, behavior: "auto" });
      return;
    }

    stopHold();
    holdRef.current = start("hold", { effect: "whisper" });
    window.scrollTo({ top: 0, behavior: "smooth" });

    let landed = false;
    // Release `hold` and fire `signal · wide` on the exact same frame as the scroll lands.
    const landThreshold = Math.min(120, window.innerHeight * 0.16);
    const onScroll = () => {
      if (!landed && window.scrollY <= landThreshold) {
        landed = true;
        playIfEnabled("signal", { variant: "wide" });
        stopHold();
      }
    };
    const onInterrupt = () => stopHold();
    const timer = window.setTimeout(stopHold, 3000);

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("wheel", onInterrupt, { passive: true });
    window.addEventListener("touchstart", onInterrupt, { passive: true });

    cleanupRef.current = () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("wheel", onInterrupt);
      window.removeEventListener("touchstart", onInterrupt);
    };
  };

  return (
    <button
      ref={ref}
      className="to-top"
      type="button"
      aria-label={translate(lang, "aria.top")}
      onClick={onClick}
    >
      <span aria-hidden="true">↑</span>
    </button>
  );
}
export function SiteHeader({
  wordmarkHref,
  wordmarkLabel,
  wordmarkText,
  navLabel,
  children,
}: SiteHeaderProps) {
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => () => {
    if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
  }, []);

  const openPanel = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setMounted(true);
    setOpen(true);
    playIfEnabled("reveal", { effect: "whisper" });
  };
  const closePanel = (silent = false) => {
    if (!open) return;
    if (!silent) playIfEnabled("dismiss", { effect: "whisper" });
    setOpen(false);
    if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => setMounted(false), 190);
  };
  const onPanelTransitionEnd = (event: React.TransitionEvent<HTMLElement>) => {
    if (!open && event.propertyName === "opacity") setMounted(false);
  };

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (groupRef.current && !groupRef.current.contains(event.target as Node)) {
        closePanel();
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closePanel();
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open ]);

  return (
    <header className="site-header">
      {/* Portalled to <body>; mounted here because every route renders this
          header, so shortcut notices work site-wide. */}
      <ShortcutNotice />
      <a
        className="wordmark"
        href={wordmarkHref}
        aria-label={wordmarkLabel}
        data-pf-sound="signal"
        data-pf-variant="soft"
      >
        {wordmarkText}
      </a>
      <div className="site-header__group" ref={groupRef}>
        {children && (
          <nav
            className="site-nav"
            aria-label={navLabel}
            onClick={(e) => {
              const hit = (e.target as Element | null)?.closest("a, button");
              if (hit && !hit.hasAttribute("data-pf-sound")) play("signal", { effect: "whisper" });
            }}
          >
            {children}
          </nav>
        )}
        <Preferences />
        {children && (
          <div className="nav-menu">
            <button
              type="button"
              className="nav-menu-btn"
              ref={buttonRef}
              aria-expanded={open}
              aria-controls={menuId}
              aria-label={translate(lang, open ? "nav.menuClose" : "nav.menuOpen")}
              onClick={() => (open ? closePanel() : openPanel())}
            >
              {open ? <CloseIcon /> : <MenuIcon />}
            </button>
            {mounted && (
              <nav
                className={`nav-menu-panel${open ? "" : " is-closing"}`}
                id={menuId}
                aria-label={navLabel}
                inert={!open}
                aria-hidden={!open}
                onTransitionEnd={onPanelTransitionEnd}
                onClick={(e) => {
                  const hit = (e.target as Element | null)?.closest("a, button");
                  if (hit && !hit.hasAttribute("data-pf-sound")) play("signal", { variant: "soft" });
                  closePanel(Boolean(hit));
                }}
              >
                {children}
              </nav>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
