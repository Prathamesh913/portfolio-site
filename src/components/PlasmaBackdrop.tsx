import { useEffect, useRef } from "react";
import { play } from "cuelume";
import { effectiveReducedMotion, getBackdropPref } from "../lib/preferences";

/* Devanagari pra water field.
   A two-buffer ripple (Gaussian impulses + damped edge reflections) drives
   slope displacement, 3-weight typographic crest sprites, and an 8x8 Bayer
   dither with temporal smoothing. One theme colour (--primary); tone comes from
   density, subtle crest swell, and physical wave sway. */

const MAX_COLS = 160;
const MAX_ROWS = 84;
const FRAME_MS = 1000 / 24;
const WAVE_EVERY_N_TICKS = 2;
const DAMPING = 0.96;
const GLYPH = "प्र";
const GLYPH_FONT =
  '"Noto Sans Devanagari", "Nirmala UI", "Devanagari Sangam MN", system-ui, sans-serif';
const GLYPH_FIT = 0.6;
const CELL_RATIO = 0.65;
const ASPECT = 1 / CELL_RATIO;
const BASE_ALPHA = 0.22;
const CREST_ALPHA = 0.68;
const TEMPORAL_LERP = 0.18;
const THRESHOLD_BAND = 0.07;
const AUTO_DROP_INTERVAL_S = 5.5;
const MOVE_THROTTLE_MS = 40;
const MOVE_MIN_DIST_PX = 8;
const SKIP_SPEED_PX_MS = 1.15;
const SKIP_COOLDOWN_MS = 280;
const SCROLL_THROTTLE_MS = 45;
const SPRITE_WEIGHTS = [400, 500, 700] as const;
const INTERACTIVE_CLICK_SELECTOR =
  'a, button, input, textarea, select, label, summary, [role="button"], [role="dialog"], [data-cuelume-tap], [data-cuelume-navigate], [data-cuelume-select], [data-cuelume-toggle]';

export type BackdropRippleDetail = {
  x: number;
  y: number;
  amount?: number;
  radius?: number;
};

/** Emit a ripple into the background pra water field at viewport coordinates. */
export function emitBackdropRipple(
  x: number,
  y: number,
  amount = 135,
  radius = 3
): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<BackdropRippleDetail>("backdrop:ripple", {
      detail: { x, y, amount, radius },
    })
  );
}

const BAYER = [
  [0, 32, 8, 40, 2, 34, 10, 42],
  [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44, 4, 36, 14, 46, 6, 38],
  [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41],
  [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47, 7, 39, 13, 45, 5, 37],
  [63, 31, 55, 23, 61, 29, 53, 21],
];

