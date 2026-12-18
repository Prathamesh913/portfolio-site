import {
  branchProgress,
  buildCrown,
  buildRoute,
  clamp,
  crownMarkup,
  cubicD,
  easeOut,
  emberMarkup,
  emberOpacity,
  f,
  mulberry32,
  pointAtFraction,
  queryCrownRefs,
  renderCrownNeon,
  sampleCubic,
  sampleRoute,
  setDashState,
  sharedDefsMarkup,
  smoothstep,
  type Cubic,
  type Route,
} from "../geometry";
import type { ConfluenceVariantEngine } from "../types";

const C = { x: 450, y: 285 };
const CROWN_R = 48;
const R_EDGE = 255;
const R_JOIN = 130;
const ANGLES = [Math.PI, -Math.PI / 2, 0, Math.PI / 2] as const;

const T = {
  total: 10600,
  gatherBase: 220,
  gatherStride: 180,
  rootDur: 2250,
  channelStartOffset: 2050,
  channelDur: 1150,
  releaseBase: 6000,
  releaseStride: 100,
  releaseDur: 2200,
};

const CROWN_GEOM = buildCrown(CROWN_R, 0xc0ffee);

function buildFans() {
  return ANGLES.map((angle, fi) => {
    const rng = mulberry32(0x4a10 + fi * 977);
    const dir = { x: Math.cos(angle), y: Math.sin(angle) };
    const inward = { x: -dir.x, y: -dir.y };
    const tangent = { x: -dir.y, y: dir.x };
    const edge = { x: C.x + dir.x * R_EDGE, y: C.y + dir.y * R_EDGE };
    const junction = { x: C.x + dir.x * R_JOIN, y: C.y + dir.y * R_JOIN };
    const entry = {
      x: C.x + dir.x * (CROWN_R * 0.78),
      y: C.y + dir.y * (CROWN_R * 0.78),
    };

    const channelCubic: Cubic = [
      junction,
      {
        x: junction.x + inward.x * 40 + tangent.x * (rng() * 2 - 1) * 1.5,
        y: junction.y + inward.y * 40 + tangent.y * (rng() * 2 - 1) * 1.5,
      },
      {
        x: entry.x + dir.x * 38,
        y: entry.y + dir.y * 38,
      },
      entry,
    ];
    const channelD = cubicD(channelCubic);

    const spreads = [-78, -26, 26, 78];
    const roots = spreads.map((spread, k) => {
      const start = {
        x: edge.x + tangent.x * spread + inward.x * ((rng() * 2 - 1) * 4),
        y: edge.y + tangent.y * spread + inward.y * ((rng() * 2 - 1) * 4),
      };
      const end = {
        x: junction.x + inward.x * 3 + tangent.x * (spread * 0.025),
        y: junction.y + inward.y * 3 + tangent.y * (spread * 0.025),
      };
      const dist = Math.hypot(end.x - start.x, end.y - start.y);
      const cubic: Cubic = [
        start,
        {
          x: start.x + inward.x * dist * 0.4,
          y: start.y + inward.y * dist * 0.4,
        },
        {
          x: end.x + dir.x * dist * 0.38 + tangent.x * spread * 0.07,
          y: end.y + dir.y * dist * 0.38 + tangent.y * spread * 0.07,
        },
        end,
      ];
      const pts = sampleCubic(cubic, 24);
      const base = T.gatherBase + fi * T.gatherStride;
      return {
        k,
        d: cubicD(cubic),
        width: 3.5 - Math.abs(spread) * 0.008,
        pts,
        route: buildRoute(pts),
        gatherStart: base + k * 55 + (rng() * 2 - 1) * 10,
        releaseStart: T.releaseBase + fi * T.releaseStride + k * 35,
      };
    });

    const bridges = [];
    for (let k = 0; k < roots.length - 1; k += 1) {
      const aIndex = k % 2 === 0 ? k : k + 1;
      const bIndex = k % 2 === 0 ? k + 1 : k;
      const fracA = 0.42 + rng() * 0.14;
      const fracB = clamp(fracA + 0.12 + rng() * 0.08, 0.45, 0.78);
      const pA = pointAtFraction(roots[aIndex]!.pts, fracA);
      const pB = pointAtFraction(roots[bIndex]!.pts, fracB);
      const mid = {
        x: (pA.x + pB.x) * 0.5 + inward.x * 7,
        y: (pA.y + pB.y) * 0.5 + inward.y * 7,
      };
      bridges.push({
        aIndex,
        bIndex,
        attachFrac: Math.max(fracA, fracB),
        d: `M ${f(pA.x)} ${f(pA.y)} Q ${f(mid.x)} ${f(mid.y)}, ${f(pB.x)} ${f(pB.y)}`,
        width: 1.55,
      });
    }

    return {
      fi,
      channelD,
      roots,
      bridges,
      channelGatherStart:
        T.gatherBase + fi * T.gatherStride + T.channelStartOffset,
      channelReleaseStart: T.releaseBase + fi * T.releaseStride + 40,
    };
  });
}

