# Icons

## Origin

Redrawn 2026-12 in the site's existing stroke system, measured from the
previous in-code icon set (`SkillIcons.tsx` stroke paths, the lamp/speaker
header toggles, and the nav menu/close glyphs). One tone throughout:
`currentColor`, which resolves to the theme ink tokens, so icons follow
light/dark automatically. Brand marks were **not** redrawn (see Decisions).

## Rules

All values in viewBox units on the 24-unit canvas unless stated.

- **Canvas:** `viewBox="0 0 24 24"`, live area inset ~2.5–3 units from each
  edge (keyshapes sit inside 3–21). Optical adjustments: circles and
  asymmetric shapes grow ~0.5 unit past the live area rather than shrinking
  the square keyshapes.
- **Construction:** stroked paths only. `fill="none"`, `stroke="currentColor"`,
  one closed or open path per element, no fills, no cut-outs, no masks.
  Rectangles become path data with arc corners; circles/ellipses become
  two-arc paths. Single-path `d` strings in `SkillIcons.tsx` keep subpaths
  concatenated.
- **Weight:** uniform **1.8** stroke for every icon in the set. The lamp's
  parts carry the older 1.5 via their CSS classes (state colours live there);
  the geometry is drawn for 1.8 and reads fine at 1.5.
- **Ends and corners:** round caps and round joins everywhere. Corner radius
  follows the control it sits in: 1–2.5 units on keyshapes, echoing the
  `--radius: 8px` UI at icon scale. Outer corners rounder than inner joins.
- **View:** straight-on, no projection except the isometric `system` (layers)
  and `enterprise` (skyline) metaphors, which are flat elevations.
- **Tones:** one colour. No secondary tone, no opacity layering inside an
  icon. State is carried by the control's CSS (e.g. lamp glow/bulb fills,
  sound waves/slash visibility), never by the icon set.
- **Negative space:** gaps between separate pieces (≥1.5 units at display
  size) rather than drawn lines inside shapes. Details inside a keyshape are
  single strokes (dividers, content lines), never filled counters.
- **Detail:** 1–3 elements per icon at 16–20px display. Content lines inside
  windows/documents are short strokes, not text.
- **Signature:** none — consistency comes from the shared canvas, weight,
  and corner radius above.

## Sizes

One drawing per icon, shared across display sizes (the pre-existing
practice, kept deliberately):

- **Chips and tiles** (`SkillIcon`/`SocialIcon`): shown at 16px (system
  demos), 18px (default prop), 20px (contact chips, toolkit cells).
- **Header toggles:** lamp and speaker SVGs sized by CSS to ~1.4rem inside
  2.5rem buttons; menu/close likewise in the nav button.
- No size has separate artwork; gaps were checked at 18px and hold at 16px.

Where drawn: stroke paths live in `src/components/SkillIcons.tsx`
(`STROKES`); lamp in `ThemeToggle.tsx`, speaker in `SoundToggle.tsx`,
menu/close in `SiteHeader.tsx`.

## Decisions

- **Brand logos stay official marks.** Figma, Git, GitHub, Linux, Hyprland,
  X, and LinkedIn are Simple Icons paths; Zed is the official asset. A
  redrawn logo reads as fake, so they are not part of the set — only their
  chip tiles and hover washes wrap them.
- **Skills illustrations are not icons.** The four discipline scenes in
  `SkillsSection.tsx`, the experience envelope, and the record-player/CRT/
  bookshelf objects are illustrations with their own rendering, excluded
  from this set by request and by kind.
- **Pixel sprites are game art.** The mini-game's rect-grid characters are
  multi-colour castings, not UI icons; excluded.
- **Lamp rays dropped.** The previous set drew ray strokes around the bulb;
  at toggle size they collided with the pull-chain knob and read as
  splatter. The “on” state is now carried by the glow disc and filled bulb
  via existing CSS classes. The `.lamp-rays` CSS is dormant, not removed.
- **`tool` is a pencil.** The old path was a diagonal pencil already; the
  redraw keeps that metaphor (body, ferrule line, tip) rather than a wrench,
  which needs more detail than 18px allows.
- **`agile` is a cycle, not boxes.** Circular arrows replace the stacked
  rectangles, which read as a layout grid at small sizes.

## Neighbors

Render new icons beside: `speaker` and `menu` (header row),
`interface` and `doc` (chip row).
