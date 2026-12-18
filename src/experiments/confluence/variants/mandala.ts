import {
  branchProgress,
  buildCrown,
  buildRoute,
  clamp,
  crownMarkup,
  cubicD,
  emberMarkup,
  emberOpacity,
  f,
  mulberry32,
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
const CROWN_R = 46;
const R_EDGE = 262;
const ARC_HALF = Math.PI / 4;
const ARC_N = 22;
const ANGLES = [
  -Math.PI * 0.75,
  -Math.PI * 0.25,
  Math.PI * 0.25,
  Math.PI * 0.75,
] as const;

const RINGS = [
  {
    r: 154,
    gatherBase: 2000,
    gatherStride: 80,
    dur: 1200,
    relBase: 8100,
    relDur: 1400,
    spin: 0,
  },
  {
    r: 118,
    gatherBase: 3200,
    gatherStride: 70,
    dur: 1150,
    relBase: 7850,
    relDur: 1300,
    spin: 0.0016,
  },
  {
    r: 80,
    gatherBase: 4350,
    gatherStride: 60,
    dur: 1050,
    relBase: 7600,
    relDur: 1200,
    spin: -0.0022,
  },
] as const;

const BRIDGES = [
  {
    r0: 154,
    r1: 118,
    gatherBase: 2550,
    gatherStride: 90,
    dur: 750,
    relBase: 7950,
    relDur: 1200,
  },
  {
    r0: 118,
    r1: 80,
    gatherBase: 3700,
    gatherStride: 80,
    dur: 750,
    relBase: 7700,
    relDur: 1200,
  },
  {
    r0: 80,
    r1: CROWN_R * 0.78,
    gatherBase: 4850,
    gatherStride: 70,
    dur: 850,
    relBase: 7450,
    relDur: 1200,
  },
] as const;

const T = {
  total: 12200,
  feedBase: 200,
  feedStride: 140,
  feedDur: 1900,
  feedReleaseBase: 8200,
  feedReleaseStride: 100,
  feedReleaseDur: 2000,
};

const CROWN_GEOM = buildCrown(CROWN_R, 0xc0ffee);

function buildFeeds() {
  return ANGLES.map((angle, fi) => {
    const rng = mulberry32(0x3a11 + fi * 811);
    const dir = { x: Math.cos(angle), y: Math.sin(angle) };
    const inward = { x: -dir.x, y: -dir.y };
    const tangent = { x: -dir.y, y: dir.x };
    const edgeCenter = { x: C.x + dir.x * R_EDGE, y: C.y + dir.y * R_EDGE };
    const ringCenter = {
      x: C.x + dir.x * RINGS[0].r,
      y: C.y + dir.y * RINGS[0].r,
    };

    const strands = [-22, 0, 22].map((spread, si) => {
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
          x: start.x + inward.x * dist * 0.32 + tangent.x * spread * 0.5,
          y: start.y + inward.y * dist * 0.32 + tangent.y * spread * 0.5,
        },
        {
          x: end.x + dir.x * dist * 0.32 - tangent.x * spread * 0.14,
          y: end.y + dir.y * dist * 0.32 - tangent.y * spread * 0.14,
        },
        end,
      ];
      const pts = sampleCubic(cubic, 20);
      return {
        si,
        d: cubicD(cubic),
        route: buildRoute(pts),
        width: si === 1 ? 2.7 : 1.5,
      };
    });

    const radialBridges = BRIDGES.map((cfg, bi) => {
      const p0 = { x: C.x + dir.x * cfg.r0, y: C.y + dir.y * cfg.r0 };
      const p1 = { x: C.x + dir.x * cfg.r1, y: C.y + dir.y * cfg.r1 };
      const dist = cfg.r0 - cfg.r1;
      const lanes = [0, 1].map((si) => {
        const sway = (si === 0 ? 1 : -1) * (bi === 2 ? 6.5 : 5.2);
        const cubic: Cubic = [
          p0,
          {
            x: p0.x + inward.x * dist * 0.35 + tangent.x * sway,
            y: p0.y + inward.y * dist * 0.35 + tangent.y * sway,
          },
          {
            x: p1.x + dir.x * dist * 0.35 - tangent.x * sway * 0.6,
            y: p1.y + dir.y * dist * 0.35 - tangent.y * sway * 0.6,
          },
          p1,
        ];
        const pts = sampleCubic(cubic, 16);
        return {
          si,
          d: cubicD(cubic),
          route: si === 0 ? buildRoute(pts) : null,
          width: si === 0 ? 2.4 : 1.35,
        };
      });
      return {
        bi,
        lanes,
        start: cfg.gatherBase + fi * cfg.gatherStride,
        dur: cfg.dur,
        relStart: cfg.relBase + fi * 40,
        relDur: cfg.relDur,
      };
    });

    return {
      fi,
      strands,
      radialBridges,
      start: T.feedBase + fi * T.feedStride,
      releaseStart: T.feedReleaseBase + fi * T.feedReleaseStride,
    };
  });
}

