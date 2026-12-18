import {
  branchProgress,
  buildCrown,
  clamp,
  crownMarkup,
  easeInOut,
  emberMarkup,
  f,
  lerp,
  polylineD,
  queryCrownRefs,
  renderCrownNeon,
  setDashState,
  sharedDefsMarkup,
  smoothstep,
  type Point,
} from "../geometry";
import type { ConfluenceVariantEngine } from "../types";

const CROWN = { x: 450, y: 116, r: 46 };
const MERGE = { x: 450, y: 252 };
const BASE_XS = [210, 370, 530, 690] as const;
const PHASES = [0, Math.PI / 2, Math.PI, Math.PI * 1.5] as const;
const STRAND_OFFSETS = [-4.5, 0, 4.5] as const;

const T = {
  total: 11200,
  gatherBase: 180,
  gatherStride: 150,
  gatherDur: 3500,
  ropeStart: 3620,
  ropeDur: 1200,
  releaseBase: 6500,
  releaseStride: 100,
  releaseDur: 2300,
  ropeRelDur: 2000,
};

const CROWN_GEOM = buildCrown(CROWN.r, 0xc0ffee);
const ROPE_D = "M 450 252 C 449 216, 451 180, 450 148";
const N = 34;

function phaseFor(t: number): string {
  if (t < 4300) return "Weaving";
  if (t < T.releaseBase) return "Held";
  if (t < 9300) return "Unweaving";
  return "Settling";
}

function centerPoint(baseX: number, phase: number, s: number, sway: number): Point {
  const y = lerp(560, MERGE.y, s);
  const conv = smoothstep(0, 0.62, s);
  const offset = (baseX - CROWN.x) * (1 - conv);
  const amp = 40 * Math.sin(Math.PI * s) * (0.45 + 0.55 * conv);
  const twist = s * Math.PI * 3.2 + phase + sway;
  return { x: CROWN.x + offset + amp * Math.sin(twist), y };
}

function sampleCenterline(baseX: number, phase: number, sway: number) {
  const pts: Point[] = [];
  for (let j = 0; j < N; j += 1) {
    pts.push(centerPoint(baseX, phase, j / (N - 1), sway));
  }
  const normals = pts.map((_, j) => {
    const a = pts[Math.max(0, j - 1)]!;
    const b = pts[Math.min(N - 1, j + 1)]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    return { x: -dy / len, y: dx / len };
  });
  return { pts, normals };
}

function offsetAt(
  pts: readonly Point[],
  normals: readonly Point[],
  k: number,
  offset: number,
): Point {
  const whole = Math.min(Math.floor(k), N - 2);
  const frac = k - whole;
  const s = clamp(k / (N - 1), 0, 1);
  const taper = 1 - 0.8 * smoothstep(0.72, 1, s);
  const p0 = pts[whole]!;
  const p1 = pts[whole + 1]!;
  const n0 = normals[whole]!;
  const n1 = normals[whole + 1]!;
  const px = lerp(p0.x, p1.x, frac);
  const py = lerp(p0.y, p1.y, frac);
  const nx = lerp(n0.x, n1.x, frac);
  const ny = lerp(n0.y, n1.y, frac);
  return { x: px + nx * offset * taper, y: py + ny * offset * taper };
}

function partialD(
  pts: readonly Point[],
  normals: readonly Point[],
  progress: number,
  offset: number,
): string {
  if (progress <= 0.001) return "";
  const k = clamp(progress, 0, 1) * (N - 1);
  const whole = Math.min(Math.floor(k), N - 1);
  const out: Point[] = [];
  for (let j = 0; j <= whole; j += 1) {
    const s = j / (N - 1);
    const taper = 1 - 0.8 * smoothstep(0.72, 1, s);
    const p = pts[j]!;
    const n = normals[j]!;
    out.push({
      x: p.x + n.x * offset * taper,
      y: p.y + n.y * offset * taper,
    });
  }
  if (k < N - 1) {
    out.push(offsetAt(pts, normals, k, offset));
  }
  return out.length < 2 ? "" : polylineD(out);
}

function ropeFilamentD(phase: number): string {
  const pts: Point[] = [];
  const steps = 18;
  for (let j = 0; j <= steps; j += 1) {
    const s = j / steps;
    const y = lerp(MERGE.y, 148, s);
    const amp = 3.2 * Math.sin(s * Math.PI * 0.9);
    const x = 450 + Math.sin(s * Math.PI * 3.5 + phase) * amp;
    pts.push({ x, y });
  }
  return polylineD(pts);
}

