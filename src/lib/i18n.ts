// Language preference, mirroring lib/theme.ts: a stored choice wins, else
// the OS/browser language, else English. `lang-changed` announces the intent
// (like theme-changed); components re-render from the event payload.

import { useEffect, useState } from "react";
import { en, hi, mr, type LocaleKey } from "../data/locales";

export type Lang = "en" | "mr" | "hi";

export const LANG_STORAGE_KEY = "portfolio-lang";
export const LANGS: Lang[] = ["en", "mr", "hi"];

export const LANG_NAMES: Record<Lang, string> = {
  en: "English",
  mr: "मराठी",
  hi: "हिन्दी",
};

/** Short header label per language. */
export const LANG_SHORT: Record<Lang, string> = {
  en: "EN",
  mr: "मरा",
  hi: "हिं",
};

const DICTS: Record<Lang, Partial<Record<LocaleKey, string>>> = { en, mr, hi };

export function isLang(value: string | null | undefined): value is Lang {
  return value === "en" || value === "mr" || value === "hi";
}

export function getStoredLang(): Lang | null {
  try {
    const value = localStorage.getItem(LANG_STORAGE_KEY);
    return isLang(value) ? value : null;
  } catch {
    return null;
  }
}

export function getSystemLang(): Lang {
  if (typeof navigator === "undefined") return "en";
  const primary = (navigator.language || "").toLowerCase().split("-")[0];
  return isLang(primary) ? primary : "en";
}

export function getInitialLang(): Lang {
  return getStoredLang() ?? getSystemLang();
}

const FONT_LINK_ID = "devanagari-font";

/** Load the full Devanagari face only when a Devanagari language is active. */
export function ensureDevanagariFont(): void {
  if (typeof document === "undefined") return;
  if (document.getElementById(FONT_LINK_ID)) return;
  const link = document.createElement("link");
  link.id = FONT_LINK_ID;
  link.rel = "stylesheet";
  link.href =
    "https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;500;600;700&display=swap";
  document.head.appendChild(link);
}

export function applyLang(lang: Lang): void {
  document.documentElement.lang = lang;
  if (lang !== "en") ensureDevanagariFont();
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Private mode — language still applies for this session.
  }
  window.dispatchEvent(new CustomEvent<Lang>("lang-changed", { detail: lang }));
}

export function useLang(): Lang {
  const [lang, setLang] = useState<Lang>(getInitialLang);

  useEffect(() => {
    applyLang(lang);
  }, [lang]);

  useEffect(() => {
    const onChange = (event: Event) => {
      const next = (event as CustomEvent<Lang>).detail;
      if (isLang(next)) setLang(next);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === LANG_STORAGE_KEY && isLang(event.newValue)) setLang(event.newValue);
    };
    window.addEventListener("lang-changed", onChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("lang-changed", onChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  return lang;
}

export function nextLang(lang: Lang): Lang {
  return LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length];
}

export function translate(
  lang: Lang,
  key: LocaleKey,
  vars?: Record<string, string | number>
): string {
  const template = DICTS[lang][key] ?? en[key] ?? key;
  if (!vars) return template;
  return Object.entries(vars).reduce(
    (text, [name, value]) => text.split(`{${name}}`).join(String(value)),
    template
  );
}

/** Map canonical English status labels in the data to localized display text. */
const STATUS_KEYS: Record<string, LocaleKey> = {
  Shipped: "status.shipped",
  "Client work · not built": "status.clientNotBuilt",
  Exploration: "status.exploration",
  "Open source": "status.liveOpenSource",
  "In progress": "status.inProgress",
  "Private beta": "status.privateBeta",
};

export function localizedStatus(lang: Lang, label: string | undefined): string {
  if (!label) return "";
  const key = STATUS_KEYS[label];
  return key ? translate(lang, key) : label;
}

/** Locale tag for Intl/Number formatting. */
export function localeTag(lang: Lang): string {
  return lang === "en" ? "en-IN" : lang === "mr" ? "mr-IN" : "hi-IN";
}
