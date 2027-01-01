import { useEffect, useRef, useState } from "react";
import {
  contrastPairs,
  craftNotes,
  keyboardMap,
  motionConventions,
  openProblems,
  spacingScale,
  tokenGroups,
  typeRamp,
} from "../data/system";
import { contrastRatio, gradeContrast } from "../lib/color";
import { SkillIcon } from "./SkillIcons";
import { translate, useLang, type Lang } from "../lib/i18n";
import { effectiveReducedMotion } from "../lib/preferences";
import { localizedSystem } from "../data/localized/misc";
import { SiteHeader } from "./SiteHeader";
import "../styles/system.css";

const ALL_TOKENS = [
  "--bg",
  "--panel",
  "--element",
  "--border",
  "--ink",
  "--ink-soft",
  "--muted",
  "--info",
  "--primary",
  "--primary-deep",
  "--accent-primary-muted",
  "--accent-secondary-muted",
  "--radius",
  "--font",
  "--content-max",
  "--gutter",
];

const TOC = [
  { id: "sys-color", label: "Color" },
  { id: "sys-type", label: "Type" },
  { id: "sys-space", label: "Space" },
  { id: "sys-motion", label: "Motion" },
  { id: "sys-sound", label: "Sound" },
  { id: "sys-components", label: "Components" },
  { id: "sys-accessibility", label: "Accessibility" },
  { id: "sys-notes", label: "Notes" },
];

function useLiveTokens(): Record<string, string> {
  const [tokens, setTokens] = useState<Record<string, string>>({});

  useEffect(() => {
    const read = () => {
      const styles = getComputedStyle(document.documentElement);
      const next: Record<string, string> = {};
      for (const name of ALL_TOKENS) next[name] = styles.getPropertyValue(name).trim();
      setTokens(next);
    };
    // Observe `data-contrast` so live token readouts stay in sync with high-contrast mode.
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(read);
    };
    read();
    const observer = new MutationObserver(schedule);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-contrast"],
    });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return tokens;
}

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => effectiveReducedMotion());
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduced(effectiveReducedMotion());
    mq.addEventListener("change", onChange);
    window.addEventListener("motion-pref-changed", onChange);
    return () => {
      mq.removeEventListener("change", onChange);
      window.removeEventListener("motion-pref-changed", onChange);
    };
  }, []);
  return reduced;
}

function gradeClass(grade: string): string {
  if (grade === "AAA") return "is-aaa";
  if (grade === "AA") return "is-aa";
  if (grade === "AA large") return "is-large";
  return "is-fail";
}