export function PlasmaBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduced = effectiveReducedMotion();
    let backdropMode = getBackdropPref();
    let disposed = false;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let cols = 88;
    let rows = 30;
    let cellW = 12;
    let cellH = 18.5;
    let offsetX = 0;
    let offsetY = 0;
    let ink = "#EC5B2B";
    let alphaScale = 1;
    let maxDisplace = 3.2;
    let sprites: HTMLCanvasElement[] = [];

    let current = new Float32Array(cols * rows);
    let previous = new Float32Array(cols * rows);
    let shown = new Float32Array(cols * rows);
    let swellAxSin = new Float32Array(cols);
    let swellAxCos = new Float32Array(cols);
    let swellAySin = new Float32Array(rows);
    let swellAyCos = new Float32Array(rows);
    let swellBxSin = new Float32Array(cols);
    let swellBxCos = new Float32Array(cols);
    let swellBySin = new Float32Array(rows);
    let swellByCos = new Float32Array(rows);

    let raf = 0;
    let lastTick = 0;
    let tickCount = 0;
    let time = 0;
    let lastDrop = 0;
    let lastMoveTime = 0;
    let lastMoveX = -999;
    let lastMoveY = -999;
    let lastSkipTime = 0;
    let lastScrollTime = 0;
    let lastScrollY = window.scrollY;
    const pendingTimeouts = new Set<number>();

    const clearTimeouts = () => {
      pendingTimeouts.forEach((id) => window.clearTimeout(id));
      pendingTimeouts.clear();
    };

    const readTheme = () => {
      ink = getComputedStyle(canvas).color || "#EC5B2B";
      const isPhone = window.innerWidth < 640;
      alphaScale = (isPhone ? 0.68 : 1) * (backdropMode === "calm" ? 0.45 : 1);
      maxDisplace = isPhone ? 2.4 : 3.4;
    };

    const allocBuffers = (nextCols: number, nextRows: number) => {
      if (nextCols === cols && nextRows === rows && current.length === cols * rows) return;
      cols = nextCols;
      rows = nextRows;
      const len = cols * rows;
      current = new Float32Array(len);
      previous = new Float32Array(len);
      shown = new Float32Array(len);
      swellAxSin = new Float32Array(cols);
      swellAxCos = new Float32Array(cols);
      swellAySin = new Float32Array(rows);
      swellAyCos = new Float32Array(rows);
      swellBxSin = new Float32Array(cols);
      swellBxCos = new Float32Array(cols);
      swellBySin = new Float32Array(rows);
      swellByCos = new Float32Array(rows);
    };

    const layout = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetW = width < 640 ? 10 : 12;
      const targetH = targetW * ASPECT;
      const nextCols = Math.min(MAX_COLS, Math.max(24, Math.ceil(width / targetW)));
      const nextRows = Math.min(MAX_ROWS, Math.max(16, Math.ceil(height / targetH)));
      allocBuffers(nextCols, nextRows);

      cellW = Math.max(width / cols, height / (rows * ASPECT));
      cellH = cellW * ASPECT;
      offsetX = (width - cols * cellW) / 2;
      offsetY = (height - rows * cellH) / 2;
    };

    /** Pre-render 3 weights of pra per theme so crests swell cleanly via drawImage. */
    const buildSprites = () => {
      const probe = document.createElement("canvas").getContext("2d");
      if (!probe) return;
      // Fit against the heaviest weight so bold crests never clip their cell.
      let fontPx = cellH;
      for (let i = 0; i < 6; i++) {
        probe.font = `700 ${fontPx}px ${GLYPH_FONT}`;
        const m = probe.measureText(GLYPH);
        const glyphH = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent || fontPx;
        const fit = Math.min(1, (cellW * GLYPH_FIT) / (m.width || fontPx), (cellH * GLYPH_FIT) / glyphH);
        if (fit >= 0.995) break;
        fontPx *= fit;
      }

      const nextSprites: HTMLCanvasElement[] = [];
      // Supersample at least 2x regardless of display DPR: at 1x displays the
      // 1:1 raster aliases into mush; downscaling the 2x sprite reads smooth.
      const ss = Math.max(dpr, 2);
      for (const weight of SPRITE_WEIGHTS) {
        const off = document.createElement("canvas");
        off.width = Math.max(1, Math.round(cellW * ss));
        off.height = Math.max(1, Math.round(cellH * ss));
        const g = off.getContext("2d");
        if (!g) continue;
        g.setTransform(ss, 0, 0, ss, 0, 0);
        g.fillStyle = ink;
        g.font = `${weight} ${fontPx}px ${GLYPH_FONT}`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(GLYPH, cellW / 2, cellH / 2);
        nextSprites.push(off);
      }
      sprites = nextSprites;
    };

    let lastDisturbAt = 0;
    let wavePeak = 0;

    /** Soft Gaussian splat prevents single-cell checkerboard ringing. */
    const disturb = (clientX: number, clientY: number, amount: number, radius = 2) => {
      lastDisturbAt = performance.now();
      const gx = Math.floor((clientX - offsetX) / cellW);
      const gy = Math.floor((clientY - offsetY) / cellH);
      const sigma2 = radius * radius * 0.65;
      for (let dy = -radius; dy <= radius; dy++) {
        const y = gy + dy;
        if (y < 1 || y >= rows - 1) continue;
        for (let dx = -radius; dx <= radius; dx++) {
          const x = gx + dx;
          if (x < 1 || x >= cols - 1) continue;
          const dist2 = dx * dx + dy * dy;
          if (dist2 > radius * radius) continue;
          const weight = Math.exp(-dist2 / (2 * sigma2));
          const i = y * cols + x;
          current[i] += amount * weight;
          previous[i] += amount * weight;
        }
      }
    };

    /** Two-buffer ripple with soft perimeter reflection for echoing splashes. */
    const stepWave = () => {
      wavePeak = 0;
      for (let y = 1; y < rows - 1; y++) {
        const row = y * cols;
        for (let x = 1; x < cols - 1; x++) {
          const i = row + x;
          previous[i] =
            ((current[i - 1] + current[i + 1] + current[i - cols] + current[i + cols]) / 2 -
              previous[i]) *
            DAMPING;
          const a = Math.abs(previous[i]);
          if (a > wavePeak) wavePeak = a;
        }
      }
      const swap = current;
      current = previous;
      previous = swap;

      // Reflect 35% of edge energy back inward while keeping simulation damped.
      const lastRow = (rows - 1) * cols;
      const innerBottom = (rows - 2) * cols;
      for (let x = 1; x < cols - 1; x++) {
        current[x] = current[cols + x] * 0.35;
        current[lastRow + x] = current[innerBottom + x] * 0.35;
      }
      for (let y = 1; y < rows - 1; y++) {
        const row = y * cols;
        current[row] = current[row + 1] * 0.35;
        current[row + cols - 1] = current[row + cols - 2] * 0.35;
      }
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      if (sprites.length === 0) return;

      // Two counter-drifting diagonal swells computed via 1D trig decomposition.
      for (let x = 0; x < cols; x++) {
        const a = x * 0.055 - time * 0.22;
        const b = x * 0.038 + time * 0.16;
        swellAxSin[x] = Math.sin(a);
        swellAxCos[x] = Math.cos(a);
        swellBxSin[x] = Math.sin(b);
        swellBxCos[x] = Math.cos(b);
      }
      for (let y = 0; y < rows; y++) {
        const a = y * 0.045;
        const b = -y * 0.062;
        swellAySin[y] = Math.sin(a);
        swellAyCos[y] = Math.cos(a);
        swellBySin[y] = Math.sin(b);
        swellByCos[y] = Math.cos(b);
      }

      const halfW = cellW * 0.5;
      const halfH = cellH * 0.5;

      for (let y = 0; y < rows; y++) {
        const bayerRow = BAYER[y & 7];
        const centerY = offsetY + y * cellH + halfH;
        const rowOffset = y * cols;
        const aySin = swellAySin[y];
        const ayCos = swellAyCos[y];
        const bySin = swellBySin[y];
        const byCos = swellByCos[y];
        const interiorY = y > 0 && y < rows - 1;

        for (let x = 0; x < cols; x++) {
          const i = rowOffset + x;
          const threshold = (bayerRow[x & 7] + 0.5) / 64;
          const heightValue = Math.max(-1, Math.min(1, current[i] / 210));

          const swellA = swellAxSin[x] * ayCos + swellAxCos[x] * aySin;
          const swellB = swellBxSin[x] * byCos + swellBxCos[x] * bySin;
          const swell = swellA * 0.08 + swellB * 0.055;
          const brightness = 0.42 + swell + heightValue * 0.52;

          const edge = Math.max(
            0,
            Math.min(1, (brightness - (threshold - THRESHOLD_BAND)) / (THRESHOLD_BAND * 2))
          );
          const mask = edge * edge * (3 - 2 * edge);
          const swellBand = Math.max(0, swellA * 0.55 + swellB * 0.45);
          const waveEnergy = Math.max(Math.abs(heightValue), swellBand * 0.16);
          const crestStrength = reduced
            ? 0
            : Math.max(0, Math.min(1, (waveEnergy - 0.04) / 0.34));
          const toneAlpha = BASE_ALPHA + (CREST_ALPHA - BASE_ALPHA) * crestStrength;
          const targetAlpha = mask * toneAlpha * alphaScale;

          const nextAlpha = reduced
            ? targetAlpha
            : shown[i] + (targetAlpha - shown[i]) * TEMPORAL_LERP;
          shown[i] = nextAlpha;
          if (nextAlpha < 0.012) continue;

          // Physical wave sway from local height gradient + gentle swell bob.
          let dx = 0;
          let dy = 0;
          if (!reduced && interiorY && x > 0 && x < cols - 1) {
            const gradX = (current[i + 1] - current[i - 1]) * 0.5;
            const gradY = (current[i + cols] - current[i - cols]) * 0.5;
            dx = Math.max(-maxDisplace, Math.min(maxDisplace, gradX * 0.055 + swellA * 0.9));
            dy = Math.max(-maxDisplace, Math.min(maxDisplace, gradY * 0.055 + swellB * 1.1));
          }

          const spriteIdx = crestStrength >= 0.65 ? 2 : crestStrength >= 0.22 ? 1 : 0;
          const sprite = sprites[spriteIdx] ?? sprites[0];
          const drawScale = 1 + crestStrength * 0.16;
          const dw = cellW * drawScale;
          const dh = cellH * drawScale;

          ctx.globalAlpha = nextAlpha;
          ctx.drawImage(
            sprite,
            offsetX + x * cellW + halfW + dx - dw * 0.5,
            centerY + dy - dh * 0.5,
            dw,
            dh
          );
        }
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      raf = 0;
      if (now - lastTick >= FRAME_MS) {
        time += Math.min(now - lastTick, 250) / 1000;
        lastTick = now;
        tickCount += 1;
        if (tickCount % WAVE_EVERY_N_TICKS === 0) {
          stepWave();
        }
        if (backdropMode === "full" && time - lastDrop > AUTO_DROP_INTERVAL_S) {
          lastDrop = time;
          disturb(Math.random() * width, Math.random() * height, 75, 2);
        }
        draw();
        // Idle stop (calm mode): once ripples decay and nothing has disturbed
        // the field recently, freeze on the last frame instead of burning
        // rAF forever. Handlers that disturb also call start() to resume.
        if (backdropMode === "calm" && wavePeak < 1.5 && now - lastDisturbAt > 2500) {
          raf = 0;
          return;
        }
      }
      raf = requestAnimationFrame(tick);
    };

    const start = () => {
      if (disposed || reduced || backdropMode === "off" || raf || document.hidden) return;
      lastTick = performance.now();
      raf = requestAnimationFrame(tick);
    };

    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };

    const restart = () => {
      if (disposed) return;
      stop();
      clearTimeouts();
      layout();
      readTheme();
      buildSprites();
      if (backdropMode === "off") {
        ctx.clearRect(0, 0, width, height);
        return;
      }
      if (reduced) draw();
      else start();
    };

    const spawnStoneSkips = (startX: number, startY: number, dirX: number, dirY: number) => {
      const hops = [
        { delay: 65, dist: 56, amount: 88, radius: 2 },
        { delay: 145, dist: 108, amount: 58, radius: 2 },
        { delay: 235, dist: 152, amount: 34, radius: 1 },
      ];
      for (const hop of hops) {
        const tid = window.setTimeout(() => {
          pendingTimeouts.delete(tid);
          if (disposed || reduced || backdropMode !== "full" || document.hidden) return;
          const hx = Math.max(12, Math.min(width - 12, startX + dirX * hop.dist));
          const hy = Math.max(12, Math.min(height - 12, startY + dirY * hop.dist));
          disturb(hx, hy, hop.amount, hop.radius);
          if (!raf) start();
        }, hop.delay);
        pendingTimeouts.add(tid);
      }
    };

    const onPointerMove = (event: PointerEvent) => {
      if (reduced || backdropMode !== "full" || document.hidden) return;
      const now = performance.now();
      const dt = now - lastMoveTime;
      const dx = event.clientX - lastMoveX;
      const dy = event.clientY - lastMoveY;
      const dist2 = dx * dx + dy * dy;
      if (dt < MOVE_THROTTLE_MS || dist2 < MOVE_MIN_DIST_PX * MOVE_MIN_DIST_PX) {
        return;
      }

      const dist = Math.sqrt(dist2);
      const speed = dt > 0 && lastMoveTime > 0 ? dist / dt : 0;
      lastMoveTime = now;
      lastMoveX = event.clientX;
      lastMoveY = event.clientY;

      disturb(event.clientX, event.clientY, 22, 2);
      if (speed >= SKIP_SPEED_PX_MS && now - lastSkipTime >= SKIP_COOLDOWN_MS) {
        lastSkipTime = now;
        spawnStoneSkips(event.clientX, event.clientY, dx / dist, dy / dist);
      }
      if (!raf) start();
    };

    const onClick = (event: MouseEvent) => {
      if (reduced || backdropMode !== "full" || document.hidden) return;
      const target = event.target as Element | null;
      if (target?.closest(".pref-toggle, .pref-panel")) return;
      disturb(event.clientX, event.clientY, 145, 3);
      if (!raf) start();

      // Sound only above tablet width: on mobile, tap-release after scrolling
      // fires clicks constantly and the cue gets annoying. The wave still ripples.
      if (
        window.innerWidth > 768 &&
        !document.body.classList.contains("is-game-playing") &&
        !document.querySelector('[role="dialog"]') &&
        !target?.closest(INTERACTIVE_CLICK_SELECTOR) &&
        !window.getSelection()?.toString()
      ) {
        play("attention");
      }
    };

    const onScroll = () => {
      if (reduced || backdropMode !== "full" || document.hidden) return;
      const now = performance.now();
      if (now - lastScrollTime < SCROLL_THROTTLE_MS) return;
      const delta = window.scrollY - lastScrollY;
      lastScrollY = window.scrollY;
      lastScrollTime = now;
      const mag = Math.abs(delta);
      if (mag < 4) return;

      const energy = Math.min(52, 14 + mag * 0.45);
      const bands = width >= 900 ? 4 : 3;
      const dirOffset = delta > 0 ? 0.12 : -0.12;
      for (let b = 0; b < bands; b++) {
        const yFrac = Math.min(0.92, Math.max(0.08, (b + 0.5) / bands + dirOffset));
        const wy = height * yFrac;
        disturb(width * 0.05, wy, energy, 2);
        disturb(width * 0.95, wy, energy, 2);
      }
      if (!raf) start();
    };

    const onBackdropRipple = (event: Event) => {
      if (reduced || backdropMode !== "full" || document.hidden) return;
      const detail = (event as CustomEvent<BackdropRippleDetail>).detail;
      if (!detail || typeof detail.x !== "number" || typeof detail.y !== "number") return;
      disturb(detail.x, detail.y, detail.amount ?? 135, detail.radius ?? 3);
      if (!raf) start();
    };

    const onVisibility = () => (document.hidden ? stop() : reduced ? undefined : start());
    const onMotionChange = () => {
      reduced = effectiveReducedMotion();
      restart();
    };
    const onBackdropPrefChange = () => {
      backdropMode = getBackdropPref();
      restart();
    };
    const themeObserver = new MutationObserver(() => {
      readTheme();
      buildSprites();
      if (reduced) draw();
    });

    restart();

    window.addEventListener("resize", restart);
    document.addEventListener("visibilitychange", onVisibility);
    motion.addEventListener("change", onMotionChange);
    window.addEventListener("motion-pref-changed", onMotionChange);
    window.addEventListener("backdrop-pref-changed", onBackdropPrefChange);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("click", onClick, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("backdrop:ripple", onBackdropRipple);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    const fonts = document.fonts;
    fonts?.load(`700 64px "Noto Sans Devanagari"`, GLYPH).catch(() => undefined);
    fonts?.ready.then(() => {
      if (!disposed) restart();
    });

    return () => {
      disposed = true;
      stop();
      clearTimeouts();
      window.removeEventListener("resize", restart);
      document.removeEventListener("visibilitychange", onVisibility);
      motion.removeEventListener("change", onMotionChange);
      window.removeEventListener("motion-pref-changed", onMotionChange);
      window.removeEventListener("backdrop-pref-changed", onBackdropPrefChange);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("click", onClick);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("backdrop:ripple", onBackdropRipple);
      themeObserver.disconnect();
    };
  }, []);

  return (
    <div className="backdrop" aria-hidden="true">
      <canvas ref={canvasRef} />
    </div>
  );
}
