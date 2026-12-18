import {
  branchProgress,
  buildCrown,
  buildRoute,
  clamp,
  crownMarkup,
  easeOut,
  emberMarkup,
  emberOpacity,
  f,
  lerp,
  polylineD,
  queryCrownRefs,
  renderCrownNeon,
  sampleRoute,
  setDashState,
  sharedDefsMarkup,
  smoothstep,
  type Point,
} from "../geometry";
import type { ConfluenceVariantEngine } from "../types";

const C = { x: 450, y: 288 };
const CROWN_R = 46;
const R_EDGE = 252;
const TURNS = 1.2;
const N = 44;
const ANGLES = [Math.PI, -Math.PI / 2, 0, Math.PI / 2] as const;

const T = {
  total: 11800,
  gatherBase: 240,
  gatherStride: 200,
  gatherDur: 3800,
  releaseBase: 6600,
  releaseStride: 120,
  releaseDur: 2400,
};

const CROWN_GEOM = buildCrown(CROWN_R, 0xc0ffee);

function spiralPoint(angle: number, s: number, fi: number) {
  const wave =
    5 * Math.sin(s * Math.PI * 3 + fi * 1.7) * Math.sin(s * Math.PI);
  const r = lerp(R_EDGE, CROWN_R * 0.8, s) + wave;
  const a = angle + s * Math.PI * 2 * TURNS;
  return { x: C.x + Math.cos(a) * r, y: C.y + Math.sin(a) * r, r, a };
}

function buildFans() {
  const fans = ANGLES.map((angle, fi) => {
    const core: Point[] = [];
    for (let j = 0; j < N; j += 1) {
      const pt = spiralPoint(angle, j / (N - 1), fi);
      core.push({ x: pt.x, y: pt.y });
    }
    const normals = core.map((_, j) => {
      const a = core[Math.max(0, j - 1)]!;
      const b = core[Math.min(N - 1, j + 1)]!;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      return { x: -dy / len, y: dx / len };
    });

    const strands = [-1, 0, 1].map((sign) => {
      const pts = core.map((p, j) => {
        const s = j / (N - 1);
        const spread = lerp(28, 0, smoothstep(0, 0.94, s)) * sign;
        const n = normals[j]!;
        return {
          x: p.x + n.x * spread,
          y: p.y + n.y * spread,
        };
      });
      return {
        sign,
        d: polylineD(pts),
        width: sign === 0 ? 3 : 1.7,
      };
    });

    return {
      fi,
      strands,
      coreRoute: buildRoute(core),
      gatherStart: T.gatherBase + fi * T.gatherStride,
      releaseStart: T.releaseBase + fi * T.releaseStride,
    };
  });

  const bridges: {
    fi: number;
    nextFi: number;
    attachFrac: number;
    d: string;
  }[] = [];
  const stepS = 0.25 / TURNS;
  for (let fi = 0; fi < ANGLES.length; fi += 1) {
    const nextFi = (fi + 1) % ANGLES.length;
    for (const s1 of [0.56, 0.84]) {
      const s2 = s1 - stepS + 0.04;
      const p1 = spiralPoint(ANGLES[fi]!, s1, fi);
      const p2 = spiralPoint(ANGLES[nextFi]!, s2, nextFi);
      const a1 = p1.a;
      const a2 = a1 + 0.04 * Math.PI * 2 * TURNS;
      const midA = lerp(a1, a2, 0.5);
      const midR = lerp(p1.r, p2.r, 0.5) + 8;
      const ctrl = {
        x: C.x + Math.cos(midA) * midR,
        y: C.y + Math.sin(midA) * midR,
      };
      bridges.push({
        fi,
        nextFi,
        attachFrac: Math.max(s1, s2),
        d: `M ${f(p2.x)} ${f(p2.y)} Q ${f(ctrl.x)} ${f(ctrl.y)}, ${f(p1.x)} ${f(p1.y)}`,
      });
    }
  }

  return { fans, bridges };
}

const { fans: FANS, bridges: BRIDGES } = buildFans();

