# Confluence — real-world UI use cases

**Goal:** show the Confluence component inside realistic product interfaces (not gallery cards) so people who find the component online immediately understand where this kind of visualization fits.

**Target surface:** a shareable "In context" demo area attached to the Confluence component page (for example a tabbed section below the playground on `/experiments/confluence`, or a sibling `/experiments/confluence/examples` page). It is a showcase of use cases, not a redesign of the portfolio home.

**Recommended set:** three scenes for one coherent fictional product, each using a different Confluence variant on a different kind of surface:

1. **Landing page hero** → `weave`
2. **Agent / workflow run panel** → `halo`
3. **Integrations section** → `wreath`

The same fictional product (`Tendril`, a multi-source synthesis workspace) runs across all three scenes so visitors see the component at different stages of one real product: marketing → in-app workflow → ecosystem/settings.

## Options

| # | Use case | Real-world fit | Variant | Surface in the scene | Effort | Why / tradeoff |
|---|----------|----------------|---------|----------------------|--------|----------------|
| **1** | **Landing page hero** | AI research / synthesis / RAG / ETL products explaining "many sources → one answer" | `weave` | Top nav, headline + subcopy + CTA on the left, Confluence in a framed hero panel on the right, four source labels beneath | Medium | Weave's four bundles braiding into one rope is the clearest "inputs become one outcome" story; strongest marketing fit |
| **2** | **Workflow / agent run panel** | In-app run monitor for multi-source jobs (agent orchestration, ETL, research ops) | `halo` | App shell with sidebar run list, run header, status pill, source checklist on the left, Halo inside a "Convergence" status card with phase + counts on the right | Medium | Halo's radial hub makes sense as a gathering/processing indicator; shows the component working inside dense app chrome |
| **3** | **Integrations / ecosystem section** | Landing "works with your stack" section or app settings "connected sources" screen | `wreath` | Integration cards for four tools arranged around a central Wreath panel, or beside copy with four source chips | Medium | Wreath reads as a closed ring of tools connected to one hub; perfect ecosystem metaphor |
| 4 | **Onboarding / import step** | Setup flow while sources are being connected and indexed | `vortex` | Modal or onboarding page: step 2 of 3, checklist/progress on the left, Vortex in a "Listening for sources…" card on the right, primary Continue button | Medium | Shows the component as a syncing / indexing state; slightly less immediate to understand than the landing hero |
| 5 | **Operations / health tile** | Observability or platform dashboard ("four layers, one system") | `mandala` | Compact dashboard widgets with a Mandala card, status metrics, tiny trend rows | Small | Good for showing a denser dashboard context; Mandala is decorative and needs larger sizes to read, so it fits a "platform layers" card more than a typical metric tile |
| 6 | **Boot / first-run splash** | Desktop/web app boot or workspace initial load | `halo` (one-shot) | Full-viewport boot screen with logo, progress copy, convergence mark | Medium | Visually memorable and naturally maps to "gathering sources"; requires a non-looping mode and extra first-paint budget |

**Recommended build order if doing all:** 1 → 2 → 3. They cover marketing, product, and ecosystem contexts and use the three clearest variants.
**If doing only one:** start with #1 (landing hero) — it gives the fastest "ah, it's for synthesis/pipeline products" read.

## Scene specs (recommended set)

All scenes use the real `Confluence` component with `active` driven by visibility, `interactive={false}`, `showPlate={false}`, and scene-specific `sources`. The surrounding product UI is real DOM/CSS (not images), with realistic copy and controls styled as part of the product. Only real showcase controls (scene switcher/tabs) are focusable; mock product actions are non-interactive `span`/`div` styled buttons or marked `aria-hidden` so there are no dead buttons or focus traps.

### Shared fictional product

**Tendril** — "Every source, one answer." Sources: `Interviews`, `Docs`, `Tickets`, `CRM`. Use the existing 4 default source colors or token-derived hexes. Scene chrome opts into its own dark surface via a scoped class (`.uc-surface`) rather than inheriting the portfolio theme, so the neon linework reads correctly on both light and dark site themes.

### Scene 1 — `weave` landing hero

