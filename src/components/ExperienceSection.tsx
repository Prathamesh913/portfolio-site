import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { effectiveReducedMotion } from "../lib/preferences";
import { createPortal } from "react-dom";
import { play } from "../lib/portfolio-sound";
import { experience, type ExperienceItem } from "../data/profile";
import { translate, useLang } from "../lib/i18n";
import { localizeExperience } from "../data/localized";

type ExperienceRecord = ExperienceItem & {
  index: number;
  code: string;
  shortOrg: string;
  domain: string;
  summaryLine: string;
  deliverableCount: number;
};

type SwitchDirection = "prev" | "next" | null;

const SHORT_ORGS: Record<string, string> = {
  "Jio Platforms Limited": "Jio Platforms",
  Secoraa: "Secoraa",
  "AmbiTech Healthcare": "AmbiTech",
};

const DOMAINS: Record<string, string> = {
  "Jio Platforms Limited": "Enterprise · HR",
  Secoraa: "Fintech · Sales",
  "AmbiTech Healthcare": "Healthcare",
};

const SUMMARIES: Record<string, string> = {
  "Jio Platforms Limited": "Enterprise travel, checklists, construction & feedback workflows at scale.",
  Secoraa: "Sales-enablement mobile apps, client service portals & mutual fund UX.",
  "AmbiTech Healthcare": "Glucometer companion app and healthcare inventory portal.",
};

/** Render `**metric**` spans as emphasized, non-color-only text. */
function renderEmphasis(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong className="exp-metric" key={i}>
        {part.slice(2, -2)}
      </strong>
    ) : (
      part
    )
  );
}