function phaseFor(t: number): string {
  if (t < 4640) return "Swirling";
  if (t < T.releaseBase) return "Held";
  if (t < 9500) return "Unwinding";
  return "Settling";
}

interface StrandRef {
  el: SVGPathElement;
  len: number;
  start: number;
  dur: number;
  relStart: number;
  relDur: number;
  progress: number;
}

export const vortexVariant: ConfluenceVariantEngine = {
  id: "vortex",
  label: "Vortex",
  description:
    "Four bridged bundles spiral inward from the edges and lock into a slowly turning central knot.",
  totalDuration: T.total,
  reducedMotionTime: 5600,
  initialPhase: "Swirling",
  mount(svg, { uid, sources, onPhaseChange }) {
    const cg = CROWN_GEOM;
    let lastPhase = "";

    const haloLines: string[] = [];
    for (let i = 0; i < 46; i += 1) {
      const a = (i / 46) * Math.PI * 2;
      const r1 = i % 3 === 0 ? 57 : 61;
      const r2 = i % 3 === 0 ? 69 : 66;
      haloLines.push(
        `<line x1="${f(C.x + Math.cos(a) * r1)}" y1="${f(C.y + Math.sin(a) * r1)}" x2="${f(C.x + Math.cos(a) * r2)}" y2="${f(C.y + Math.sin(a) * r2)}" />`,
      );
    }

    const fansMarkup = FANS.map((fan) => {
      const src = sources[fan.fi]!;
      return `
        <g class="vortex__fan" data-source="${fan.fi}" style="--fan: ${src.color}">
          ${fan.strands
            .map(
              (st, si) =>
                `<path class="vortex__strand${si === 1 ? " vortex__strand--core" : ""}" data-strand="${fan.fi}-${si}" d="${st.d}" stroke-width="${st.width}" />`,
            )
            .join("")}
        </g>`;
    }).join("");

    const bridgesMarkup = BRIDGES.map((br, bi) => {
      const src = sources[br.fi]!;
      return `<path class="vortex__bridge" data-bridge="${bi}" data-source="${br.fi}" d="${br.d}" stroke-width="1.5" style="--fan: ${src.color}" />`;
    }).join("");

    const sparksMarkup = FANS.map((fan) => {
      const src = sources[fan.fi]!;
      return `
        <g class="vortex__sparks" data-source="${fan.fi}">
          ${emberMarkup(src.color, `data-ember="${fan.fi}"`, 2.8)}
        </g>`;
    }).join("");

    svg.innerHTML = `
      ${sharedDefsMarkup(uid, sources[0].color, CROWN_R)}
      <circle class="vortex__backdrop" cx="${C.x}" cy="${C.y}" r="205" fill="url(#${uid}-glow)" style="opacity: 0" />
      <g class="vortex__halo" transform="rotate(0 ${C.x} ${C.y})" style="opacity: 0">
        ${haloLines.join("")}
      </g>
      <g class="vortex__fans">
        ${fansMarkup}
        <g class="vortex__bridges">${bridgesMarkup}</g>
      </g>
      ${crownMarkup(cg, uid, CROWN_R, C.x, C.y)}
      <g class="vortex__sparks-all">${sparksMarkup}</g>
    `;

    const strandRefs: StrandRef[] = [];
    const coreRefs: StrandRef[] = [];
    FANS.forEach((fan) => {
      fan.strands.forEach((_, si) => {
        const el = svg.querySelector<SVGPathElement>(
          `[data-strand="${fan.fi}-${si}"]`,
        )!;
        const len = el.getTotalLength();
        el.style.strokeDasharray = `${len}`;
        el.style.strokeDashoffset = `${len}`;
        const ref: StrandRef = {
          el,
          len,
          start: fan.gatherStart + (si - 1) * 60,
          dur: T.gatherDur,
          relStart: fan.releaseStart,
          relDur: T.releaseDur,
          progress: 0,
        };
        strandRefs.push(ref);
        if (si === 1) coreRefs[fan.fi] = ref;
      });
    });

    const bridgeRefs = BRIDGES.map((br, bi) => {
      const el = svg.querySelector<SVGPathElement>(`[data-bridge="${bi}"]`)!;
      const len = el.getTotalLength();
      el.style.strokeDasharray = `${len}`;
      el.style.strokeDashoffset = `${len}`;
      el.style.visibility = "hidden";
      return {
        el,
        len,
        a: coreRefs[br.fi]!,
        b: coreRefs[br.nextFi]!,
        attachFrac: br.attachFrac,
      };
    });

    const embers = FANS.map((fan) => ({
      el: svg.querySelector<SVGGElement>(`[data-ember="${fan.fi}"]`)!,
      route: fan.coreRoute,
      ref: coreRefs[fan.fi]!,
    }));

    const crownRefs = queryCrownRefs(svg);
    const crownGroup = svg.querySelector<SVGGElement>(".confluence-crown")!;
    const backdrop = svg.querySelector<SVGCircleElement>(".vortex__backdrop")!;
    const halo = svg.querySelector<SVGGElement>(".vortex__halo")!;
    const fansGroup = svg.querySelector<SVGGElement>(".vortex__fans")!;
    const sparksGroup = svg.querySelector<SVGGElement>(".vortex__sparks-all")!;
    const pithGlow = svg.querySelector<SVGCircleElement>(".confluence-pith-glow");
    const fanEls = [...svg.querySelectorAll<SVGGElement>(".vortex__fan")];
    const bridgeEls = [...svg.querySelectorAll<SVGPathElement>(".vortex__bridge")];
    const sparkGroups = [...svg.querySelectorAll<SVGGElement>(".vortex__sparks")];

    return {
      render(t) {
        const spin = (t * 0.0045) % 360;
        fansGroup.setAttribute(
          "transform",
          `rotate(${spin.toFixed(3)} ${C.x} ${C.y})`,
        );
        sparksGroup.setAttribute(
          "transform",
          `rotate(${spin.toFixed(3)} ${C.x} ${C.y})`,
        );
        crownGroup.setAttribute(
          "transform",
          `translate(${C.x} ${C.y}) rotate(${spin.toFixed(3)})`,
        );
        halo.setAttribute(
          "transform",
          `rotate(${(-t * 0.003).toFixed(3)} ${C.x} ${C.y})`,
        );

        const perSource = [0, 0, 0, 0];
        strandRefs.forEach((ref, index) => {
          const p = branchProgress(
            t,
            ref.start,
            ref.dur,
            ref.relStart,
            ref.relDur,
          );
          ref.progress = p;
          setDashState(ref.el, p, ref.len);
          if (index % 3 === 1) {
            perSource[Math.floor(index / 3)] = smoothstep(0.86, 0.995, p);
          }
        });

        for (const br of bridgeRefs) {
          const both = Math.min(br.a.progress, br.b.progress);
          const prog = easeOut(clamp((both - br.attachFrac) / 0.14, 0, 1));
          setDashState(br.el, prog, br.len);
        }

        for (const e of embers) {
          const p = e.ref.progress;
          const op = emberOpacity(p);
          if (op > 0) {
            const pos = sampleRoute(e.route, p);
            e.el.setAttribute("transform", `translate(${f(pos.x)} ${f(pos.y)})`);
          }
          e.el.style.opacity = op.toFixed(3);
        }

        const energy = clamp(
          perSource.reduce((a, b) => a + b, 0) / 4,
          0,
          1,
        );
        renderCrownNeon(crownRefs, cg, energy, pithGlow);
        backdrop.style.opacity = `${(smoothstep(0.1, 0.9, energy) * 0.85).toFixed(3)}`;
        halo.style.opacity = `${(smoothstep(0.15, 0.9, energy) * 0.85).toFixed(3)}`;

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
        bridgeEls.forEach((el) => {
          const i = Number(el.dataset.source);
          el.classList.toggle("is-dim", active !== null && active !== i);
          el.classList.toggle("is-focus", active === i);
        });
        sparkGroups.forEach((el, i) => {
          el.classList.toggle("is-dim", active !== null && active !== i);
        });
      },
    };
  },
};
