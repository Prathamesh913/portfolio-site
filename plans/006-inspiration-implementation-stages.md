# Plan 006 — Inspiration Implementation Stages

Source audit: `PORTFOLIO_INSPIRATION_AUDIT.md` (248 sites). This plan stages the
incorporable items (§2 of audit) and gates the direction-changing ones (§3).
No code changes are made by this plan; it is a roadmap an executor applies one stage
at a time.

Legend: effort S/M/L; risk low/mid/high; deps listed.

## Execution order (gating)

0. Browser pass of the 29 gated sites (audit §5) **before Stage 3+**.
1. Stage 1 (no deps, all small, low risk)
2. Stage 2 (data + content surfaces)
3. Stage 3 (archive/structure milestones depend on Milestone 3)
4. Stage 4 (direction decisions require user sign-off)

A stage may not start until the previous is verified (`npm run build`, visual check,
reduced-motion check).

---

## Stage 1 — Micro-additions inside current homepage (effort S, risk low)

### 1.1 Status pill expansion
- Files: `src/data/profile.ts`, `src/components/SiteHeader.tsx`, CSS status-pill rules.
- Work: expose `availableForWork`, `location`, `localTimezone` from profile; render a single acid-lime signal pill in masthead (already reserved color per D009). Used by `dannpetty`-style "Available".
- Accept: pill renders on desktop+mobile, lime used only for pill/dot/focus (D009 audit).

### 1.2 "Surprise me" affordance
- Files: `src/App.tsx`, `src/data/exploreItems.ts`.
- Work: add a small ghost link in masthead routing to a random EXPLORE specimen (`Math.random` over specimen list). Instant delight, no state.
- Accept: deterministic URL (hash `#specimen-<id>`) so it's shareable; reduced-motion safe.

### 1.3 "Last played / currently listening" pill in NOW
- Files: `src/lib/spotifyPlayer.ts`, `src/components/CurrentlySection.tsx`.
- Work: surface already-fetched Spotify track as a pill with track name + artist, link to track. Fallback: hidden when no track.
- Accept: no layout shift when hidden; offline fallback.

### 1.4 Empty/missing media state
- Files: `src/components/MediaSurface.tsx`, CSS.
- Work: design a deliberate "no media / placeholder" surface (mono label `NO MEDIA`, paper grain) instead of empty box, per audit `eduardbodak.com`.
- Accept: all placeholder canvases use it; aspect ratio preserved (D007).

### 1.5 First-person micro-copy polish (voice)
- Files: `src/data/profile.ts`, DECISIONS cross-ref.
- Work: strengthen masthead first-person line (already refined pass); add "practice notes" 2-3 lines. No styling change.

---

## Stage 2 — Living snapshot + content surfaces (effort M, risk low-mid)

### 2.1 GitHub contribution graph
- Files: new `src/components/GithubGraph.tsx`, `src/lib/github.ts` (exists), `src/data/github.ts`.
- Work: small 52-week heatmap in NOW, linking to profile. Respect reduced-motion (static render, no animation).
- Accept: build ok; no network failure breaks page (skeleton).

### 2.2 "Last visitor from…" line
- Files: `src/App.tsx` (NOW), small edge function in `api/` (exists dir).
- Work: edge function returns `{city, country}` from CF/Vercel headers; NOW shows "last visitor from {city}". Cache 5 min.
- Accept: degrades to "somewhere in the world" offline.

### 2.3 Colophon / decisions page
- Files: new route (hash route `#/colophon`), reuse `src/components/CaseStudyPage.tsx` shell or new.
- Work: expose DECISIONS.md (D001–D010) + stack + type + color tokens as a public `/colophon` route. Feeds "evolving practice" vision and agent-readiness.
- Accept: accessible via footer + ⌘K.

### 2.4 Notes / Lab sub-space shell (data-only)
- Files: `src/data/` add `notes.ts` (typed), `src/components` optional list.
- Work: typed module of short notes (title, date, body md-string), rendered as a simple list section below EXPLORE. Foundation for `nan.fyi`-style interactive essays later.
- Accept: empty state graceful; no new route required now.

### 2.5 Visitor count
- Files: edge function (2.2) + NOW.
- Work: lightweight counter persisted in KV/local file; display "X visitors this month". Honest, real count (no faking).

---

## Stage 3 — Archive & case-study depth (depends on Milestone 3) (effort L, risk mid)

### 3.1 ⌘K command palette
- Files: new `src/components/CommandPalette.tsx`, `src/lib/useKeyboardShortcuts.ts` (exists).
- Work: keyboard-open (⌘K/Ctrl+K), searchable index over sections + specimens + projects + notes. Focus trap, ESC close, arrow nav.
- Accept: a11y audit (role=dialog, aria), reduced-motion fade only.

### 3.2 "Book / chapter" project story format
- Files: `src/data/types.ts`, `src/components/CaseStudyPage.tsx`.
- Work: add `chapter`, `plate`, `colophon` discriminated blocks (D004 preserved) enabling `danielwhite.uk`-style long-form narrative without rigid templates.
- Accept: existing blocks unaffected; tsc clean.

### 3.3 Motion studies index (EXPLORE)
- Files: `src/data/exploreItems.ts`, EXPLORE render.
- Work: tag EXPLORE entries with `study` (motion/shader/dither/terminal), render as specimen cabinet rows with specimen IDs (already exists) plus a filter chip row. Uses `sushan.xyz`/`kumailnanji` pattern.
- Accept: filter is URL-hash driven; empty state.

### 3.4 Shader/WebGL specimen (optional, decide)
- Files: new component using our WebGL skill (fire/water/caustics).
- Work: one shader live in the EXPLORE cabinet, same perspective/geometry. Decision gate: user must approve adding WebGL dependency weight.

### 3.5 Letter-spacing identity variant (optional, CSS only)
- Files: CSS display rule.
- Work: test hero name with subtle letter-spacing reveal on first load only. Gate on feel-check; default off.

---

## Stage 4 — Direction decisions (require user sign-off) (effort L, risk high)

### 4.1 Agent-ready page (`#/for-agents`)
- Content decision: publish a machine-readable practice overview (like `radilson.com`). Decide scope before code.

### 4.2 Narrative skin (book / OS / terminal / garden)
- Decision: choose ONE alternate skin and whether it replaces or co-exists. Highest creative risk; do an R&D prototype in a worktree first.

### 4.3 Voice-clone portfolio (`heyhaigh.ai`-style)
- Decision: requires LLM/voice infra + hosting budget. Recommend prototype behind a flag.

### 4.4 Studio/services positioning (`kree8`/`lowercase`)
- Decision: only if monetizing. Out of current scope (D001).

### 4.5 Anonymity/pseudonym experiment
- Decision: explicitly not planned (D001). Listed for completeness.

---

## Stage 5 — Quality gates (run after each stage)

- `npm run build` (tsc -b + vite build) must pass.
- Reduced-motion: verify with `prefers-reduced-motion: reduce`.
- Both themes (light/dark) render all new surfaces.
- No new acid-lime usage outside signal set (D009 self-audit).
- No new media frames (D007).
- Lighthouse a11y check on changed surfaces.

## Notes
- Preserve existing decisions D001–D010; any stage that conflicts must update DECISIONS.md with rationale before merging.
- Keep changes vertical-slice (data → component → CSS → test) per stage; do not mix stages in one PR.
