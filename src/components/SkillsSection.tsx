import { useState } from "react";
import { skills } from "../data/profile";
import { translate, useLang } from "../lib/i18n";
import { localizedSkills } from "../data/localized/misc";

type DisciplineKey = "Design" | "Build" | "Product" | "Workflow";

const GROUP_TAGLINES: Record<DisciplineKey, string> = {
  Design: "Framing clear layouts, reusable component systems, and responsive interactions.",
  Build: "Compiling production web interfaces, live prototypes, and Linux desktop tools.",
  Product: "Prioritizing what ships now, next, and later across complex enterprise software.",
  Workflow: "Moving ideas from specs and data models through review loops to release.",
};

const COMPACT_SKILLS: Record<DisciplineKey, string[]> = {
  Design: [
    "Interface design",
    "Info architecture",
    "Interaction",
    "State workflows",
    "Data & tables",
    "Design systems",
    "Prototyping",
  ],
  Build: ["Web interfaces", "Desktop tools", "Prototypes", "Linux / Hyprland"],
  Product: ["Complex workflows", "Enterprise UX", "Eng handoff"],
  Workflow: ["Figma", "PRDs", "Data modelling", "Agile delivery"],
};

function DisciplineIllustration({
  discipline,
  engaged = false,
  ariaLabel,
}: {
  discipline: DisciplineKey;
  engaged?: boolean;
  ariaLabel?: string;
}) {
  switch (discipline) {
    case "Design":
      return (
        <svg
          viewBox="0 0 240 100"
          className={`di-svg${engaged ? " is-engaged" : ""}`}
          role="img"
          aria-label={ariaLabel ?? "Centered Figma frame with corner selection handles, nested layout rectangles, and pointer cursor"}
        >
          <text x="42" y="14" className="di-label di-label--primary">
            Frame 01
          </text>
          <rect x="42" y="19" width="156" height="68" rx="1.5" className="di-frame-box" />
          <rect x="52" y="28" width="52" height="50" rx="4" className="di-surface" />
          <rect x="111" y="28" width="77" height="16" rx="4" className="di-accent-soft" />
          <rect x="111" y="49" width="36" height="29" rx="4" className="di-surface" />
          <rect x="152" y="49" width="36" height="29" rx="4" className="di-surface di-design-rect" />
          <circle cx="62" cy="38" r="3.5" className="di-accent" />
          <circle cx="73" cy="38" r="3.5" className="di-info" />
          <line x1="60" y1="50" x2="94" y2="50" className="di-line" />
          <line x1="60" y1="58" x2="88" y2="58" className="di-line" />
          <line x1="60" y1="66" x2="82" y2="66" className="di-line" />
          <rect x="39.5" y="16.5" width="5" height="5" className="di-handle" />
          <rect x="195.5" y="16.5" width="5" height="5" className="di-handle" />
          <rect x="39.5" y="84.5" width="5" height="5" className="di-handle" />
          <rect x="195.5" y="84.5" width="5" height="5" className="di-handle" />
          <g className="di-design-cursor">
            <path
              d="M180 68 L185 85 L189.5 79 L196 83 L198 80 L191.5 76 L196.5 72.5 Z"
              className="di-cursor"
            />
          </g>
        </svg>
      );

    case "Build":
      return (
        <svg
          viewBox="0 0 240 100"
          className={`di-svg${engaged ? " is-engaged" : ""}`}
          role="img"
          aria-label={ariaLabel ?? "Terminal window running npm run build with live progress bar and build output"}
        >
          <rect x="18" y="11" width="204" height="78" rx="5" className="di-frame-fill" />
          <path d="M18 27 H222" className="di-line" />
          <circle cx="29" cy="19" r="2.3" className="di-accent" />
          <circle cx="38" cy="19" r="2.3" className="di-dot" />
          <circle cx="47" cy="19" r="2.3" className="di-dot" />
          <text x="212" y="21.5" textAnchor="end" className="di-term-cwd">
            ~/app
          </text>
          <text x="28" y="42" className="di-term-prompt">
            $
          </text>
          <text x="38" y="42" className="di-term-cmd">
            npm run build
          </text>
          <rect x="118" y="34" width="5" height="9.5" rx="1" className="di-term-caret" />
          <rect x="28" y="51" width="184" height="5" rx="2.5" className="di-term-track" />
          <rect
            x="28"
            y="51"
            width="184"
            height="5"
            rx="2.5"
            className="di-term-progress"
            style={{ transformOrigin: "28px 53.5px" }}
          />
          <g className="di-term-out">
            <text x="28" y="70" className="di-term-ok">
              ✓
            </text>
            <text x="38" y="70" className="di-term-meta">
              tsc -b &amp;&amp; vite build
            </text>
            <rect x="168" y="62" width="44" height="14" rx="3" className="di-accent-soft" />
            <text x="190" y="71.5" textAnchor="middle" className="di-term-badge">
              built
            </text>
          </g>
        </svg>
      );

    case "Product":
      return (
        <svg
          viewBox="0 0 240 100"
          className={`di-svg${engaged ? " is-engaged" : ""}`}
          role="img"
          aria-label={ariaLabel ?? "Product roadmap timeline with Now, Next, and Later tracks and milestone release marker"}
        >
          <rect x="16" y="13" width="208" height="76" rx="5" className="di-frame-fill" />
          <text x="27" y="32" className="di-label">
            Now
          </text>
          <text x="27" y="54" className="di-label di-label--primary">
            Next
          </text>
          <text x="27" y="76" className="di-label">
            Later
          </text>
          <line x1="54" y1="29" x2="212" y2="29" className="di-tangent" />
          <line x1="54" y1="51" x2="212" y2="51" className="di-tangent" />
          <line x1="54" y1="73" x2="212" y2="73" className="di-tangent" />
          <line x1="164" y1="14" x2="164" y2="88" className="di-roadmap-marker" />
          <circle cx="164" cy="14" r="2.5" className="di-accent" />
          <rect x="56" y="22" width="76" height="14" rx="4" className="di-surface" />
          <circle cx="65" cy="29" r="2.5" className="di-dot" />
          <line x1="73" y1="29" x2="122" y2="29" className="di-line" />
          <g className="di-roadmap-active">
            <rect x="86" y="44" width="66" height="14" rx="4" className="di-accent-soft" />
            <line x1="95" y1="51" x2="138" y2="51" className="di-line-lit" />
            <polygon points="152,44 159,51 152,58 145,51" className="di-accent" />
          </g>
          <rect x="132" y="66" width="72" height="14" rx="4" className="di-surface" />
          <circle cx="141" cy="73" r="2.5" className="di-info" />
          <line x1="149" y1="73" x2="194" y2="73" className="di-line" />
        </svg>
      );

    case "Workflow":
      return (
        <svg
          viewBox="0 0 240 100"
          className={`di-svg${engaged ? " is-engaged" : ""}`}
          role="img"
          aria-label={ariaLabel ?? "Flowchart workflow diagram from Spec through Decision check to Model and Ship"}
        >
          <defs>
            <marker
              id="skills-wf-arrow"
              viewBox="0 0 8 8"
              refX="6"
              refY="4"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M1 1.5 L6.5 4 L1 6.5 Z" className="di-arrow-head" />
            </marker>
            <marker
              id="skills-wf-arrow-lit"
              viewBox="0 0 8 8"
              refX="6"
              refY="4"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M1 1.5 L6.5 4 L1 6.5 Z" className="di-arrow-head-lit" />
            </marker>
          </defs>
          <path d="M62 50 L84 50" className="di-flow-edge" markerEnd="url(#skills-wf-arrow)" />
          <path
            d="M114 31 L114 21 L160 21"
            className="di-flow-edge di-flow-edge--lit"
            markerEnd="url(#skills-wf-arrow-lit)"
          />
          <path
            d="M114 69 L114 79 L160 79"
            className="di-flow-edge"
            markerEnd="url(#skills-wf-arrow)"
          />
          <path
            d="M194 90 L194 95 L38 95 L38 66"
            className="di-flow-loop"
            markerEnd="url(#skills-wf-arrow)"
          />
          <rect x="14" y="38" width="48" height="24" rx="12" className="di-surface" />
          <text x="38" y="53" textAnchor="middle" className="di-node-text">
            Spec
          </text>
          <polygon points="114,31 142,50 114,69 86,50" className="di-diamond" />
          <text x="114" y="53" textAnchor="middle" className="di-node-text">
            Check
          </text>
          <rect x="164" y="9" width="60" height="24" rx="5" className="di-accent-soft di-wf-ship" />
          <circle cx="176" cy="21" r="2.5" className="di-accent" />
          <text x="198" y="24" textAnchor="middle" className="di-node-text di-node-text--lit">
            Ship
          </text>
          <rect x="164" y="67" width="60" height="24" rx="5" className="di-surface" />
          <circle cx="176" cy="79" r="2.5" className="di-info" />
          <text x="198" y="82" textAnchor="middle" className="di-node-text">
            Model
          </text>
        </svg>
      );
  }
}

