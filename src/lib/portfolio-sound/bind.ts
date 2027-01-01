const EDIT_KEYS = new Set(["Backspace", "Delete", "Enter", " "]);
const MAX_PAN = 0.24;

function panFromElement(el: Element): number | undefined {
  if (typeof window === "undefined" || window.innerWidth <= 0) return undefined;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 && rect.height <= 0) return undefined;
  const norm = ((rect.left + rect.width * 0.5) / window.innerWidth) * 2 - 1;
  return Math.max(-MAX_PAN, Math.min(MAX_PAN, norm * MAX_PAN));
}

function latchPitchForElement(el: Element, fromChange: boolean): number | undefined {
  // Checkbox / radio `change` already reflects the NEW state.
  if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) {
    return el.checked ? 1.5 : -1.3;
  }
  // `role="switch"` click runs in capture phase before React flips aria-checked,
  // so the current value is the OLD state.
  const ariaChecked = el.getAttribute("aria-checked");
  if (ariaChecked === "true" || ariaChecked === "false") {
    const isNowOn = fromChange ? ariaChecked === "true" : ariaChecked === "false";
    return isNowOn ? 1.5 : -1.3;
  }
  return undefined;
}

function soundFromElement(el: Element): string {
  const attr = el.getAttribute("data-pf-sound");
  if (attr && attr.length > 0) return attr;
  if (el instanceof HTMLSelectElement) return "pick";
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) {
    if (el.type === "checkbox" || el.type === "radio") return "latch";
    return "scribe";
  }
  return "press";
}

function variantFromElement(el: Element): string | undefined {
  const own = el.getAttribute("data-pf-variant");
  if (own && own.length > 0) return own;
  return undefined;
}

function effectFromElement(el: Element): string | undefined {
  const own = el.getAttribute("data-pf-effect");
  if (own === "whisper" || own === "body" || own === "accent") return own;
  const parent = el.closest("[data-pf-effect]");
  const inherited = parent?.getAttribute("data-pf-effect");
  if (inherited === "whisper" || inherited === "body" || inherited === "accent") return inherited;
  return undefined;
}

function materialFromElement(el: Element): string | undefined {
  const own = el.getAttribute("data-pf-material");
  if (own) return own;
  return el.closest("[data-pf-material]")?.getAttribute("data-pf-material") ?? undefined;
}

function targetElement(event: Event): HTMLElement | null {
  const t = event.target;
  if (!(t instanceof Element)) return null;
  const el = t.closest("[data-pf-sound]");
  return el instanceof HTMLElement ? el : null;
}

export type BindPlayOpts = {
  variant?: string;
  effect?: string;
  material?: string;
  pan?: number;
  pitch?: number;
};

export function bind(playFn: (sound: string, opts?: BindPlayOpts) => void): () => void {
  // Real press/release tracking for `[data-pf-release]` elements.
  let heldEl: HTMLElement | null = null;
  let heldAt = 0;
  let skipNextClickEl: HTMLElement | null = null;

  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    const el = targetElement(event);
    if (!el || !el.hasAttribute("data-pf-release")) return;
    if (el instanceof HTMLButtonElement && el.disabled) return;
    const sound = soundFromElement(el);
    if (sound === "scribe") return;
    heldEl = el;
    heldAt = performance.now();
    skipNextClickEl = el;
    playFn(sound, {
      variant: variantFromElement(el),
      effect: effectFromElement(el),
      material: materialFromElement(el),
      pan: panFromElement(el),
    });
  };

  const finishPointer = (event: PointerEvent) => {
    if (!heldEl) return;
    const el = heldEl;
    const heldMs = performance.now() - heldAt;
    heldEl = null;
    // Clear stale click suppression if the pointer dragged off the button.
    const t = event.target;
    if (!(t instanceof Node) || !el.contains(t)) {
      skipNextClickEl = null;
    } else {
      window.setTimeout(() => {
        if (skipNextClickEl === el) skipNextClickEl = null;
      }, 0);
    }
    // Play a quiet lift-off only when the press was held long enough to feel physical.
    if (heldMs >= 55) {
      playFn("press", {
        variant: "soft",
        material: materialFromElement(el),
        pan: panFromElement(el),
      });
    }
  };

  const onClick = (event: MouseEvent) => {
    const el = targetElement(event);
    if (!el) return;
    if (el === skipNextClickEl) {
      skipNextClickEl = null;
      return;
    }
    if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) {
      return;
    }
    const sound = soundFromElement(el);
    if (sound === "scribe") return;
    const variant = variantFromElement(el);
    const isLatch = sound === "latch" || (sound === "pick" && variant === "latch");
    playFn(sound, {
      variant,
      effect: effectFromElement(el),
      material: materialFromElement(el),
      pan: panFromElement(el),
      pitch: isLatch ? latchPitchForElement(el, false) : undefined,
    });
  };

  const onChange = (event: Event) => {
    const t = event.target;
    if (!(t instanceof Element)) return;
    const el = t.closest("[data-pf-sound]");
    if (!el) return;
    const sound = soundFromElement(el);
    if (sound !== "pick" && sound !== "latch") return;
    const variant = variantFromElement(el);
    const isLatch = sound === "latch" || (sound === "pick" && variant === "latch");
    playFn(sound, {
      variant,
      effect: effectFromElement(el),
      material: materialFromElement(el),
      pan: panFromElement(el),
      pitch: isLatch ? latchPitchForElement(el, true) : undefined,
    });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const t = event.target;
    if (!(t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement)) return;
    const el = t.closest("[data-pf-sound]");
    if (!el || soundFromElement(el) !== "scribe") return;
    if (t instanceof HTMLInputElement && t.type === "password") return;
    if (event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return;
    if (!EDIT_KEYS.has(event.key) && event.key.length !== 1) return;
    playFn("pick", {
      variant: variantFromElement(el) ?? "scribe",
      effect: effectFromElement(el),
      material: materialFromElement(el),
      pan: panFromElement(el),
    });
  };

  document.addEventListener("pointerdown", onPointerDown, true);
  document.addEventListener("pointerup", finishPointer, true);
  document.addEventListener("pointercancel", finishPointer, true);
  document.addEventListener("click", onClick, true);
  document.addEventListener("change", onChange, true);
  document.addEventListener("keydown", onKeyDown, true);

  return () => {
    document.removeEventListener("pointerdown", onPointerDown, true);
    document.removeEventListener("pointerup", finishPointer, true);
    document.removeEventListener("pointercancel", finishPointer, true);
    document.removeEventListener("click", onClick, true);
    document.removeEventListener("change", onChange, true);
    document.removeEventListener("keydown", onKeyDown, true);
  };
}
