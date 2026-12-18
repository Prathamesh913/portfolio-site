import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import confluenceSource from "./Confluence.tsx?raw";
import { CONFLUENCE_VARIANTS, Confluence, type ConfluenceVariant } from "./index";
import { highlight } from "./highlight";
import "./play.css";

const ORDER = CONFLUENCE_VARIANTS.map((item) => item.id);
const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2] as const;

function labelFor(variant: ConfluenceVariant) {
  return CONFLUENCE_VARIANTS.find((item) => item.id === variant)?.label ?? variant;
}

function wrapDelta(delta: number) {
  if (delta > 180) return delta - 360;
  if (delta < -180) return delta + 360;
  return delta;
}

function pointerDegrees(event: PointerEvent, el: HTMLElement) {
  const rect = el.getBoundingClientRect();
  const x = event.clientX - (rect.left + rect.width / 2);
  const y = event.clientY - (rect.top + rect.height / 2);
  return (Math.atan2(y, x) * 180) / Math.PI;
}

export function ConfluencePlay() {
  const [variant, setVariant] = useState<ConfluenceVariant>("weave");
  const [speed, setSpeed] = useState(1);
  const [spin, setSpin] = useState(3);
  const [playing, setPlaying] = useState(true);
  const [showCode, setShowCode] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [copied, setCopied] = useState(false);
  const rotorRef = useRef<HTMLDivElement>(null);
  const spinRef = useRef(3);
  const velRef = useRef(0);
  const lastRef = useRef({ angle: 0, time: 0 });
  const frameRef = useRef(0);

  const publish = (next: number) => {
    const clamped = Math.min(SPEEDS.length - 1, Math.max(0, next));
    spinRef.current = clamped;
    setSpin(clamped);
    setSpeed(SPEEDS[Math.round(clamped)]!);
  };

  useEffect(() => {
    return () => cancelAnimationFrame(frameRef.current);
  }, []);

  const coast = () => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      publish(Math.round(spinRef.current));
      return;
    }
    const step = () => {
      velRef.current *= 0.86;
      let next = spinRef.current + velRef.current;
      if (next <= 0 || next >= SPEEDS.length - 1) {
        next = Math.min(SPEEDS.length - 1, Math.max(0, next));
        velRef.current = 0;
      }
      if (Math.abs(velRef.current) < 0.01) {
        publish(Math.round(next));
        return;
      }
      publish(next);
      frameRef.current = requestAnimationFrame(step);
    };
    frameRef.current = requestAnimationFrame(step);
  };

  const onWheelDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rotor = rotorRef.current;
    if (!rotor) return;
    cancelAnimationFrame(frameRef.current);
    velRef.current = 0;
    rotor.setPointerCapture(event.pointerId);
    lastRef.current = { angle: pointerDegrees(event.nativeEvent, rotor), time: performance.now() };
    setDragging(true);
  };

  const onWheelMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rotor = rotorRef.current;
    if (!rotor || !rotor.hasPointerCapture(event.pointerId)) return;
    const angle = pointerDegrees(event.nativeEvent, rotor);
    const now = performance.now();
    const dt = Math.max(8, now - lastRef.current.time);
    const delta = wrapDelta(angle - lastRef.current.angle);
    const dSpin = delta / 45;
    velRef.current = (dSpin / dt) * 16;
    lastRef.current = { angle, time: now };
    publish(spinRef.current + dSpin);
  };

  const onWheelUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rotor = rotorRef.current;
    if (!rotor?.hasPointerCapture(event.pointerId)) return;
    rotor.releasePointerCapture(event.pointerId);
    setDragging(false);
    if (performance.now() - lastRef.current.time > 80) velRef.current = 0;
    coast();
  };

  return (
    <div className="confluence-frame">
        {showCode ? (
          <div className="confluence-files">
            <div className="confluence-files__code">
              <div className="confluence-files__head">
                <button
                  type="button"
                  className="confluence-files__copy"
                  onClick={() => setShowCode(false)}
                >
                  ← Preview
                </button>
                <div className="confluence-files__actions">
                  <span className="confluence-files__name">Confluence.tsx</span>
                  <button
                    type="button"
                    className="confluence-files__copy"
                    onClick={() => {
                      void navigator.clipboard.writeText(confluenceSource).then(() => {
                        setCopied(true);
                        window.setTimeout(() => setCopied(false), 1200);
                      });
                    }}
                  >
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>
              <pre>
                <code dangerouslySetInnerHTML={{ __html: highlight(confluenceSource) }} />
              </pre>
            </div>
          </div>
        ) : (
          <div className="confluence-wheel">
            <Confluence
              key={variant}
              variant={variant}
              speed={speed}
              active={playing}
              interactive={false}
              showPlate={false}
            />
            <div className="confluence-wheel__deck">
              <button
                type="button"
                className="confluence-wheel__screw"
                aria-pressed={!playing}
                onClick={() => setPlaying((value) => !value)}
              >
                {playing ? "Pause" : "Play"}
              </button>
              <div className="confluence-wheel__housing">
                <span className="confluence-wheel__pointer" aria-hidden="true" />
                <div
                  ref={rotorRef}
                  className="confluence-wheel__rotor"
                  data-dragging={dragging ? "" : undefined}
                  style={{ transform: `rotate(${spin * 45}deg)` }}
                  role="slider"
                  aria-label="Speed"
                  aria-valuemin={0.25}
                  aria-valuemax={2}
                  aria-valuenow={speed}
                  aria-valuetext={`${speed} times`}
                  tabIndex={0}
                  onPointerDown={onWheelDown}
                  onPointerMove={onWheelMove}
                  onPointerUp={onWheelUp}
                  onPointerCancel={onWheelUp}
                  onKeyDown={(event) => {
                    const index = Math.round(spinRef.current);
                    if (event.key === "ArrowUp" || event.key === "ArrowRight") {
                      event.preventDefault();
                      cancelAnimationFrame(frameRef.current);
                      publish(index + 1);
                    }
                    if (event.key === "ArrowDown" || event.key === "ArrowLeft") {
                      event.preventDefault();
                      cancelAnimationFrame(frameRef.current);
                      publish(index - 1);
                    }
                  }}
                >
                  {SPEEDS.map((mark, i) => (
                    <span
                      key={mark}
                      className="confluence-wheel__mark"
                      data-current={mark === speed ? "" : undefined}
                      style={{
                        transform: `translate(-50%, -50%) rotate(${-i * 45}deg) translateY(-78px) rotate(${i * 45 - spin * 45}deg)`,
                      }}
                    >
                      {mark.toFixed(2)}
                    </span>
                  ))}
                </div>
                <button
                  type="button"
                  className="confluence-wheel__hub"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={() =>
                    setVariant((current) => {
                      const index = ORDER.indexOf(current);
                      return ORDER[(index + 1) % ORDER.length]!;
                    })
                  }
                >
                  <span>{labelFor(variant)}</span>
                  <span className="confluence-wheel__hint">Click to change</span>
                </button>
              </div>
              <button
                type="button"
                className="confluence-wheel__screw"
                onClick={() => setShowCode(true)}
              >
                Code
              </button>
            </div>
          </div>
        )}
    </div>
  );
}