function TypeSpecimen({ step, usageLabel }: { step: (typeof typeRamp)[number]; usageLabel?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [measured, setMeasured] = useState<string | null>(null);

  useEffect(() => {
    const measure = () => {
      const el = ref.current;
      if (el) setMeasured(getComputedStyle(el).fontSize);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  return (
    <div className="sys-type-row">
      <div className="sys-type-meta">
        <span className="sys-type-label">{step.label}</span>
        <span className="sys-type-spec">
          {step.size}
          {measured ? ` · ${measured}` : ""}
        </span>
        <span className="sys-type-usage">{usageLabel ?? step.usage}</span>
      </div>
      <span
        ref={ref}
        className="sys-type-sample"
        style={{
          fontSize: step.size,
          fontWeight: step.weight,
          lineHeight: step.lineHeight,
          letterSpacing: step.tracking,
          textTransform: step.transform,
        }}
      >
        {step.sample}
      </span>
    </div>
  );
}

const TOC_KEYS: Record<string, string> = {
  "sys-color": "sys.color",
  "sys-type": "sys.type",
  "sys-space": "sys.space",
  "sys-motion": "sys.motion",
  "sys-components": "sys.components",
  "sys-accessibility": "sys.accessibility",
  "sys-notes": "sys.notes",
};

const GROUP_KEYS = ["sys.gSurfaces", "sys.gText", "sys.gBrand", "sys.gShape"] as const;

/** Resolve var(--x) aliases one level at a time so copying a token yields
 *  its concrete value (hex/rem/font stack), not the variable reference. */
function resolveTokenValue(value: string, tokens: Record<string, string>): string {
  let v = value.trim();
  for (let i = 0; i < 5; i++) {
    const m = v.match(/var\(\s*(--[\w-]+)\s*\)/);
    if (!m) break;
    const inner = tokens[m[1]];
    if (!inner) break;
    v = v.replace(m[0], inner);
  }
  return v;
}

export function SystemPage() {
  const lang = useLang();
  const desc = localizedSystem[lang];
  const headingRef = useRef<HTMLHeadingElement>(null);
  const tocRef = useRef<HTMLElement>(null);
  const [activeSection, setActiveSection] = useState(TOC[0].id);
  const tokens = useLiveTokens();
  const reducedMotion = useReducedMotion();
  const [copied, setCopied] = useState<string | null>(null);
  const [motionAcross, setMotionAcross] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    document.title = `${translate(lang, "sys.title")} — Prathamesh`;
  }, [lang]);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      window.setTimeout(() => setCopied((current) => (current === text ? null : current)), 1400);
    } catch {
      // Clipboard can be unavailable; the value is visible anyway.
    }
  };

  // Scrollspy for the sticky TOC: IntersectionObserver band below the
  // sticky bar (same pattern as the home nav spy in App.tsx), plus an
  // rAF-throttled bottom check — the last section may never cross the band
  // at max scroll on tall viewports.
  useEffect(() => {
    const elements = TOC
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => el !== null);
    if (elements.length === 0) return;
    const spy = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActiveSection(entry.target.id);
        }
      },
      { rootMargin: "-140px 0px -60% 0px", threshold: 0 }
    );
    elements.forEach((el) => spy.observe(el));

    let raf = 0;
    let scheduled = false;
    const checkBottom = () => {
      scheduled = false;
      const doc = document.documentElement;
      if (window.scrollY + window.innerHeight >= doc.scrollHeight - 2) {
        setActiveSection(TOC[TOC.length - 1].id);
      }
    };
    const onScroll = () => {
      if (scheduled) return;
      scheduled = true;
      raf = requestAnimationFrame(checkBottom);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      spy.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  // Keep the active tab visible in the horizontally scrolling TOC (mobile).
  useEffect(() => {
    const nav = tocRef.current;
    const link = nav?.querySelector<HTMLElement>(`a[href="#${activeSection}"]`);
    if (!nav || !link) return;
    const left = link.offsetLeft;
    if (left < nav.scrollLeft || left + link.clientWidth > nav.scrollLeft + nav.clientWidth) {
      nav.scrollTo({
        left: left - (nav.clientWidth - link.clientWidth) / 2,
        behavior: effectiveReducedMotion() ? "auto" : "smooth",
      });
    }
  }, [activeSection]);

  const jump = (id: string) => {
    setActiveSection(id);
    document.getElementById(id)?.scrollIntoView({ behavior: effectiveReducedMotion() ? "auto" : "smooth", block: "start" });
  };

  return (
    <div className="site-shell sys-page">

      <SiteHeader
        wordmarkHref="/"
        wordmarkLabel={translate(lang, "aria.portfolioBack")}
        wordmarkText={<>← prathamesh</>}
        navLabel={translate(lang, "nav.secondary")}
      />

      <main id="sys-main" className="sys section-frame">
        <header className="sys-head">
          <p className="sys-kicker">{translate(lang, "sys.kicker")}</p>
          <h1 ref={headingRef} tabIndex={-1}>{translate(lang, "sys.title")}</h1>
          <p className="sys-intro">{translate(lang, "sys.intro")}</p>
          <div className="sys-head__meta">
            <span className="sys-theme-pill">{translate(lang, "sys.themeDark")}</span>
            <span className="sys-head__count">{translate(lang, "sys.tokenCount", { n: ALL_TOKENS.length })}</span>
          </div>
        </header>

        <nav className="sys-toc" aria-label={translate(lang, "sys.tocAria")} ref={tocRef}>
          {TOC.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              className={item.id === activeSection ? "is-active" : undefined}
              aria-current={item.id === activeSection ? "true" : undefined}
              onClick={(event) => {
                event.preventDefault();
                jump(item.id);
              }}
            >
              {translate(lang, TOC_KEYS[item.id] as never)}
            </a>
          ))}
        </nav>

        <section className="sys-section" id="sys-color" aria-labelledby="sys-color-heading">
          <div className="sys-section__head">
            <h2 id="sys-color-heading">{translate(lang, "sys.color")}</h2>
            <p>{translate(lang, "sys.clickCopy")}</p>
          </div>

          {tokenGroups.map((group, gi) => (
            <div className="sys-token-group" key={group.title}>
              <div className="sys-token-group__head">
                <h3>{translate(lang, GROUP_KEYS[gi])}</h3>
                <p>{desc?.groupNotes[gi] ?? group.note}</p>
              </div>
              <ul className="sys-swatches">
                {group.tokens.map((token, ti) => {
                  const value = tokens[token.name] ?? "";
                  const copyValue = resolveTokenValue(value, tokens) || `var(${token.name})`;
                  return (
                    <li key={token.name}>
                      <button
                        type="button"
                        className="sys-swatch"
                        onClick={() => copy(copyValue)}
                        title={translate(lang, "sys.copyVar", { value: copyValue })}
                      >
                        <span
                          className={`sys-swatch__chip is-${token.kind}`}
                          style={
                            token.kind === "text"
                              ? { color: `var(${token.name})` }
                              : { background: `var(${token.name})` }
                          }
                        >
                          {token.kind === "text" ? "Aa" : ""}
                        </span>
                        <span className="sys-swatch__body">
                          <code>{token.name}</code>
                          <span>{desc?.tokenRoles[tokenGroups.slice(0, gi).reduce((n, g) => n + g.tokens.length, 0) + ti] ?? token.role}</span>
                          <small>{value || "—"}</small>
                        </span>
                        <span className="sys-swatch__copy" aria-hidden="true">
                          {copied === copyValue ? "✓" : "⧉"}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}

          <div className="sys-contrast">
            <div className="sys-contrast__head">
              <h3>{translate(lang, "sys.contrastTitle")}</h3>
              <p>{translate(lang, "sys.contrastNote")}</p>
            </div>
            <table className="sys-contrast-table">
              <thead>
                <tr>
                  <th scope="col">{translate(lang, "sys.colPair")}</th>
                  <th scope="col">{translate(lang, "sys.colSample")}</th>
                  <th scope="col">{translate(lang, "sys.colRatio")}</th>
                  <th scope="col">{translate(lang, "sys.colGrade")}</th>
                </tr>
              </thead>
              <tbody>
                {contrastPairs.map((pair, pi) => {
                  const ratio = contrastRatio(tokens[pair.fg] ?? "", tokens[pair.bg] ?? "");
                  const grade = ratio ? gradeContrast(ratio, pair.large) : "—";
                  return (
                    <tr key={`${pair.fg}-${pair.bg}`}>
                      <th scope="row">
                        <span>{pair.label}</span>
                        <small>
                          <code>{pair.fg}</code> on <code>{pair.bg}</code> · {desc?.pairNotes[pi] ?? pair.note}
                        </small>
                      </th>
                      <td>
                        <span
                          className="sys-contrast-sample"
                          style={{
                            color: `var(${pair.fg})`,
                            background: `var(${pair.bg})`,
                          }}
                        >
                          Aa
                        </span>
                      </td>
                      <td className="sys-contrast-ratio">
                        {ratio ? `${ratio.toFixed(2)}:1` : "—"}
                      </td>
                      <td>
                        <span className={`sys-grade ${gradeClass(String(grade))}`}>{grade}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="sys-section" id="sys-type" aria-labelledby="sys-type-heading">
          <div className="sys-section__head">
            <h2 id="sys-type-heading">{translate(lang, "sys.type")}</h2>
            <p>{translate(lang, "sys.typeIntro")}</p>
          </div>
          <div className="sys-font-note">
            <span className="sys-font-note__face" style={{ fontFamily: "var(--font)" }}>
              Aa
            </span>
            <div>
              <code>{tokens["--font"] || "—"}</code>
              <p>{translate(lang, "sys.fontNote")}</p>
            </div>
          </div>
          <div className="sys-type-ramp">
            {typeRamp.map((step, si) => (
              <TypeSpecimen step={step} key={step.label} usageLabel={desc?.typeUsages[si]} />
            ))}
          </div>
        </section>

        <section className="sys-section" id="sys-space" aria-labelledby="sys-space-heading">
          <div className="sys-section__head">
            <h2 id="sys-space-heading">{translate(lang, "sys.space")}</h2>
            <p>{translate(lang, "sys.spaceIntro")}</p>
          </div>

          <div className="sys-space-live">
            <div>
              <code>--gutter</code>
              <strong>{tokens["--gutter"] || "—"}</strong>
              <span>{translate(lang, "sys.pagePadding")}</span>
            </div>
            <div>
              <code>--content-max</code>
              <strong>{tokens["--content-max"] || "—"}</strong>
              <span>{translate(lang, "sys.textMeasure")}</span>
            </div>
            <div>
              <code>--radius</code>
              <strong>{tokens["--radius"] || "—"}</strong>
              <span>{translate(lang, "sys.everyCorner")}</span>
            </div>
          </div>

          <ul className="sys-space-scale" aria-label={translate(lang, "sys.spacingAria")}>
            {spacingScale.map((space) => (
              <li key={space.step}>
                <span className="sys-space-bar" style={{ width: `${space.px}px` }} />
                <code>{space.px}px</code>
                <small>space-{space.step}</small>
              </li>
            ))}
          </ul>

          <div className="sys-radius-row" aria-label={translate(lang, "sys.radiusAria")}>
            {[
              { label: "0", value: "0" },
              { label: "token", value: "var(--radius)" },
              { label: "pill", value: "999px" },
            ].map((item) => (
              <div key={item.label}>
                <span className="sys-radius-sample" style={{ borderRadius: item.value }} />
                <code>{item.label === "token" ? "--radius" : item.label}</code>
              </div>
            ))}
          </div>
        </section>

        <section className="sys-section" id="sys-motion" aria-labelledby="sys-motion-heading">
          <div className="sys-section__head">
            <h2 id="sys-motion-heading">{translate(lang, "sys.motion")}</h2>
            <p>{translate(lang, "sys.motionIntro")}</p>
          </div>

          <div className="sys-motion-grid">
            <div className="sys-motion-curve">
              <svg viewBox="0 0 100 100" role="img" aria-label={translate(lang, "sys.curveLabel")}>
                <path className="sys-curve-grid" d="M0 25 H100 M0 50 H100 M0 75 H100 M25 0 V100 M50 0 V100 M75 0 V100" />
                <path className="sys-curve" d="M0 100 C23 0 32 0 100 0" />
              </svg>
              <code>cubic-bezier(0.23, 1, 0.32, 1)</code>
            </div>
            <ul className="sys-motion-list">
              {motionConventions.map((motion, mi) => (
                <li key={motion.token}>
                  <div>
                    <strong>{motion.name}</strong>
                    <small>{desc?.motionUses[mi] ?? motion.use}</small>
                  </div>
                  <code>{motion.token}</code>
                  <span>{motion.value}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="sys-motion-demo">
            <button
              type="button"
              className="sys-theme-btn"
              onClick={() => setMotionAcross((value) => !value)}
            >
              {motionAcross ? translate(lang, "sys.resetMotion") : translate(lang, "sys.playMotion")} <span aria-hidden="true">▶</span>
            </button>
            <div className="sys-motion-track">
              <span className={`sys-motion-dot${motionAcross ? " is-far" : ""}`} />
            </div>
            <p>
              {reducedMotion
                ? translate(lang, "sys.motionReducedOn")
                : translate(lang, "sys.motionReducedOff")}
            </p>
          </div>
        </section>

        <section className="sys-section" id="sys-sound" aria-labelledby="sys-sound-heading">
          <div className="sys-section__head">
            <h2 id="sys-sound-heading">Sound</h2>
            <p>
              All 19 one-shot variations across 7 core cues are synthesized in Blood and compiled to a single zero-import WASM module.
            </p>
          </div>

          <div className="sys-space-live">
            <div>
              <code>public/wasm/folio_dsp.wasm</code>
              <strong>15 KB</strong>
              <span>0 runtime imports</span>
            </div>
            <div>
              <code>PF_SOUND_CATALOG</code>
              <strong>7 · 19</strong>
              <span>core cues · variations</span>
            </div>
            <div>
              <code>createWoodRoomImpulse</code>
              <strong>145 ms</strong>
              <span>procedural room at 9% wet</span>
            </div>
          </div>

          <div className="sys-notes-grid">
            <div>
              <h3>Synthesis & routing</h3>
              <ul className="sys-list">
                <li>
                  Damped modal resonators (wood knocks, felt mallets, and paper transients) rendered into cached Web Audio buffers via <code>render_sound</code>.
                </li>
                <li>
                  Signature <code>folio</code> knock pairs three modes (<code>1× / 1.50× / 2.52×</code>), a 5.8 ms mallet, 14% downward settle, and a 66 ms rebound through a gentle 1-pole warmth filter.
                </li>
                <li>
                  Every bound control adds subtle stereo micro-panning (<code>±0.24</code>) and switches shift pitch up when turned on (<code>+1.5 st</code>) and down when turned off (<code>-1.3 st</code>).
                </li>
                <li>
                  Sustained <code>hold</code> runs as a continuous Web Audio fifth hum while requests are in flight.
                </li>
              </ul>
            </div>
            <div>
              <h3>Source & rebuild</h3>
              <ul className="sys-list">
                <li>
                  DSP source lives in <code>blood/folio-dsp/lib.blood</code> with native bounds and tail-decay tests covering every variation.
                </li>
                <li>
                  Rebuild and test with <code>npm run build:blood</code>.
                </li>
                <li>
                  Audition every voice, environment (<code>atelier</code> / <code>bench</code>), and live room mix in <a href="/sound">Sound lab →</a>.
                </li>
              </ul>
            </div>
          </div>
        </section>

        <section className="sys-section" id="sys-components" aria-labelledby="sys-components-heading">
          <div className="sys-section__head">
            <h2 id="sys-components-heading">{translate(lang, "sys.components")}</h2>
            <p>{translate(lang, "sys.compIntro")}</p>
          </div>

          <div className="sys-component-grid">
            <div className="sys-component">
              <h3>{translate(lang, "sys.compActions")}</h3>
              <div className="sys-component__row">
                <button type="button" className="hire-action">{translate(lang, "sys.compSecondary")}</button>
                <button type="button" className="hire-action hire-action--ghost">{translate(lang, "sys.compGhost")}</button>
              </div>
              <code>.hire-action · .hire-action--ghost</code>
            </div>

            <div className="sys-component">
              <h3>{translate(lang, "sys.compChips")}</h3>
              <div className="sys-component__row">
                <span className="skill-chip">
                  <span className="skill-chip__icon" aria-hidden="true"><SkillIcon name="Figma" size={16} /></span>
                  Figma
                </span>
                <span className="skill-chip">
                  <span className="skill-chip__icon" aria-hidden="true"><SkillIcon name="Zed" size={16} /></span>
                  Zed
                </span>
              </div>
              <code>.skill-chip · .skill-chip__icon</code>
            </div>

            <div className="sys-component">
              <h3>{translate(lang, "sys.compInput")}</h3>
              <div className="hire">
                <div className="hire__row">
                  <span className="hire__label">{desc?.inputLabel ?? "Name"}</span>
                  <input className="hire__input" placeholder={desc?.inputPlaceholder ?? "Your name"} aria-label={translate(lang, "sys.inputAria")} />
                </div>
              </div>
              <code>.hire__row · .hire__input</code>
            </div>

            <div className="sys-component">
              <h3>{translate(lang, "sys.compPanel")}</h3>
              <div className="toolkit-panel">
                <div className="toolkit-grid">
                  {["Figma", "Zed"].map((tool) => (
                    <div className="toolkit-cell" key={tool}>
                      <span className="toolkit-cell__icon" aria-hidden="true">
                        <SkillIcon name={tool} size={18} />
                      </span>
                      <div className="toolkit-cell__copy">
                        <strong className="toolkit-cell__name">{tool}</strong>
                        <span className="toolkit-cell__role">{translate(lang, "sys.compPanelRole")}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <code>.toolkit-panel · .toolkit-cell</code>
            </div>
          </div>

          <div className="sys-focus-demo">
            <div>
              <h3>{translate(lang, "sys.focusTitle")}</h3>
              <p>{translate(lang, "sys.focusBody")}</p>
            </div>
            <button type="button" className="sys-focus-target">{translate(lang, "sys.focusTarget")}</button>
          </div>
        </section>

        <section className="sys-section" id="sys-accessibility" aria-labelledby="sys-accessibility-heading">
          <div className="sys-section__head">
            <h2 id="sys-accessibility-heading">{translate(lang, "sys.accessibility")}</h2>
            <p>{translate(lang, "sys.a11yIntro")}</p>
          </div>

          <div className="sys-a11y-grid">
            <div>
              <h3>{translate(lang, "sys.touchTitle")}</h3>
              <p>{translate(lang, "sys.touchBody")}</p>
              <div className="sys-targets">
                <div>
                  <span className="sys-target is-ok" />
                  <code>{translate(lang, "sys.targetOk")}</code>
                </div>
                <div>
                  <span className="sys-target is-small" />
                  <code>{translate(lang, "sys.targetSmall")}</code>
                </div>
              </div>
            </div>
            <div>
              <h3>{translate(lang, "sys.reducedTitle")}</h3>
              <p>{translate(lang, "sys.reducedBody")}</p>
              <span className={`sys-status ${reducedMotion ? "is-on" : ""}`}>
                {reducedMotion ? translate(lang, "sys.reducedOn") : translate(lang, "sys.reducedOff")}
              </span>
            </div>
            <div>
              <h3>{translate(lang, "sys.semanticsTitle")}</h3>
              <ul className="sys-list">
                <li>{translate(lang, "sys.semantics1")}</li>
                <li>{translate(lang, "sys.semantics2")}</li>
                <li>{translate(lang, "sys.semantics3")}</li>
              </ul>
            </div>
            <div>
              <h3>{translate(lang, "sys.keyboardTitle")}</h3>
              <ul className="sys-keys">
                {keyboardMap.map((item, ki) => (
                  <li key={item.action}>
                    <span className="sys-keys__keys">
                      {item.keys.map((key) => <kbd key={key}>{key}</kbd>)}
                    </span>
                    {desc?.keyboardActions[ki] ?? item.action}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="sys-section" id="sys-notes" aria-labelledby="sys-notes-heading">
          <div className="sys-section__head">
            <h2 id="sys-notes-heading">{translate(lang, "sys.notes")}</h2>
          </div>

          <div className="sys-notes-grid">
            <div>
              <h3>{translate(lang, "sys.craftTitle")}</h3>
              <ul className="sys-list">
                {(desc?.craft ?? craftNotes).map((note) => <li key={note}>{note}</li>)}
              </ul>
            </div>
            <div>
              <h3>{translate(lang, "sys.openTitle")}</h3>
              <ol className="sys-problems">
                {(desc?.problems ?? openProblems).map((problem) => <li key={problem}>{problem}</li>)}
              </ol>
            </div>
          </div>
        </section>

        <footer className="sys-foot">
          <p>{translate(lang, "sys.footLine")}</p>
          <a href="/">← {translate(lang, "sys.back")}</a>
        </footer>
      </main>
    </div>
  );
}