const FANS = buildFans();

function phaseFor(t: number): string {
  if (t < 3800) return "Drawing in";
  if (t < T.releaseBase) return "Held";
  if (t < 8900) return "Releasing";
  return "Settling";
}

interface PathRef {
  el: SVGPathElement;
  hatch: SVGPathElement | null;
  len: number;
  start: number;
  dur: number;
  relStart: number;
  relDur: number;
  progress: number;
}

export const haloVariant: ConfluenceVariantEngine = {
  id: "halo",
  label: "Halo",
  description:
    "Four bridged root fans draw inward from the edges into carved channels and a turning engraved halo.",
  totalDuration: T.total,
  reducedMotionTime: 5000,
  initialPhase: "Drawing in",
  mount(svg, { uid, sources, onPhaseChange }) {
    const cg = CROWN_GEOM;
    let lastPhase = "";

    const haloLines: string[] = [];
    const count = 48;
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2;
      const r1 = i % 4 === 0 ? 70 : 74;
      const r2 = i % 4 === 0 ? 82 : 79;
      haloLines.push(
        `<line x1="${f(C.x + Math.cos(a) * r1)}" y1="${f(C.y + Math.sin(a) * r1)}" x2="${f(C.x + Math.cos(a) * r2)}" y2="${f(C.y + Math.sin(a) * r2)}" />`,
      );
    }

    const fansMarkup = FANS.map((fan) => {
      const src = sources[fan.fi]!;
      return `
        <g class="halo__fan" data-source="${fan.fi}" style="--fan: ${src.color}">
          <path class="halo__branch halo__channel" data-channel="${fan.fi}" d="${fan.channelD}" stroke-width="8.5" />
          <path class="halo__hatch" data-hatch="${fan.fi}" d="${fan.channelD}" stroke="url(#${uid}-hatch)" stroke-width="8.5" />
          ${fan.roots
            .map(
              (root) =>
                `<path class="halo__branch halo__root" data-root="${fan.fi}-${root.k}" d="${root.d}" stroke-width="${root.width}" />`,
            )
            .join("")}
          ${fan.bridges
            .map(
              (br, bi) =>
                `<path class="halo__branch halo__twig" data-bridge="${fan.fi}-${bi}" d="${br.d}" stroke-width="${br.width}" />`,
            )
            .join("")}
        </g>`;
    }).join("");

    const sparksMarkup = FANS.map((fan) => {
      const src = sources[fan.fi]!;
      return `
        <g class="halo__sparks" data-source="${fan.fi}">
          ${fan.roots
            .map((root) =>
              emberMarkup(src.color, `data-ember="${fan.fi}-${root.k}"`, 2.8),
            )
            .join("")}
        </g>`;
    }).join("");

    svg.innerHTML = `
      ${sharedDefsMarkup(uid, sources[0].color, CROWN_R, true)}
      <circle class="halo__backdrop" cx="${C.x}" cy="${C.y}" r="205" fill="url(#${uid}-glow)" style="opacity: 0" />
      <g class="halo__ring" transform="rotate(0 ${C.x} ${C.y})" style="opacity: 0">
        ${haloLines.join("")}
        <circle cx="${C.x}" cy="${C.y}" r="90" class="halo__orbit" />
      </g>
      <g class="halo__fans">${fansMarkup}</g>
      ${crownMarkup(cg, uid, CROWN_R, C.x, C.y)}
      <g class="halo__sparks-all">${sparksMarkup}</g>
    `;

    const paths: PathRef[] = [];
    const bridgeDefs: {
      el: SVGPathElement;
      len: number;
      a: PathRef;
      b: PathRef;
      attachFrac: number;
    }[] = [];
    const channelRefs: PathRef[] = [];
    const rootRefs: PathRef[][] = FANS.map(() => []);

    FANS.forEach((fan) => {
      const chEl = svg.querySelector<SVGPathElement>(`[data-channel="${fan.fi}"]`)!;
      const hatchEl = svg.querySelector<SVGPathElement>(`[data-hatch="${fan.fi}"]`)!;
      const chLen = chEl.getTotalLength();
      const chRef: PathRef = {
        el: chEl,
        hatch: hatchEl,
        len: chLen,
        start: fan.channelGatherStart,
        dur: T.channelDur,
        relStart: fan.channelReleaseStart,
        relDur: T.releaseDur,
        progress: 0,
      };
      chEl.style.strokeDasharray = `${chLen}`;
      chEl.style.strokeDashoffset = `${chLen}`;
      hatchEl.style.strokeDasharray = `${chLen}`;
      hatchEl.style.strokeDashoffset = `${chLen}`;
      channelRefs.push(chRef);
      paths.push(chRef);

      fan.roots.forEach((rt) => {
        const el = svg.querySelector<SVGPathElement>(
          `[data-root="${fan.fi}-${rt.k}"]`,
        )!;
        const len = el.getTotalLength();
        const ref: PathRef = {
          el,
          hatch: null,
          len,
          start: rt.gatherStart,
          dur: T.rootDur,
          relStart: rt.releaseStart,
          relDur: T.releaseDur,
          progress: 0,
        };
        el.style.strokeDasharray = `${len}`;
        el.style.strokeDashoffset = `${len}`;
        paths.push(ref);
        rootRefs[fan.fi]![rt.k] = ref;
      });

      fan.bridges.forEach((br, bi) => {
        const brEl = svg.querySelector<SVGPathElement>(
          `[data-bridge="${fan.fi}-${bi}"]`,
        );
        if (!brEl) return;
        const brLen = brEl.getTotalLength();
        brEl.style.strokeDasharray = `${brLen}`;
        brEl.style.strokeDashoffset = `${brLen}`;
        bridgeDefs.push({
          el: brEl,
          len: brLen,
          a: rootRefs[fan.fi]![br.aIndex]!,
          b: rootRefs[fan.fi]![br.bIndex]!,
          attachFrac: br.attachFrac,
        });
      });
    });

    const embers: { el: SVGGElement; route: Route; ref: PathRef }[] =
      FANS.flatMap((fan) =>
        fan.roots.map((rt) => ({
          el: svg.querySelector<SVGGElement>(`[data-ember="${fan.fi}-${rt.k}"]`)!,
          route: rt.route,
          ref: rootRefs[fan.fi]![rt.k]!,
        })),
      );

    const crownRefs = queryCrownRefs(svg);
    const backdrop = svg.querySelector<SVGCircleElement>(".halo__backdrop")!;
    const haloRing = svg.querySelector<SVGGElement>(".halo__ring")!;
    const pithGlow = svg.querySelector<SVGCircleElement>(".confluence-pith-glow");
    const fanEls = [...svg.querySelectorAll<SVGGElement>(".halo__fan")];
    const sparkGroups = [...svg.querySelectorAll<SVGGElement>(".halo__sparks")];

    return {
      render(t) {
        for (const p of paths) {
          const prog = branchProgress(t, p.start, p.dur, p.relStart, p.relDur);
          p.progress = prog;
          setDashState(p.el, prog, p.len);
          if (p.hatch) setDashState(p.hatch, prog, p.len);
        }
        for (const br of bridgeDefs) {
          const both = Math.min(br.a.progress, br.b.progress);
          const prog = easeOut(clamp((both - br.attachFrac) / 0.22, 0, 1));
          setDashState(br.el, prog, br.len);
        }

        const energyPerSource = [0, 0, 0, 0];
        for (let fi = 0; fi < 4; fi += 1) {
          let sum = 0;
          const chProgress = channelRefs[fi]!.progress;
          for (let k = 0; k < 4; k += 1) {
            const e = embers[fi * 4 + k]!;
            const p = e.ref.progress;
            sum += smoothstep(0.88, 0.995, p);
            const op = emberOpacity(p);
            if (op > 0) {
              const pos = sampleRoute(e.route, p);
              e.el.setAttribute("transform", `translate(${f(pos.x)} ${f(pos.y)})`);
            }
            e.el.style.opacity = op.toFixed(3);
          }
          energyPerSource[fi] = (sum / 4) * smoothstep(0.76, 0.99, chProgress);
        }

        const energy = clamp(
          energyPerSource.reduce((a, b) => a + b, 0) / 4,
          0,
          1,
        );
        renderCrownNeon(crownRefs, cg, energy, pithGlow);
        const eOut = smoothstep(0.05, 0.9, energy);
        backdrop.style.opacity = `${(smoothstep(0.1, 0.9, energy) * 0.85).toFixed(3)}`;
        haloRing.style.opacity = `${(eOut * 0.9).toFixed(3)}`;
        haloRing.setAttribute(
          "transform",
          `rotate(${((t * 0.006) % 360).toFixed(2)} ${C.x} ${C.y})`,
        );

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
        sparkGroups.forEach((el, i) => {
          el.classList.toggle("is-dim", active !== null && active !== i);
        });
      },
    };
  },
};