export function SkillsSection() {
  const lang = useLang();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  return (
    <div className="skills-rail" role="list" tabIndex={0} aria-label={translate(lang, "skills.railAria")}>
      {skills.map((group, idx) => {
        const discipline = group.label as DisciplineKey;
        const engaged = hoveredIdx === idx;
        const localized = localizedSkills[lang];
        const tags = localized?.compact[discipline] ?? COMPACT_SKILLS[discipline] ?? group.items;
        const midpoint = Math.ceil(tags.length / 2);

        return (
          <article
            key={group.label}
            role="listitem"
            className="skills-card"
            onMouseEnter={() => setHoveredIdx(idx)}
            onMouseLeave={() => setHoveredIdx((cur) => (cur === idx ? null : cur))}
          >
            <div className="skills-card__stage">
              <DisciplineIllustration discipline={discipline} engaged={engaged} ariaLabel={localized?.aria[discipline]} />
            </div>

            <div className="skills-card__head">
              <span className="skills-card__index" aria-hidden="true">
                {String(idx + 1).padStart(2, "0")}
              </span>
              <h3 className="skills-card__title">{group.label}</h3>
            </div>
            <p className="skills-card__tagline">{localized?.taglines[discipline] ?? GROUP_TAGLINES[discipline]}</p>

            <div className="skills-tags">
              <div className="skills-tags-row">
                {tags.slice(0, midpoint).map((tag) => (
                  <span className="skills-tag" key={tag}>
                    {tag}
                  </span>
                ))}
              </div>
              <div className="skills-tags-row">
                {tags.slice(midpoint).map((tag) => (
                  <span className="skills-tag" key={tag}>
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
