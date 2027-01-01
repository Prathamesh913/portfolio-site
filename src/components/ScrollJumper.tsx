import { useCallback, useEffect, useRef, useState } from "react";
import { play } from "../lib/portfolio-sound";
import { translate, useLang } from "../lib/i18n";
import { effectiveReducedMotion } from "../lib/preferences";
import { emitBackdropRipple } from "./PlasmaBackdrop";

const CARD_SELECTOR = ".currently-card, .github-card, .coll-card, .gallery-card, .exp-sleeve, .skills-card, .toolkit-cell";
const PLATFORM_SELECTOR = `${CARD_SELECTOR}, .site-footer`;
const DISMISS_KEY = "portfolio-game-invite-dismissed";
const INVITE_DELAY_MS = 1500;
const INVITE_AUTO_HIDE_MS = 8500;
const DROP_DURATION_MS = 380;
const JUMP_DURATION_MS = 420;
const CELEBRATE_DURATION_MS = 380;
const LAND_SQUASH_MS = 140;
const IDLE_DELAY_MS = 2600;
const SOUND_COOLDOWN_MS = 140;

// Platformer physics constants (px / sec)
const WALK_SPEED = 240;
const JUMP_VELOCITY = -470;
const STOMP_BOUNCE_VELOCITY = -290;
const GRAVITY = 1350;
const BUG_SPEED = 42;

type GameMode = "waiting" | "invite" | "playing" | "off";
type Pose = "stand" | "walk" | "jump" | "land" | "idle";

interface Point {
  x: number;
  y: number;
}

interface ClippedRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
  rawLeft: number;
  rawWidth: number;
}

interface DustPuff {
  id: number;
  x: number;
  y: number;
}

interface PopBadge {
  id: number;
  x: number;
  y: number;
  text: string;
}

interface Platform {
  el: Element;
  left: number;
  right: number;
  top: number;
}

interface CoinEntity {
  id: string;
  el: Element;
  ratioX: number;
  offsetY: number;
}

interface BugEntity {
  id: string;
  el: Element;
  offsetX: number;
  dir: 1 | -1;
  squishingUntil: number;
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rot: number;
  vrot: number;
  color: string;
  alpha: number;
}

function getClippedRect(el: Element): ClippedRect | null {
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  let left = rect.left;
  let right = rect.right;
  const strip = el.closest(".collections-strip, .gallery-strip, .skills-rail");
  if (strip) {
    const sr = strip.getBoundingClientRect();
    left = Math.max(left, sr.left);
    right = Math.min(right, sr.right);
  }
  if (right <= left + 16) return null;
  return {
    left,
    right,
    top: rect.top,
    bottom: rect.bottom,
    width: right - left,
    height: rect.height,
    rawLeft: rect.left,
    rawWidth: rect.width,
  };
}

function isCardVisible(cr: ClippedRect | null): cr is ClippedRect {
  return (
    cr !== null &&
    cr.width >= 36 &&
    cr.right > 24 &&
    cr.left < window.innerWidth - 24 &&
    cr.bottom > 56 &&
    cr.top < window.innerHeight - 24
  );
}

function getSurfaceTop(el: Element, cr: ClippedRect): number {
  // The experience sleeve is a button with 28px of transparent headroom for
  // the peeking summary insert — Mario stands on the pocket, not the padding.
  if (el.classList.contains("exp-sleeve")) {
    const pocket = el.querySelector(".exp-sleeve__pocket");
    if (pocket) {
      const r = pocket.getBoundingClientRect();
      if (r.height > 0) return r.top + window.scrollY;
    }
  }
  return cr.top + window.scrollY;
}

function getCardPerch(el: Element, forward = false): Point {
  const cr = getClippedRect(el);
  if (!cr) {
    const rect = el.getBoundingClientRect();
    return { x: rect.left + (forward ? 196 : 24) + window.scrollX, y: rect.top + window.scrollY };
  }
  const minX = Math.max(cr.left + 20, 20);
  const maxX = Math.min(cr.right - 20, window.innerWidth - 20);
  const preferred = cr.left + (forward ? Math.min(cr.width * 0.68, 196) : Math.min(cr.width * 0.28, 64));
  const x = Math.min(Math.max(preferred, minX), Math.max(minX, maxX));
  return {
    x: x + window.scrollX,
    y: getSurfaceTop(el, cr),
  };
}

function getPlatforms(): Platform[] {
  const nodes = Array.from(document.querySelectorAll(PLATFORM_SELECTOR));
  const list: Platform[] = [];
  for (const el of nodes) {
    const cr = getClippedRect(el);
    if (!cr || cr.width < 24) continue;
    list.push({
      el,
      left: cr.left + window.scrollX,
      right: cr.right + window.scrollX,
      top: getSurfaceTop(el, cr),
    });
  }
  return list;
}

function pickTargetCard(): Element | null {
  const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 48;
  const selector = atBottom ? PLATFORM_SELECTOR : CARD_SELECTOR;
  const nodes = Array.from(document.querySelectorAll(selector));
  const visible: { el: Element; rect: ClippedRect }[] = [];
  for (const el of nodes) {
    const cr = getClippedRect(el);
    if (isCardVisible(cr)) visible.push({ el, rect: cr });
  }

  if (visible.length === 0) return null;

  if (window.scrollY < 32) {
    return visible[0].el;
  }

  if (atBottom) {
    const footer = visible.find((v) => v.el.classList.contains("site-footer"));
    if (footer) return footer.el;
  }

  const focalY = window.innerHeight * 0.38;
  let best = visible[0];
  let bestDist = Math.abs(best.rect.top - focalY);

  for (let i = 1; i < visible.length; i++) {
    const dist = Math.abs(visible[i].rect.top - focalY);
    if (dist < bestDist) {
      best = visible[i];
      bestDist = dist;
    }
  }
  return best.el;
}

function isKeyboardBlocked(target: EventTarget | null): boolean {
  if (document.querySelector('[role="dialog"]')) return true;
  const el = target as HTMLElement | null;
  if (!el) return false;
  if (el.isContentEditable || /^(input|textarea|select)$/i.test(el.tagName)) return true;
  if (el.closest(".github-scroll, .oow-photo-line")) return true;
  return false;
}

function buildCoinsAndBugs(
  collectedSet: Set<string>,
  squishedSet: Set<string>
): { coins: CoinEntity[]; bugs: BugEntity[] } {
  const coins: CoinEntity[] = [];
  const bugs: BugEntity[] = [];

  const currently = Array.from(document.querySelectorAll(".currently-card"));
  currently.forEach((el, idx) => {
    const id = `coin-currently-${idx}`;
    if (idx === 0 && !collectedSet.has(id)) {
      coins.push({ id, el, ratioX: 0.78, offsetY: 22 });
    }
  });

  const github = document.querySelector(".github-card");
  if (github) {
    const coinId = "coin-github-0";
    if (!collectedSet.has(coinId)) {
      coins.push({ id: coinId, el: github, ratioX: 0.52, offsetY: 22 });
    }
    const bugId = "bug-github-0";
    if (!squishedSet.has(bugId)) {
      bugs.push({ id: bugId, el: github, offsetX: 140, dir: 1, squishingUntil: 0 });
    }
  }

  const collCards = Array.from(document.querySelectorAll(".coll-card"));
  let collCoinCount = 0;
  let collBugCount = 0;
  collCards.forEach((el, idx) => {
    const key = el.id || `coll-${idx}`;
    if (idx % 2 === 0 && collCoinCount < 5) {
      const coinId = `coin-${key}`;
      collCoinCount += 1;
      if (!collectedSet.has(coinId)) {
        coins.push({ id: coinId, el, ratioX: 0.66, offsetY: 22 });
      }
    }
    if ((idx === 1 || idx === 3) && collBugCount < 2) {
      const bugId = `bug-${key}`;
      collBugCount += 1;
      if (!squishedSet.has(bugId)) {
        bugs.push({ id: bugId, el, offsetX: 90, dir: -1, squishingUntil: 0 });
      }
    }
  });

  const galleryCards = Array.from(document.querySelectorAll(".gallery-card"));
  let galCoinCount = 0;
  galleryCards.forEach((el, idx) => {
    if (idx % 3 === 0 && galCoinCount < 3) {
      const coinId = `coin-gallery-${idx}`;
      galCoinCount += 1;
      if (!collectedSet.has(coinId)) {
        coins.push({ id: coinId, el, ratioX: 0.55, offsetY: 20 });
      }
    }
  });

  const expSleeves = Array.from(document.querySelectorAll(".exp-sleeve"));
  expSleeves.forEach((el, idx) => {
    if (idx % 2 === 0) {
      const coinId = `coin-exp-${idx}`;
      if (!collectedSet.has(coinId)) {
        coins.push({ id: coinId, el, ratioX: 0.62, offsetY: 22 });
      }
    } else {
      const bugId = `bug-exp-${idx}`;
      if (!squishedSet.has(bugId)) {
        bugs.push({ id: bugId, el, offsetX: 80, dir: 1, squishingUntil: 0 });
      }
    }
  });

  const skillCards = Array.from(document.querySelectorAll(".skills-card"));
  skillCards.forEach((el, idx) => {
    if (idx % 2 === 0) {
      const coinId = `coin-skill-${idx}`;
      if (!collectedSet.has(coinId)) {
        coins.push({ id: coinId, el, ratioX: 0.6, offsetY: 22 });
      }
    } else {
      const bugId = `bug-skill-${idx}`;
      if (!squishedSet.has(bugId)) {
        bugs.push({ id: bugId, el, offsetX: 90, dir: -1, squishingUntil: 0 });
      }
    }
  });

  const toolkitCells = Array.from(document.querySelectorAll(".toolkit-cell"));
  let toolCoinCount = 0;
  toolkitCells.forEach((el, idx) => {
    if (idx % 2 === 0 && toolCoinCount < 3) {
      const coinId = `coin-toolkit-${idx}`;
      toolCoinCount += 1;
      if (!collectedSet.has(coinId)) {
        coins.push({ id: coinId, el, ratioX: 0.6, offsetY: 20 });
      }
    }
    if (idx === 3) {
      const bugId = `bug-toolkit-${idx}`;
      if (!squishedSet.has(bugId)) {
        bugs.push({ id: bugId, el, offsetX: 70, dir: 1, squishingUntil: 0 });
      }
    }
  });

  return { coins, bugs };
}

