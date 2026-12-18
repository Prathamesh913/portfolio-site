import type { CSSProperties } from "react";

export type ConfluenceVariant =
  | "weave"
  | "halo"
  | "vortex"
  | "wreath"
  | "mandala";

export interface ConfluenceSource {
  name: string;
  color: string;
}

export interface ConfluenceVariantMeta {
  id: ConfluenceVariant;
  label: string;
  description: string;
}

export interface ConfluenceProps {
  /** Structural variant of the confluence visualization. Defaults to `"weave"`. */
  variant?: ConfluenceVariant;
  /** Pauses the animation loop when `false` (e.g., offscreen or background tab). */
  active?: boolean;
  /** Enables interactive source isolation and pause/play controls. Defaults to `true`. */
  interactive?: boolean;
  /** Shows the bottom plate with phase readout, legend, and playback control. Defaults to `interactive`. */
  showPlate?: boolean;
  /** Four source entries (name and color) feeding the central knot. */
  sources?: readonly ConfluenceSource[];
  /**
   * Playback rate for the loop. `1` is the authored timing.
   * Values are clamped to 0.25–2. Ignored when reduced motion is on.
   */
  speed?: number;
  className?: string;
  style?: CSSProperties;
}

export interface VariantMountOptions {
  uid: string;
  sources: readonly [
    ConfluenceSource,
    ConfluenceSource,
    ConfluenceSource,
    ConfluenceSource,
  ];
  onPhaseChange: (phase: string) => void;
}

export interface VariantInstance {
  render: (elapsedMs: number) => void;
  applyFocus: (activeSource: number | null) => void;
  destroy?: () => void;
}

export interface ConfluenceVariantEngine extends ConfluenceVariantMeta {
  totalDuration: number;
  reducedMotionTime: number;
  initialPhase: string;
  mount: (svg: SVGSVGElement, options: VariantMountOptions) => VariantInstance;
}