function buildRings() {
  return RINGS.map((ring, ri) =>
    ANGLES.map((angle, fi) => {
      const halves = [-1, 1].map((hand) => {
        const strands = [0, 1].map((si) => {
          const pts = [];
          for (let j = 0; j < ARC_N; j += 1) {
            const u = j / (ARC_N - 1);
            const a = angle + hand * u * ARC_HALF;
            const offset = (si === 0 ? -1 : 1) * 3.1 * Math.cos(u * Math.PI);
            const wave =
              2.6 *
              Math.sin(u * Math.PI * 2 + fi * 0.9 + ri * 1.3 + si * 0.6) *
              Math.sin(u * Math.PI);
            const r = ring.r + offset + wave;
            pts.push({
              x: C.x + Math.cos(a) * r,
              y: C.y + Math.sin(a) * r,
            });
          }
          return {
            si,
            d: polylineD(pts),
            route: si === 0 ? buildRoute(pts) : null,
            width: si === 0 ? 2.3 : 1.65,
          };
        });
        return {
          hand,
          strands,
          start: ring.gatherBase + fi * ring.gatherStride + (hand > 0 ? 50 : 0),
        };
      });
      return { fi, halves };
    }),
  );
}

const FEEDS = buildFeeds();
const RING_DATA = buildRings();

function phaseFor(t: number): string {
  if (t < 5900) return "Gathering";
  if (t < 7500) return "Held";
  if (t < 9800) return "Unbinding";
  return "Settling";
}

interface PathRef {
  fi: number;
  si: number;
  bi?: number;
  el: SVGPathElement;
  len: number;
  start: number;
  dur: number;
  relStart: number;
  relDur: number;
  progress: number;
}

