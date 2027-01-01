import { useEffect, useRef, useState } from "react";
import { SocialIcon } from "./SkillIcons";
import { translate, useLang } from "../lib/i18n";
import { effectiveReducedMotion } from "../lib/preferences";
import { playIfEnabled } from "../lib/sound";

export type HorizonLink = {
  label: string;
  href: string;
  note: string;
};

type Spark = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  c: [number, number, number];
};

type Lantern = {
  x: number;
  y: number;
  vy: number;
  ph: number;
  r: number;
  col: "blue" | "ember";
  alpha: number;
};

type Shell = {
  x: number;
  y: number;
  ty: number;
  vy: number;
  c: [number, number, number];
};

type Ripple = {
  x: number;
  y: number;
  r: number;
  a: number;
};

type IstParts = {
  year: string;
  mon: string;
  day: string;
  h: number;
  m: number;
  s: number;
  hourFrac: number;
};

const STARS = Array.from({ length: 90 }, (_, i) => ({
  x: ((i * 197.3) % 100) / 100,
  y: ((i * 83.7) % 52) / 100,
  r: 0.45 + ((i * 29) % 10) * 0.1,
  ph: i * 1.13,
}));

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const pad2 = (n: number) => String(Math.floor(Math.max(0, n))).padStart(2, "0");

function istParts(ms: number): IstParts {
  const f = new Intl.DateTimeFormat("en-IN", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone: "Asia/Kolkata",
  }).formatToParts(new Date(ms));
  const get = (t: string) => f.find((p) => p.type === t)?.value || "00";
  const h = parseInt(get("hour"), 10) % 24;
  const m = parseInt(get("minute"), 10);
  const s = parseInt(get("second"), 10);
  return {
    year: get("year"),
    mon: get("month").toUpperCase(),
    day: get("day"),
    h,
    m,
    s,
    hourFrac: h + m / 60 + s / 3600,
  };
}

function skyMood(h: number) {
  const isWarm = h >= 16.5 && h < 22.5;
  const isMidnight = h >= 22.5 || h < 1.5;
  const orbX = isWarm
    ? lerp(0.3, 0.44, (h - 16.5) / 6)
    : isMidnight
      ? 0.5
      : lerp(0.58, 0.78, clamp01((h - 1.5) / 10));
  const orbY = isMidnight
    ? 0.9
    : isWarm
      ? lerp(0.68, 0.84, (h - 16.5) / 6)
      : lerp(0.8, 0.66, clamp01((h - 1.5) / 10));
  const col: [number, number, number] = isWarm || h >= 22.5 ? [236, 91, 43] : [107, 161, 230];
  const label = isMidnight ? "Midnight · Mumbai" : isWarm ? "Dusk · Arabian Sea" : "Daylight · Mumbai";

  return {
    isWarm: col[0] > 180,
    orbX,
    orbY,
    col,
    topC: "#080808",
    midC: isWarm ? "#2a130c" : isMidnight ? "#110f1a" : "#0f1e36",
    horC: isWarm ? "#7c2f18" : isMidnight ? "#3c2123" : "#2f5d96",
    seaTop: "#0b0d13",
    seaMid: "#07080b",
    seaBot: "#080808",
    label,
  };
}

function clockDigits(p: IstParts) {
  const hh = pad2(p.h);
  const mm = pad2(p.m);
  const ss = pad2(p.s);
  return {
    y: [p.year[0], p.year[1], p.year[2], p.year[3]],
    h: [hh[0], hh[1]],
    m: [mm[0], mm[1]],
    s: [ss[0], ss[1]],
    isWarm: p.hourFrac >= 16.5 || p.hourFrac < 1.5,
  };
}