function ExperienceMemoModal({
  records,
  index,
  onClose,
  onSelect,
}: {
  records: ExperienceRecord[];
  index: number;
  onClose: () => void;
  onSelect: (idx: number) => void;
}) {
  const lang = useLang();
  const record = records[index];
  const total = records.length;
  const panelRef = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(false);
  const [switchDir, setSwitchDir] = useState<SwitchDirection>(null);
  const [stageReady, setStageReady] = useState(true);
  const closingRef = useRef(false);
  const closeTimer = useRef<number | null>(null);
  const switchRaf = useRef<number | null>(null);

  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(
    () => () => {
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
      if (switchRaf.current !== null) cancelAnimationFrame(switchRaf.current);
    },
    []
  );

  // Mount-only scroll lock + initial focus so Prev/Next navigation never steals focus.
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.querySelector<HTMLElement>("button")?.focus();
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    const reduced =
      effectiveReducedMotion();
    if (reduced) {
      onClose();
      return;
    }
    setShown(false);
    closeTimer.current = window.setTimeout(onClose, 220);
  }, [onClose]);

  const prevIdx = (index - 1 + total) % total;
  const nextIdx = (index + 1) % total;

  const navigate = useCallback(
    (targetIdx: number, dir: Exclude<SwitchDirection, null>) => {
      if (switchRaf.current !== null) cancelAnimationFrame(switchRaf.current);
      setSwitchDir(dir);
      setStageReady(false);
      onSelect(targetIdx);
      if (panelRef.current) {
        panelRef.current
          .querySelector(".exp-memo-sheet__stage")
          ?.scrollTo({ top: 0 });
      }
      switchRaf.current = requestAnimationFrame(() => {
        switchRaf.current = requestAnimationFrame(() => setStageReady(true));
      });
    },
    [onSelect]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        requestClose();
      } else if (total > 1 && e.key === "ArrowRight") {
        e.preventDefault();
        navigate(nextIdx, "next");
      } else if (total > 1 && e.key === "ArrowLeft") {
        e.preventDefault();
        navigate(prevIdx, "prev");
      } else if (e.key === "Tab" && panelRef.current) {
        const focusable = Array.from(
          panelRef.current.querySelectorAll<HTMLElement>("button, [href], [tabindex]:not([tabindex='-1'])")
        ).filter((el) => !el.hasAttribute("disabled"));
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [total, prevIdx, nextIdx, requestClose, navigate]);

  if (!record) return null;

  // Portalled to document.body so reveal-animated ancestors (`translate`) never
  // trap `position: fixed` inside the section box.
  return createPortal(
    <div
      className={`exp-modal-backdrop${shown ? " is-shown" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={translate(lang, "exp.briefAria", { org: record.org })}
      onClick={requestClose}
    >
      <article
        ref={panelRef}
        className="exp-memo-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="exp-memo-sheet__bar">
          <div className="exp-memo-sheet__meta">
            {total > 1 && (
              <span className="exp-memo-sheet__count">
                {index + 1} / {total}
              </span>
            )}
          </div>
          <button
            type="button"
            className="exp-memo-sheet__close"
            data-pf-sound="dismiss"
            data-pf-effect="whisper"
            onClick={requestClose}
            aria-label={translate(lang, "exp.closeAria")}
          >
            {translate(lang, "exp.close")} ✕
          </button>
        </header>

        <div
          className={`exp-memo-sheet__stage${stageReady ? " is-ready" : ""}`}
          data-dir={switchDir ?? undefined}
        >
          <dl className="exp-memo-sheet__headers">
            <div>
              <dt>{translate(lang, "exp.company")}</dt>
              <dd>{record.org}</dd>
            </div>
            <div>
              <dt>{translate(lang, "exp.role")}</dt>
              <dd>{record.role}</dd>
            </div>
            <div>
              <dt>{translate(lang, "exp.tenure")}</dt>
              <dd>{record.period}</dd>
            </div>
            <div>
              <dt>{translate(lang, "exp.scope")}</dt>
              <dd>
                {record.deliverableCount === 1
                  ? translate(lang, "exp.oneDeliverable", { n: record.deliverableCount })
                  : translate(lang, "exp.manyDeliverables", { n: record.deliverableCount })}
              </dd>
            </div>
          </dl>

          <div className="exp-memo-sheet__body">
            <h4>{translate(lang, "exp.contributions")}</h4>
            <ul className="exp-memo-list">
              {record.highlights.map((h) => (
                <li key={h}>{renderEmphasis(h)}</li>
              ))}
            </ul>

            {record.supporting && (
              <div className="exp-memo-note">
                <span className="exp-memo-note__label">{translate(lang, "exp.addendum")}</span>
                <p>{renderEmphasis(record.supporting)}</p>
              </div>
            )}
          </div>
        </div>

        <footer className="exp-memo-sheet__nav">
          <button
            type="button"
            className="exp-memo-navbtn"
            onClick={() => {
              play("pick", { effect: "whisper" });
              navigate(prevIdx, "prev");
            }}
            aria-label={translate(lang, "exp.prevAria", { org: records[prevIdx].org })}
          >
            ← {records[prevIdx].shortOrg}
          </button>
          <button
            type="button"
            className="exp-memo-navbtn"
            onClick={() => {
              play("pick", { effect: "whisper" });
              navigate(nextIdx, "next");
            }}
            aria-label={translate(lang, "exp.nextAria", { org: records[nextIdx].org })}
          >
            {records[nextIdx].shortOrg} →
          </button>
        </footer>
      </article>
    </div>,
    document.body
  );
}

export function ExperienceSection() {
  const lang = useLang();
  const localizedItems = localizeExperience(lang, experience);
  const records: ExperienceRecord[] = localizedItems.map((item, i) => ({
    ...item,
    index: i,
    code: String(i + 1).padStart(2, "0"),
    shortOrg: SHORT_ORGS[item.org] ?? item.org,
    domain: DOMAINS[item.org] ?? `${item.highlights.length} ${item.highlights.length === 1 ? "item" : "items"}`,
    summaryLine:
      item.summaryLine ??
      SUMMARIES[item.org] ??
      item.highlights[0]?.replace(/\*\*/g, "") ??
      "",
    deliverableCount: item.highlights.length,
  }));
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const activeIdxRef = useRef<number | null>(null);

  const openModal = useCallback((idx: number) => {
    activeIdxRef.current = idx;
    setActiveIdx(idx);
  }, []);

  const selectModal = useCallback((idx: number) => {
    activeIdxRef.current = idx;
    setActiveIdx(idx);
  }, []);

  const handleClose = useCallback(() => {
    const returnIdx = activeIdxRef.current;
    activeIdxRef.current = null;
    setActiveIdx(null);
    if (returnIdx !== null) {
      requestAnimationFrame(() => document.getElementById(`exp-sleeve-${returnIdx}`)?.focus());
    }
  }, []);

  return (
    <>
      <div className="exp-sleeve-grid">
        {records.map((item) => (
          <button
            key={item.org}
            id={`exp-sleeve-${item.index}`}
            type="button"
            className="exp-sleeve"
            data-pf-sound="reveal"
            data-pf-effect="whisper"
            onClick={() => openModal(item.index)}
            aria-haspopup="dialog"
            aria-label={translate(lang, "exp.openAria", { org: item.org, role: item.role, period: item.period, summary: item.summaryLine })}
          >
            {/* Sliding summary card peeking from inside the envelope */}
            <span className="exp-sleeve__insert" aria-hidden="true">
              <span className="exp-sleeve__insert-head">
                <span className="exp-sleeve__insert-tag">Summary</span>
                <span className="exp-sleeve__insert-rule" />
              </span>
              <span className="exp-sleeve__insert-summary">{item.summaryLine}</span>
            </span>

            {/* Envelope pocket & V-flap with crisp SVG seam */}
            <span className="exp-sleeve__pocket">
              <span className="exp-sleeve__flap" aria-hidden="true">
                <svg
                  className="exp-sleeve__flap-svg"
                  viewBox="0 0 100 28"
                  preserveAspectRatio="none"
                >
                  <polygon className="exp-sleeve__flap-fill" points="0,0 100,0 50,28" />
                  <polyline
                    className="exp-sleeve__flap-seam"
                    points="0,0 50,28 100,0"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
                <span className="exp-sleeve__seal" />
              </span>

              <span className="exp-sleeve__label">
                <span className="exp-sleeve__eyebrow">
                  <span>{item.code}</span>
                  <span>{item.domain}</span>
                </span>
                <span className="exp-sleeve__org">{item.shortOrg}</span>
                <span className="exp-sleeve__role">{item.role}</span>
              </span>

              <span className="exp-sleeve__foot">
                <span className="exp-sleeve__period">{item.period}</span>
                <span className="exp-sleeve__cta">Unseal →</span>
              </span>
            </span>
          </button>
        ))}
      </div>

      {activeIdx !== null && (
        <ExperienceMemoModal
          records={records}
          index={activeIdx}
          onClose={handleClose}
          onSelect={selectModal}
        />
      )}
    </>
  );
}