- **Chrome:** slim top nav (Tendril mark, Product, Docs, Pricing, sign-in, primary "Start free" button), hero split grid, one thin logo/source strip or trust line below.
- **Copy:**
  - Eyebrow: `Research workspace`
  - H1: `Every source, one answer.`
  - Sub: `Tendril reads your interviews, docs, tickets, and CRM, then braids them into one brief your team can act on.`
  - CTAs: `Start free` (primary), `See a live brief` (ghost)
  - Source labels under the artwork: `Interviews`, `Docs`, `Tickets`, `CRM` with their color dots.
- **Confluence usage:** `variant="weave"`, `speed={0.9}`, `interactive={false}`, `showPlate={false}`, `aria-hidden` on the decorative wrapper; hero panel height ~420–480px desktop.
- **Confluence placement:** right column inside a subtle bordered panel matching the mock product palette (`--uc-panel`, `--uc-border`), so the four colored strands feel like part of the hero product visual rather than a floating demo.
- **Responsive:** under 820px, hero stacks copy first, artwork panel below at ~320px height.

### Scene 2 — `halo` workflow run panel

- **Chrome:** app shell (mock, non-interactive):
  - Slim left sidebar: Tendril logo; `Runs` list with 3 entries (`#184 Q3 onboarding synthesis` active, `#183 Pricing teardown`, `#182 Churn themes`), workspace/settings footer.
  - Top bar: run title `#184 Q3 onboarding synthesis`, status pill `Synthesizing`, small actions (`Share`, `…`).
  - Content grid left: **Sources** checklist card listing Interviews, Docs, Tickets, CRM with per-source progress/status rows (reading / queued / done) and snippets. Maybe a small "12 sources" count.
  - Content grid right: **Convergence** status card containing `<Confluence variant="halo" />` at ~340–400px square, an overlaid or caption phase row ("Drawing in · Held · Releasing"), and a small count `12 sources → 1 brief`.
  - Bottom/under card: small "Draft brief" preview panel with 2–3 skeleton/placeholder lines or brief summary preview so the destination of the convergence is visible.
- **Confluence usage:** `variant="halo"`, `speed={0.85}`, `interactive={false}`, `showPlate={false}`; host renders its own phase/status labels (or reuse the component's internal phase via a host callback if `onPhaseChange` isn't exposed — static app copy is simpler: `Synthesizing`, `12 sources`, etc.).
- **Responsive:** sidebar collapses to a top run chip row; two-column content becomes a single stack (run header → Convergence card → Sources list → Draft preview).

### Scene 3 — `wreath` integrations section

- **Chrome:** marketing section or app "Connected sources" screen inside the same Tendril world.
  - Option A (landing): eyebrow `Integrations`, H2 `Four sources in. One workspace out.`, short copy on the left; on the right a 2×2 grid of integration cards (`Notion`, `Slack`, `Linear`, `Gong`-style fictional or real tool names — prefer fictional/neutral tools like `Docs`, `Slack`, `Tickets`, `CRM` to avoid trademark clutter) arranged around or beside a central Wreath canvas. Each card has tool icon/initial, name, one-line role like `Team notes`, `Conversations`, `Issues`, `Customer calls`, status `Connected`.
  - Option B (in-app): settings page `Connected sources` with four source rows and a large Wreath panel labelled `4 of 4 connected`, link/button `Manage sources`.
- **Confluence usage:** `variant="wreath"`, `speed={0.85}`, `interactive={false}`, `showPlate={false}`; source labels/colors tie to the four integration cards.
- **Visual:** Wreath's closed ring around the woven knot mirrors the four-card layout; the four source colors map to the cards' status dots.
- **Responsive:** cards become 2×2 under/above the mark; desktop keeps copy and emblem balanced (not cramped).

### Optional alternates (only if adding more later)

- **Onboarding import step (`vortex`):** centered modal/sheet `Connect your sources · Step 2 of 3`; left checklist (`Interviews`, `Docs`, `Tickets`, `CRM` with radio/checkbox rows and progress), right Vortex card with caption `Listening for sources…`; primary `Continue` button. Good fit for onboarding/import flows.
- **Ops tile (`mandala`):** dashboard card grid; one wide tile `Pipeline layers` with Mandala at ~220px and `4/4 layers healthy · 12 sources synced`; other tiles are small metrics. Good for observability/platform dashboards.

## Implementation plan

### Placement and navigation