export function HorizonFooter({
  links,
  onPlayGame,
}: {
  links: HorizonLink[];
  onPlayGame: () => void;
}) {
  const lang = useLang();
  const zoneRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const glassRef = useRef<HTMLDivElement>(null);
  const tagRef = useRef<HTMLSpanElement>(null);

  const [digits, setDigits] = useState(() => clockDigits(istParts(Date.now())));
  const [isNyeNow, setIsNyeNow] = useState(() => {
    const p = istParts(Date.now());
    return p.mon === "JAN" && p.day === "01" && p.h === 0 && p.m < 2;
  });

  // Keep split-flap clock honest every second.
  useEffect(() => {
    const tick = () => {
      const p = istParts(Date.now());
      setDigits(clockDigits(p));
      setIsNyeNow(p.mon === "JAN" && p.day === "01" && p.h === 0 && p.m < 2);
    };
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Live sky + Tide rolling swells + Veil NYE celebration.
  useEffect(() => {
    const canvas = canvasRef.current;
    const zone = zoneRef.current;
    if (!canvas || !zone) return;

    let rafId = 0;
    let sparks: Spark[] = [];
    let lanterns: Lantern[] = [];
    let shells: Shell[] = [];
    let ripples: Ripple[] = [];
    let nextFw = 0;
    let nextLt = 0;
    let lastLabel = "";
    let lastIsNye = false;
    let disposed = false;

    const getGeometry = () => {
      const r = canvas.getBoundingClientRect();
      const glassEl = glassRef.current;
      let seaEnd = r.height * 0.62;
      if (glassEl) {
        const gr = glassEl.getBoundingClientRect();
        seaEnd = Math.max(120, Math.min(r.height - 40, gr.top - r.top - 16));
      }
      const hz = Math.round(seaEnd * 0.74);
      return { r, seaEnd, hz };
    };

    const spawnBurst = (x: number, y: number, count = 26) => {
      const pal: [number, number, number][] = [
        [236, 91, 43],
        [107, 161, 230],
        [238, 238, 238],
      ];
      const p1 = pal[Math.floor(Math.random() * 2)];
      const p2 = Math.random() > 0.4 ? pal[2] : pal[1 - pal.indexOf(p1)];
      for (let k = 0; k < count; k++) {
        const a = (Math.PI * 2 * k) / count + (Math.random() - 0.5) * 0.16;
        const spd = 0.65 + Math.random() * 1.9;
        sparks.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 0.3,
          r: 1 + Math.random() * 1.3,
          life: 0.95 + Math.random() * 0.25,
          c: k % 4 === 0 ? p2 : p1,
        });
      }
      if (sparks.length > 320) sparks = sparks.slice(-320);
    };

    const drawFrame = (t: number) => {
      if (disposed) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const { r, seaEnd, hz } = getGeometry();
      if (r.width === 0 || r.height === 0) {
        if (!effectiveReducedMotion()) rafId = requestAnimationFrame(drawFrame);
        return;
      }
      const tw = Math.round(r.width * dpr);
      const th = Math.round(r.height * dpr);
      if (canvas.width !== tw || canvas.height !== th) {
        canvas.width = tw;
        canvas.height = th;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const w = r.width;
      const h = r.height;
      const p = istParts(Date.now());
      const mood = skyMood(p.hourFrac);
      const isNye = p.mon === "JAN" && p.day === "01" && p.h === 0 && p.m < 2;

      if (isNye && !lastIsNye) {
        const hzRatio = hz / Math.max(1, h);
        lanterns = Array.from({ length: 14 }, (_, i) => ({
          x: 0.06 + Math.random() * 0.88,
          y: hzRatio * (0.44 + Math.random() * 0.48),
          vy: 0.00038 + Math.random() * 0.0003,
          ph: i * 1.1,
          r: 2 + Math.random() * 1.3,
          col: i % 3 === 0 ? "blue" : "ember",
          alpha: 0,
        }));
        spawnBurst(w * 0.28, hz * 0.62, 26);
        spawnBurst(w * 0.72, hz * 0.56, 26);
        nextFw = t + 900;
        nextLt = t + 300;
      }
      lastIsNye = isNye;

      // Sky gradient + clipped celestial region
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, hz);
      ctx.clip();

      const sky = ctx.createLinearGradient(0, 0, 0, hz);
      sky.addColorStop(0, mood.topC);
      sky.addColorStop(0.28, mood.topC);
      sky.addColorStop(0.72, mood.midC);
      sky.addColorStop(1, mood.horC);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, hz);

      STARS.forEach((st) => {
        const yPos = st.y * hz * 1.85;
        const topFade = clamp01((yPos - hz * 0.1) / (hz * 0.28));
        const alpha = (0.2 + 0.58 * (0.5 + 0.5 * Math.sin(t * 0.0012 + st.ph))) * topFade;
        if (alpha <= 0.01) return;
        ctx.fillStyle = `rgba(255,255,255,${alpha})`;
        ctx.beginPath();
        ctx.arc(st.x * w, yPos, st.r, 0, Math.PI * 2);
        ctx.fill();
      });

      const ox = mood.orbX * w;
      const oy = hz * mood.orbY;
      const halo = ctx.createRadialGradient(ox, oy, 8, ox, oy, 220);
      halo.addColorStop(0, `rgba(${mood.col[0]},${mood.col[1]},${mood.col[2]},0.64)`);
      halo.addColorStop(0.45, `rgba(${mood.col[0]},${mood.col[1]},${mood.col[2]},0.16)`);
      halo.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, hz);

      const orbR = 26;
      const og = ctx.createLinearGradient(ox, oy - orbR, ox, oy + orbR);
      og.addColorStop(0, mood.isWarm ? "#EC5B2B" : "#6ba1e6");
      og.addColorStop(1, mood.isWarm ? "#6ba1e6" : "#EC5B2B");
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(ox, oy, orbR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Sea surface
      const sea = ctx.createLinearGradient(0, hz, 0, h);
      sea.addColorStop(0, mood.seaTop);
      sea.addColorStop(0.55, mood.seaMid);
      sea.addColorStop(1, mood.seaBot);
      ctx.fillStyle = sea;
      ctx.fillRect(0, hz, w, h - hz);

      // Tide: layered rolling ocean swells strictly ABOVE the glass strip
      const layers = 7;
      const bandH = Math.max(24, seaEnd - hz);
      const cStr = `${mood.col[0]},${mood.col[1]},${mood.col[2]}`;
      for (let l = 0; l < layers; l++) {
        const u = l / (layers - 1);
        const baseY = hz + 4 + u * (bandH - 10);
        const amp = 2.2 + u * 4.2;
        const freq = 0.014 - u * 0.002;
        const spd = 0.0014 + u * 0.0008;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 8) {
          const dist = Math.abs(x - ox);
          const env = Math.exp(-(dist * dist) / (2 * Math.pow(90 + u * 180, 2)));
          const y =
            baseY +
            (Math.sin(x * freq + t * spd + l * 1.5) * amp +
              Math.cos(x * freq * 0.55 - t * spd * 0.7) * (amp * 0.45)) *
              (0.45 + 0.55 * env);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        const lg = ctx.createLinearGradient(0, baseY, w, baseY);
        const centerA = (1 - u * 0.42) * 0.78;
        const midStop = clamp01(ox / w);
        lg.addColorStop(0, `rgba(${cStr},0.05)`);
        lg.addColorStop(clamp01(midStop - 0.24), `rgba(${cStr},0.1)`);
        lg.addColorStop(midStop, `rgba(${cStr},${centerA})`);
        lg.addColorStop(clamp01(midStop + 0.24), `rgba(${cStr},0.1)`);
        lg.addColorStop(1, `rgba(${cStr},0.05)`);
        ctx.strokeStyle = lg;
        ctx.lineWidth = 1.2 + u * 0.45;
        ctx.stroke();

        ctx.lineTo(w, seaEnd + 6);
        ctx.lineTo(0, seaEnd + 6);
        ctx.closePath();
        ctx.fillStyle = `rgba(8,8,10,${0.18 + u * 0.08})`;
        ctx.fill();
      }

      const fade = ctx.createLinearGradient(0, seaEnd - 18, 0, seaEnd + 8);
      fade.addColorStop(0, "rgba(8,8,10,0)");
      fade.addColorStop(1, mood.seaBot);
      ctx.fillStyle = fade;
      ctx.fillRect(0, seaEnd - 18, w, 26);

      // Click water ripples
      ripples = ripples.filter((rp) => rp.a > 0.01);
      ripples.forEach((rp) => {
        rp.r += 1.25;
        rp.a *= 0.962;
        ctx.strokeStyle = `rgba(${cStr},${rp.a})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.22, 0, 0, Math.PI * 2);
        ctx.stroke();
      });

      // NYE celebration lanterns + fireworks strictly inside sky above horizon
      if (isNye) {
        if (t >= nextLt && lanterns.length < 22) {
          lanterns.push({
            x: 0.06 + Math.random() * 0.88,
            y: hz / Math.max(1, h) - 0.01,
            vy: 0.00038 + Math.random() * 0.0003,
            ph: Math.random() * 6.28,
            r: 2 + Math.random() * 1.3,
            col: Math.random() > 0.34 ? "ember" : "blue",
            alpha: 0,
          });
          nextLt = t + 340 + Math.random() * 350;
        }
        if (t >= nextFw) {
          const tx = w * (0.14 + Math.random() * 0.72);
          const ty = hz * (0.48 + Math.random() * 0.32);
          shells.push({
            x: tx,
            y: hz,
            ty,
            vy: -(2.3 + Math.random() * 0.9),
            c: Math.random() > 0.45 ? [236, 91, 43] : [107, 161, 230],
          });
          nextFw = t + 1000 + Math.random() * 850;
        }
      }

      lanterns = lanterns.filter((lt) => lt.y > (hz / Math.max(1, h)) * 0.25);
      lanterns.forEach((lt) => {
        lt.y -= lt.vy;
        lt.x += Math.sin(t * 0.0008 + lt.ph) * 0.00018;
        const hzFrac = hz / Math.max(1, h);
        const topExit = clamp01((lt.y - hzFrac * 0.28) / Math.max(0.01, hzFrac * 0.18));
        lt.alpha = lerp(lt.alpha, isNye ? topExit : 0, 0.06);
        if (lt.alpha <= 0.01) return;
        const lx = lt.x * w;
        const ly = lt.y * h;
        const rgb = lt.col === "blue" ? [107, 161, 230] : [236, 118, 56];
        const lg = ctx.createRadialGradient(lx, ly, 0.5, lx, ly, lt.r * 6);
        lg.addColorStop(0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${0.85 * lt.alpha})`);
        lg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lx, ly, lt.r * 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle =
          lt.col === "blue" ? `rgba(220,238,255,${lt.alpha})` : `rgba(255,230,204,${lt.alpha})`;
        ctx.beginPath();
        ctx.arc(lx, ly, lt.r, 0, Math.PI * 2);
        ctx.fill();
      });

      shells = shells.filter((sh) => {
        sh.y += sh.vy;
        sh.vy *= 0.985;
        ctx.fillStyle = `rgba(${sh.c[0]},${sh.c[1]},${sh.c[2]},0.85)`;
        ctx.beginPath();
        ctx.arc(sh.x, sh.y, 1.5, 0, Math.PI * 2);
        ctx.fill();
        if (sh.y <= sh.ty || sh.vy > -0.45) {
          spawnBurst(sh.x, sh.y, 26);
          return false;
        }
        return true;
      });

      sparks = sparks.filter((sp) => sp.life > 0);
      sparks.forEach((sp) => {
        sp.vx *= 0.974;
        sp.vy *= 0.974;
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.vy += 0.02;
        sp.life -= 0.014;
        ctx.fillStyle = `rgba(${sp.c[0]},${sp.c[1]},${sp.c[2]},${Math.max(0, sp.life)})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
      });

      const nextLabel = isNye ? "Happy New Year 2027 · Mumbai" : mood.label;
      if (tagRef.current && nextLabel !== lastLabel) {
        tagRef.current.textContent = nextLabel;
        lastLabel = nextLabel;
      }

      if (!effectiveReducedMotion()) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    const onZoneClick = (e: MouseEvent) => {
      if ((e.target as HTMLElement | null)?.closest("a, button")) return;
      if (effectiveReducedMotion()) return;
      const { r, hz } = getGeometry();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      const pan = ((e.clientX / Math.max(1, window.innerWidth)) * 2 - 1) * 0.28;
      if (y > hz) {
        ripples.push({ x, y, r: 8, a: 0.72 });
        playIfEnabled("signal", { variant: "wide", volume: 0.72, pan });
      } else {
        spawnBurst(x, y, 26);
        playIfEnabled("confirm", { variant: "spark", volume: 0.72, pan });
      }
    };

    const ro = new ResizeObserver(() => {
      if (effectiveReducedMotion()) drawFrame(performance.now());
    });
    ro.observe(zone);
    zone.addEventListener("click", onZoneClick);

    drawFrame(performance.now());

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
      zone.removeEventListener("click", onZoneClick);
    };
  }, []);

  const yearAccentClass = digits.isWarm ? "is-ember" : "is-dawn";

  return (
    <div className="horizon-footer" ref={zoneRef}>
      <div className="horizon-canvas-wrap" aria-hidden="true">
        <canvas className="horizon-canvas" ref={canvasRef} />
      </div>

      {/* 6-step progressive backdrop blur veil melting sky smoothly into page background */}
      <div className="horizon-veil" aria-hidden="true">
        <div className="horizon-veil__step" />
        <div className="horizon-veil__step" />
        <div className="horizon-veil__step" />
        <div className="horizon-veil__step" />
        <div className="horizon-veil__step" />
        <div className="horizon-veil__step" />
      </div>

      <div className="section-frame horizon-pad">
        <div className="horizon-top" aria-hidden="true">
          <span ref={tagRef}>{isNyeNow ? "Happy New Year 2027 · Mumbai" : "Dusk · Arabian Sea"}</span>
          <span>18.9220° N · 72.8347° E</span>
        </div>

        <div className="horizon-spacer" aria-hidden="true" />

        <div className="horizon-dock">
          <div className="horizon-glass" ref={glassRef}>
            <div className="horizon-links" role="list" aria-label={translate(lang, "contact.reachTitle")}>
              {links.map((link) => {
                const key = link.label.toLowerCase();
                return (
                  <a
                    className="horizon-link"
                    data-brand={key}
                    href={link.href}
                    target="_blank"
                    rel="noreferrer"
                    key={link.label}
                    role="listitem"
                    data-pf-sound="reveal"
                    data-pf-effect="whisper"
                  >
                    <SocialIcon name={link.label} size={14} />
                    <span>{link.label}</span>
                    <span className="sr-only">
                      : {link.note} {translate(lang, "card.openTab")}
                    </span>
                  </a>
                );
              })}
            </div>

            <div
              className="horizon-flaps"
              role="timer"
              aria-live="off"
              aria-label={`Mumbai IST ${digits.h.join("")}:${digits.m.join("")}:${digits.s.join("")}`}
              title={translate(lang, "footer.clockTitle")}
            >
              {digits.y.map((d, idx) => (
                <span
                  key={`y-${idx}`}
                  className={`horizon-tile${idx === 3 ? ` ${yearAccentClass}` : ""}`}
                >
                  {d}
                </span>
              ))}
              <span className="horizon-div" aria-hidden="true" />
              <span className="horizon-tile">{digits.h[0]}</span>
              <span className="horizon-tile">{digits.h[1]}</span>
              <span className="horizon-sep" aria-hidden="true">:</span>
              <span className="horizon-tile">{digits.m[0]}</span>
              <span className="horizon-tile">{digits.m[1]}</span>
              <span className="horizon-sep" aria-hidden="true">:</span>
              <span className="horizon-tile">{digits.s[0]}</span>
              <span className="horizon-tile">{digits.s[1]}</span>
            </div>
          </div>

          <div className="horizon-meta">
            <p className="horizon-meta__row">
              <span className="footer-keys">{translate(lang, "footer.keys")}</span>
              <span>prathamesh.site</span>
            </p>
            <p className="horizon-meta__row horizon-meta__row--nav">
              <span>
                © {digits.y.join("")} Prathamesh ·{" "}
                <a href="#top" data-pf-sound="signal" data-pf-variant="soft">{translate(lang, "footer.top")} ↑</a> ·{" "}
                <a href="/system" data-pf-sound="reveal" data-pf-variant="base">{translate(lang, "footer.system")}</a> ·{" "}
                <a href="/sound" data-pf-sound="reveal" data-pf-variant="base">{translate(lang, "footer.soundLab")}</a> ·{" "}
                <a href="/experiments" data-pf-sound="reveal" data-pf-variant="base">Experiments</a> ·{" "}
                <button
                  type="button"
                  className="footer-play"
                  data-pf-sound="press"
                  onClick={onPlayGame}
                >
                  {translate(lang, "footer.play")}
                </button>
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
