# 007 — Anchor the Preferences panel entry to its trigger and exit symmetrically

- **Status**: DONE
- **Commit**: 3f6a40d
- **Severity**: MEDIUM
- **Category**: Physicality & origin / Interruptibility / Missed opportunities
- **Estimated scope**: 2 files — `src/components/Preferences.tsx` (~40 lines: a mounted/closing state machine rewiring four close paths) and the `.pref-panel` block in `src/index.css` (~15 lines). No new dependencies, no new tokens.

## Problem

The Preferences panel (`src/components/Preferences.tsx:283`, styles at
`src/index.css:3693`) is a trigger-anchored popover — absolutely positioned
`right: 0` under the header sliders button on desktop, `position: fixed;
right: 1rem; top: 4.5rem` under 600px (`src/index.css:3760`) — but its motion
doesn't know that:

1. **Entry scales/fades from the panel centre, not its trigger.** It reuses the
   route-entrance keyframes, which are a `translateY` rise designed for full
   pages, and no `transform-origin` is set (computed origin is the panel
   centre, ~`148px 248.8px` at desktop size). The panel therefore fades in
   disconnected from the button that spawned it.
   `src/index.css:3700`
   ```css
   .pref-panel {
     position: absolute; right: 0; top: calc(100% + 0.55rem); z-index: 120;
     width: min(18.5rem, calc(100vw - 2rem));
     padding: 0.9rem 1rem 1rem;
     background: var(--panel); color: var(--ink-soft);
     border: 1px solid var(--border); border-radius: 12px;
     box-shadow: 0 16px 40px rgba(0, 0, 0, 0.45);
     animation: page-in 180ms cubic-bezier(0.23, 1, 0.32, 1);
   }
   ```
   `src/index.css:1534`
   ```css
   @keyframes page-in {
     from { opacity: 0; transform: translateY(8px); }
     to { opacity: 1; transform: translateY(0); }
   }
   ```
   The curve is also hand-typed here instead of using the existing
   `--ease-house` token (`src/index.css:24`).

2. **Exit does not exist.** The panel is a conditional render, so every close
   path unmounts it instantly — entry bridges, exit teleports. The four close
   paths today, all in `src/components/Preferences.tsx`:
   - Toggle button click: `setOpen((value) => !value)` (`:277`)
   - Outside pointerdown: `setOpen(false)` (`:224`)
   - Escape: `setOpen(false)` + refocus toggle (`:229-231`)
   - × button: `setOpen(false)` + refocus toggle (`:292-293`)
   ```tsx
   {open && (
     <div className="pref-panel" role="dialog" aria-label={t("pref.title")}>
   ```

Why it matters: this panel is opened occasionally (settings-tier frequency),
which is exactly where a spatial story earns its keep — the panel should visibly
grow out of the sliders button and shrink back into it. Today the entry tells
no origin story and the exit is a hard cut.

## Target

Entry and exit are the same motion in reverse, anchored at the panel's
top-right corner (which is where it attaches to the trigger in **both** the
desktop absolute and mobile fixed layouts):

- **Entry**: `opacity: 0; transform: scale(0.97)` → settled, `180ms
  var(--ease-house)`, `transform-origin: top right`. Driven by a CSS
  **transition** + `@starting-style`, not keyframes, so it is interruptible:
  toggling closed mid-entry retargets from the current interpolated value
  instead of restarting from zero (audit §4).
- **Exit**: → `opacity: 0; transform: scale(0.98)`, `140ms var(--ease-out)`,
  same `top right` origin, `pointer-events: none` from the first exit frame so
  the exiting panel never blocks the next click. Reopening mid-exit retargets
  back to settled over the entry timing.
- The panel stays mounted for the 140ms exit, then unmounts. While closing it
  is `inert` and `aria-hidden` so keyboard focus and assistive tech never enter
  a leaving panel. `aria-expanded` on the toggle keeps reflecting intent
  (`open`), flipping to `false` the moment a close starts.
- Durations sit inside the small-popover budget (125–200ms, audit §2). Animating
  `transform`/`opacity` only (audit §5).

