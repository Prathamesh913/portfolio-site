import { useEffect, useRef, useState } from "react";
import { translate, useLang } from "../lib/i18n";
import { effectiveReducedMotion } from "../lib/preferences";

type InitialLoaderProps = { onDone: () => void };

export function InitialLoader({ onDone }: InitialLoaderProps) {
  const lang = useLang();
  const reduce = useRef(effectiveReducedMotion());
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  const [leaving, setLeaving] = useState(false);
  const barFillRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.body.style.overflow = "hidden";

    const duration = reduce.current ? 700 : 1800;
    const start = performance.now();
    let raf = 0;
    let doneTimer = 0;

    const tick = (now: number) => {
      const p = reduce.current ? 1 : Math.min(1, (now - start) / duration);
      const fill = barFillRef.current;
      if (fill) fill.style.transform = `scaleX(${p})`;
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setLeaving(true);
        doneTimer = window.setTimeout(() => onDoneRef.current(), reduce.current ? 120 : 340);
      }
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(doneTimer);
      document.body.style.overflow = "";
    };
  }, []);

  return (
    <div
      className={`initial-loader${leaving ? " is-leaving" : ""}`}
      role="status"
      aria-live="polite"
      aria-label={translate(lang, "loader.aria")}
    >
      <div className="initial-loader__frame">
        <div className="initial-loader__bar" aria-hidden="true">
          <div className="initial-loader__bar-fill" ref={barFillRef} />
        </div>
        <span className="sr-only">{translate(lang, "loader.aria")}</span>
      </div>
    </div>
  );
}
