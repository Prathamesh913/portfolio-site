/**
 * Portfolio sound vocabulary (Pf).
 *
 * A tight core of 7 interaction sounds (+ sustained `hold`), each with 2–3
 * hand-tuned variations instead of a flat global effect × material matrix.
 *
 * Core sounds (`PfCoreSound`):
 *   press    — buttons, links, primary activation
 *   pick     — choices, segments, switches, keystrokes
 *   reveal   — open menus, sheets, dialogs, case studies
 *   dismiss  — close, back, collapse
 *   confirm  — completed action, receipt, pickup
 *   signal   — arrival, toast, nav ping, backdrop tap
 *   deny     — refusal, error, caution
 *
 * Legacy sound names (`scribe`, `latch`, `folio`, `caution`, `hold`) and
 * `effect`/`material` options remain accepted and map onto the core + variation
 * pairs so existing markup keeps working without churn.
 */

export const PF_CORE_SOUNDS = [
  "press",
  "pick",
  "reveal",
  "dismiss",
  "confirm",
  "signal",
  "deny",
] as const;

export type PfCoreSound = (typeof PF_CORE_SOUNDS)[number];

export const PF_SOUND_VARIATIONS: Record<PfCoreSound, readonly string[]> = {
  press: ["base", "soft", "crisp"],
  pick: ["base", "latch", "scribe"],
  reveal: ["base", "folio", "bench"],
  dismiss: ["base", "soft"],
  confirm: ["base", "bloom", "spark"],
  signal: ["base", "soft", "wide"],
  deny: ["base", "caution"],
};

export interface PfSoundSpec {
  id: PfCoreSound;
  label: string;
  job: string;
  variations: readonly {
    id: string;
    label: string;
    note: string;
  }[];
}

export const PF_SOUND_CATALOG: readonly PfSoundSpec[] = [
  {
    id: "press",
    label: "press",
    job: "Buttons, links, primary activation",
    variations: [
      { id: "base", label: "base", note: "Warm wood tap" },
      { id: "soft", label: "soft", note: "Quiet secondary tap" },
      { id: "crisp", label: "crisp", note: "Tight workshop click" },
    ],
  },
  {
    id: "pick",
    label: "pick",
    job: "Choices, switches, keystrokes",
    variations: [
      { id: "base", label: "base", note: "Clean detent notch" },
      { id: "latch", label: "latch", note: "Two-step toggle snap" },
      { id: "scribe", label: "scribe", note: "Feathered key tick" },
    ],
  },
  {
    id: "reveal",
    label: "reveal",
    job: "Open sheets, menus, case studies",
    variations: [
      { id: "base", label: "base", note: "Rising staggered fifth" },
      { id: "folio", label: "folio", note: "Case-study cover knock" },
      { id: "bench", label: "bench", note: "Crisper workshop knock" },
    ],
  },
  {
    id: "dismiss",
    label: "dismiss",
    job: "Close, back, collapse",
    variations: [
      { id: "base", label: "base", note: "Falling staggered fifth" },
      { id: "soft", label: "soft", note: "Short muted tuck" },
    ],
  },
  {
    id: "confirm",
    label: "confirm",
    job: "Completed action, milestone, pickup",
    variations: [
      { id: "base", label: "base", note: "Two-note fifth seal" },
      { id: "bloom", label: "bloom", note: "Three-note triad bloom" },
      { id: "spark", label: "spark", note: "Light coin chime" },
    ],
  },
  {
    id: "signal",
    label: "signal",
    job: "Arrival, toast, backdrop tap",
    variations: [
      { id: "base", label: "base", note: "Soft mallet ping" },
      { id: "soft", label: "soft", note: "Subtle notice tap" },
      { id: "wide", label: "wide", note: "Resonant backdrop ring" },
    ],
  },
  {
    id: "deny",
    label: "deny",
    job: "Refusal, error, caution",
    variations: [
      { id: "base", label: "base", note: "Muted double low drop" },
      { id: "caution", label: "caution", note: "Soft minor-third nudge" },
    ],
  },
];

/** All sound names accepted by `play()` and `data-pf-sound`. */
export const PF_SOUNDS = [
  ...PF_CORE_SOUNDS,
  "scribe",
  "latch",
  "folio",
  "caution",
  "hold",
] as const;

export type PfSound = (typeof PF_SOUNDS)[number];

export const PF_EFFECTS = ["whisper", "body", "accent"] as const;
export type PfEffect = (typeof PF_EFFECTS)[number];

/** Only two global environments remain: default `atelier` and `bench` (experiments). */
export const PF_MATERIALS = ["atelier", "bench"] as const;
export type PfMaterial = (typeof PF_MATERIALS)[number] | string;

export interface PlayOptions {
  /** Select a sound-specific variation (`base`, `soft`, `crisp`, `folio`, etc.). */
  variant?: string;
  /** Legacy arrangement hint — mapped onto variations when `variant` is omitted. */
  effect?: PfEffect;
  /** Per-call relative volume multiplier (do NOT pass master volume here). */
  volume?: number;
  /** Pitch offset in semitones. */
  pitch?: number;
  /** Subtle stereo pan from -1 (left) to 1 (right). */
  pan?: number;
  /** Optional environment (`atelier` default, `bench` for experiments). */
  material?: PfMaterial;
}

export interface Handle {
  readonly playing: boolean;
  release(): void;
  stop(): void;
}

export interface MaterialProfile {
  name: string;
  brightness: number;
  warmth: number;
  clickiness: number;
  revealSound?: PfSound;
  revealVariant?: string;
}