```css
/* src/index.css — target for the .pref-panel block */
.pref-panel {
  position: absolute; right: 0; top: calc(100% + 0.55rem); z-index: 120;
  width: min(18.5rem, calc(100vw - 2rem));
  padding: 0.9rem 1rem 1rem;
  background: var(--panel); color: var(--ink-soft);
  border: 1px solid var(--border); border-radius: 12px;
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.45);
  transform-origin: top right;
  transition:
    opacity 180ms var(--ease-house),
    transform 180ms var(--ease-house);
}
@starting-style {
  .pref-panel { opacity: 0; transform: scale(0.97); }
}
.pref-panel.is-closing {
  opacity: 0;
  transform: scale(0.98);
  pointer-events: none;
  transition:
    opacity 140ms var(--ease-out),
    transform 140ms var(--ease-out);
}
```

## Repo conventions to follow

- Motion tokens live at the top of `src/index.css` and are the only curves to
  use — do not edit them, do not add new ones:
  - `--ease-house: cubic-bezier(0.23, 1, 0.32, 1);` (`src/index.css:24`) — the
    house curve; entry uses it, replacing the hand-typed copy at `:3700`.
  - `--ease-out: cubic-bezier(0.22, 0.8, 0.3, 1);` (`src/index.css:25`) — exit.
  - Exemplar of tokenised motion: `.sys-page { animation: page-in 320ms
    var(--ease-house) backwards; }` (`src/index.css:3312`).
- Reduced motion is a **settled site-wide decision**: both the OS media query
  (`src/index.css:1638`) and the manual Motion preference
  (`src/index.css:3810`, `[data-motion-pref="reduced"]`) collapse every
  transition/animation duration to `0.01ms !important`. Do **not** add a
  panel-specific reduced-motion exception. The only requirement this plan adds:
  unmount must key off `transitionend` (with a timer fallback), never a fixed
  140ms sleep — under the collapse the transition ends in ~0ms and the panel
  must unmount then, not linger invisibly mounted.
- React is `19.2.8` (installed). The boolean `inert` prop is supported —
  `inert={!open}` on the panel div.
- The mobile `@media (max-width: 600px)` `.pref-panel` block
  (`src/index.css:3760`, fixed `right: 1rem; top: 4.5rem`) needs **no change**:
  `transform-origin: top right` inherits, and top-right is the correct anchor
  there too. Confirm, don't edit.

## Steps

1. **`src/index.css` — `.pref-panel` rule (`:3693-3701`)**: delete the
   `animation: page-in 180ms cubic-bezier(0.23, 1, 0.32, 1);` line. Add
   `transform-origin: top right;` and the `transition` declaration from the
   Target block. Immediately after the rule add the `@starting-style` block and
   the `.pref-panel.is-closing` rule exactly as in Target. Do not touch the
   `@keyframes page-in` definition or its other call sites
   (`:1533`, `:2995`, `:3027`, `:3115`, `:3135`, `:3312`).
2. **`src/components/Preferences.tsx` — state (`:159`)**: next to
   `const [open, setOpen] = useState(false);` add
   `const [mounted, setMounted] = useState(false);` and
   `const closeTimerRef = useRef<number | null>(null);`
   (`useRef` is already imported at `:1`).
3. **Add the open/close helpers** after the state declarations (~`:171`),
   verbatim:
   ```tsx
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
   ```
   Add an unmount cleanup effect:
   ```tsx
   useEffect(() => () => {
     if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
   }, []);
   ```