- Add a `UseCasesShowcase` component with a small scene switcher above it: `Landing`, `Workflow`, `Integrations` (tabs or pill buttons using the portfolio's existing control styles where they fit, or scoped showcase styles). Only the selected scene is mounted at a time so only one Confluence loop runs.
- Place it on the shareable Confluence page below the playground (or as a sibling route if the page gets too long): heading `Where it fits`, one-line intro, switcher, then the selected scene at full size. Keep the existing wheel + Code / single-file source untouched.
- Persist selected scene in the URL hash/query if useful (`?scene=workflow`) so links can point to a specific example.
- Switcher buttons are real `<button>` elements with `aria-pressed`/tab semantics; each scene is wrapped in a `<section aria-label="...">` with an `<h3>` visually-hidden title (`Landing page hero`, etc.). Mock product buttons are non-interactive; mark mock-only chrome `aria-hidden="true"` where it doesn't add meaning.

### Files (if implemented in the portfolio repo)

- `src/experiments/confluence/use-cases/UseCasesShowcase.tsx` — heading, scene switcher, mounts the active scene.
- `src/experiments/confluence/use-cases/WeaveLandingScene.tsx` — Scene 1.
- `src/experiments/confluence/use-cases/HaloRunScene.tsx` — Scene 2.
- `src/experiments/confluence/use-cases/WreathIntegrationsScene.tsx` — Scene 3.
- `src/experiments/confluence/use-cases/use-cases.css` — all mock product chrome and `.uc-*` layout tokens; scoped `.uc-surface` defines dark product tokens independent of site theme.
- `src/experiments/confluence/use-cases/useSceneActive.ts` — small `IntersectionObserver` hook returning `active` for the visible scene (or reuse an existing in-view hook); each scene passes `active={inView}` to Confluence.
- `src/components/ExperimentsPage.tsx` (or the Confluence detail component) — mount `UseCasesShowcase` under the playground; lazy-load if the bundle grows.
- If the showcase is built outside the portfolio instead, keep the same file split under the component showcase and import `Confluence` from the local component folder.

### Component usage rules for every scene

```tsx
<Confluence
  variant="weave" // halo / wreath per scene
  active={inView}
  interactive={false}
  showPlate={false}
  speed={0.9}
  sources={[
    { name: "Interviews", color: "#ec5b2b" },
    { name: "Docs", color: "#6ba1e6" },
    { name: "Tickets", color: "#e6b450" },
    { name: "CRM", color: "#93c08c" },
  ]}
  className="uc-confluence"
/>
```

- Wrap the canvas in a fixed-size slot using a CSS class (`.uc-confluence`) that overrides the component's demo `min-height: 72vh` and `max-height: 520px`:
  - `.uc-confluence { height: 100%; min-height: 0; background: transparent; }`
  - `.uc-confluence .confluence__canvas { padding: 0; }`
  - `.uc-confluence .confluence__svg { height: 100%; width: 100%; max-height: none; }`
- Keep the colored sources the same across all scenes so the color language carries through the story.
- Set the Confluence wrapper to `aria-hidden="true"` inside scenes where surrounding copy and product chrome already explain the concept; if the scene has no equivalent text, keep the component's `role="img"` label instead.

### Motion / performance

- Only the selected scene is mounted, so at most one rAF loop runs; also pass `active={inView}` from an IntersectionObserver so scrolling past the showcase pauses it.
- Respect reduced motion: the component already switches to its static held frame for OS preference. If the site has its own motion toggle, either pause via `active={inView && !siteReduce}` or add the optional `reducedMotion?: boolean` prop to `ConfluenceProps` and pass the site preference (keep the copied `Confluence.tsx` self-contained).
- No CSS entrance animations that fight the Confluence loop; scene switch is instant.
- Mock product chrome should use plain DOM/CSS only — no extra animation libraries or heavy assets (icons can be inline SVG/initials).

### Verification

1. `npm run build` passes (typecheck + Vite build + prerender if in portfolio).
2. Toggle each scene at 1440, 1024, 768, and 390 wide: no horizontal overflow, no clipped text, mock chrome stacks sensibly, Confluence canvas stays centered and sized appropriately.
3. Check both dark and light site themes; `.uc-surface` keeps scene contrast correct independent of theme.
4. Toggle OS reduced motion and site motion preference: scene shows static held frame or stops, no loop.
5. Scroll past the showcase: confirm no rAF work continues (or temporarily log active state); only one scene is mounted at a time.
6. Confirm the real component page's wheel + single-file Code view still work and remain unchanged.
7. Copy pass: all sample product text reads like a real product (no lorem ipsum, no dead-end “Learn more” controls that look interactive).
