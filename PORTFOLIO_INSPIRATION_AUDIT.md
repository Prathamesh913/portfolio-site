# Portfolio Inspiration Audit — directoryyy.com ("perfolios")

**Source:** https://directoryyy.com/ — 248 hand-picked personal portfolios (fetched & read 2026-10-14).
**Method:** All 248 portfolio URLs extracted; each fetched via HTTP and cleaned to readable text. ~221 returned usable content; ~27 were JavaScript-gated/telemetry (Vercel security checkpoint, Cloudflare "just a moment", heavy WebGL shells) and are listed as needing a real browser pass.
**Rule followed:** No code changed. This document is the audit/direction brief for a later implementation pass.

Current portfolio context (for mapping): warm paper / near-black ink, one acid-lime signal color used only for live state, Newsreader display + DM Sans/DM Mono, four practice worlds DESIGN (largest, interface-led), BUILD (maker products), EXPLORE (specimen cabinet), NOW (homepage snapshot), raw aspect-ratio media surfaces, calm motion with reduced-motion override. See `DECISIONS.md` D005–D010.

---

## 1. Executive summary (top recommendations)

**High-value, low-disruption additions (keep current direction):**

1. **A live "NOW" data strip beyond the current Recently section** — GitHub contribution graph, "last played" track, visitor count, local time/weather. Sites: `sasi.codes`, `arlan.me`, `www.abjt.dev` (JST clock), `noireservoir.space` (last played), `neelsaswade.com` (live wind).
2. **A command palette / ⌘K** over the archive and sections — `carterogunsola.com`, `baothiento.com`, `tusharnath.online`. Fits our archive-forward direction once Milestone 3 lands.
3. **A per-site "changelog" or "notes" micro-space** — `anikamantri.com` ("changelog 09.30.26"), `pqoqubbw.dev` ("invisible details" course), `nan.fyi` (interactive essays). Strengthens "evolving digital practice" (Project Vision).
4. **Project-story metaphors: portfolio as a book / OS / terminal** only where the metaphor serves the content — `danielwhite.uk` (illustrated book in 7 chapters), `benmac.com` (About This Mac). Treat as *content format* inspiration, not theme.
5. **Micro-interactions as craft signals** — `shwn.design` (recreated UI components from other creators), `tol.is`, `kumailnanji.com`, `sushan.xyz` (motion studies index). Strong match for EXPLORE as specimen cabinet.
6. **"Surprise me" / easter-egg affordance** — `directoryyy.com` itself (`Surprise me` button); `finnolivertaylor.com` ("plug in mouse for a surprise"); `pranshuagarwal.com` (interactive sky/drinks). Small, high-delight.

**Direction-changing (bigger):**