4. **Rewire the four close paths** (leave everything else in `Preferences.tsx`
   byte-identical):
   - Outside pointerdown (`:222-226`): `setOpen(false)` → `closePanel()`.
   - Escape (`:227-232`): `setOpen(false)` → `closePanel()`; keep the following
     `buttonRef.current?.focus();` unchanged (focus moves at close start while
     the exit plays behind it — intended).
   - Toggle button `onClick` (`:272-278`): replace the body with
     ```tsx
     if (!open) {
       const rect = event.currentTarget.getBoundingClientRect();
       emitBackdropRipple(rect.left + rect.width / 2, rect.top + rect.height / 2, 160, 4);
       openPanel();
     } else {
       closePanel();
     }
     ```
     (the ripple call is the existing code — keep it, only on open).
   - × button (`:291-294`): `setOpen(false)` → `closePanel()`, keep
     `buttonRef.current?.focus();`.
   - The `[open]` effect at `:209` stays as-is: `if (!open) return;` means
     listeners detach the moment closing starts and the stored-value re-read
     re-runs on the next open, including a reopen mid-exit.
5. **Render gate (`:283-284`)**: change `{open && (` to `{mounted && (`, the
   class to `` `pref-panel${open ? "" : " is-closing"}` ``, and add
   `inert={!open}`, `aria-hidden={!open}`, and
   `onTransitionEnd={onPanelTransitionEnd}` to the panel div, where:
   ```tsx
   const onPanelTransitionEnd = (event: React.TransitionEvent<HTMLDivElement>) => {
     if (!open && event.propertyName === "opacity") setMounted(false);
   };
   ```
   `aria-expanded={open}` on the toggle (`:267`) is unchanged.
6. **Build and feel-check** (Verification below). Do not commit unless the user
   asks — this repo's flow is local changes reviewed first. Leave untracked
   `job-agent/` and `.revyl/` untouched.

## Boundaries

- Do NOT touch: the `@keyframes page-in` definition or any other `page-in`
  call site; the motion tokens (`--ease-house`, `--ease-out`, `--dur-*`);
  `.pref-seg*` / `.pref-switch*` rules; the mobile `.pref-panel` media query;
  `PlasmaBackdrop.tsx` ripple emission; any locale keys or panel content/order
  (the current row order — sounds directly above High contrast — stays).
- Do NOT add dependencies, a motion library, or a generic popover abstraction.
  This is one component's open/close state machine.
- Do NOT change close *semantics*: same four paths, same focus-return on
  Escape/×, same backdrop ripple on open, `aria-expanded` still tracks intent.
- If the code you find doesn't match the excerpts above (drift since commit
  `3f6a40d`), STOP and report the drift instead of improvising around it.

## Verification

- **Mechanical**: `npm run build` (runs `tsc -b && vite build`) — expect
  `error TS` count 0 and `✓ built`. `git diff --check` — expect no output.
- **Feel check**: run `npm run dev`, open the site, and confirm:
  - Open: the panel scales up from its **top-right corner** (the corner nearest
    the sliders button), not from its centre; no `translateY` rise. → DevTools
    Animations panel at 10% playback: `scale(0.97) → 1`, `180ms`, house curve.
  - Close via ×, Esc, outside click, and the toggle: panel shrinks back into
    the same top-right corner over ~140ms, then is **absent from the DOM**
    (check Elements panel — `.pref-panel` gone, not just invisible); clicking
    where it was during the exit works immediately (`pointer-events: none`).
  - Spam the toggle (open → close → open within ~200ms cycles): motion
    retargets smoothly, never restarts from `scale(0.97)`/visible pop, and the
    panel ends in the correct state for the last toggle.
  - Keyboard: Tab into the panel, press Esc — focus lands on the sliders
    button, `aria-expanded` is `false` immediately. During the 140ms exit,
    Tab cannot reach any panel control (`inert`).
  - Reduced motion: DevTools Rendering → emulate `prefers-reduced-motion`
    (and separately set Preferences → Motion → Reduced): open/close are
    effectively instant **and** the panel still unmounts right away — no
    invisible mounted panel intercepting clicks or focus.
  - Mobile: 390px viewport — panel enters from its top-right corner under the
    header identically; at Text size 125% it still sits fully on-screen.
- **Done when**: entry anchors top-right at 180ms house curve; every close path
  plays the 140ms reverse into the same corner and unmounts; spamming the
  toggle never pops or sticks; reduced-motion collapses both directions and
  still unmounts; `npm run build` passes; diff touches only
  `Preferences.tsx` state/handlers and the `.pref-panel` CSS block.