export const weaveVariant: ConfluenceVariantEngine = {
  id: "weave",
  label: "Weave",
  description:
    "Four source bundles rise from the base, braid around each other, and rope into one woven neon knot.",
  totalDuration: T.total,
  reducedMotionTime: 5600,
  initialPhase: "Weaving",
  mount(svg, { uid, sources, onPhaseChange }) {
    const cg = CROWN_GEOM;
    let lastPhase = "";

    const fansMarkup = sources
      .map(
        (src, i) => `
        <g class="weave__fan" data-source="${i}" style="--fan: ${src.color}">
          ${STRAND_OFFSETS.map(
            (_, si) =>
              `<path class="weave__strand${si === 1 ? " weave__strand--core" : ""}" data-strand="${i}-${si}" stroke-width="${si === 1 ? 3.1 : 1.9}" style="opacity: 0" />`,
          ).join("")}
        </g>`,
      )
      .join("");

    const sparksMarkup = sources
      .map(
        (src, i) => `
        <g class="weave__sparks" data-source="${i}">
          ${emberMarkup(src.color, `data-ember="${i}"`, 2.9)}
        </g>`,
      )
      .join("");

    svg.innerHTML = `
      ${sharedDefsMarkup(uid, sources[0].color, CROWN.r, true)}
      <circle class="weave__halo" cx="${CROWN.x}" cy="${CROWN.y}" r="200" fill="url(#${uid}-glow)" style="opacity: 0" />

      <g class="weave__rope-wrap">
        <path class="weave__rope" d="${ROPE_D}" stroke-width="10" />
        <path class="weave__rope-hatch" d="${ROPE_D}" stroke="url(#${uid}-hatch)" stroke-width="10" />
        ${sources
          .map(
            (src, i) =>
              `<path class="weave__rope-filament" data-filament="${i}" data-source="${i}" d="${ropeFilamentD(PHASES[i]!)}" stroke="${src.color}" stroke-width="1.65" style="--fan: ${src.color}" />`,
          )
          .join("")}
      </g>
      <g class="weave__knot" style="opacity: 0">
        <circle cx="${MERGE.x}" cy="${MERGE.y}" r="6.5" class="weave__knot-face" stroke-width="2" />
        <circle cx="${MERGE.x}" cy="${MERGE.y}" r="2" class="weave__knot-dot" />
      </g>

      <g class="weave__fans">${fansMarkup}</g>
      ${crownMarkup(cg, uid, CROWN.r, CROWN.x, CROWN.y)}
      <g class="weave__sparks-all">${sparksMarkup}</g>
    `;

    const strandEls: SVGPathElement[] = [];
    for (let i = 0; i < 4; i += 1) {
      for (let si = 0; si < 3; si += 1) {
        const el = svg.querySelector<SVGPathElement>(`[data-strand="${i}-${si}"]`);
        if (el) strandEls.push(el);
      }
    }

    const emberEls = sources.map((_, i) =>
      svg.querySelector<SVGGElement>(`[data-ember="${i}"]`),
    );
    const ropeEl = svg.querySelector<SVGPathElement>(".weave__rope")!;
    const ropeHatch = svg.querySelector<SVGPathElement>(".weave__rope-hatch")!;
    const ropeLen = ropeEl.getTotalLength();
    ropeEl.style.strokeDasharray = `${ropeLen}`;
    ropeHatch.style.strokeDasharray = `${ropeLen}`;

    const filamentRefs = sources.map((_, i) => {
      const el = svg.querySelector<SVGPathElement>(`[data-filament="${i}"]`)!;
      const len = el.getTotalLength();
      el.style.strokeDasharray = `${len}`;
      el.style.strokeDashoffset = `${len}`;
      return { el, len };
    });

    const knot = svg.querySelector<SVGGElement>(".weave__knot")!;
    const crownRefs = queryCrownRefs(svg);
    const halo = svg.querySelector<SVGCircleElement>(".weave__halo")!;
    const pithGlow = svg.querySelector<SVGCircleElement>(".confluence-pith-glow");
    const fanEls = [...svg.querySelectorAll<SVGGElement>(".weave__fan")];
    const filamentEls = [
      ...svg.querySelectorAll<SVGPathElement>(".weave__rope-filament"),
    ];
    const sparkGroups = [...svg.querySelectorAll<SVGGElement>(".weave__sparks")];

    const sourceStates = sources.map((src, i) => ({
      src,
      baseX: BASE_XS[i]!,
      phase: PHASES[i]!,
      gatherStart: T.gatherBase + i * T.gatherStride,
      releaseStart: T.releaseBase + i * T.releaseStride,
    }));

    return {
      render(t) {
        const sway = t * 0.00055;
        const energyPerSource = [0, 0, 0, 0];

        const ropeP = branchProgress(
          t,
          T.ropeStart,
          T.ropeDur,
          T.releaseBase,
          T.ropeRelDur,
        );
        setDashState(ropeEl, ropeP, ropeLen);
        setDashState(ropeHatch, ropeP, ropeLen);
        for (const fRef of filamentRefs) {
          setDashState(fRef.el, ropeP, fRef.len);
        }
        knot.style.opacity = `${smoothstep(0.1, 0.7, ropeP).toFixed(3)}`;

        sourceStates.forEach((state, i) => {
          const p = branchProgress(
            t,
            state.gatherStart,
            T.gatherDur,
            state.releaseStart,
            T.releaseDur,
          );
          const { pts, normals } = sampleCenterline(
            state.baseX,
            state.phase,
            sway,
          );

          STRAND_OFFSETS.forEach((offset, si) => {
            const el = strandEls[i * 3 + si];
            if (!el) return;
            el.setAttribute("d", partialD(pts, normals, p, offset));
            const inGather =
              t >= state.gatherStart && t < state.gatherStart + T.gatherDur;
            const inRelease =
              t >= state.releaseStart && t < state.releaseStart + T.releaseDur;
            let op = 0;
            if (inGather) {
              op = clamp(((t - state.gatherStart) / T.gatherDur) * 12, 0, 1);
            } else if (p >= 0.999) {
              op = 1;
            } else if (inRelease) {
              const u = (t - state.releaseStart) / T.releaseDur;
              op = 1 - smoothstep(0.86, 1, u);
            }
            el.style.opacity = (si === 1 ? op * 0.94 : op * 0.72).toFixed(3);
          });

          const tip = offsetAt(pts, normals, clamp(p, 0, 1) * (N - 1), 0);
          let emberOp = 0;
          const inGather =
            t >= state.gatherStart && t < state.gatherStart + T.gatherDur;
          const inRelease =
            t >= state.releaseStart && t < state.releaseStart + T.releaseDur;
          if (inGather) {
            const u = (t - state.gatherStart) / T.gatherDur;
            emberOp = clamp(u / 0.06, 0, 1) * (1 - smoothstep(0.95, 1, u));
          } else if (inRelease) {
            const u = (t - state.releaseStart) / T.releaseDur;
            emberOp = smoothstep(0, 0.08, u) * (1 - smoothstep(0.9, 1, u));
          }
          const emberEl = emberEls[i];
          if (emberEl) {
            emberEl.setAttribute(
              "transform",
              `translate(${f(tip.x)} ${f(tip.y)})`,
            );
            emberEl.style.opacity = emberOp.toFixed(3);
          }

          energyPerSource[i] =
            smoothstep(0.86, 0.995, p) * smoothstep(0.35, 1, ropeP);
        });

        const energy = clamp(
          energyPerSource.reduce((a, b) => a + b, 0) / sources.length,
          0,
          1,
        );
        renderCrownNeon(crownRefs, cg, energy, pithGlow);
        halo.style.opacity = `${(smoothstep(0.1, 0.9, energy) * 0.85).toFixed(3)}`;

        const phase = phaseFor(t);
        if (phase !== lastPhase) {
          lastPhase = phase;
          onPhaseChange(phase);
        }
      },

      applyFocus(active) {
        fanEls.forEach((el, i) => {
          el.classList.toggle("is-dim", active !== null && active !== i);
          el.classList.toggle("is-focus", active === i);
        });
        filamentEls.forEach((el, i) => {
          el.classList.toggle("is-dim", active !== null && active !== i);
        });
        sparkGroups.forEach((el, i) => {
          el.classList.toggle("is-dim", active !== null && active !== i);
        });
      },
    };
  },
};
