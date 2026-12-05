// Content for the living spec at #/system. Token *values* are never stored
// here — the page reads them from the live stylesheet. This file only holds
// names, roles, and the conventions the site actually follows.

export type TokenRole = {
  name: string;
  role: string;
  /** Swatch treatment: fill for surfaces/accents, glyph for text colors. */
  kind: "surface" | "text" | "accent";
};

export type TokenGroup = {
  title: string;
  note: string;
  tokens: TokenRole[];
};

export const tokenGroups: TokenGroup[] = [
  {
    title: "Surfaces",
    note: "Four steps of depth. The site never uses a shadow to imply elevation; the surface step does the work.",
    tokens: [
      { name: "--bg", role: "Page floor", kind: "surface" },
      { name: "--panel", role: "Cards, sheets, menus", kind: "surface" },
      { name: "--element", role: "Inset tiles, hover fills", kind: "surface" },
      { name: "--border", role: "The only divider", kind: "surface" },
    ],
  },
  {
    title: "Text",
    note: "Three weights of attention, plus the informational blue. Nothing relies on color alone.",
    tokens: [
      { name: "--ink", role: "Primary text", kind: "text" },
      { name: "--ink-soft", role: "Body, secondary", kind: "text" },
      { name: "--muted", role: "Meta, captions", kind: "text" },
      { name: "--info", role: "Status, links, dates", kind: "text" },
    ],
  },
  {
    title: "Brand & accents",
    note: "Orange is personality; blue is information. Muted variants are fills, never text.",
    tokens: [
      { name: "--primary", role: "Brand, emphasis, actions", kind: "accent" },
      { name: "--primary-deep", role: "Pressed / hover brand", kind: "accent" },
      { name: "--accent-primary-muted", role: "Brand wash (14%)", kind: "accent" },
      { name: "--accent-secondary-muted", role: "Info wash (16%)", kind: "accent" },
    ],
  },
  {
    title: "Shape & layout",
    note: "One radius, one typeface, one text measure. Constraints are the system.",
    tokens: [
      { name: "--radius", role: "Every rounded corner", kind: "surface" },
      { name: "--font", role: "Single typeface (Allo)", kind: "text" },
      { name: "--content-max", role: "Text measure", kind: "surface" },
      { name: "--gutter", role: "Responsive page gutter", kind: "surface" },
    ],
  },
];

export type ContrastPair = {
  label: string;
  fg: string;
  bg: string;
  large?: boolean;
  note: string;
};

export const contrastPairs: ContrastPair[] = [
  { label: "Body text", fg: "--ink", bg: "--bg", note: "Headings and primary copy" },
  { label: "Secondary text", fg: "--ink-soft", bg: "--bg", note: "Body, summaries" },
  { label: "Muted text", fg: "--muted", bg: "--bg", note: "Meta, captions" },
  { label: "Brand text", fg: "--primary", bg: "--bg", note: "Kickers, links" },
  { label: "Info text", fg: "--info", bg: "--bg", note: "Status, dates" },
  { label: "Text on panel", fg: "--ink", bg: "--panel", note: "Cards and sheets" },
  { label: "Muted on panel", fg: "--muted", bg: "--panel", note: "Card metadata" },
  { label: "Button label", fg: "--bg", bg: "--primary", note: "Filled action" },
];

export type TypeStep = {
  label: string;
  usage: string;
  size: string;
  weight: number;
  lineHeight: number;
  tracking?: string;
  transform?: "uppercase";
  sample: string;
};

