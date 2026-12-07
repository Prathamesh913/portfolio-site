import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { play, unlock } from "cuelume";
import { emitBackdropRipple } from "./PlasmaBackdrop";
import { applyLang, translate, useLang, LANGS, LANG_NAMES, type Lang } from "../lib/i18n";
import {
  applyThemePref,
  getThemePref,
  STORAGE_KEY,
  type ThemePref,
} from "../lib/theme";
import { applySoundEnabled, getInitialSoundEnabled } from "../lib/sound";
import {
  applyBackdropPref,
  applyContrastPref,
  applyFocusPref,
  applyLinksPref,
  applyMotionPref,
  applyTextSizePref,
  getBackdropPref,
  getContrastPref,
  getFocusPref,
  getLinksPref,
  getMotionPref,
  getTextSizePref,
  initPreferences,
  type BackdropPref,
  type MotionPref,
  type TextSizePref,
} from "../lib/preferences";

function SlidersIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 7h16M4 12h16M4 17h16" />
      <circle cx="9" cy="7" r="2" fill="var(--bg)" />
      <circle cx="15" cy="12" r="2" fill="var(--bg)" />
      <circle cx="8" cy="17" r="2" fill="var(--bg)" />
    </svg>
  );
}

function Seg<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (value: T, source: HTMLButtonElement) => void;
}) {
  const groupId = useId();
  const labelId = `${groupId}-label`;
  const buttonsRef = useRef<Array<HTMLButtonElement | null>>([]);

  const choose = (index: number) => {
    const option = options[index];
    const button = buttonsRef.current[index];
    if (!option || !button) return;
    button.focus();
    onChange(option.value, button);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const currentIndex = options.findIndex((option) => option.value === value);
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (currentIndex + 1) % options.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (currentIndex - 1 + options.length) % options.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = options.length - 1;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    choose(nextIndex);
  };

  return (
    <div className="pref-row">
      <span className="pref-row__label" id={labelId}>
        {label}
      </span>
      <div
        className="pref-seg"
        role="radiogroup"
        aria-labelledby={labelId}
        onKeyDown={onKeyDown}
      >
        {options.map((option, index) => {
          const selected = option.value === value;
          return (
            <button
              key={String(option.value)}
              ref={(element) => {
                buttonsRef.current[index] = element;
              }}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              className={`pref-seg__btn${selected ? " is-selected" : ""}`}
              onClick={(event) => onChange(option.value, event.currentTarget)}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SwitchRow({
  label,
  checked,
  onToggle,
}: {
  label: string;
  checked: boolean;
  onToggle: (next: boolean) => void;
}) {
  return (
    <div className="pref-row pref-row--switch">
      <span className="pref-row__label">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        className={`pref-switch${checked ? " is-on" : ""}`}
        onClick={() => onToggle(!checked)}
      >
        <span className="pref-switch__knob" aria-hidden="true" />
      </button>
    </div>
  );
}

/**
 * One home for display preferences: language, theme, sound, motion,
 * text size, backdrop intensity, contrast, links, and focus ring.
 * Replaces the three loose header toggles (lamp / EN / speaker).
 */
export function Preferences() {
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const [themePref, setThemePref] = useState<ThemePref>(getThemePref);
  const [soundOn, setSoundOn] = useState(getInitialSoundEnabled);
  const [motionPref, setMotionPref] = useState<MotionPref>(getMotionPref);
  const [textSize, setTextSize] = useState<TextSizePref>(getTextSizePref);
  const [backdropPref, setBackdropPref] = useState<BackdropPref>(getBackdropPref);
  const [contrast, setContrast] = useState(getContrastPref);
  const [underlineLinks, setUnderlineLinks] = useState(getLinksPref);
  const [strongFocus, setStrongFocus] = useState(getFocusPref);

  const openPanel = () => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setMounted(true);
    setOpen(true);
  };

  const closePanel = () => {
    if (!open) return;
    setOpen(false);
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    // Fallback only: primary unmount is onTransitionEnd below. 190ms > the
    // 140ms exit so it can never fire first while transitions are running.
    closeTimerRef.current = window.setTimeout(() => setMounted(false), 190);
  };

  useEffect(() => () => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
  }, []);

  const onPanelTransitionEnd = (event: React.TransitionEvent<HTMLDivElement>) => {
    if (!open && event.propertyName === "opacity") setMounted(false);
  };

  // "p" toggles this panel (hover hint on the button says so; "t" remains
  // theme-only, owned by useKeyboardShortcuts). Same guards as that hook:
  // no modifiers, no text fields, no game, no foreign dialog (lightbox).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key.toLowerCase() !== "p") return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.isContentEditable || /^(input|textarea|select)$/i.test(target.tagName))
      ) {
        return;
      }
      if (document.body.classList.contains("is-game-playing")) return;
      if (document.querySelector('[role="dialog"]:not(.pref-panel)')) return;
      event.preventDefault();
      if (open) closePanel();
      else openPanel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  // Stored datasets were applied pre-paint by the boot script; re-asserting
  // here keeps a single code path if storage changed in another tab.
  useEffect(() => {
    initPreferences();
    applySoundEnabled(getInitialSoundEnabled());
  }, []);

  // Follow the OS live while the theme preference is "system".
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: light)");
    const onChange = () => {
      if (getThemePref() === "system") applyThemePref("system");
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Keep the segmented theme control in sync when the theme changes outside
  // this panel (the `t` shortcut or the system page's preview button).
  useEffect(() => {
    const onThemePref = (event: Event) => {
      const next = (event as CustomEvent<ThemePref>).detail;
      setThemePref(
        next === "dark" || next === "light" || next === "system" ? next : getThemePref()
      );
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) setThemePref(getThemePref());
    };
    window.addEventListener("theme-pref-changed", onThemePref);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("theme-pref-changed", onThemePref);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    // Re-read stored values each time the panel opens so it never shows a
    // stale state after a shortcut, another tab, or the system page.
    setThemePref(getThemePref());
    setSoundOn(getInitialSoundEnabled());
    setMotionPref(getMotionPref());
    setTextSize(getTextSizePref());
    setBackdropPref(getBackdropPref());
    setContrast(getContrastPref());
    setUnderlineLinks(getLinksPref());
    setStrongFocus(getFocusPref());

    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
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
  }, [open]);

  const toggleSound = async (next: boolean) => {
    if (next) {
      setSoundOn(true);
      applySoundEnabled(true);
      await unlock();
      play("tap", { emphasis: "subtle" });
      return;
    }
    play("navigate", { emphasis: "subtle" });
    window.setTimeout(() => {
      applySoundEnabled(false);
      setSoundOn(false);
    }, 120);
  };

  const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) =>
    translate(lang, key, vars);

  return (
    <div className="pref" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="pref-toggle"
        aria-label={t("pref.title")}
        title={t("pref.title")}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-keyshortcuts="p"
        data-shortcut="p"
        data-cuelume-tap
        onClick={(event) => {
          if (!open) {
            const rect = event.currentTarget.getBoundingClientRect();
            emitBackdropRipple(rect.left + rect.width / 2, rect.top + rect.height / 2, 160, 4);
            openPanel();
          } else {
            closePanel();
          }
        }}
      >
        <SlidersIcon />
      </button>

      {mounted && (
        <div
          className={`pref-panel${open ? "" : " is-closing"}`}
          role="dialog"
          aria-label={t("pref.title")}
          inert={!open}
          aria-hidden={!open}
          onTransitionEnd={onPanelTransitionEnd}
        >
          <div className="pref-panel__head">
            <span>{t("pref.title")}</span>
            <button
              type="button"
              className="pref-panel__close"
              aria-label={t("pref.close")}
              onClick={() => {
                closePanel();
                buttonRef.current?.focus();
              }}
            >
              ✕
            </button>
          </div>

          <Seg<Lang>
            label={t("pref.language")}
            value={lang}
            options={LANGS.map((value) => ({ value, label: LANG_NAMES[value] }))}
            onChange={(value) => applyLang(value)}
          />
          <Seg<ThemePref>
            label={t("pref.theme")}
            value={themePref}
            options={[
              { value: "dark", label: t("pref.dark") },
              { value: "light", label: t("pref.light") },
              { value: "system", label: t("pref.system") },
            ]}
            onChange={(value, source) => {
              setThemePref(value);
              applyThemePref(value);
              const rect = source.getBoundingClientRect();
              emitBackdropRipple(rect.left + rect.width / 2, rect.top + rect.height / 2, 180, 4);
            }}
          />
          <Seg<MotionPref>
            label={t("pref.motion")}
            value={motionPref}
            options={[
              { value: "auto", label: t("pref.motionAuto") },
              { value: "reduced", label: t("pref.motionReduced") },
              { value: "full", label: t("pref.motionFull") },
            ]}
            onChange={(value) => {
              setMotionPref(value);
              applyMotionPref(value);
            }}
          />
          <Seg<TextSizePref>
            label={t("pref.textSize")}
            value={textSize}
            options={[100, 112, 125].map((value) => ({
              value: value as TextSizePref,
              label: `${value}%`,
            }))}
            onChange={(value) => {
              setTextSize(value);
              applyTextSizePref(value);
            }}
          />
          <Seg<BackdropPref>
            label={t("pref.background")}
            value={backdropPref}
            options={[
              { value: "full", label: t("pref.bgFull") },
              { value: "calm", label: t("pref.bgCalm") },
              { value: "off", label: t("pref.bgOff") },
            ]}
            onChange={(value) => {
              setBackdropPref(value);
              applyBackdropPref(value);
            }}
          />
          <SwitchRow
            label={t("pref.sound")}
            checked={soundOn}
            onToggle={(next) => void toggleSound(next)}
          />
          <SwitchRow
            label={t("pref.contrast")}
            checked={contrast}
            onToggle={(next) => {
              setContrast(next);
              applyContrastPref(next);
            }}
          />
          <SwitchRow
            label={t("pref.links")}
            checked={underlineLinks}
            onToggle={(next) => {
              setUnderlineLinks(next);
              applyLinksPref(next);
            }}
          />
          <SwitchRow
            label={t("pref.focus")}
            checked={strongFocus}
            onToggle={(next) => {
              setStrongFocus(next);
              applyFocusPref(next);
            }}
          />
        </div>
      )}
    </div>
  );
}
