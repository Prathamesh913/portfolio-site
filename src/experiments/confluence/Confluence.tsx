import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import "./confluence.css";
import type {
  ConfluenceProps,
  ConfluenceSource,
  VariantInstance,
} from "./types";
import { VARIANT_ENGINES } from "./variants";

export const DEFAULT_CONFLUENCE_SOURCES: readonly [
  ConfluenceSource,
  ConfluenceSource,
  ConfluenceSource,
  ConfluenceSource,
] = [
  { name: "Field", color: "#ec5b2b" },
  { name: "Voices", color: "#6ba1e6" },
  { name: "Archive", color: "#e6b450" },
  { name: "Signals", color: "#93c08c" },
];

type FourSources = readonly [
  ConfluenceSource,
  ConfluenceSource,
  ConfluenceSource,
  ConfluenceSource,
];

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduced(mql.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  return reduced;
}

// Phones and small tablets: the 900-wide stage leaves big side margins around
// the artwork, so a tighter viewBox lets it fill more of the screen.
function useNarrowViewport(): boolean {
  const [narrow, setNarrow] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(max-width: 800px)").matches;
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mql = window.matchMedia("(max-width: 800px)");
    const onChange = () => setNarrow(mql.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  return narrow;
}

/**
 * Multi-variant animated root-to-knot visualization where four source streams
 * unite into one neon-lit central woven knot.
 */
export function Confluence({
  variant = "weave",
  active = true,
  interactive = true,
  showPlate = interactive,
  sources,
  speed = 1,
  className,
  style,
}: ConfluenceProps) {
  const rawId = useId();
  const uid = useMemo(() => `cf-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`, [rawId]);
  const engine = VARIANT_ENGINES[variant];

  const s0 = sources?.[0]?.name;
  const c0 = sources?.[0]?.color;
  const s1 = sources?.[1]?.name;
  const c1 = sources?.[1]?.color;
  const s2 = sources?.[2]?.name;
  const c2 = sources?.[2]?.color;
  const s3 = sources?.[3]?.name;
  const c3 = sources?.[3]?.color;

  const resolvedSources = useMemo<FourSources>(
    () => [
      s0 !== undefined && c0 !== undefined
        ? { name: s0, color: c0 }
        : DEFAULT_CONFLUENCE_SOURCES[0],
      s1 !== undefined && c1 !== undefined
        ? { name: s1, color: c1 }
        : DEFAULT_CONFLUENCE_SOURCES[1],
      s2 !== undefined && c2 !== undefined
        ? { name: s2, color: c2 }
        : DEFAULT_CONFLUENCE_SOURCES[2],
      s3 !== undefined && c3 !== undefined
        ? { name: s3, color: c3 }
        : DEFAULT_CONFLUENCE_SOURCES[3],
    ],
    [s0, c0, s1, c1, s2, c2, s3, c3],
  );

  const reducedMotion = usePrefersReducedMotion();
  const narrowViewport = useNarrowViewport();
  const [paused, setPaused] = useState(false);
  const [phase, setPhase] = useState(
    reducedMotion ? "Held · still" : engine.initialPhase,
  );
  const [hoverSource, setHoverSource] = useState<number | null>(null);
  const [pinnedSource, setPinnedSource] = useState<number | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const instanceRef = useRef<VariantInstance | null>(null);
  const elapsedRef = useRef(0);

  // Mount or re-mount the SVG scene whenever variant or sources change.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    elapsedRef.current = 0;
    const instance = engine.mount(svg, {
      uid,
      sources: resolvedSources,
      onPhaseChange: (nextPhase) => {
        if (!reducedMotion) setPhase(nextPhase);
      },
    });
    instanceRef.current = instance;

    if (reducedMotion) {
      instance.render(engine.reducedMotionTime);
      setPhase("Held · still");
    } else {
      instance.render(0);
      setPhase(engine.initialPhase);
    }

    return () => {
      instance.destroy?.();
      instanceRef.current = null;
      svg.innerHTML = "";
    };
  }, [engine, uid, resolvedSources, reducedMotion]);

  // Apply source isolation focus state.
  useEffect(() => {
    const activeSource = interactive ? (hoverSource ?? pinnedSource) : null;
    instanceRef.current?.applyFocus(activeSource);
  }, [interactive, hoverSource, pinnedSource, engine, resolvedSources]);

  // Drive the animation loop while active and unpaused.
  useEffect(() => {
    if (reducedMotion || !active || paused) return;
    let raf = 0;
    let last: number | null = null;

    const frame = (now: number) => {
      if (last === null) last = now;
      const dt = Math.min(now - last, 64);
      last = now;
      const rate = Math.min(2, Math.max(0.25, speed));
      elapsedRef.current = (elapsedRef.current + dt * rate) % engine.totalDuration;
      instanceRef.current?.render(elapsedRef.current);
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [reducedMotion, active, paused, engine, speed]);

  const figureStyle = useMemo(
    () =>
      ({
        "--cf-s0": resolvedSources[0].color,
        "--cf-s1": resolvedSources[1].color,
        "--cf-s2": resolvedSources[2].color,
        "--cf-s3": resolvedSources[3].color,
        ...style,
      }) as CSSProperties,
    [resolvedSources, style],
  );

  const rootClassName = [
    "confluence",
    `confluence--${variant}`,
    !showPlate ? "confluence--compact" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  const ariaLabel = `${engine.label}: ${resolvedSources.map((s) => s.name).join(", ")} converge into one woven neon knot. ${engine.description}`;

  return (
    <figure className={rootClassName} style={figureStyle}>
      <div className="confluence__canvas">
        <svg
          ref={svgRef}
          className="confluence__svg"
          viewBox={narrowViewport ? "105 0 690 580" : "0 0 900 580"}
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label={ariaLabel}
        />
      </div>

      {showPlate ? (
        <figcaption className="confluence__plate">
          <div className="confluence__meta">
            <span className="confluence__title">{engine.label}</span>
            <span className="confluence__phase" aria-live="polite">
              {phase}
            </span>
          </div>

          <div
            className="confluence__legend"
            role="group"
            aria-label="Source streams"
          >
            {resolvedSources.map((src, i) => {
              const isPressed = pinnedSource === i;
              return (
                <button
                  key={`${i}-${src.name}`}
                  type="button"
                  className="confluence__source"
                  style={{ "--fan": src.color } as CSSProperties}
                  aria-pressed={isPressed}
                  title={`Isolate ${src.name}`}
                  disabled={!interactive}
                  onPointerEnter={() => interactive && setHoverSource(i)}
                  onPointerLeave={() =>
                    setHoverSource((curr) => (curr === i ? null : curr))
                  }
                  onFocus={() => interactive && setHoverSource(i)}
                  onBlur={() =>
                    setHoverSource((curr) => (curr === i ? null : curr))
                  }
                  onClick={() =>
                    interactive &&
                    setPinnedSource((curr) => (curr === i ? null : i))
                  }
                >
                  <i aria-hidden="true" />
                  {src.name}
                </button>
              );
            })}
          </div>

          {reducedMotion ? (
            <span className="confluence__still">Still</span>
          ) : (
            <button
              type="button"
              className="confluence__toggle"
              aria-label={
                paused
                  ? `Play ${engine.label} animation`
                  : `Pause ${engine.label} animation`
              }
              onClick={() => setPaused((p) => !p)}
            >
              {paused ? (
                <>
                  <svg
                    className="confluence__toggle-icon"
                    viewBox="0 0 10 12"
                    aria-hidden="true"
                  >
                    <path d="M1 1.2 L9 6 L1 10.8 Z" fill="currentColor" />
                  </svg>
                  <span>Play</span>
                </>
              ) : (
                <>
                  <svg
                    className="confluence__toggle-icon"
                    viewBox="0 0 10 12"
                    aria-hidden="true"
                  >
                    <rect
                      x="1"
                      y="1"
                      width="2.4"
                      height="10"
                      rx="0.6"
                      fill="currentColor"
                    />
                    <rect
                      x="6.6"
                      y="1"
                      width="2.4"
                      height="10"
                      rx="0.6"
                      fill="currentColor"
                    />
                  </svg>
                  <span>Pause</span>
                </>
              )}
            </button>
          )}
        </figcaption>
      ) : null}
    </figure>
  );
}
