/* Shared curve, route, timing, and neon-knot geometry helpers for Confluence. */

export interface Point {
  x: number;
  y: number;
}

export type Cubic = readonly [Point, Point, Point, Point];

export interface Route {
  pts: Point[];
  cum: number[];
  total: number;
}

export interface CrownLoop {
  d: string;
  width: number;
  delay: number;
}

export interface CrownGeom {
  pith: Point;
  rings: CrownLoop[];
}

export interface CrownRefs {
  baseRings: SVGPathElement[];
  auras: SVGPathElement[];
  rings: SVGPathElement[];
  cores: SVGPathElement[];
  pithDot: SVGCircleElement | null;
}

export const clamp = (v: number, a: number, b: number): number =>
  Math.max(a, Math.min(b, v));

export const lerp = (a: number, b: number, t: number): number =>
  a + (b - a) * t;

export const f = (n: number): string => n.toFixed(2);

export function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function easeInOut(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function easeOut(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export function branchProgress(
  t: number,
  start: number,
  dur: number,
  relStart: number,
  relDur: number,
): number {
  if (t <= start) return 0;
  if (t < start + dur) return easeInOut((t - start) / dur);
  if (t <= relStart) return 1;
  if (t < relStart + relDur) return 1 - easeInOut((t - relStart) / relDur);
  return 0;
}

export function mulberry32(seed: number): () => number {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function cubicPoint([p0, p1, p2, p3]: Cubic, t: number): Point {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return {
    x: a * p0.x + b * p1.x + c * p2.x + d * p3.x,
    y: a * p0.y + b * p1.y + c * p2.y + d * p3.y,
  };
}

export function sampleCubic(
  cubic: Cubic,
  n: number,
  t0 = 0,
  t1 = 1,
): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i <= n; i += 1) {
    pts.push(cubicPoint(cubic, lerp(t0, t1, i / n)));
  }
  return pts;
}

export function cubicD([p0, p1, p2, p3]: Cubic): string {
  return `M ${f(p0.x)} ${f(p0.y)} C ${f(p1.x)} ${f(p1.y)}, ${f(p2.x)} ${f(p2.y)}, ${f(p3.x)} ${f(p3.y)}`;
}

export function polylineD(pts: readonly Point[]): string {
  if (!pts.length) return "";
  return `M ${pts.map((p) => `${f(p.x)} ${f(p.y)}`).join(" L ")}`;
}

export function closedSmoothPath(points: readonly Point[]): string {
  const n = points.length;
  if (n === 0) return "";
  const first = points[0]!;
  let d = `M ${f(first.x)} ${f(first.y)}`;
  for (let i = 0; i < n; i += 1) {
    const p0 = points[(i - 1 + n) % n]!;
    const p1 = points[i]!;
    const p2 = points[(i + 1) % n]!;
    const p3 = points[(i + 2) % n]!;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${f(c1x)} ${f(c1y)}, ${f(c2x)} ${f(c2y)}, ${f(p2.x)} ${f(p2.y)}`;
  }
  return `${d} Z`;
}

export function polylineCum(pts: readonly Point[]): {
  cum: number[];
  total: number;
} {
  const cum = [0];
  for (let i = 1; i < pts.length; i += 1) {
    const prev = pts[i - 1]!;
    const curr = pts[i]!;
    cum.push(cum[i - 1]! + Math.hypot(curr.x - prev.x, curr.y - prev.y));
  }
  return { cum, total: cum[cum.length - 1] || 1 };
}

export function pointAtFraction(pts: readonly Point[], frac: number): Point {
  const { cum, total } = polylineCum(pts);
  const target = clamp(frac, 0, 1) * total;
  let i = 1;
  while (i < cum.length - 1 && cum[i]! < target) i += 1;
  const c0 = cum[i - 1]!;
  const c1 = cum[i]!;
  const t = c1 > c0 ? (target - c0) / (c1 - c0) : 0;
  const a = pts[i - 1]!;
  const b = pts[i]!;
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

export function buildRoute(pts: Point[]): Route {
  const { cum, total } = polylineCum(pts);
  return { pts, cum, total };
}

export function sampleRoute(route: Route, s: number): Point {
  const target = clamp(s, 0, 1) * route.total;
  let lo = 0;
  let hi = route.cum.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (route.cum[mid]! <= target) lo = mid;
    else hi = mid;
  }
  const c0 = route.cum[lo]!;
  const c1 = route.cum[hi]!;
  const t = c1 > c0 ? (target - c0) / (c1 - c0) : 0;
  const a = route.pts[lo]!;
  const b = route.pts[hi]!;
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

/** Builds the four interlaced loops forming the central woven knot. */
export function buildCrown(
  radius: number,
  seed: number,
  pith: Point = { x: 0, y: 0 },
): CrownGeom {
  const rng = mulberry32(seed);
  const r0 = radius * 0.84;
  const rings: CrownLoop[] = [];

  for (let i = 0; i < 4; i += 1) {
    const phase = i * (Math.PI / 2) + rng() * 0.12;
    const pts: Point[] = [];
    const N = 64;
    for (let k = 0; k < N; k += 1) {
      const a = (k / N) * Math.PI * 2;
      const wobble =
        1 +
        0.13 * Math.sin(3 * a + phase) +
        0.045 * Math.sin(5 * a + phase * 1.6 + 0.7);
      const r = r0 * wobble;
      pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
    const baseDelay = 0.08 + i * 0.08;
    rings.push({
      d: closedSmoothPath(pts),
      width: i % 2 === 0 ? 1.85 : 1.55,
      delay: clamp(baseDelay + (rng() * 2 - 1) * 0.03, 0, 0.9),
    });
  }

  return { pith, rings };
}

export function crownMarkup(
  crown: CrownGeom,
  uid: string,
  radius: number,
  cx: number,
  cy: number,
): string {
  const baseRings = crown.rings
    .map(
      (ring, i) =>
        `<path class="confluence-crown-ring" data-thread="${i % 4}" d="${ring.d}" stroke-width="${ring.width}" opacity="0" />`,
    )
    .join("");

  const auras = crown.rings
    .map(
      (ring, i) =>
        `<path class="confluence-crown-neon-aura" data-neon-aura="${i}" d="${ring.d}" stroke-width="${(ring.width + 5.6).toFixed(2)}" style="opacity: 0" />`,
    )
    .join("");

  const bodies = crown.rings
    .map(
      (ring, i) =>
        `<path class="confluence-crown-warm-ring" data-ring="${i}" d="${ring.d}" stroke-width="${(ring.width + 0.7).toFixed(2)}" style="opacity: 0" />`,
    )
    .join("");

  const cores = crown.rings
    .map(
      (ring, i) =>
        `<path class="confluence-crown-neon-core" data-neon-core="${i}" d="${ring.d}" stroke-width="0.95" style="opacity: 0" />`,
    )
    .join("");

  return `
    <g class="confluence-crown" transform="translate(${cx} ${cy})">
      <g clip-path="url(#${uid}-crown-clip)">
        ${baseRings}
        ${auras}
        ${bodies}
        ${cores}
      </g>
      <circle class="confluence-pith" cx="${f(crown.pith.x)}" cy="${f(crown.pith.y)}" r="2.6" style="opacity: 0" />
      <circle class="confluence-pith-glow" cx="${f(crown.pith.x)}" cy="${f(crown.pith.y)}" r="${f(radius * 0.38)}" fill="url(#${uid}-pith-glow)" style="opacity: 0" />
    </g>`;
}

export function queryCrownRefs(svg: SVGSVGElement): CrownRefs {
  return {
    baseRings: [...svg.querySelectorAll<SVGPathElement>(".confluence-crown-ring")],
    auras: [
      ...svg.querySelectorAll<SVGPathElement>(".confluence-crown-neon-aura"),
    ],
    rings: [
      ...svg.querySelectorAll<SVGPathElement>(".confluence-crown-warm-ring"),
    ],
    cores: [
      ...svg.querySelectorAll<SVGPathElement>(".confluence-crown-neon-core"),
    ],
    pithDot: svg.querySelector<SVGCircleElement>(".confluence-pith"),
  };
}

export function renderCrownNeon(
  refs: CrownRefs,
  cg: CrownGeom,
  energy: number,
  pithGlowEl: SVGElement | null,
): void {
  const centreReveal = smoothstep(0.015, 0.32, energy);
  for (const el of refs.baseRings) {
    el.style.opacity = (centreReveal * 0.55).toFixed(3);
  }
  if (refs.pithDot) {
    refs.pithDot.style.opacity = centreReveal.toFixed(3);
  }
  if (pithGlowEl) {
    pithGlowEl.style.opacity = (smoothstep(0, 0.35, energy) * 0.72).toFixed(3);
  }
  cg.rings.forEach((ring, i) => {
    const t = smoothstep(ring.delay, Math.min(1, ring.delay + 0.3), energy);
    const aura = refs.auras[i];
    const body = refs.rings[i];
    const core = refs.cores[i];
    if (aura) aura.style.opacity = (t * 0.28).toFixed(3);
    if (body) body.style.opacity = (t * 0.96).toFixed(3);
    if (core) core.style.opacity = (t * 0.88).toFixed(3);
  });
}

export function setDashState(
  el: SVGGeometryElement,
  progress: number,
  len: number,
): void {
  el.style.strokeDashoffset = `${(len * (1 - progress)).toFixed(2)}`;
  el.style.visibility = progress > 0.0005 ? "visible" : "hidden";
}

export function emberOpacity(progress: number): number {
  if (progress <= 0.0005 || progress >= 0.9995) return 0;
  return (
    smoothstep(0, 0.06, progress) * (1 - smoothstep(0.94, 0.9995, progress))
  );
}

export function sharedDefsMarkup(
  uid: string,
  glowColor: string,
  crownRadius: number,
  includeHatch = false,
): string {
  const hatch = includeHatch
    ? `<pattern id="${uid}-hatch" width="4.6" height="4.6" patternUnits="userSpaceOnUse" patternTransform="rotate(-38)">
        <line x1="0" y1="0" x2="0" y2="4.6" stroke="#090909" stroke-opacity="0.55" stroke-width="1.2" />
      </pattern>`
    : "";

  return `
    <defs>
      ${hatch}
      <radialGradient id="${uid}-glow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${glowColor}" stop-opacity="0.34" />
        <stop offset="45%" stop-color="${glowColor}" stop-opacity="0.12" />
        <stop offset="100%" stop-color="${glowColor}" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="${uid}-pith-glow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#ffd2b0" stop-opacity="0.95" />
        <stop offset="100%" stop-color="#ffd2b0" stop-opacity="0" />
      </radialGradient>
      <clipPath id="${uid}-crown-clip">
        <circle r="${crownRadius + 14}" />
      </clipPath>
    </defs>`;
}

export function emberMarkup(color: string, attr: string, r = 2.8): string {
  return `
    <g class="confluence-ember" ${attr} style="opacity: 0">
      <circle r="9" fill="${color}" opacity="0.22" />
      <circle r="${r}" fill="${color}" />
      <circle r="1" fill="#fff7ec" opacity="0.85" />
    </g>`;
}