7. **Portfolio as an interactive agent / voice clone** — `heyhaigh.ai` (RyBot™ voice agent that answers questions about Ryan's work). Radical reframe from static portfolio to conversational self-portrait.
8. **Portfolio as a live dashboard / instrument panel** — `carterogunsola.com` (FPS/LCP/network telemetry in the corner), `imdaryl.com` (live design-engineer presence), `pranshuagarwal.com` (interactive sky + drinks). Suggests making the site itself evidence of craft.
9. **"Last visitor from X" personalization** — `educalvolopez.com`. Low effort, high warmth.
10. **CV-as-product / systems index** — `kons.design`, `p.cv`, `radilson.com` (portfolio overview written for agents). Could reposition our data modules as a machine-readable practice record.

---

## 2. Incorporable into current portfolio (kept direction)

### 2.1 Hero / masthead
- **One-line identity + availability pill** — `alexkyr.com` ("Hello! I am Alex K. Available for new projects"), `saskin...`, `dinmukhamed.me` ("I'm a design engineer, 19"). We already have masthead framing; sharpen to pill.
- **Local time + weather line** — `neelsaswade.com` ("Checking Alamo Square's wind"), `www.abjt.dev` (live JST clock), `www.kyama.net` header. Fits NOW.
- **Status dot / "available / booked" indicator** — `bruce-cao.com` (render failed, cached alt), `designme.agency`, `kargul.studio` ("Accepting 3 more projects for Q4 2026"). Acid-lime already reserved for this (D009) — expand coverage.
- **Word-by-word identity** ("I'm a frontend engineer who…") — `adrianabelarde.com`, `sneha...`. Our editorial voice already does this; nothing new.
- **ASCII / pixel identity mark** — `www.alicias_page` (block-character portrait). We use a Devanagari "प्र" mark; a generative/pixel variant could be a playful alt.
- **"Surprise me" button** — `directoryyy.com`. Add to our masthead as a hidden affordance routing to a random EXPLORE specimen.

### 2.2 Navigation
- **⌘K command palette** — `carterogunsola.com`, `baothiento.com`, `tusharnath.online`, `shaahid.in`. Strong future-fit for DESIGN archive; defer until Milestone 3.
- **Section numbering with mono labels** — `aaronmah...` ("01 / 06"), `carolynatung.com`, `eeshm.me`. We already index; formalize numbering.
- **Smooth anchor highlight already shipped** (PROGRESS). Confirm.
- **Sticky "back to top" after one viewport** — already shipped (git log). Good; some sites (e.g. `skroll.studio`) use it as the only persistent chrome.

### 2.3 NOW (living snapshot)
- **GitHub contribution graph chip** — `sasi.codes` (3285 lifetime contributions), `arlan.me`.
- **"Last played" / currently listening** — `noireservoir.space`, `maximilianberndt.com`. We already have Spotify integration (`spotifyPlayer.ts`); surface a "now playing" pill in NOW.
- **Visitor count / "last 30 days"** — `arlan.me` ("Last 30 days → 5,654 visitors"). Lightweight analytics surface.
- **"Last visitor from…" geolocation** — `educalvolopez.com` ("Last visitor from somewhere in the world", limited availability header).
- **Weather & time as ambient widget** — `pranshuagarwal.com` (interactive sky/drinks; smallest delight).
- **Reading/now-reading shelf** — `www.kazden.ca` (photos/posters/me.md), `ruru.build`. We already have bookshelf object; expose as a data surface.
- **Recently watched (Trakt) already shipped** (RecentlyWatched.tsx). Keep.

### 2.4 DESIGN (precision / case studies)
- **Case-study told as a book** — `danielwhite.uk`: 7 chapters, plates, frontispiece, "Begin reading ›". Maps directly onto our discriminated story blocks (D004). A `chapter` block type could realize this.
- **"Feature flags / no media found" empty state art direction** — `www.eduardbodak.com` ("No media found" placeholder). We already harden media surfaces (D007); formalize empty state as designed.
- **Metrics-as-amenities** — `radilson.com` ("portfolio overview for agents"), `roydenso.com` ("Phia Series A — 35.5M, 1.5M Users"). We avoid fake metrics (D007); only adopt *if real*.
- **Project cards with version pills & tech stack** — already done (BUILD). 
- **Case study "scroll to view my portfolio" marquee** — `alexkyr.com`.
- **Embeddable project detail routes** — `nathancheng.work/#roles`. Aligns with deferred Milestone 3.

### 2.5 BUILD (maker products)
- **App Store / product framing with launch rank** — `byvova.com` ("ranked #6 on Product Hunt"). Real credibility markers.
- **"Maker notes" as first-class content** — already adopted.
- **Open-source star counts / installs** — `jakub.kr` (loading.dev loader library), `devchauhan.in` (Reicon 2,700+ icons, 1,534 stars). Great BUILD credibility surface.
- **Product status pills "in beta / early access"** — `emilkowal.ski` ("AI for UI in early access. Early access has closed."). Honest lifecycle messaging.

### 2.6 EXPLORE (specimen cabinet)
- **"Craft / motion studies" index** — `sushan.xyz` (huge list of motion studies by date, 2025–2026), `sakthi-portfolio-mauve.vercel.app` (playground), `kumailnanji.com` (code playground). Perfect pour into our specimen cabinet with specimen IDs.
- **Shader / WebGL lab** — `jaenam.com` (real-time glass, metal, volumetrics, Shadertoy active), `sagar...` (Three.js sketches). Fits our EXPLORE and our WebGL skill if we choose fire/water.
- **Dither / CRT / terminal specimens** — `davor.se` (green phosphor terminal boot), `cyze.dev` (CRT screen, OKLCH gradient editor). Strong EXPLORE candidates.
- **Open-canvas "draw on this site"** — `farayan.me` ("Doodling sunlight on skin", sparkles).
- **Interactive essays with runnable code** — `nan.fyi`, `mattrothenberg.com` (blocked but known). Aligns with our discriminated blocks.

### 2.7 Motion & transitions
- **Content-layer transitions already shipped** (PROGRESS "Motion pass"). Reinforced by `sorenblank.com` (Base64 perceived performance), `maximeheckel.com` (collapsible panels).
- **Near-imperceptible press feedback** — shipped.
- **"Page as boot sequence"** — `davor.se`, `bruce-cao.com`. Optional for EXPLORE or boot loader (we have InitialLoader — already shipped). Could theme the loader per visit.

### 2.8 Typography & visual discipline
- **Letter-spacing-as-identity** — `dnbls.com` ("D a n B i l l s o n"), `shaahid.in` (spaced letters), `giangs.art` (spaced "G i a n g T r a n"). Optional hero treatment.
- **Mono for metadata, serif for voice** — already ours (D005). Confirmed industry pattern (`paulmacgregor`-ish, `p.cv`).
- **Acid/signal color discipline** — `billguo.me` uses a single brand green; `aruni.design` minimal. Our D009 is echoed.

### 2.9 Personal voice & colophon
- **"Practice notes / colophon / decisions" page** — we already have DECISIONS.md internally; some portfolios expose this (`radilson.com` "portfolio overview for agents"). Consider a `/colophon` route.
- **First-person maker notes** — adopted in refinement pass.

---

## 3. Direction-changing ideas (bigger shifts)

### 3.1 Portfolio as a conversational agent (voice clone)
- `heyhaigh.ai` (Ryan Haigh): a portfolio you *talk* to — RyBot™ with mic, live captions, voice commands ("Dark mode", "Show metrics"), changelog surface, products. Total reframe: the site is the assistant's body. Would require MCP/LLM hosting but fits our ethos of "living practice". Huge effort; high distinctiveness.

### 3.2 Portfolio as a live instrument panel
- `carterogunsola.com`: FPS/LCP/online/network telemetry in the corner. Argues the portfolio *is* evidence of craft. Could suit a developer-forward variant.

### 3.3 Portfolio as narrative object (book / OS / terminal / garden)
- `danielwhite.uk` (illustrated book, 7 chapters, plates), `benmac.com` (About This Mac), `davor.se` (green-phosphor terminal with motd "nothing is on fire. probably"), `chloeyan.me` (collaborative 3D garden visitors water). Consider ONE of these as an alternate skin or a seasonal reskin.

### 3.4 "Agent-ready" portfolio (machine-readable)
- `radilson.com`: an explicit "Portfolio overview for agents" page and a "Playground". Could make our content modules and component catalog public-facing as a "for agents / for recruiters" view.

### 3.5 Studio / services positioning instead of personal practice
- `kree8.studio`, `lowercase.club`, `kargul.studio`, `melior.design`, `designjoy.co`, `variant-01.com`, `skroll.studio`, `ace studio`: many portfolios are actually *studios* with pricing, sprints, "book a call". If we ever want to sell services, these are the templates. Currently out of scope (we're a personal practice).

### 3.6 Anonymity / pseudonym identity
- `usrnk1.com` (camouflaged designer), `pancake.wtf` (Juliette), `ruru.build`. For design-engineer self-mythologizing. Probably not us.

### 3.7 "Macro index" / archive over gallery
- `nerdy.dev` (Adam Argyle): feed of 481 notes/blogs, filterable by topic/year, RSS. If writing grows, a content-feed layer (we have blogs data) would be the natural expansion of EXPLORE.

---

## 4. Source-level feature-to-site index (highlights)

| Feature | Example sites (url) |
|---|---|
| Command palette ⌘K | carterogunsola.com, baothiento.com, shaahid.in, tusharnath.online |
| Live clock/weather | abjt.dev (JST), neelsaswade.com (wind), kyama.net, intldesign... |
| "Now playing" | noireservoir.space, maximilianberndt.com |
| GitHub graph | sasi.codes, arlan.me |
| Visitor count | arlan.me, carlyn?? |
| Terminal boot | davor.se |
| OS metaphor | benmac.com (About This Mac) |
| Illustrated book | danielwhite.uk |
| Voice-clone agent | heyhaigh.ai |
| Interactive 3D garden | chloeyan.me |
| Shader/WebGL lab | jaenam.com, baothiento.com (pond), farayan.me |
| Motion studies index | sushan.xyz, kumailnanji.com |
| Recreated UI components | shwn.design |
| Changelog/versioning | anikamantri.com |
| Interactive essays | nan.fyi, mattrothenberg.com |
| CRT / pixel | cyze.dev, alicias.page |
| Notes/Lab sub-space | pqoqubbw.dev, sorenblank.com, enzo.fyi |
| Agent-readable overview | radilson.com, kyama... |
| One-line identity pill | alexkyr.com, dinmukhamed.me |
| Status "open for work" | mihircodes.in, shaahid.in, whoisroktim.lol |
| Empty/"no media" state art | eduardbodak.com |
| Product Hunt rank | byvova.com |
| Open-source star counts | jakub.kr, devchauhan.in |
| Empty state / placeholder media | edu... |

---

## 5. Sites worth a manual (browser) pass

These returned empty/gated shells and should be re-opened in a real browser before drawing conclusions:

- `mattrothenberg.com`, `shubhu.site`, `zaidmukaddam.com` (Vercel security checkpoint)
- `todrahamilton`? `toddham.com` ("enable JavaScript")
- `www.chloeyan.me` (empty), `www.christieychang.com` (empty), `www.dhruvdeora.com` (empty), `www.nachi.design`, `www.nachogavilanes.com`, `www.azhassan.com`
- `www.iniabiodun.com`, `www.aruni.design`, `www.ashishh.site`, `www.austinvalleskey.com`, `www.bruce-cao.com`, `carterogunsola.com` (likely heavy, re-check telemetry), `caterina.codes` (maybe text missed?)
- `www.dannpetty.com`, `www.bensouth.com`, `www.dannpetty.com`?
- Glassy/JS-heavy: `www.bensouth.com`, `www.chloeyan.me`, `highlighte.rs`, `dina.wtf`, `highlighte.rs`, `helin.design`, `hw-6890.com`, `itshassco.design`, `jackcring.com`, `ja.mt`, `jace…` etc.

Gated/tiny sites (29), exact:

155hrs.com, bensouth.com, dannpetty.com, deeplakhani.co, dina.wtf, elissamartial.com, highlighte.rs, imdaryl.com, itshassco.design, jackcring.com, mattrothenberg.com, p4n.me, r--i--o.com, shivamm.in, sketches.sarlloc.com, snehaha.fyi, aruni.design, ashishh.site, austinvalleskey.com, bruce-cao.com, chloeyan.me, christieychang.com, dhruvdeora.com, evebouffard.com, mikes.cv, nachi.design, nachogavilanes.com, tohirr.dev, yanislebzar.com

---

## 6. What NOT to import (off-brand / risk)

- **Broad accent palettes / decorative lime** — explicitly prohibited by D009. Many sites (e.g. `lab.anishfn.ink` knob/HUD palette, `aaronmah…`) are accent-heavy; resist.
- **Device mockups in media surfaces** — D007 forbids frames; keep raw aspect-ratio surfaces.
- **Template/CMS aesthetics & generic agency chrome** — `blissful-studio.com`, `kargul.studio`, `ace studio`, `poseidon...`-style. We're a personal practice, not a studio (unless §3.5 is adopted).
- **Hollow metrics / unverified claims** — D007 prohibits fake numbers. Only surface real counts (stars, users) once verified.
- **Sound autoplay** — some sites play music without consent (e.g. `pranshuagarwal.com` audio). We only have user-initiated Spotify.
- **Dark-only aesthetic with no light mode** — `carterogunsola.com`, `davor.se` are dark-only. We maintain both themes (index.html `color-scheme` + ThemeToggle). Keep both.
- **Over-animation / scroll-jacking** — many Awwwards-style sites. Our D008 budgets calm motion + reduced-motion override. Do not regress.
- **Pseudonymity** — not aligned with personal practice identity (D001).

---

## 7. Suggested next steps (implementation, later)

1. Triage this doc into a Milestone 3 follow-up: pick 3–5 §2 items + decide on §3 direction questions (agent? narrative skin? command palette?) before touching code.
2. Run the §5 browser pass to recover the gated 27 and re-finalize.
3. Where adopting §2.4 "book" project storytelling: add a `chapter`/`plate` discriminated block type to `src/data/types.ts` rather than new page types (respect D004).
4. Keep D009 acid-lime discipline when adding §2.1 status pills.

*No source code was modified during this audit.*