export const mandalaVariant: ConfluenceVariantEngine = {
  id: "mandala",
  label: "Mandala",
  description:
    "Diagonal root spines thread three counter-rotating braided rings straight into the glowing central knot.",
  totalDuration: T.total,
  reducedMotionTime: 6500,
  initialPhase: "Gathering",
  mount(svg, { uid, sources, onPhaseChange }) {
    const cg = CROWN_GEOM;
    let lastPhase = "";

    const haloLines: string[] = [];
    for (let i = 0; i < 64; i += 1) {
      const a = (i / 64) * Math.PI * 2;
      const r1 = i % 4 === 0 ? 168 : 172;
      const r2 = i % 4 === 0 ? 180 : 176;
      haloLines.push(
        `<line x1="${f(C.x + Math.cos(a) * r1)}" y1="${f(C.y + Math.sin(a) * r1)}" x2="${f(C.x + Math.cos(a) * r2)}" y2="${f(C.y + Math.sin(a) * r2)}" />`,
      );
    }

    const feedsMarkup = FEEDS.map((feed) => {
      const src = sources[feed.fi]!;
      return `
        <g class="mandala__group" data-source="${feed.fi}" style="--fan: ${src.color}">
          ${feed.strands
            .map(
              (st) =>
                `<path class="mandala__path mandala__feed" data-feed="${feed.fi}-${st.si}" d="${st.d}" stroke-width="${st.width}" />`,
            )
            .join("")}
          ${feed.radialBridges
            .map((br) =>
              br.lanes
                .map(
                  (lane) =>
                    `<path class="mandala__path mandala__bridge" data-bridge="${feed.fi}-${br.bi}-${lane.si}" d="${lane.d}" stroke-width="${lane.width}" />`,
                )
                .join(""),
            )
            .join("")}
        </g>`;
    }).join("");

    const ringsMarkup = RING_DATA.map(
      (ringSources, ri) => `
        <g class="mandala__ring" data-ring="${ri}">
          ${ringSources
            .map((srcFan) => {
              const src = sources[srcFan.fi]!;
              return `
                <g class="mandala__group" data-source="${srcFan.fi}" style="--fan: ${src.color}">
                  ${srcFan.halves
                    .map((half, hi) =>
                      half.strands
                        .map(
                          (st, si) =>
                            `<path class="mandala__path mandala__arc" data-arc="${ri}-${srcFan.fi}-${hi}-${si}" d="${st.d}" stroke-width="${st.width}" />`,
                        )
                        .join(""),
                    )
                    .join("")}
                </g>`;
            })
            .join("")}
        </g>`,
    ).join("");

    const sparksMarkup = FEEDS.map((feed) => {
      const src = sources[feed.fi]!;
      return `
        <g class="mandala__sparks" data-source="${feed.fi}">
          ${[0, 1, 2, 3, 4]
            .map((k) =>
              emberMarkup(src.color, `data-ember="${feed.fi}-${k}"`, 2.8),
            )
            .join("")}
        </g>`;
    }).join("");

    svg.innerHTML = `
      ${sharedDefsMarkup(uid, sources[0].color, CROWN_R)}
      <circle class="mandala__backdrop" cx="${C.x}" cy="${C.y}" r="215" fill="url(#${uid}-glow)" style="opacity: 0" />
      <g class="mandala__halo" transform="rotate(0 ${C.x} ${C.y})" style="opacity: 0">
        ${haloLines.join("")}
        <circle cx="${C.x}" cy="${C.y}" r="188" class="mandala__orbit" />
      </g>
      <g class="mandala__feeds-all">${feedsMarkup}</g>
      <g class="mandala__rings">${ringsMarkup}</g>
      ${crownMarkup(cg, uid, CROWN_R, C.x, C.y)}
      <g class="mandala__sparks-all">${sparksMarkup}</g>
    `;

    const feedRefs: PathRef[] = [];
    const bridgeRefs: PathRef[] = [];
    FEEDS.forEach((feed) => {
      feed.strands.forEach((st, si) => {
        const el = svg.querySelector<SVGPathElement>(
          `[data-feed="${feed.fi}-${st.si}"]`,
        )!;
        const len = el.getTotalLength();
        el.style.strokeDasharray = `${len}`;
        el.style.strokeDashoffset = `${len}`;
        feedRefs.push({
          fi: feed.fi,
          si: st.si,
          el,
          len,
          start: feed.start + si * 50,
          dur: T.feedDur,
          relStart: feed.releaseStart + si * 35,
          relDur: T.feedReleaseDur,
          progress: 0,
        });
      });

      feed.radialBridges.forEach((br) => {
        br.lanes.forEach((lane) => {
          const el = svg.querySelector<SVGPathElement>(
            `[data-bridge="${feed.fi}-${br.bi}-${lane.si}"]`,
          )!;
          const len = el.getTotalLength();
          el.style.strokeDasharray = `${len}`;
          el.style.strokeDashoffset = `${len}`;
          bridgeRefs.push({
            fi: feed.fi,
            bi: br.bi,
            si: lane.si,
            el,
            len,
            start: br.start + lane.si * 45,
            dur: br.dur,
            relStart: br.relStart + lane.si * 30,
            relDur: br.relDur,
            progress: 0,
          });
        });
      });
    });

    const arcRefs: PathRef[] = [];
    RING_DATA.forEach((ringSources, ri) => {
      ringSources.forEach((srcFan) => {
        srcFan.halves.forEach((half, hi) => {
          half.strands.forEach((_, si) => {
            const el = svg.querySelector<SVGPathElement>(
              `[data-arc="${ri}-${srcFan.fi}-${hi}-${si}"]`,
            )!;
            const len = el.getTotalLength();
            el.style.strokeDasharray = `${len}`;
            el.style.strokeDashoffset = `${len}`;
            arcRefs.push({
              fi: srcFan.fi,
              si,
              el,
              len,
              start: half.start + si * 35,
              dur: RINGS[ri]!.dur,
              relStart: RINGS[ri]!.relBase + srcFan.fi * 45 + hi * 40,
              relDur: RINGS[ri]!.relDur,
              progress: 0,
            });
          });
        });
      });
    });

    const embers: { el: SVGGElement; route: Route; ref: PathRef | undefined }[] =
      [];
    FEEDS.forEach((feed) => {
      const feedRef = feedRefs.find((r) => r.fi === feed.fi && r.si === 1);
      embers.push({
        el: svg.querySelector<SVGGElement>(`[data-ember="${feed.fi}-0"]`)!,
        route: feed.strands[1]!.route,
        ref: feedRef,
      });
      RING_DATA[0]![feed.fi]!.halves.forEach((half, hi) => {
        const arcRef = arcRefs.find(
          (r) =>
            r.fi === feed.fi &&
            r.si === 0 &&
            r.el.dataset.arc?.startsWith(`0-${feed.fi}-${hi}-`),
        );
        embers.push({
          el: svg.querySelector<SVGGElement>(
            `[data-ember="${feed.fi}-${hi + 1}"]`,
          )!,
          route: half.strands[0]!.route!,
          ref: arcRef,
        });
      });
      const innerBr1 = bridgeRefs.find(
        (r) => r.fi === feed.fi && r.bi === 1 && r.si === 0,
      );
      const innerBr2 = bridgeRefs.find(
        (r) => r.fi === feed.fi && r.bi === 2 && r.si === 0,
      );
      embers.push({
        el: svg.querySelector<SVGGElement>(`[data-ember="${feed.fi}-3"]`)!,
        route: feed.radialBridges[1]!.lanes[0]!.route!,
        ref: innerBr1,
      });
      embers.push({
        el: svg.querySelector<SVGGElement>(`[data-ember="${feed.fi}-4"]`)!,
        route: feed.radialBridges[2]!.lanes[0]!.route!,
        ref: innerBr2,
      });
    });

    const crownRefs = queryCrownRefs(svg);
    const backdrop = svg.querySelector<SVGCircleElement>(".mandala__backdrop")!;
    const halo = svg.querySelector<SVGGElement>(".mandala__halo")!;
    const ringGroups = [...svg.querySelectorAll<SVGGElement>(".mandala__ring")];
    const pithGlow = svg.querySelector<SVGCircleElement>(".confluence-pith-glow");
    const groups = [...svg.querySelectorAll<SVGGElement>(".mandala__group")];
    const sparkGroups = [...svg.querySelectorAll<SVGGElement>(".mandala__sparks")];

    return {
      render(t) {
        for (const ref of [...feedRefs, ...bridgeRefs, ...arcRefs]) {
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

        ringGroups.forEach((group, ri) => {
          const speed = RINGS[ri]!.spin;
          group.setAttribute(
            "transform",
            `rotate(${(t * speed).toFixed(3)} ${C.x} ${C.y})`,
          );
        });
        halo.setAttribute(
          "transform",
          `rotate(${((t * 0.0032) % 360).toFixed(2)} ${C.x} ${C.y})`,
        );

        for (const e of embers) {
          const p = e.ref ? e.ref.progress : 0;
          const op = emberOpacity(p);
          if (op > 0) {
            const pos = sampleRoute(e.route, p);
            e.el.setAttribute("transform", `translate(${f(pos.x)} ${f(pos.y)})`);
          }
          e.el.style.opacity = op.toFixed(3);
        }

        const perSource = sources.map((_, fi) => {
          const feedCore = feedRefs.find((r) => r.fi === fi && r.si === 1);
          const knotBridge = bridgeRefs.find(
            (r) => r.fi === fi && r.bi === 2 && r.si === 0,
          );
          const feedP = feedCore ? feedCore.progress : 0;
          const knotP = knotBridge ? knotBridge.progress : 0;
          return smoothstep(0.55, 0.98, feedP) * smoothstep(0.76, 0.99, knotP);
        });

        const energy = clamp(
          perSource.reduce((a, b) => a + b, 0) / 4,
          0,
          1,
        );
        renderCrownNeon(crownRefs, cg, energy, pithGlow);
        backdrop.style.opacity = `${(smoothstep(0.1, 0.9, energy) * 0.85).toFixed(3)}`;
        halo.style.opacity = `${(smoothstep(0.15, 0.9, energy) * 0.8).toFixed(3)}`;

        const phase = phaseFor(t);
        if (phase !== lastPhase) {
          lastPhase = phase;
          onPhaseChange(phase);
        }
      },

      applyFocus(active) {
        groups.forEach((group) => {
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