function formatRunTime(ms: number): string {
  const totalSec = Math.max(0, ms / 1000);
  if (totalSec < 60) return `${totalSec.toFixed(1)}s`;
  const mins = Math.floor(totalSec / 60);
  const secs = (totalSec % 60).toFixed(1).padStart(4, "0");
  return `${mins}:${secs}`;
}

function wasDismissed(): boolean {
  try {
    return sessionStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

function markDismissed(): void {
  try {
    sessionStorage.setItem(DISMISS_KEY, "1");
  } catch {
    // Ignore storage errors
  }
}

function FullscreenConfetti({ burstId, onDone }: { burstId: number; onDone: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const styles = getComputedStyle(document.documentElement);
    const primary = styles.getPropertyValue("--primary").trim() || "#EC5B2B";
    const info = styles.getPropertyValue("--info").trim() || "#6ba1e6";
    const ink = styles.getPropertyValue("--ink").trim() || "#eeeeee";
    const palette = [primary, "#c94d24", info, "#8bb8ee", ink];

    const w = window.innerWidth;
    const h = window.innerHeight;
    const pieces: ConfettiPiece[] = Array.from({ length: 110 }, (_, i) => {
      const fromLeft = i % 2 === 0;
      return {
        x: fromLeft ? w * (0.1 + Math.random() * 0.35) : w * (0.55 + Math.random() * 0.35),
        y: -12 - Math.random() * (h * 0.35),
        vx: (Math.random() - 0.5) * 260,
        vy: 140 + Math.random() * 240,
        w: 6 + Math.random() * 5,
        h: 4 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 9,
        color: palette[i % palette.length],
        alpha: 1,
      };
    });

    let last = performance.now();
    let raf = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      let alive = 0;
      for (const p of pieces) {
        p.vy += 320 * dt;
        p.vx *= 0.992;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;

        if (p.y > window.innerHeight * 0.78) {
          p.alpha = Math.max(0, p.alpha - dt * 1.4);
        }

        if (p.y < window.innerHeight + 30 && p.alpha > 0.02) {
          alive += 1;
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
        }
      }

      if (alive > 0) {
        raf = requestAnimationFrame(frame);
      } else {
        onDone();
      }
    };

    raf = requestAnimationFrame(frame);
    window.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [burstId, onDone]);

  return <canvas ref={canvasRef} className="jumper-confetti" aria-hidden="true" />;
}

function PixelSprite({ pose, walkFrame }: { pose: Pose; walkFrame: boolean }) {
  const jumping = pose === "jump";
  const walkingStride = pose === "walk" && walkFrame;

  return (
    <svg
      className="scroll-jumper__sprite"
      width="24"
      height="28"
      viewBox="0 0 12 14"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {/* Cap */}
      <rect x="3" y="0" width="5" height="1" fill="var(--primary)" />
      <rect x="2" y="1" width="8" height="1" fill="var(--primary-deep)" />
      {/* Hair / Visor shadow */}
      <rect x="2" y="2" width="3" height="1" fill="var(--primary-deep)" />
      <rect x="5" y="2" width="4" height="1" fill="#f3c6a5" />
      {/* Face */}
      <rect x="1" y="3" width="1" height="2" fill="var(--primary-deep)" />
      <rect x="2" y="3" width="1" height="2" fill="#f3c6a5" />
      <rect x="3" y="3" width="1" height="1" fill="var(--primary-deep)" />
      <rect x="4" y="3" width="3" height="1" fill="#f3c6a5" />
      <rect x="7" y="3" width="1" height="1" fill="#141414" />
      <rect x="8" y="3" width="2" height="1" fill="#f3c6a5" />
      {/* Mustache & jaw */}
      <rect x="3" y="4" width="4" height="1" fill="#f3c6a5" />
      <rect x="7" y="4" width="3" height="1" fill="#141414" />
      <rect x="3" y="5" width="6" height="1" fill="#f3c6a5" />
      {/* Torso / Overalls */}
      {jumping ? (
        <>
          <rect x="9" y="4" width="2" height="2" fill="#f3c6a5" />
          <rect x="2" y="6" width="7" height="2" fill="var(--primary)" />
          <rect x="1" y="7" width="2" height="2" fill="#f3c6a5" />
          <rect x="3" y="6" width="5" height="4" fill="var(--info)" />
          <rect x="4" y="7" width="1" height="1" fill="var(--ink)" />
          <rect x="7" y="7" width="1" height="1" fill="var(--ink)" />
          <rect x="2" y="10" width="3" height="2" fill="var(--info)" />
          <rect x="7" y="9" width="3" height="2" fill="var(--info)" />
          <rect x="1" y="12" width="3" height="2" fill="var(--primary-deep)" />
          <rect x="8" y="11" width="3" height="2" fill="var(--primary-deep)" />
        </>
      ) : walkingStride ? (
        <>
          <rect x="2" y="6" width="8" height="2" fill="var(--primary)" />
          <rect x="0" y="7" width="2" height="2" fill="#f3c6a5" />
          <rect x="10" y="6" width="2" height="2" fill="#f3c6a5" />
          <rect x="3" y="6" width="6" height="4" fill="var(--info)" />
          <rect x="4" y="7" width="1" height="1" fill="var(--ink)" />
          <rect x="7" y="7" width="1" height="1" fill="var(--ink)" />
          <rect x="2" y="10" width="2" height="2" fill="var(--info)" />
          <rect x="8" y="10" width="2" height="2" fill="var(--info)" />
          <rect x="1" y="12" width="3" height="2" fill="var(--primary-deep)" />
          <rect x="8" y="12" width="3" height="2" fill="var(--primary-deep)" />
        </>
      ) : (
        <>
          <rect x="2" y="6" width="8" height="2" fill="var(--primary)" />
          <rect x="1" y="7" width="2" height="2" fill="#f3c6a5" />
          <rect x="9" y="7" width="2" height="2" fill="#f3c6a5" />
          <rect x="3" y="6" width="6" height="4" fill="var(--info)" />
          <rect x="4" y="7" width="1" height="1" fill="var(--ink)" />
          <rect x="7" y="7" width="1" height="1" fill="var(--ink)" />
          <rect x="3" y="10" width="2" height="2" fill="var(--info)" />
          <rect x="7" y="10" width="2" height="2" fill="var(--info)" />
          <rect x="2" y="12" width="3" height="2" fill="var(--primary-deep)" />
          <rect x="7" y="12" width="3" height="2" fill="var(--primary-deep)" />
        </>
      )}
    </svg>
  );
}

function PixelBugSprite() {
  return (
    <svg width="16" height="12" viewBox="0 0 8 6" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="2" y="0" width="1" height="1" fill="var(--primary)" />
      <rect x="5" y="0" width="1" height="1" fill="var(--primary)" />
      <rect x="1" y="1" width="6" height="3" fill="var(--primary-deep)" />
      <rect x="2" y="1" width="4" height="2" fill="var(--primary)" />
      <rect x="2" y="2" width="1" height="1" fill="var(--ink)" />
      <rect x="5" y="2" width="1" height="1" fill="var(--ink)" />
      <rect x="0" y="4" width="1" height="1" fill="var(--ink)" />
      <rect x="2" y="4" width="1" height="2" fill="var(--ink)" />
      <rect x="5" y="4" width="1" height="2" fill="var(--ink)" />
      <rect x="7" y="4" width="1" height="1" fill="var(--ink)" />
    </svg>
  );
}

function GoalFlagSprite({ cleared }: { cleared: boolean }) {
  return (
    <svg width="26" height="38" viewBox="0 0 13 19" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="1" y="0" width="2" height="2" fill={cleared ? "var(--primary)" : "var(--info)"} />
      <rect x="2" y="2" width="1" height="15" fill="var(--ink-soft)" />
      <rect x="0" y="17" width="5" height="2" fill="var(--border)" />
      <rect x="1" y="16" width="3" height="1" fill="var(--muted)" />
      <g className="jumper-flag__pennant" transform={cleared ? "translate(0, 0)" : "translate(0, 7)"}>
        <rect x="3" y="2" width="8" height="5" fill={cleared ? "var(--primary)" : "var(--info)"} />
        <rect x="11" y="3" width="2" height="3" fill={cleared ? "var(--primary)" : "var(--info)"} />
        <rect x="5" y="4" width="4" height="1" fill="var(--ink)" />
      </g>
    </svg>
  );
}

function PixelCastleSprite({ open }: { open: boolean }) {
  return (
    <svg width="34" height="36" viewBox="0 0 16 17" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="0" y="3" width="2" height="2" fill="var(--ink-soft)" />
      <rect x="3" y="3" width="2" height="2" fill="var(--ink-soft)" />
      <rect x="11" y="3" width="2" height="2" fill="var(--ink-soft)" />
      <rect x="14" y="3" width="2" height="2" fill="var(--ink-soft)" />
      <rect x="5" y="0" width="2" height="2" fill="var(--primary)" />
      <rect x="9" y="0" width="2" height="2" fill="var(--primary)" />
      <rect x="4" y="2" width="8" height="4" fill="var(--ink-soft)" />
      <rect x="5" y="3" width="6" height="2" fill="var(--element)" />
      <rect x="7" y="3" width="2" height="2" fill={open ? "var(--primary)" : "var(--info)"} />
      <rect x="0" y="5" width="16" height="12" fill="var(--element)" />
      <rect x="0" y="5" width="16" height="1" fill="var(--ink-soft)" />
      <rect x="0" y="5" width="1" height="12" fill="var(--ink-soft)" />
      <rect x="15" y="5" width="1" height="12" fill="var(--ink-soft)" />
      <rect x="0" y="16" width="16" height="1" fill="var(--ink-soft)" />
      <rect x="2" y="8" width="2" height="2" fill={open ? "var(--primary)" : "var(--info)"} />
      <rect x="12" y="8" width="2" height="2" fill={open ? "var(--primary)" : "var(--info)"} />
      <rect x="6" y="10" width="4" height="1" fill={open ? "var(--primary)" : "var(--muted)"} />
      <rect x="5" y="11" width="6" height="6" fill={open ? "var(--primary)" : "var(--muted)"} />
      <rect x="6" y="12" width="4" height="5" fill={open ? "var(--ink)" : "var(--bg)"} />
      {open && <rect x="7" y="13" width="2" height="3" fill="var(--primary)" />}
    </svg>
  );
}

export function ScrollJumper({ ready = true }: { ready?: boolean }) {
  const lang = useLang();
  const langRef = useRef(lang);
  langRef.current = lang;
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== "undefined" &&
    effectiveReducedMotion()
  );
  const [mode, setMode] = useState<GameMode>(() => (wasDismissed() ? "off" : "waiting"));
  const [inviteLanded, setInviteLanded] = useState(false);

  const [pose, setPose] = useState<Pose>("stand");
  const [walkFrame, setWalkFrame] = useState(false);
  const [facing, setFacing] = useState<1 | -1>(1);
  const [visible, setVisible] = useState(false);
  const [fastJump, setFastJump] = useState(false);
  const [dusts, setDusts] = useState<DustPuff[]>([]);
  const [pops, setPops] = useState<PopBadge[]>([]);
  const [confettiBurst, setConfettiBurst] = useState<number | null>(null);

  const [score, setScore] = useState(0);
  const [coinsCollected, setCoinsCollected] = useState(0);
  const [totalCoins, setTotalCoins] = useState(0);
  const [bugsFixed, setBugsFixed] = useState(0);
  const [stageCleared, setStageCleared] = useState(false);
  const [clearTimeMs, setClearTimeMs] = useState<number | null>(null);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [coinIds, setCoinIds] = useState<string[]>([]);
  const [bugIds, setBugIds] = useState<string[]>([]);
  const [hasFooter, setHasFooter] = useState(false);
  const [dropReady, setDropReady] = useState(false);
  const [blockedMsg, setBlockedMsg] = useState<string | null>(null);
  const [gameOver, setGameOver] = useState(false);

  const elRef = useRef<HTMLDivElement | null>(null);
  const coinNodesRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const bugNodesRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const flagNodeRef = useRef<HTMLDivElement | null>(null);
  const castleNodeRef = useRef<HTMLDivElement | null>(null);

  const targetCardRef = useRef<Element | null>(null);
  const visibleRef = useRef(false);
  const manualMovedRef = useRef(false);
  const launchFromTopRef = useRef(false);
  const programmaticScrollUntilRef = useRef(0);
  const posRef = useRef<Point>({ x: 0, y: 0 });
  const fxIdRef = useRef(0);
  const lastSoundRef = useRef(0);
  const runStartRef = useRef<number | null>(null);

  const coinsRef = useRef<CoinEntity[]>([]);
  const bugsRef = useRef<BugEntity[]>([]);
  const collectedSetRef = useRef<Set<string>>(new Set());
  const squishedSetRef = useRef<Set<string>>(new Set());
  const stageClearedRef = useRef(false);
  const enteredCastleRef = useRef(false);
  const gameOverRef = useRef(false);
  const graceUntilRef = useRef(0);

  const jumpRef = useRef<{
    active: boolean;
    startTime: number;
    duration: number;
    from: Point;
    to: Point;
    arc: number;
    dropIn?: boolean;
    /** Pinned landing — the flight keeps its x instead of re-snapping to the card perch. */
    locked?: boolean;
  }>({
    active: false,
    startTime: 0,
    duration: JUMP_DURATION_MS,
    from: { x: 0, y: 0 },
    to: { x: 0, y: 0 },
    arc: 64,
  });

  const keysRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });
  const manualRef = useRef<{
    active: boolean;
    grounded: boolean;
    vy: number;
    lastTime: number;
    walkTick: number;
  }>({
    active: false,
    grounded: true,
    vy: 0,
    lastTime: 0,
    walkTick: 0,
  });

  const rafRef = useRef<number | null>(null);
  const bugRafRef = useRef<number | null>(null);
  const landTimerRef = useRef<number | null>(null);
  const idleTimerRef = useRef<number | null>(null);
  const triggerCelebrateRef = useRef<() => void>(() => {});
  const triggerJumpRef = useRef<() => void>(() => {});
  const triggerDropRef = useRef<() => void>(() => {});
  const setMoveKeyRef = useRef<(dir: "left" | "right", down: boolean) => void>(() => {});
  const resetGameRef = useRef<(scrollToTop?: boolean) => void>(() => {});
  const focusContactRef = useRef<() => void>(() => {});
  const blockedTimerRef = useRef<number | null>(null);
  const dropReadyRef = useRef(false);

  const startPlaying = useCallback(() => {
    setInviteLanded(false);
    setMode("playing");
  }, []);

  const dismissInvite = useCallback((persist = false) => {
    if (persist) markDismissed();
    setInviteLanded(false);
    setVisible(false);
    visibleRef.current = false;
    setMode("off");
  }, []);

  const exitPlaying = useCallback(() => {
    keysRef.current.left = false;
    keysRef.current.right = false;
    manualRef.current.active = false;
    manualRef.current.grounded = true;
    jumpRef.current.active = false;
    gameOverRef.current = false;
    setGameOver(false);
    setVisible(false);
    visibleRef.current = false;
    setConfettiBurst(null);
    setDropReady(false);
    dropReadyRef.current = false;
    setBlockedMsg(null);
    try {
      document.body.classList.remove("is-game-playing");
      document.body.classList.remove("is-game-cleared");
    } catch {
      // Ignore DOM errors
    }
    setMode("off");
  }, []);

  const flashBlocked = useCallback(() => {
    setBlockedMsg(translate(langRef.current, "game.blocked"));
    if (blockedTimerRef.current !== null) window.clearTimeout(blockedTimerRef.current);
    blockedTimerRef.current = window.setTimeout(() => setBlockedMsg(null), 2200);
    try {
      play("deny", { variant: "caution" });
    } catch {
      // Ignore if audio is unavailable.
    }
  }, []);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReducedMotion(effectiveReducedMotion());
    mq.addEventListener("change", onChange);
    window.addEventListener("motion-pref-changed", onChange);
    return () => {
      mq.removeEventListener("change", onChange);
      window.removeEventListener("motion-pref-changed", onChange);
    };
  }, []);

  // After a clear, the contact composer unlocks so the run can end in a hello.
  useEffect(() => {
    try {
      if (mode === "playing" && stageCleared) document.body.classList.add("is-game-cleared");
      else document.body.classList.remove("is-game-cleared");
    } catch {
      // Ignore DOM errors
    }
  }, [mode, stageCleared]);

  // Listen for footer "play mini-game" launcher anytime
  useEffect(() => {
    const onLaunch = () => {
      launchFromTopRef.current = true;
      targetCardRef.current = null;
      manualMovedRef.current = false;
      collectedSetRef.current.clear();
      squishedSetRef.current.clear();
      stageClearedRef.current = false;
      enteredCastleRef.current = false;
      setCoinsCollected(0);
      setBugsFixed(0);
      setScore(0);
      setStageCleared(false);
      setClearTimeMs(null);
      setSummaryOpen(false);
      setConfettiBurst(null);
      window.scrollTo({ top: 0, behavior: effectiveReducedMotion() ? "auto" : "smooth" });
      startPlaying();
    };
    window.addEventListener("portfolio:play-game", onLaunch);
    return () => window.removeEventListener("portfolio:play-game", onLaunch);
  }, [startPlaying]);

  // Schedule the 1.5s drop-in invitation once the boot loader finishes
  useEffect(() => {
    if (reducedMotion || !ready || mode !== "waiting") return;
    const timer = window.setTimeout(() => {
      const target = pickTargetCard() ?? document.querySelector(".currently-card");
      if (!target) {
        setMode("off");
        return;
      }
      targetCardRef.current = target;
      setInviteLanded(false);
      setMode("invite");
    }, INVITE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [reducedMotion, ready, mode]);

  // Drop-in animation + auto-hide behavior during "invite" mode
  useEffect(() => {
    if (reducedMotion || mode !== "invite") return;

    const resolveLiveCard = (): Element | null => {
      const cur = targetCardRef.current;
      if (cur && cur.isConnected && isCardVisible(getClippedRect(cur))) return cur;
      const fallback = pickTargetCard() ?? document.querySelector(".currently-card");
      if (fallback) targetCardRef.current = fallback;
      return fallback;
    };

    const card = resolveLiveCard();
    if (!card) {
      setMode("off");
      return;
    }

    const initialPerch = getCardPerch(card, true);
    const startPoint: Point = { x: initialPerch.x, y: initialPerch.y - 120 };
    const startScrollY = window.scrollY;
    posRef.current = startPoint;
    visibleRef.current = true;
    setVisible(true);
    setFacing(1);
    setPose("jump");

    const applyPos = (p: Point) => {
      const node = elRef.current;
      if (!node) return;
      node.style.transform = `translate3d(${(p.x - window.scrollX).toFixed(1)}px, ${(p.y - window.scrollY).toFixed(1)}px, 0)`;
    };
    applyPos(startPoint);

    const startTime = performance.now();
    let raf = 0;

    let dropDone = false;
    const frame = (now: number) => {
      // Locked target: the card captured at drop start owns the whole fall.
      // Re-resolving per frame let a mid-fall scroll redirect Mario sideways
      // onto whatever card was then in view.
      if (!card.isConnected) {
        dismissInvite(false);
        return;
      }
      const t = Math.min(1, (now - startTime) / DROP_DURATION_MS);
      const eased = t * t;
      const livePerch = getCardPerch(card, true);
      const y = startPoint.y + (livePerch.y - startPoint.y) * eased;
      posRef.current = { x: livePerch.x, y };
      applyPos(posRef.current);

      if (t < 1) {
        raf = requestAnimationFrame(frame);
      } else {
        dropDone = true;
        setPose("land");
        setInviteLanded(true);
        const id = ++fxIdRef.current;
        setDusts([{ id, x: livePerch.x - window.scrollX, y: livePerch.y - window.scrollY }]);
        emitBackdropRipple(livePerch.x - window.scrollX, livePerch.y - window.scrollY, 120, 3);
        window.setTimeout(() => setDusts([]), 300);
        card.animate(
          [{ transform: "translateY(0px)" }, { transform: "translateY(2px)" }, { transform: "translateY(0px)" }],
          { duration: 180, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
        );
        window.setTimeout(() => setPose("stand"), LAND_SQUASH_MS);
      }
    };
    raf = requestAnimationFrame(frame);

    const onScrollDismiss = () => {
      if (Math.abs(window.scrollY - startScrollY) > 180) {
        dismissInvite(false);
        return;
      }
      // During the fall the frame loop owns Mario's position; snapping to
      // the perch here fought it (Mario blinked onto the card and back).
      if (!dropDone) return;
      if (!card.isConnected) {
        dismissInvite(false);
        return;
      }
      const livePerch = getCardPerch(card, true);
      posRef.current = livePerch;
      applyPos(livePerch);
    };
    window.addEventListener("scroll", onScrollDismiss, { passive: true });
    window.addEventListener("resize", onScrollDismiss, { passive: true });

    const autoHideTimer = window.setTimeout(() => dismissInvite(false), INVITE_AUTO_HIDE_MS);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(autoHideTimer);
      window.removeEventListener("scroll", onScrollDismiss);
      window.removeEventListener("resize", onScrollDismiss);
    };
  }, [reducedMotion, mode, dismissInvite]);

  // Full Game Mode loop — only active when mode === "playing"
  useEffect(() => {
    if (reducedMotion || mode !== "playing") return;

    document.body.classList.add("is-game-playing");

    const onCaptureClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || !(target instanceof Element)) return;
      if (
        target.closest(
          ".jumper-hud-wrap, .jumper-gamepad, .scroll-jumper, .jumper-invite, .jumper-summary, .jumper-castle__btn, .jumper-blocked, .jumper-gameover"
        )
      ) {
        return;
      }
      // After clearing the stage the whole point is to say hi — let the
      // contact composer through without forcing an exit.
      if (stageClearedRef.current && target.closest("#contact, .hire")) return;
      e.preventDefault();
      e.stopPropagation();
      flashBlocked();
    };
    const onCaptureKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.closest(".jumper-hud-wrap, .jumper-gamepad")) return;
      if (target && /^(input|textarea|select)$/i.test(target.tagName)) {
        if (stageClearedRef.current && target.closest("#contact, .hire")) return;
        e.preventDefault();
        flashBlocked();
      }
    };
    window.addEventListener("click", onCaptureClick, true);
    window.addEventListener("keydown", onCaptureKey, true);

    const playCue = (
      name: "press" | "pick" | "confirm" | "caution" | "deny" | "reveal" | "signal",
      options?: { variant?: string; effect?: "whisper" | "body" | "accent"; pan?: number }
    ) => {
      const now = performance.now();
      if (now - lastSoundRef.current < SOUND_COOLDOWN_MS) return;
      lastSoundRef.current = now;
      try {
        play(name, options);
      } catch {
        // Ignore if audio context is not unlocked yet.
      }
    };

    const ensureRunStarted = () => {
      if (runStartRef.current === null) {
        runStartRef.current = performance.now();
      }
    };

    const focusContactForm = () => {
      const input = document.querySelector<HTMLElement>("#hire-from, #hire-message, #contact input, #contact textarea");
      if (!input) return;
      playCue("reveal", { effect: "whisper" });
      programmaticScrollUntilRef.current = performance.now() + 450;
      input.scrollIntoView({ behavior: "smooth", block: "center" });
      window.setTimeout(() => {
        input.focus({ preventScroll: true });
      }, 220);
    };
    focusContactRef.current = focusContactForm;

    const spawnPop = (docX: number, docY: number, text: string) => {
      const id = ++fxIdRef.current;
      const vx = docX - window.scrollX;
      const vy = docY - window.scrollY;
      setPops((prev) => [...prev.slice(-4), { id, x: vx, y: vy, text }]);
      window.setTimeout(() => {
        setPops((prev) => prev.filter((p) => p.id !== id));
      }, 780);
    };

    const emitLandingFx = (docPoint: Point, card: Element | null) => {
      const id = ++fxIdRef.current;
      const vx = docPoint.x - window.scrollX;
      const vy = docPoint.y - window.scrollY;
      setDusts((prev) => [...prev.slice(-4), { id, x: vx, y: vy }]);
      emitBackdropRipple(vx, vy, 145, 3);
      window.setTimeout(() => {
        setDusts((prev) => prev.filter((d) => d.id !== id));
      }, 300);

      if (card && card.isConnected) {
        card.animate(
          [{ transform: "translateY(0px)" }, { transform: "translateY(2px)" }, { transform: "translateY(0px)" }],
          { duration: 180, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
        );
      }
      refreshDropReady();
    };

    const scheduleIdle = () => {
      if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = window.setTimeout(() => {
        if (!jumpRef.current.active && !keysRef.current.left && !keysRef.current.right && manualRef.current.grounded) {
          setPose("idle");
        }
      }, IDLE_DELAY_MS);
    };

    const refreshEntities = () => {
      const { coins, bugs } = buildCoinsAndBugs(collectedSetRef.current, squishedSetRef.current);
      coinsRef.current = coins;
      const prevMap = new Map(bugsRef.current.map((b) => [b.id, b]));
      bugsRef.current = bugs.map((b) => prevMap.get(b.id) ?? b);
      setCoinIds(coins.map((c) => c.id));
      setBugIds(bugsRef.current.map((b) => b.id));
      setTotalCoins(coins.length + collectedSetRef.current.size);
      setHasFooter(!!document.querySelector(".site-footer"));
    };

    const syncEntitiesPositions = (dt: number, now: number) => {
      // Batched: every layout read first (rects, sizes), every DOM write after.
      type Placement = { node: HTMLElement; opacity: string; transform?: string; squished?: boolean };
      const placements: Placement[] = [];

      for (const coin of coinsRef.current) {
        const node = coinNodesRef.current.get(coin.id);
        if (!node) continue;
        if (!coin.el.isConnected || collectedSetRef.current.has(coin.id)) {
          placements.push({ node, opacity: "0" });
          continue;
        }
        const cr = getClippedRect(coin.el);
        if (!cr) {
          placements.push({ node, opacity: "0" });
          continue;
        }
        const vx = cr.rawLeft + cr.rawWidth * coin.ratioX;
        const vy = getSurfaceTop(coin.el, cr) - window.scrollY - coin.offsetY;
        const insideClip = vx >= cr.left + 10 && vx <= cr.right - 10;
        if (!insideClip || vx < 10 || vx > window.innerWidth - 10 || vy < 48 || vy > window.innerHeight - 10) {
          placements.push({ node, opacity: "0" });
        } else {
          placements.push({ node, opacity: "1", transform: `translate3d(${vx.toFixed(1)}px, ${vy.toFixed(1)}px, 0)` });
        }
      }

      for (const bug of bugsRef.current) {
        const node = bugNodesRef.current.get(bug.id);
        if (!node) continue;
        if (!bug.el.isConnected || squishedSetRef.current.has(bug.id)) {
          placements.push({ node, opacity: "0" });
          continue;
        }
        const cr = getClippedRect(bug.el);
        if (!cr || cr.width < 44) {
          placements.push({ node, opacity: "0" });
          continue;
        }
        const minOffset = cr.left - cr.rawLeft + 16;
        const maxOffset = cr.right - cr.rawLeft - 16;

        let squished: boolean | undefined;
        if (bug.squishingUntil > 0) {
          if (now >= bug.squishingUntil) {
            squishedSetRef.current.add(bug.id);
            placements.push({ node, opacity: "0" });
            continue;
          }
          squished = true;
        } else {
          squished = false;
          if (dt > 0 && cr.bottom > 40 && cr.top < window.innerHeight) {
            bug.offsetX += bug.dir * BUG_SPEED * dt;
            if (bug.offsetX >= maxOffset) {
              bug.offsetX = maxOffset;
              bug.dir = -1;
            } else if (bug.offsetX <= minOffset) {
              bug.offsetX = minOffset;
              bug.dir = 1;
            }
          }
        }

        const vx = cr.rawLeft + Math.min(Math.max(bug.offsetX, minOffset), maxOffset);
        const vy = getSurfaceTop(bug.el, cr) - window.scrollY;
        if (vx < 8 || vx > window.innerWidth - 8 || vy < 48 || vy > window.innerHeight - 8) {
          placements.push({ node, opacity: "0", squished });
        } else {
          placements.push({ node, opacity: "1", transform: `translate3d(${vx.toFixed(1)}px, ${vy.toFixed(1)}px, 0) scaleX(${bug.dir})`, squished });
        }
      }

      const flagNode = flagNodeRef.current;
      const castleNode = castleNodeRef.current;
      const footer = document.querySelector(".site-footer");
      if (footer) {
        const rect = footer.getBoundingClientRect();
        const rightAnchor = Math.min(rect.right - 28, window.innerWidth - 28);
        const flagX = rightAnchor - 52;
        const vy = rect.top;
        const visibleY = vy >= 48 && vy <= window.innerHeight + 30;
        if (flagNode) {
          if (!visibleY) placements.push({ node: flagNode, opacity: "0" });
          else placements.push({ node: flagNode, opacity: "1", transform: `translate3d(${flagX.toFixed(1)}px, ${vy.toFixed(1)}px, 0)` });
        }
        if (castleNode) {
          if (!visibleY) placements.push({ node: castleNode, opacity: "0" });
          else placements.push({ node: castleNode, opacity: "1", transform: `translate3d(${rightAnchor.toFixed(1)}px, ${vy.toFixed(1)}px, 0)` });
        }
      }

      for (const placement of placements) {
        placement.node.style.opacity = placement.opacity;
        if (placement.transform) placement.node.style.transform = placement.transform;
        if (placement.squished !== undefined) placement.node.classList.toggle("is-squished", placement.squished);
      }
    };

    const applyTransform = (docX: number, docY: number) => {
      const node = elRef.current;
      if (!node) return;
      const vx = docX - window.scrollX;
      const vy = docY - window.scrollY;
      node.style.transform = `translate3d(${vx.toFixed(1)}px, ${vy.toFixed(1)}px, 0)`;
    };

    const triggerGameOver = () => {
      if (gameOverRef.current || stageClearedRef.current) return;
      gameOverRef.current = true;
      keysRef.current.left = false;
      keysRef.current.right = false;
      manualRef.current.active = false;
      manualRef.current.grounded = false;
      jumpRef.current.active = false;
      setDropReady(false);
      dropReadyRef.current = false;
      setPose("jump");
      setGameOver(true);
      try {
        play("deny", { variant: "base" });
      } catch {
        // Ignore if audio is unavailable.
      }
      window.setTimeout(() => {
        try {
          play("deny", { variant: "caution" });
        } catch {
          // best-effort second beat
        }
      }, 260);
    };

    const checkCollisions = (playerX: number, playerY: number, isDescending: boolean, now: number) => {
      if (gameOverRef.current) return;
      for (const coin of coinsRef.current) {
        if (collectedSetRef.current.has(coin.id) || !coin.el.isConnected) continue;
        const cr = getClippedRect(coin.el);
        if (!cr) continue;
        const vx = cr.rawLeft + cr.rawWidth * coin.ratioX;
        if (vx < cr.left + 10 || vx > cr.right - 10) continue;
        const cx = vx + window.scrollX;
        const cy = getSurfaceTop(coin.el, cr) - coin.offsetY;
        if (Math.abs(playerX - cx) < 20 && Math.abs((playerY - 14) - cy) < 22) {
          collectedSetRef.current.add(coin.id);
          ensureRunStarted();
          setCoinsCollected(collectedSetRef.current.size);
          setScore((s) => s + 100);
          const pan = ((vx / Math.max(1, window.innerWidth)) * 2 - 1) * 0.28;
          playCue("confirm", { variant: "spark", pan });
          spawnPop(cx, cy - 12, "प्र +100");
          const node = coinNodesRef.current.get(coin.id);
          if (node) node.style.opacity = "0";
        }
      }

      for (const bug of bugsRef.current) {
        if (squishedSetRef.current.has(bug.id) || bug.squishingUntil > 0 || !bug.el.isConnected) continue;
        if (now < graceUntilRef.current) continue;
        const cr = getClippedRect(bug.el);
        if (!cr || cr.width < 44) continue;
        // Same clamp as the visual patrol so the hitbox tracks the sprite.
        const minOff = cr.left - cr.rawLeft + 16;
        const maxOff = cr.right - cr.rawLeft - 16;
        const clampedOff = Math.min(Math.max(bug.offsetX, minOff), maxOff);
        const bx = cr.rawLeft + clampedOff + window.scrollX;
        const by = getSurfaceTop(bug.el, cr);
        if (Math.abs(playerX - bx) < 17 && Math.abs(playerY - by) < 15) {
          if (isDescending) {
            bug.squishingUntil = now + 380;
            ensureRunStarted();
            setBugsFixed((b) => b + 1);
            setScore((s) => s + 200);
            emitBackdropRipple(bx - window.scrollX, by - window.scrollY, 190, 4);
            const pan = (((bx - window.scrollX) / Math.max(1, window.innerWidth)) * 2 - 1) * 0.28;
            playCue("confirm", { variant: "base", pan });
            spawnPop(bx, by - 22, translate(langRef.current, "game.popBugFixed"));
            if (manualRef.current.active) {
              manualRef.current.grounded = false;
              manualRef.current.vy = STOMP_BOUNCE_VELOCITY;
              setPose("jump");
            }
          } else {
            // Side contact is fatal even when standing still — an idle
            // Mario does not get to watch a bug walk through his feet.
            spawnPop(bx, by - 22, translate(langRef.current, "game.popOuch"));
            triggerGameOver();
          }
        }
      }

      const footer = document.querySelector(".site-footer");
      if (footer) {
        const rect = footer.getBoundingClientRect();
        const rightAnchor = Math.min(rect.right - 28, window.innerWidth - 28) + window.scrollX;
        const fx = rightAnchor - 52;
        const fy = rect.top + window.scrollY;

        if (!stageClearedRef.current && Math.abs(playerX - fx) < 28 && Math.abs(playerY - fy) < 34) {
          stageClearedRef.current = true;
          manualMovedRef.current = true;
          ensureRunStarted();
          const elapsed = runStartRef.current !== null ? now - runStartRef.current : 0;
          setClearTimeMs(elapsed);
          setStageCleared(true);
          setSummaryOpen(true);
          setScore((s) => s + 500);
          setConfettiBurst((b) => (b ?? 0) + 1);
          emitBackdropRipple(fx - window.scrollX, fy - window.scrollY, 260, 5);
          playCue("confirm", { variant: "bloom" });
          spawnPop(fx - 12, fy - 46, translate(langRef.current, "game.popStageClear"));

          const standX = fx - 14;
          targetCardRef.current = footer;
          keysRef.current.left = false;
          keysRef.current.right = false;
          manualRef.current.active = false;
          manualRef.current.grounded = true;
          manualRef.current.vy = 0;
          setFacing(1);
          setFastJump(false);
          jumpRef.current = {
            active: true,
            startTime: now,
            duration: CELEBRATE_DURATION_MS,
            from: { x: standX, y: fy },
            to: { x: standX, y: fy },
            arc: 46,
          };
          setPose("jump");
          posRef.current = { x: standX, y: fy };
          applyTransform(standX, fy);
        }

        if (stageClearedRef.current) {
          const distToCastle = Math.abs(playerX - rightAnchor);
          if (distToCastle < 20 && Math.abs(playerY - fy) < 28) {
            if (!enteredCastleRef.current) {
              enteredCastleRef.current = true;
              keysRef.current.left = false;
              keysRef.current.right = false;
              spawnPop(rightAnchor - 20, fy - 44, translate(langRef.current, "game.popSayHi"));
              focusContactForm();
            }
          } else if (distToCastle > 38) {
            enteredCastleRef.current = false;
          }
        }
      }
    };

    const tick = (now: number) => {
      const manual = manualRef.current;
      const jump = jumpRef.current;
      const targetCard = targetCardRef.current;

      if (manual.active) {
        const dt = Math.min(0.05, Math.max(0.001, (now - manual.lastTime) / 1000));
        manual.lastTime = now;

        const dir = (keysRef.current.right ? 1 : 0) - (keysRef.current.left ? 1 : 0);
        if (dir !== 0) setFacing(dir > 0 ? 1 : -1);

        let x = posRef.current.x + dir * WALK_SPEED * dt;
        const frame = document.querySelector("#work, .section-frame");
        const frameRect = frame?.getBoundingClientRect();
        const minPageX = frameRect
          ? Math.max(window.scrollX + 16, frameRect.left + window.scrollX + 12)
          : window.scrollX + 16;
        const maxPageX = frameRect
          ? Math.min(window.scrollX + window.innerWidth - 16, frameRect.right + window.scrollX - 12)
          : window.scrollX + window.innerWidth - 16;
        x = Math.min(Math.max(x, minPageX), maxPageX);

        let y = posRef.current.y;

        if (manual.grounded) {
          const cr = targetCard && targetCard.isConnected ? getClippedRect(targetCard) : null;
          if (targetCard && cr) {
            const cardLeft = cr.left + window.scrollX;
            const cardRight = cr.right + window.scrollX;
            const isFooter = targetCard.classList.contains("site-footer");
            y = getSurfaceTop(targetCard, cr);

            if (isFooter) {
              x = Math.min(Math.max(x, cardLeft + 14), cardRight - 14);
            }

            if (!isFooter && (x < cardLeft - 6 || x > cardRight + 6)) {
              manual.grounded = false;
              manual.vy = 0;
              setPose("jump");
            } else if (dir !== 0) {
              manual.walkTick += dt;
              if (manual.walkTick >= 0.1) {
                manual.walkTick = 0;
                setWalkFrame((f) => !f);
              }
              setPose("walk");
            } else {
              setPose((p) => (p === "walk" ? "stand" : p));
            }
          } else {
            manual.grounded = false;
            manual.vy = 0;
          }
        } else {
          const prevY = y;
          manual.vy += GRAVITY * dt;
          y += manual.vy * dt;

          const vyScreen = y - window.scrollY;
          if (vyScreen < 84 && window.scrollY > 0) {
            programmaticScrollUntilRef.current = now + 150;
            window.scrollBy(0, vyScreen - 84);
          } else if (vyScreen > window.innerHeight - 60) {
            programmaticScrollUntilRef.current = now + 150;
            window.scrollBy(0, vyScreen - (window.innerHeight - 60));
          }

          if (manual.vy > 0) {
            const platforms = getPlatforms();
            let landed: Platform | null = null;
            for (const p of platforms) {
              if (x >= p.left - 6 && x <= p.right + 6 && prevY <= p.top + 8 && y >= p.top) {
                if (!landed || p.top < landed.top) landed = p;
              }
            }
            if (landed) {
              y = landed.top;
              manual.grounded = true;
              manual.vy = 0;
              manualMovedRef.current = true;
              targetCardRef.current = landed.el;
              setFastJump(false);
              setPose("land");
              playCue("press");
              emitLandingFx({ x, y }, landed.el);
              if (landTimerRef.current !== null) window.clearTimeout(landTimerRef.current);
              landTimerRef.current = window.setTimeout(() => {
                setPose(keysRef.current.left || keysRef.current.right ? "walk" : "stand");
                scheduleIdle();
              }, LAND_SQUASH_MS);
            }
          }

          const footer = document.querySelector(".site-footer");
          if (!manual.grounded && footer) {
            const fRect = footer.getBoundingClientRect();
            const footerTop = fRect.top + window.scrollY;
            if (y >= footerTop) {
              y = footerTop;
              x = Math.min(Math.max(x, fRect.left + window.scrollX + 14), fRect.right + window.scrollX - 14);
              manual.grounded = true;
              manual.vy = 0;
              manualMovedRef.current = true;
              targetCardRef.current = footer;
              setFastJump(false);
              setPose("land");
              playCue("press");
              emitLandingFx({ x, y }, footer);
              if (landTimerRef.current !== null) window.clearTimeout(landTimerRef.current);
              landTimerRef.current = window.setTimeout(() => {
                setPose("stand");
                scheduleIdle();
              }, LAND_SQUASH_MS);
            }
          }
        }

        posRef.current = { x, y };
        applyTransform(x, y);
        checkCollisions(x, y, !manual.grounded && manual.vy > 0, now);

        if (!manual.grounded || dir !== 0) {
          rafRef.current = requestAnimationFrame(tick);
          return;
        }
        manual.active = false;
        rafRef.current = null;
        scheduleIdle();
        return;
      }

      if (jump.active) {
        if (!jump.locked && targetCard && targetCard.isConnected && jump.from.x !== jump.to.x) {
          jump.to = getCardPerch(targetCard);
        }
        const elapsed = now - jump.startTime;
        const t = Math.min(1, elapsed / jump.duration);
        const eased = 1 - Math.pow(1 - t, 2);
        const x = jump.from.x + (jump.to.x - jump.from.x) * eased;
        const linearY = jump.from.y + (jump.to.y - jump.from.y) * t;
        const arcOffset = jump.arc * 4 * t * (1 - t);
        const y = linearY - arcOffset;

        posRef.current = { x, y };
        applyTransform(x, y);
        checkCollisions(x, y, t > 0.45, now);

        if (t >= 1) {
          jump.active = false;
          setFastJump(false);
          posRef.current = jump.to;
          applyTransform(jump.to.x, jump.to.y);
          setPose("land");
          playCue("press");
          emitLandingFx(jump.to, targetCard);
          if (landTimerRef.current !== null) window.clearTimeout(landTimerRef.current);
          landTimerRef.current = window.setTimeout(() => {
            setPose("stand");
            scheduleIdle();
          }, LAND_SQUASH_MS);
        } else {
          rafRef.current = requestAnimationFrame(tick);
          return;
        }
      } else if (targetCard && targetCard.isConnected) {
        const cr = getClippedRect(targetCard);
        if (cr) {
          const cardLeft = cr.left + window.scrollX;
          const cardRight = cr.right + window.scrollX;
          const perchedX =
            posRef.current.x >= cardLeft && posRef.current.x <= cardRight
              ? posRef.current.x
              : getCardPerch(targetCard).x;
          const perchedY = getSurfaceTop(targetCard, cr);
          posRef.current = { x: perchedX, y: perchedY };
          applyTransform(perchedX, perchedY);
        }
      }

      rafRef.current = null;
    };

    const ensureLoop = () => {
      if (rafRef.current === null) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    let lastBugTime = performance.now();
    const bugLoop = (now: number) => {
      if (document.hidden) {
        bugRafRef.current = null;
        return;
      }
      const dt = Math.min(0.05, Math.max(0, (now - lastBugTime) / 1000));
      lastBugTime = now;
      syncEntitiesPositions(dt, now);
      // Standing on a platform counts even after a scripted auto-jump lands
      // (manual.active is false then) — otherwise a bug sharing the card only
      // kills once the player starts walking into it.
      if (!jumpRef.current.active && !gameOverRef.current) {
        const m = manualRef.current;
        const standing = m.active ? m.grounded : true;
        if (standing) {
          checkCollisions(posRef.current.x, posRef.current.y, false, now);
        }
      }
      bugRafRef.current = requestAnimationFrame(bugLoop);
    };
    bugRafRef.current = requestAnimationFrame(bugLoop);
    const onBugVisibility = () => {
      if (document.hidden) {
        if (bugRafRef.current !== null) {
          cancelAnimationFrame(bugRafRef.current);
          bugRafRef.current = null;
        }
      } else if (bugRafRef.current === null) {
        lastBugTime = performance.now();
        bugRafRef.current = requestAnimationFrame(bugLoop);
      }
    };
    document.addEventListener("visibilitychange", onBugVisibility);

    const startJumpTo = (next: Element, to: Point) => {
      manualRef.current.active = false;
      manualRef.current.grounded = true;
      const from = { ...posRef.current };
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const dist = Math.hypot(dx, dy);
      if (Math.abs(dx) > 4) setFacing(dx >= 0 ? 1 : -1);
      setFastJump(dist > 160);
      jumpRef.current = {
        active: true,
        startTime: performance.now(),
        duration: JUMP_DURATION_MS,
        from,
        to,
        arc: Math.max(44, Math.min(125, Math.abs(dy) * 0.32 + Math.abs(dx) * 0.12 + 32)),
      };
      if (landTimerRef.current !== null) {
        window.clearTimeout(landTimerRef.current);
        landTimerRef.current = null;
      }
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
      targetCardRef.current = next;
      setPose("jump");
      playCue("pick");
      ensureLoop();
    };

    const syncTarget = (animate: boolean) => {
      if (manualRef.current.active && !manualRef.current.grounded) return;
      const next = pickTargetCard();
      if (!next) {
        visibleRef.current = false;
        setVisible(false);
        return;
      }
      visibleRef.current = true;
      setVisible(true);

      if (next !== targetCardRef.current) {
        const prev = targetCardRef.current;
        const to = getCardPerch(next);

        if (animate && prev) {
          startJumpTo(next, to);
          return;
        }
        targetCardRef.current = next;
        posRef.current = to;
        applyTransform(to.x, to.y);
        scheduleIdle();
      }
      ensureLoop();
    };

    const triggerManualJump = () => {
      if (!visibleRef.current || gameOverRef.current) return;
      ensureRunStarted();
      manualMovedRef.current = true;
      jumpRef.current.active = false;
      const manual = manualRef.current;
      if (!manual.grounded) return;
      manual.active = true;
      manual.grounded = false;
      manual.vy = JUMP_VELOCITY;
      manual.lastTime = performance.now();
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
      setPose("jump");
      playCue("pick");
      ensureLoop();
    };
    triggerJumpRef.current = triggerManualJump;

    const findDropTarget = (): { el: Element; x: number; y: number } | null => {
      const platforms = getPlatforms();
      const curY = posRef.current.y;
      const curX = posRef.current.x;
      const below = platforms.filter(
        (p) =>
          p.top > curY + 24 && (!targetCardRef.current || p.el !== targetCardRef.current)
      );
      if (below.length === 0) return null;
      // Prefer the nearest platform Mario is actually above so a drop falls
      // straight down instead of veering to a neighbour card's edge.
      const overlapping = below.filter((p) => curX >= p.left - 8 && curX <= p.right + 8);
      const pool = overlapping.length > 0 ? overlapping : below;
      let best = pool[0];
      for (let i = 1; i < pool.length; i++) {
        if (pool[i].top < best.top) best = pool[i];
      }
      const x = Math.min(Math.max(curX, best.left + 16), best.right - 16);
      return { el: best.el, x, y: best.top };
    };

    const refreshDropReady = () => {
      const grounded = manualRef.current.grounded && !jumpRef.current.active;
      const target = grounded ? findDropTarget() : null;
      const ready = !!target;
      if (ready !== dropReadyRef.current) {
        dropReadyRef.current = ready;
        setDropReady(ready);
      }
    };

    const triggerDropDown = () => {
      if (!visibleRef.current || gameOverRef.current) return;
      ensureRunStarted();
      manualMovedRef.current = true;
      const target = findDropTarget();
      if (!target) {
        spawnPop(posRef.current.x, posRef.current.y - 34, translate(langRef.current, "game.popNoFloor"));
        playCue("caution");
        return;
      }
      const from = { ...posRef.current };
      if (Math.abs(target.x - from.x) > 4) setFacing(target.x >= from.x ? 1 : -1);
      manualRef.current.active = false;
      manualRef.current.grounded = true;
      setFastJump(false);
      jumpRef.current = {
        active: true,
        startTime: performance.now(),
        duration: JUMP_DURATION_MS,
        from,
        to: { x: target.x, y: target.y },
        arc: 36,
        // Pinned landing — keep the straight-down x instead of re-snapping
        // to the card perch mid-flight.
        locked: true,
      };
      if (landTimerRef.current !== null) {
        window.clearTimeout(landTimerRef.current);
        landTimerRef.current = null;
      }
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
      targetCardRef.current = target.el;
      setDropReady(false);
      dropReadyRef.current = false;
      setPose("jump");
      playCue("pick");
      programmaticScrollUntilRef.current = performance.now() + 500;
      target.el.scrollIntoView({ behavior: "smooth", block: "center" });
      ensureLoop();
    };
    triggerDropRef.current = triggerDropDown;

    const setMoveKey = (dir: "left" | "right", down: boolean) => {
      if (gameOverRef.current) {
        keysRef.current[dir] = false;
        return;
      }
      if (down) {
        ensureRunStarted();
        manualMovedRef.current = true;
      }
      keysRef.current[dir] = down;
      if (down) {
        jumpRef.current.active = false;
        if (!manualRef.current.active) {
          manualRef.current.active = true;
          manualRef.current.lastTime = performance.now();
        }
        if (idleTimerRef.current !== null) {
          window.clearTimeout(idleTimerRef.current);
          idleTimerRef.current = null;
        }
        ensureLoop();
      }
    };
    setMoveKeyRef.current = setMoveKey;

    const triggerCelebrate = () => {
      ensureRunStarted();
      const card = targetCardRef.current;
      if (!card || !card.isConnected) return;
      const cr = getClippedRect(card);
      const surfaceY = cr ? getSurfaceTop(card, cr) : card.getBoundingClientRect().top + window.scrollY;
      const perch = { x: posRef.current.x, y: surfaceY };
      const text = fxIdRef.current % 2 === 0 ? "प्र" : "+1";
      spawnPop(perch.x, perch.y - 34, text);

      manualRef.current.active = false;
      manualRef.current.grounded = true;
      setFastJump(false);
      jumpRef.current = {
        active: true,
        startTime: performance.now(),
        duration: CELEBRATE_DURATION_MS,
        from: perch,
        to: perch,
        arc: 54,
      };
      setPose("jump");
      playCue("confirm", { variant: "bloom" });
      ensureLoop();
    };
    triggerCelebrateRef.current = triggerCelebrate;

    const resetGame = (scrollToTop = false) => {
      collectedSetRef.current.clear();
      squishedSetRef.current.clear();
      stageClearedRef.current = false;
      enteredCastleRef.current = false;
      gameOverRef.current = false;
      setGameOver(false);
      graceUntilRef.current = performance.now() + 1500;
      manualMovedRef.current = false;
      runStartRef.current = scrollToTop ? performance.now() : null;
      setCoinsCollected(0);
      setBugsFixed(0);
      setScore(0);
      setStageCleared(false);
      setClearTimeMs(null);
      setSummaryOpen(false);
      setConfettiBurst(null);
      refreshEntities();
      playCue("pick");
      if (scrollToTop) {
        manualRef.current.active = false;
        manualRef.current.grounded = true;
        jumpRef.current.active = false;
        setFastJump(false);
        setPose("stand");
        // Respawn Mario on the top card — otherwise he stays frozen at the
        // death spot while the viewport scrolls away without him.
        const card =
          document.querySelector(".currently-card") ?? document.querySelector(CARD_SELECTOR);
        if (card) {
          targetCardRef.current = card;
          const perch = getCardPerch(card, true);
          posRef.current = perch;
          visibleRef.current = true;
          setVisible(true);
          applyTransform(perch.x, perch.y);
        }
        window.scrollTo({ top: 0, behavior: effectiveReducedMotion() ? "auto" : "smooth" });
      }
    };
    resetGameRef.current = resetGame;

    let scrollSyncRaf = 0;
    let scrollSyncTarget: EventTarget | null = null;
    const runScrollSync = (scrollTarget: EventTarget | null) => {
      const now = performance.now();
      syncEntitiesPositions(0, now);
      if (manualRef.current.active) return;
      // Scrolling never forces Mario to a new platform — he stays glued to
      // his current card's world position. Only explicit jump/drop (or the
      // card unmounting, e.g. gallery/blogs toggle) moves him.
      const target = targetCardRef.current;
      if (target && target.isConnected) {
        const cr = getClippedRect(target);
        if (cr) {
          const isStrip = scrollTarget instanceof Element && scrollTarget.matches(".collections-strip, .gallery-strip, .skills-rail, .github-scroll");
          let x = posRef.current.x;
          if (isStrip) {
            x = Math.min(
              Math.max(x, cr.left + window.scrollX + 16),
              cr.right + window.scrollX - 16
            );
          }
          posRef.current = { x, y: getSurfaceTop(target, cr) };
          applyTransform(posRef.current.x, posRef.current.y);
        } else {
          // Card scrolled out of clip — keep world coords, just re-project.
          applyTransform(posRef.current.x, posRef.current.y);
        }
        refreshDropReady();
        return;
      }

      // Current platform is gone (view toggle / unmount) — snap, never jump.
      if (now >= programmaticScrollUntilRef.current) syncTarget(false);
    };

    const onResize = () => {
      syncEntitiesPositions(0, performance.now());
      const target = targetCardRef.current;
      if (target && target.isConnected) {
        const cr = getClippedRect(target);
        if (cr) {
          posRef.current = { x: posRef.current.x, y: getSurfaceTop(target, cr) };
          applyTransform(posRef.current.x, posRef.current.y);
        }
        refreshDropReady();
      } else {
        syncTarget(false);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isKeyboardBlocked(e.target)) return;

      if (e.key === "Escape") {
        exitPlaying();
        return;
      }

      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        setMoveKey(e.key === "ArrowLeft" ? "left" : "right", true);
        return;
      }

      if (e.key === "ArrowUp" || e.key === " ") {
        e.preventDefault();
        triggerManualJump();
        return;
      }

      if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
        e.preventDefault();
        triggerDropDown();
        return;
      }

      if (e.key === "j" || e.key === "J") {
        triggerCelebrate();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") setMoveKey("left", false);
      if (e.key === "ArrowRight") setMoveKey("right", false);
    };

    // Enter Game Mode cleanly on the top card (when launched from footer) or currently visible card
    runStartRef.current = performance.now();
    const fromTop = launchFromTopRef.current;
    launchFromTopRef.current = false;
    if (fromTop) {
      programmaticScrollUntilRef.current = performance.now() + 900;
    }

    const initId = requestAnimationFrame(() => {
      refreshEntities();
      const card = fromTop
        ? document.querySelector(".currently-card") ?? document.querySelector(CARD_SELECTOR)
        : targetCardRef.current && targetCardRef.current.isConnected && isCardVisible(getClippedRect(targetCardRef.current))
          ? targetCardRef.current
          : pickTargetCard();
      if (card) {
        targetCardRef.current = card;
        const perch = getCardPerch(card, true);
        posRef.current = perch;
        visibleRef.current = true;
        setVisible(true);
        // Brief spawn mercy so Mario can't die before the player moves.
        graceUntilRef.current = performance.now() + 1200;
        applyTransform(perch.x, perch.y);
        if (!fromTop) {
          triggerCelebrate();
        }
      } else {
        syncTarget(false);
      }
      syncEntitiesPositions(0, performance.now());
    });

    const onScroll = (e: Event) => {
      scrollSyncTarget = e.target;
      if (scrollSyncRaf) return;
      scrollSyncRaf = requestAnimationFrame(() => {
        scrollSyncRaf = 0;
        runScrollSync(scrollSyncTarget);
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    const observer = new MutationObserver(() => {
      refreshEntities();
      if (!manualMovedRef.current || !targetCardRef.current?.isConnected) {
        syncTarget(false);
      }
      syncEntitiesPositions(0, performance.now());
      refreshDropReady();
    });
    const main = document.getElementById("main-content");
    if (main) observer.observe(main, { childList: true, subtree: true });

    const dropInterval = window.setInterval(() => {
      if (!document.hidden) refreshDropReady();
    }, 450);
    refreshDropReady();

    return () => {
      cancelAnimationFrame(initId);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (bugRafRef.current !== null) cancelAnimationFrame(bugRafRef.current);
      document.removeEventListener("visibilitychange", onBugVisibility);
      if (scrollSyncRaf) cancelAnimationFrame(scrollSyncRaf);
      if (landTimerRef.current !== null) window.clearTimeout(landTimerRef.current);
      if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
      window.clearInterval(dropInterval);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("click", onCaptureClick, true);
      window.removeEventListener("keydown", onCaptureKey, true);
      document.body.classList.remove("is-game-playing");
      observer.disconnect();
    };
  }, [reducedMotion, mode, exitPlaying, flashBlocked]);

  if (reducedMotion || mode === "waiting" || mode === "off") return null;

  const isInvite = mode === "invite";
  const isPlaying = mode === "playing";

  return (
    <>
      {isPlaying && confettiBurst !== null && (
        <FullscreenConfetti burstId={confettiBurst} onDone={() => setConfettiBurst(null)} />
      )}

      {/* Collectible प्र tokens (Game Mode only) */}
      {isPlaying &&
        coinIds.map((id) => (
          <div
            key={id}
            ref={(node) => {
              if (node) coinNodesRef.current.set(id, node);
              else coinNodesRef.current.delete(id);
            }}
            className="jumper-coin"
            aria-hidden="true"
          >
            <span className="jumper-coin__disc">प्र</span>
          </div>
        ))}

      {/* Patrolling Bug enemies (Game Mode only) */}
      {isPlaying &&
        bugIds.map((id) => (
          <div
            key={id}
            ref={(node) => {
              if (node) bugNodesRef.current.set(id, node);
              else bugNodesRef.current.delete(id);
            }}
            className="jumper-bug"
            aria-hidden="true"
          >
            <PixelBugSprite />
          </div>
        ))}

      {/* Footer Goal Flag & Contact Castle (Game Mode only) */}
      {isPlaying && hasFooter && (
        <>
          <div
            ref={flagNodeRef}
            className={`jumper-flag${stageCleared ? " is-cleared" : ""}`}
            aria-hidden="true"
          >
            <GoalFlagSprite cleared={stageCleared} />
          </div>
          <div
            ref={castleNodeRef}
            className={`jumper-castle${stageCleared ? " is-open" : ""}`}
            aria-hidden="true"
          >
            <button
              type="button"
              tabIndex={-1}
              className="jumper-castle__btn"
              onClick={() => focusContactRef.current()}
              title={stageCleared ? translate(lang, "game.castleEnter") : translate(lang, "game.castleLocked")}
            >
              <PixelCastleSprite open={stageCleared} />
              {stageCleared && <span className="jumper-castle__tag">{translate(lang, "game.popSayHi").replace("!", "")}</span>}
            </button>
          </div>
        </>
      )}

      {/* Mario-style character + optional drop-in invitation speech bubble */}
      <div
        ref={elRef}
        className={`scroll-jumper${visible ? " is-visible" : ""} is-${pose}${fastJump ? " is-fast" : ""}`}
        aria-hidden={isPlaying ? "true" : undefined}
      >
        {isInvite && inviteLanded && (
          <div className="jumper-invite" role="region" aria-label={translate(lang, "game.spritePlayTitle")}>
            <span className="jumper-invite__text">{translate(lang, "game.invite")}</span>
            <button
              type="button"
              className="jumper-invite__play"
              data-pf-sound="press"
              onClick={startPlaying}
            >
              {translate(lang, "game.play")}
            </button>
            <button
              type="button"
              className="jumper-invite__close"
              aria-label={translate(lang, "game.dismissAria")}
              data-pf-sound="press"
              onClick={() => dismissInvite(true)}
            >
              ✕
            </button>
          </div>
        )}

        {fastJump && (
          <div className="scroll-jumper__trail" style={{ transform: `scaleX(${facing})` }}>
            <PixelSprite pose="jump" walkFrame={false} />
          </div>
        )}
        <button
          type="button"
          tabIndex={-1}
          className="scroll-jumper__body"
          style={{ transform: `scaleX(${facing})` }}
          onClick={() => (isInvite ? startPlaying() : triggerCelebrateRef.current())}
          title={isInvite ? translate(lang, "game.spritePlayTitle") : translate(lang, "game.spriteTitle")}
        >
          <PixelSprite pose={pose} walkFrame={walkFrame} />
        </button>
        <span className="scroll-jumper__shadow" />
      </div>

      {/* Landing dust */}
      {dusts.map((d) => (
        <div
          key={d.id}
          className="scroll-jumper__dust"
          style={{ left: d.x, top: d.y }}
          aria-hidden="true"
        >
          <span />
          <span />
          <span />
        </div>
      ))}

      {/* Floating score & status badges */}
      {isPlaying &&
        pops.map((p) => (
          <span
            key={p.id}
            className="scroll-jumper__pop"
            style={{ left: p.x, top: p.y }}
            aria-hidden="true"
          >
            {p.text}
          </span>
        ))}

      {/* Subtle Play HUD, Speedrun Summary, Drop Hint & Mobile Gamepad */}
      {isPlaying && (
        <div className="jumper-hud-wrap">
          {stageCleared && summaryOpen && (
            <section className="jumper-summary" aria-label={translate(lang, "game.summaryAria")}>
              <div className="jumper-summary__head">
                <span className="jumper-summary__badge">{translate(lang, "game.stageClear")}</span>
                {clearTimeMs !== null && (
                  <span className="jumper-summary__time">{formatRunTime(clearTimeMs)}</span>
                )}
              </div>
              <p className="jumper-summary__stats">
                {translate(lang, "game.summaryStats", { coins: coinsCollected, total: totalCoins, bugs: bugsFixed, score })}
              </p>
              <p className="jumper-summary__hint">
                {translate(lang, "game.summaryHint")}
              </p>
              <div className="jumper-summary__actions">
                <button
                  type="button"
                  className="jumper-summary__btn jumper-summary__btn--primary"
                  onClick={() => focusContactRef.current()}
                >
                  {translate(lang, "game.sayHi")} →
                </button>
                <button
                  type="button"
                  className="jumper-summary__btn"
                  onClick={() => resetGameRef.current(true)}
                >
                  {translate(lang, "game.playAgain")} ↺
                </button>
              </div>
            </section>
          )}

          {isPlaying && !stageCleared && !gameOver && (
            <p className={`jumper-drop-hint${dropReady ? " is-ready" : ""}`} role="status" aria-hidden={!dropReady || undefined}>
              {translate(lang, "game.dropBefore")} <strong>{translate(lang, "game.dropStrong")}</strong> {translate(lang, "game.dropMid")} <kbd>↓</kbd>{translate(lang, "game.dropAfter")}
            </p>
          )}

          {blockedMsg && (
            <p className="jumper-blocked" role="alert">
              <span aria-hidden="true">🔒</span> {blockedMsg} {translate(lang, "game.blockedBefore")} <kbd>Esc</kbd> {translate(lang, "game.blockedDuring")} <strong>✕</strong> {translate(lang, "game.blockedAfter")}
            </p>
          )}

          <aside className="jumper-hud" aria-label={translate(lang, "game.hudAria")}>
            <div className="jumper-hud__stats">
              <span className="jumper-hud__stat" title={translate(lang, "game.tokensTitle")}>
                <span className="jumper-hud__coin" aria-hidden="true">प्र</span>
                {coinsCollected}/{totalCoins}
              </span>
              <span className="jumper-hud__stat" title={translate(lang, "game.bugsTitle")}>
                <span className="jumper-hud__dot" aria-hidden="true">●</span>
                {bugsFixed}
              </span>
              <span className="jumper-hud__score">{String(score).padStart(4, "0")}</span>
              {stageCleared && (
                <button
                  type="button"
                  className="jumper-hud__clear"
                  onClick={() => setSummaryOpen((o) => !o)}
                  title={translate(lang, "game.clearToggle")}
                >
                  {translate(lang, "game.clearShort")}
                </button>
              )}
            </div>

            <div className="jumper-hud__keys" aria-hidden="true">
              <kbd>←</kbd>
              <kbd>→</kbd>
              <kbd>↑</kbd>
              <kbd>↓</kbd>
            </div>

            <div className="jumper-dpad" role="group" aria-label={translate(lang, "game.touchControls")}>
              <button
                type="button"
                className="jumper-dpad__btn"
                aria-label={translate(lang, "game.moveLeft")}
                onPointerDown={(e) => {
                  e.preventDefault();
                  setMoveKeyRef.current("left", true);
                }}
                onPointerUp={() => setMoveKeyRef.current("left", false)}
                onPointerCancel={() => setMoveKeyRef.current("left", false)}
                onPointerLeave={() => setMoveKeyRef.current("left", false)}
              >
                ←
              </button>
              <button
                type="button"
                className="jumper-dpad__btn"
                aria-label={translate(lang, "game.moveRight")}
                onPointerDown={(e) => {
                  e.preventDefault();
                  setMoveKeyRef.current("right", true);
                }}
                onPointerUp={() => setMoveKeyRef.current("right", false)}
                onPointerCancel={() => setMoveKeyRef.current("right", false)}
                onPointerLeave={() => setMoveKeyRef.current("right", false)}
              >
                →
              </button>
              <button
                type="button"
                className="jumper-dpad__btn jumper-dpad__btn--jump"
                aria-label={translate(lang, "game.jump")}
                onPointerDown={(e) => {
                  e.preventDefault();
                  triggerJumpRef.current();
                }}
              >
                ↑
              </button>
              <button
                type="button"
                className="jumper-dpad__btn jumper-dpad__btn--drop"
                aria-label={translate(lang, "game.dropAria")}
                title={translate(lang, "game.doubleTapBelow")}
                onPointerDown={(e) => {
                  e.preventDefault();
                  triggerDropRef.current();
                }}
              >
                ↓
              </button>
            </div>

            <div className="jumper-hud__actions">
              <button
                type="button"
                className="jumper-hud__icon"
                onClick={() => triggerDropRef.current()}
                aria-label={translate(lang, "game.dropDown")}
                title={translate(lang, "game.dropDown")}
              >
                ↓
              </button>
              <button
                type="button"
                className="jumper-hud__icon"
                onClick={() => resetGameRef.current(true)}
                aria-label={translate(lang, "game.playAgainTitle")}
                title={translate(lang, "game.playAgainTitle")}
              >
                ↺
              </button>
              <button
                type="button"
                className="jumper-hud__icon"
                onClick={exitPlaying}
                aria-label={translate(lang, "game.exitAria")}
                title={translate(lang, "game.exitTitle")}
              >
                ✕
              </button>
            </div>
          </aside>

          <div className="jumper-gamepad" role="group" aria-label={translate(lang, "game.gamepadAria")}>
            <div className="jumper-gamepad__dpad" role="group" aria-label={translate(lang, "game.dpadAria")}>
              <button
                type="button"
                className="jumper-gamepad__dpad-btn jumper-gamepad__dpad-btn--up"
                aria-label={translate(lang, "game.jumpDpadAria")}
                onPointerDown={(e) => {
                  e.preventDefault();
                  triggerJumpRef.current();
                }}
                onContextMenu={(e) => e.preventDefault()}
              >
                ▲
              </button>
              <button
                type="button"
                className="jumper-gamepad__dpad-btn jumper-gamepad__dpad-btn--left"
                aria-label={translate(lang, "game.moveLeft")}
                onPointerDown={(e) => {
                  e.preventDefault();
                  (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
                  setMoveKeyRef.current("left", true);
                }}
                onPointerUp={() => setMoveKeyRef.current("left", false)}
                onPointerCancel={() => setMoveKeyRef.current("left", false)}
                onLostPointerCapture={() => setMoveKeyRef.current("left", false)}
                onContextMenu={(e) => e.preventDefault()}
              >
                ◀
              </button>
              <span className="jumper-gamepad__dpad-hub" aria-hidden="true" />
              <button
                type="button"
                className="jumper-gamepad__dpad-btn jumper-gamepad__dpad-btn--right"
                aria-label={translate(lang, "game.moveRight")}
                onPointerDown={(e) => {
                  e.preventDefault();
                  (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
                  setMoveKeyRef.current("right", true);
                }}
                onPointerUp={() => setMoveKeyRef.current("right", false)}
                onPointerCancel={() => setMoveKeyRef.current("right", false)}
                onLostPointerCapture={() => setMoveKeyRef.current("right", false)}
                onContextMenu={(e) => e.preventDefault()}
              >
                ▶
              </button>
              <button
                type="button"
                className="jumper-gamepad__dpad-btn jumper-gamepad__dpad-btn--down"
                aria-label={translate(lang, "game.dropAria")}
                title={translate(lang, "game.doubleTapDrop")}
                onPointerDown={(e) => {
                  e.preventDefault();
                  triggerDropRef.current();
                }}
                onContextMenu={(e) => e.preventDefault()}
              >
                ▼
              </button>
            </div>
            <div className="jumper-gamepad__cluster jumper-gamepad__cluster--action">
              <button
                type="button"
                className="jumper-gamepad__btn jumper-gamepad__btn--b"
                aria-label={translate(lang, "game.dropDown")}
                title={translate(lang, "game.dropDown")}
                onPointerDown={(e) => {
                  e.preventDefault();
                  triggerDropRef.current();
                }}
                onContextMenu={(e) => e.preventDefault()}
              >
                B
              </button>
              <button
                type="button"
                className="jumper-gamepad__btn jumper-gamepad__btn--a"
                aria-label={translate(lang, "game.jump")}
                onPointerDown={(e) => {
                  e.preventDefault();
                  triggerJumpRef.current();
                }}
                onContextMenu={(e) => e.preventDefault()}
              >
                A
              </button>
            </div>
          </div>
        </div>
      )}

      {isPlaying && gameOver && (
        <div className="jumper-gameover" role="alertdialog" aria-modal="true" aria-label={translate(lang, "game.overTitle")}>
          <div className="jumper-gameover__panel">
            <p className="jumper-gameover__kicker">{translate(lang, "game.overKicker")}</p>
            <h2 className="jumper-gameover__title">{translate(lang, "game.overTitle")}</h2>
            <p className="jumper-gameover__stats">
              {translate(lang, "game.overStats", { score: String(score).padStart(4, "0"), coins: coinsCollected, total: totalCoins, bugs: bugsFixed })}
            </p>
            <p className="jumper-gameover__hint">{translate(lang, "game.overHint")}</p>
            <div className="jumper-gameover__actions">
              <button
                type="button"
                className="jumper-gameover__btn jumper-gameover__btn--primary"
                onClick={() => resetGameRef.current(true)}
              >
                ↺ {translate(lang, "game.tryAgain")}
              </button>
              <button type="button" className="jumper-gameover__btn" onClick={exitPlaying}>
                ✕ {translate(lang, "game.exitGame")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
