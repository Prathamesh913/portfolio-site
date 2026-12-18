import {
  branchProgress,
  buildCrown,
  buildRoute,
  clamp,
  crownMarkup,
  cubicD,
  easeInOut,
  emberMarkup,
  emberOpacity,
  f,
  mulberry32,
  pointAtFraction,
  polylineD,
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
const CROWN_R = 50;
const R_EDGE = 255;
const R_RING = 110;
const ARC_HALF = Math.PI / 2;
const ARC_N = 28;
const ANGLES = [Math.PI, -Math.PI / 2, 0, Math.PI / 2] as const;

const T = {
  total: 11500,
  feedBase: 200,
  feedStride: 160,
  feedDur: 2000,
  arcOffset: 1900,
  arcDur: 1650,
  spokeOffset: 2850,
  spokeDur: 1200,
  releaseBase: 6900,
  releaseStride: 100,
  spokeRelDur: 1600,
  arcRelDur: 1800,
  feedRelDur: 2200,
};

const CROWN_GEOM = buildCrown(CROWN_R, 0xc0ffee);

function buildFans() {
  return ANGLES.map((angle, fi) => {
    const rng = mulberry32(0x77aa + fi * 613);
    const dir = { x: Math.cos(angle), y: Math.sin(angle) };
    const inward = { x: -dir.x, y: -dir.y };
    const tangent = { x: -dir.y, y: dir.x };
    const edgeCenter = { x: C.x + dir.x * R_EDGE, y: C.y + dir.y * R_EDGE };
    const ringCenter = { x: C.x + dir.x * R_RING, y: C.y + dir.y * R_RING };
    const entryCenter = {
      x: C.x + dir.x * (CROWN_R * 0.78),
      y: C.y + dir.y * (CROWN_R * 0.78),
    };

    const feeds = [-24, 0, 24].map((spread, si) => {
      const start = {
        x: edgeCenter.x + tangent.x * spread + inward.x * ((rng() * 2 - 1) * 3),
        y: edgeCenter.y + tangent.y * spread + inward.y * ((rng() * 2 - 1) * 3),
      };
      const end = {
        x: ringCenter.x + tangent.x * spread * 0.04,
        y: ringCenter.y + tangent.y * spread * 0.04,
      };
      const dist = Math.hypot(end.x - start.x, end.y - start.y);
      const cubic: Cubic = [
        start,
        {
          x: start.x + inward.x * dist * 0.33 + tangent.x * spread * 0.55,
          y: start.y + inward.y * dist * 0.33 + tangent.y * spread * 0.55,
        },
        {
          x: end.x + dir.x * dist * 0.34 - tangent.x * spread * 0.14,
          y: end.y + dir.y * dist * 0.34 - tangent.y * spread * 0.14,
        },
        end,
      ];
      const pts = sampleCubic(cubic, 22);
      return {
        si,
        d: cubicD(cubic),
        pts,
        route: buildRoute(pts),
        width: si === 1 ? 2.8 : 1.6,
      };
    });

    const bridges = [];
    for (let k = 0; k < 2; k += 1) {
      const fracA = 0.36 + k * 0.24 + rng() * 0.06;
      const fracB = clamp(fracA + 0.14, 0.4, 0.82);
      const pA = pointAtFraction(feeds[k]!.pts, fracA);
      const pB = pointAtFraction(feeds[k + 1]!.pts, fracB);
      const mid = {
        x: (pA.x + pB.x) * 0.5 + inward.x * 6,
        y: (pA.y + pB.y) * 0.5 + inward.y * 6,
      };
      bridges.push({
        aIndex: k,
        bIndex: k + 1,
        attachFrac: Math.max(fracA, fracB),
        d: `M ${f(pA.x)} ${f(pA.y)} Q ${f(mid.x)} ${f(mid.y)}, ${f(pB.x)} ${f(pB.y)}`,
        width: 1.3,
      });
    }

    const arcs: {
      hand: number;
      si: number;
      d: string;
      route: Route | null;
      width: number;
    }[] = [];
    [-1, 1].forEach((hand) => {
      for (let si = 0; si < 3; si += 1) {
        const baseOffset = (si - 1) * 4.5;
        const pts = [];
        for (let j = 0; j < ARC_N; j += 1) {
          const u = j / (ARC_N - 1);
          const a = angle + hand * u * ARC_HALF;
          const env = Math.sin(u * Math.PI);
          const offset = baseOffset * env;
          const wave =
            4.5 * Math.sin(u * Math.PI * 2.4 + fi * 0.9 + si * 0.7) * env;
          const r = R_RING + offset + wave;
          pts.push({
            x: C.x + Math.cos(a) * r,
            y: C.y + Math.sin(a) * r,
          });
        }
        arcs.push({
          hand,
          si,
          d: polylineD(pts),
          route: si === 1 ? buildRoute(pts) : null,
          width: si === 1 ? 2.6 : 1.5,
        });
      }
    });

    const spokes = [-1, 0, 1].map((_, si) => {
      const sway = (si - 1) * 8;
      const dist = R_RING - CROWN_R * 0.78;
      const cubic: Cubic = [
        ringCenter,
        {
          x: ringCenter.x + inward.x * dist * 0.36 + tangent.x * sway,
          y: ringCenter.y + inward.y * dist * 0.36 + tangent.y * sway,
        },
        {
          x: entryCenter.x + dir.x * dist * 0.34 - tangent.x * sway * 0.45,
          y: entryCenter.y + dir.y * dist * 0.34 - tangent.y * sway * 0.45,
        },
        entryCenter,
      ];
      const pts = sampleCubic(cubic, 20);
      return {
        si,
        d: cubicD(cubic),
        route: si === 1 ? buildRoute(pts) : null,
        width: si === 1 ? 2.6 : 1.45,
      };
    });

    return {
      fi,
      feeds,
      bridges,
      arcs,
      spokes,
      feedStart: T.feedBase + fi * T.feedStride,
      arcStart: T.feedBase + fi * T.feedStride + T.arcOffset,
      spokeStart: T.feedBase + fi * T.feedStride + T.spokeOffset,
      feedRelease: T.releaseBase + fi * T.releaseStride,
      arcRelease: T.releaseBase + fi * T.releaseStride + 60,
      spokeRelease: T.releaseBase + fi * T.releaseStride - 40,
    };
  });
}

const FANS = buildFans();

function phaseFor(t: number): string {
  if (t < 4230) return "Binding";
  if (t < T.releaseBase) return "Held";
  if (t < 9500) return "Unbinding";
  return "Settling";
}

interface PathRef {
  el: SVGPathElement;
  len: number;
  start: number;
  dur: number;
  relStart: number;
  relDur: number;
  progress: number;
}

export const wreathVariant: ConfluenceVariantEngine = {
  id: "wreath",
  label: "Wreath",
  description:
    "Four bridged feeds weave a shared circular wreath and send inner spokes directly into the central knot.",
  totalDuration: T.total,
  reducedMotionTime: 5500,
  initialPhase: "Binding",
  mount(svg, { uid, sources, onPhaseChange }) {
    const cg = CROWN_GEOM;
    let lastPhase = "";

    const haloLines: string[] = [];
    for (let i = 0; i < 52; i += 1) {
      const a = (i / 52) * Math.PI * 2;
      const r1 = i % 4 === 0 ? 124 : 128;
      const r2 = i % 4 === 0 ? 136 : 132;
      haloLines.push(
        `<line x1="${f(C.x + Math.cos(a) * r1)}" y1="${f(C.y + Math.sin(a) * r1)}" x2="${f(C.x + Math.cos(a) * r2)}" y2="${f(C.y + Math.sin(a) * r2)}" />`,
      );
    }

    const feedsMarkup = FANS.map((fan) => {
      const src = sources[fan.fi]!;
      return `
        <g class="wreath__feeds" data-source="${fan.fi}" style="--fan: ${src.color}">
          ${fan.feeds
            .map(
              (feed) =>
                `<path class="wreath__path wreath__feed" data-feed="${fan.fi}-${feed.si}" d="${feed.d}" stroke-width="${feed.width}" />`,
            )
            .join("")}
          ${fan.bridges
            .map(
              (br, bi) =>
                `<path class="wreath__path wreath__twig" data-bridge="${fan.fi}-${bi}" d="${br.d}" stroke-width="${br.width}" />`,
            )
            .join("")}
        </g>`;
    }).join("");

    const arcsMarkup = FANS.map((fan) => {
      const src = sources[fan.fi]!;
      return `
        <g class="wreath__arcs" data-source="${fan.fi}" style="--fan: ${src.color}">
          ${fan.arcs
            .map(
              (arc, ai) =>
                `<path class="wreath__path wreath__arc" data-arc="${fan.fi}-${ai}" d="${arc.d}" stroke-width="${arc.width}" />`,
            )
            .join("")}
        </g>`;
    }).join("");

    const spokesMarkup = FANS.map((fan) => {
      const src = sources[fan.fi]!;
      return `
        <g class="wreath__spokes" data-source="${fan.fi}" style="--fan: ${src.color}">
          ${fan.spokes
            .map(
              (sp, si) =>
                `<path class="wreath__path wreath__spoke" data-spoke="${fan.fi}-${si}" d="${sp.d}" stroke-width="${sp.width}" />`,
            )
            .join("")}
        </g>`;
    }).join("");

    const sparksMarkup = FANS.map((fan) => {
      const src = sources[fan.fi]!;
      return `
        <g class="wreath__sparks" data-source="${fan.fi}">
          ${[0, 1, 2, 3]
            .map((k) =>
              emberMarkup(src.color, `data-ember="${fan.fi}-${k}"`, 2.8),
            )
            .join("")}
        </g>`;
    }).join("");

    svg.innerHTML = `
      ${sharedDefsMarkup(uid, sources[0].color, CROWN_R)}
      <circle class="wreath__backdrop" cx="${C.x}" cy="${C.y}" r="210" fill="url(#${uid}-glow)" style="opacity: 0" />
      <g class="wreath__halo" transform="rotate(0 ${C.x} ${C.y})" style="opacity: 0">
        ${haloLines.join("")}
        <circle cx="${C.x}" cy="${C.y}" r="144" class="wreath__orbit" />
      </g>
      <g class="wreath__feeds-all">${feedsMarkup}</g>
      <g class="wreath__arcs-all">${arcsMarkup}</g>
      <g class="wreath__spokes-all">${spokesMarkup}</g>
      ${crownMarkup(cg, uid, CROWN_R, C.x, C.y)}
      <g class="wreath__sparks-all">${sparksMarkup}</g>
    `;

    const feedRefs: PathRef[] = [];
    const arcRefs: PathRef[] = [];
    const spokeRefs: PathRef[] = [];
    const bridgeDefs: {
      el: SVGPathElement;
      len: number;
      a: PathRef;
      b: PathRef;
      attachFrac: number;
    }[] = [];
    const sourceRefs = FANS.map(() => ({
      feedCore: null as PathRef | null,
      spokeCore: null as PathRef | null,
      arcLeft: null as PathRef | null,
      arcRight: null as PathRef | null,
    }));

    FANS.forEach((fan) => {
      const fanFeedRefs: PathRef[] = [];
      fan.feeds.forEach((_, si) => {
        const el = svg.querySelector<SVGPathElement>(
          `[data-feed="${fan.fi}-${si}"]`,
        )!;
        const len = el.getTotalLength();
        el.style.strokeDasharray = `${len}`;
        el.style.strokeDashoffset = `${len}`;
        const ref: PathRef = {
          el,
          len,
          start: fan.feedStart + si * 55,
          dur: T.feedDur,
          relStart: fan.feedRelease + si * 35,
          relDur: T.feedRelDur,
          progress: 0,
        };
        feedRefs.push(ref);
        fanFeedRefs[si] = ref;
        if (si === 1) sourceRefs[fan.fi]!.feedCore = ref;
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
          a: fanFeedRefs[br.aIndex]!,
          b: fanFeedRefs[br.bIndex]!,
          attachFrac: br.attachFrac,
        });
      });

      fan.arcs.forEach((arc, ai) => {
        const el = svg.querySelector<SVGPathElement>(
          `[data-arc="${fan.fi}-${ai}"]`,
        )!;
        const len = el.getTotalLength();
        el.style.strokeDasharray = `${len}`;
        el.style.strokeDashoffset = `${len}`;
        const ref: PathRef = {
          el,
          len,
          start: fan.arcStart + arc.si * 45 + (arc.hand > 0 ? 60 : 0),
          dur: T.arcDur,
          relStart: fan.arcRelease + (arc.hand > 0 ? 50 : 0),
          relDur: T.arcRelDur,
          progress: 0,
        };
        arcRefs.push(ref);
        if (arc.si === 1 && arc.hand < 0) sourceRefs[fan.fi]!.arcLeft = ref;
        if (arc.si === 1 && arc.hand > 0) sourceRefs[fan.fi]!.arcRight = ref;
      });

      fan.spokes.forEach((_, si) => {
        const el = svg.querySelector<SVGPathElement>(
          `[data-spoke="${fan.fi}-${si}"]`,
        )!;
        const len = el.getTotalLength();
        el.style.strokeDasharray = `${len}`;
        el.style.strokeDashoffset = `${len}`;
        const ref: PathRef = {
          el,
          len,
          start: fan.spokeStart + si * 40,
          dur: T.spokeDur,
          relStart: fan.spokeRelease + si * 25,
          relDur: T.spokeRelDur,
          progress: 0,
        };
        spokeRefs.push(ref);
        if (si === 1) sourceRefs[fan.fi]!.spokeCore = ref;
      });
    });

    const embers: { el: SVGGElement; route: Route; ref: PathRef | null }[] = [];
    FANS.forEach((fan) => {
      embers.push({
        el: svg.querySelector<SVGGElement>(`[data-ember="${fan.fi}-0"]`)!,
        route: fan.feeds[1]!.route,
        ref: sourceRefs[fan.fi]!.feedCore,
      });
      fan.arcs
        .filter((arc) => arc.si === 1)
        .forEach((arc, idx) => {
          embers.push({
            el: svg.querySelector<SVGGElement>(
              `[data-ember="${fan.fi}-${idx + 1}"]`,
            )!,
            route: arc.route!,
            ref:
              idx === 0
                ? sourceRefs[fan.fi]!.arcLeft
                : sourceRefs[fan.fi]!.arcRight,
          });
        });
      embers.push({
        el: svg.querySelector<SVGGElement>(`[data-ember="${fan.fi}-3"]`)!,
        route: fan.spokes[1]!.route!,
        ref: sourceRefs[fan.fi]!.spokeCore,
      });
    });

    const crownRefs = queryCrownRefs(svg);
    const backdrop = svg.querySelector<SVGCircleElement>(".wreath__backdrop")!;
    const halo = svg.querySelector<SVGGElement>(".wreath__halo")!;
    const pithGlow = svg.querySelector<SVGCircleElement>(".confluence-pith-glow");
    const feedGroups = [...svg.querySelectorAll<SVGGElement>(".wreath__feeds")];
    const arcGroups = [...svg.querySelectorAll<SVGGElement>(".wreath__arcs")];
    const spokeGroups = [...svg.querySelectorAll<SVGGElement>(".wreath__spokes")];
    const sparkGroups = [...svg.querySelectorAll<SVGGElement>(".wreath__sparks")];

    return {
      render(t) {
        for (const ref of [...feedRefs, ...arcRefs, ...spokeRefs]) {
          const p = branchProgress(
            t,
            ref.start,
            ref.dur,
            ref.relStart,
            ref.relDur,
          );
          ref.progress = p;
          setDashState(ref.el, p, ref.len);
        }
        for (const br of bridgeDefs) {
          const both = Math.min(br.a.progress, br.b.progress);
          const prog = easeInOut(clamp((both - br.attachFrac) / 0.22, 0, 1));
          setDashState(br.el, prog, br.len);
        }

        for (const e of embers) {
          const p = e.ref ? e.ref.progress : 0;
          const op = emberOpacity(p);
          if (op > 0) {
            const pos = sampleRoute(e.route, p);
            e.el.setAttribute("transform", `translate(${f(pos.x)} ${f(pos.y)})`);
          }
          e.el.style.opacity = op.toFixed(3);
        }

        const perSource = FANS.map((_, i) => {
          const s = sourceRefs[i]!;
          const feedP = s.feedCore ? s.feedCore.progress : 0;
          const spokeP = s.spokeCore ? s.spokeCore.progress : 0;
          return smoothstep(0.55, 0.98, feedP) * smoothstep(0.75, 0.99, spokeP);
        });

        const energy = clamp(
          perSource.reduce((a, b) => a + b, 0) / 4,
          0,
          1,
        );
        renderCrownNeon(crownRefs, cg, energy, pithGlow);
        backdrop.style.opacity = `${(smoothstep(0.1, 0.9, energy) * 0.85).toFixed(3)}`;
        halo.style.opacity = `${(smoothstep(0.15, 0.9, energy) * 0.85).toFixed(3)}`;
        halo.setAttribute(
          "transform",
          `rotate(${((t * 0.0025) % 360).toFixed(2)} ${C.x} ${C.y})`,
        );

        const phase = phaseFor(t);
        if (phase !== lastPhase) {
          lastPhase = phase;
          onPhaseChange(phase);
        }
      },

      applyFocus(active) {
        [...feedGroups, ...arcGroups, ...spokeGroups].forEach((group) => {
          const i = Number(group.dataset.source);
          group.classList.toggle("is-dim", active !== null && active !== i);
          group.classList.toggle("is-focus", active === i);
        });
        sparkGroups.forEach((el, i) => {
          el.classList.toggle("is-dim", active !== null && active !== i);
        });
      },
    };
  },
};