export const typeRamp: TypeStep[] = [
  {
    label: "Display",
    usage: "Hiring sheet name, page statements",
    size: "clamp(2rem, 5vw, 2.75rem)",
    weight: 700,
    lineHeight: 1.1,
    tracking: "-0.03em",
    sample: "Prathamesh Jadhav",
  },
  {
    label: "Page title",
    usage: "Case study, subpage headings",
    size: "clamp(1.6rem, 4vw, 2.4rem)",
    weight: 700,
    lineHeight: 1.2,
    tracking: "-0.02em",
    sample: "Service Checklists",
  },
  {
    label: "Section label",
    usage: "Uppercase section headings",
    size: "0.85rem",
    weight: 700,
    lineHeight: 1.3,
    tracking: "0.1em",
    transform: "uppercase",
    sample: "Contributions & outcomes",
  },
  {
    label: "Body",
    usage: "Reading copy, summaries",
    size: "0.92rem",
    weight: 400,
    lineHeight: 1.65,
    sample: "I design the system, then build working interfaces to prove it.",
  },
  {
    label: "Body small",
    usage: "Card copy, list outcomes",
    size: "0.84rem",
    weight: 400,
    lineHeight: 1.55,
    sample: "Compliance adherence moved from 50% to over 80%.",
  },
  {
    label: "Label",
    usage: "Kickers, button text, tags",
    size: "0.72rem",
    weight: 700,
    lineHeight: 1.4,
    tracking: "0.12em",
    transform: "uppercase",
    sample: "For hiring teams",
  },
  {
    label: "Micro",
    usage: "Attribution, timestamps",
    size: "0.66rem",
    weight: 400,
    lineHeight: 1.4,
    tracking: "0.04em",
    sample: "Service Checklists · Jio Platforms",
  },
];

export const spacingScale = [
  { step: "1", px: 4 },
  { step: "2", px: 8 },
  { step: "3", px: 12 },
  { step: "4", px: 16 },
  { step: "5", px: 20 },
  { step: "6", px: 24 },
  { step: "8", px: 32 },
  { step: "12", px: 48 },
  { step: "16", px: 64 },
];

export const motionConventions = [
  {
    name: "House curve",
    value: "cubic-bezier(0.23, 1, 0.32, 1)",
    token: "--ease-house",
    use: "Entrances, sheets, menus — fast out, soft landing",
  },
  {
    name: "Standard out",
    value: "cubic-bezier(0.22, 0.8, 0.3, 1)",
    token: "--ease-out",
    use: "Hover lifts, gallery transitions",
  },
  { name: "Fast", value: "150ms", token: "--dur-fast", use: "Hover, color, border" },
  { name: "Base", value: "220ms", token: "--dur-base", use: "Sheets, dialogs" },
  { name: "Slow", value: "400ms", token: "--dur-slow", use: "Section reveals" },
];

export const keyboardMap = [
  { keys: ["t"], action: "Toggle theme" },
  { keys: ["w"], action: "Jump to work" },
  { keys: ["a"], action: "Jump to archive" },
  { keys: ["e"], action: "Jump to experience" },
  { keys: ["c"], action: "Jump to contact" },
  { keys: ["←", "→"], action: "Move in the game; browse lightbox images" },
  { keys: ["↑", "Space"], action: "Jump (game)" },
  { keys: ["↓"], action: "Drop to the platform below (game)" },
  { keys: ["Esc"], action: "Close a dialog or exit the game" },
];

export const openProblems = [
  "Motion tokens are new; older rules still hard-code the same values and migrate opportunistically.",
  "Hash routing means social crawlers cannot see per-case previews. Path routing is the next architectural step.",
  "The platformer has no automated regression harness — collisions are currently verified by hand.",
  "No axe or Playwright check runs in CI yet. This page audits contrast at runtime; the rest is still manual.",
];

export const craftNotes = [
  "Static output: Vite builds plain HTML, CSS, and one JS bundle — no framework runtime on the server.",
  "Typeface: Allo, self-hosted through the allo-font package. No external font request at runtime.",
  "Analytics: Vercel Web Analytics — aggregate pageviews, no cookies, no cross-site profiles.",
  "The backdrop is a Devanagari pra water field: a two-buffer ripple driving an 8x8 Bayer dither, drawn in one theme ink.",
];
