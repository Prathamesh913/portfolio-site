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
import { applyTheme, type Theme } from "../lib/theme";
import { SkillIcon } from "./SkillIcons";
import { SiteHeader } from "./SiteHeader";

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
    // `theme-changed` is an intent event and fires before a View Transition
    // applies the new variables. The page reads styles, so it observes the
    // attribute that carries them, then reads on the next frame.
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(read);
    };
    read();
    const observer = new MutationObserver(schedule);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    window.addEventListener("theme-changed", schedule);
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", schedule);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("theme-changed", schedule);
      mq.removeEventListener("change", schedule);
    };
  }, []);

  return tokens;
}

function useCurrentTheme(): Theme {
  const [theme, setTheme] = useState<Theme>(() =>
    document.documentElement.dataset.theme === "light" ? "light" : "dark"
  );
  useEffect(() => {
    const onChange = (event: Event) => {
      const next = (event as CustomEvent<Theme>).detail;
      if (next === "light" || next === "dark") setTheme(next);
    };
    window.addEventListener("theme-changed", onChange);
    return () => window.removeEventListener("theme-changed", onChange);
  }, []);
  return theme;
}

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
  );
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

function gradeClass(grade: string): string {
  if (grade === "AAA") return "is-aaa";
  if (grade === "AA") return "is-aa";
  if (grade === "AA large") return "is-large";
  return "is-fail";
}

function TypeSpecimen({ step }: { step: (typeof typeRamp)[number] }) {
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
        <span className="sys-type-usage">{step.usage}</span>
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

export function SystemPage() {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const tokens = useLiveTokens();
  const theme = useCurrentTheme();
  const reducedMotion = useReducedMotion();
  const [copied, setCopied] = useState<string | null>(null);
  const [motionAcross, setMotionAcross] = useState(false);

  useEffect(() => {
    document.title = "The system — Prathamesh";
    window.scrollTo(0, 0);
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      window.setTimeout(() => setCopied((current) => (current === text ? null : current)), 1400);
    } catch {
      // Clipboard can be unavailable; the value is visible anyway.
    }
  };

  const jump = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="site-shell sys-page">
      <a className="skip-link" href="#sys-main">Skip to the system</a>

      <SiteHeader
        wordmarkHref="#/"
        wordmarkLabel="Back to the portfolio"
        wordmarkText={<>← prathamesh</>}
        navLabel="System page navigation"
      />

      <main id="sys-main" className="sys section-frame">
        <header className="sys-head">
          <p className="sys-kicker">Living spec · read at runtime</p>
          <h1 ref={headingRef} tabIndex={-1}>The system behind this site</h1>
          <p className="sys-intro">
            Every value below is read from the live stylesheet when this page loads. Change a token
            in <code>index.css</code> and this sheet changes with it — no separate documentation to
            drift. Contrast ratios are computed here, not copied from a tool.
          </p>
          <div className="sys-head__meta">
            <span className="sys-theme-pill">{theme} theme</span>
            <button
              type="button"
              className="sys-theme-btn"
              onClick={() => applyTheme(theme === "dark" ? "light" : "dark")}
            >
              Switch to {theme === "dark" ? "light" : "dark"} <span aria-hidden="true">◐</span>
            </button>
            <span className="sys-head__count">{ALL_TOKENS.length} live tokens</span>
          </div>
        </header>

        <nav className="sys-toc" aria-label="On this page">
          {TOC.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={(event) => {
                event.preventDefault();
                jump(item.id);
              }}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <section className="sys-section" id="sys-color" aria-labelledby="sys-color-heading">
          <div className="sys-section__head">
            <h2 id="sys-color-heading">Color</h2>
            <p>Click any token to copy its variable name.</p>
          </div>

          {tokenGroups.map((group) => (
            <div className="sys-token-group" key={group.title}>
              <div className="sys-token-group__head">
                <h3>{group.title}</h3>
                <p>{group.note}</p>
              </div>
              <ul className="sys-swatches">
                {group.tokens.map((token) => {
                  const value = tokens[token.name] ?? "";
                  return (
                    <li key={token.name}>
                      <button
                        type="button"
                        className="sys-swatch"
                        onClick={() => copy(`var(${token.name})`)}
                        title={`Copy var(${token.name})`}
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
                          <span>{token.role}</span>
                          <small>{value || "—"}</small>
                        </span>
                        <span className="sys-swatch__copy" aria-hidden="true">
                          {copied === `var(${token.name})` ? "✓" : "⧉"}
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
              <h3>Contrast audit</h3>
              <p>
                WCAG 2.1: 4.5:1 for normal text, 3:1 for large text. Computed from the live tokens
                in the current theme.
              </p>
            </div>
            <table className="sys-contrast-table">
              <thead>
                <tr>
                  <th scope="col">Pair</th>
                  <th scope="col">Sample</th>
                  <th scope="col">Ratio</th>
                  <th scope="col">Grade</th>
                </tr>
              </thead>
              <tbody>
                {contrastPairs.map((pair) => {
                  const ratio = contrastRatio(tokens[pair.fg] ?? "", tokens[pair.bg] ?? "");
                  const grade = ratio ? gradeContrast(ratio, pair.large) : "—";
                  return (
                    <tr key={`${pair.fg}-${pair.bg}`}>
                      <th scope="row">
                        <span>{pair.label}</span>
                        <small>
                          <code>{pair.fg}</code> on <code>{pair.bg}</code> · {pair.note}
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
            <h2 id="sys-type-heading">Type</h2>
            <p>
              One family, seven steps. Measured pixel sizes appear next to each spec at your current
              viewport.
            </p>
          </div>
          <div className="sys-font-note">
            <span className="sys-font-note__face" style={{ fontFamily: "var(--font)" }}>
              Aa
            </span>
            <div>
              <code>{tokens["--font"] || "—"}</code>
              <p>Self-hosted · weights 400 / 500 / 600 / 700 · optical sizes 54–726 kB</p>
            </div>
          </div>
          <div className="sys-type-ramp">
            {typeRamp.map((step) => (
              <TypeSpecimen step={step} key={step.label} />
            ))}
          </div>
        </section>

        <section className="sys-section" id="sys-space" aria-labelledby="sys-space-heading">
          <div className="sys-section__head">
            <h2 id="sys-space-heading">Space &amp; shape</h2>
            <p>A 4px base. Surfaces are separated by hairlines, not shadows.</p>
          </div>

          <div className="sys-space-live">
            <div>
              <code>--gutter</code>
              <strong>{tokens["--gutter"] || "—"}</strong>
              <span>Page side padding</span>
            </div>
            <div>
              <code>--content-max</code>
              <strong>{tokens["--content-max"] || "—"}</strong>
              <span>Text measure</span>
            </div>
            <div>
              <code>--radius</code>
              <strong>{tokens["--radius"] || "—"}</strong>
              <span>Every corner</span>
            </div>
          </div>

          <ul className="sys-space-scale" aria-label="Spacing scale">
            {spacingScale.map((space) => (
              <li key={space.step}>
                <span className="sys-space-bar" style={{ width: `${space.px}px` }} />
                <code>{space.px}px</code>
                <small>space-{space.step}</small>
              </li>
            ))}
          </ul>

          <div className="sys-radius-row" aria-label="Radius samples">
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
            <h2 id="sys-motion-heading">Motion</h2>
            <p>
              Fast out, soft landing. Motion explains where a thing came from; it never delays a
              decision. Everything collapses under <code>prefers-reduced-motion</code>.
            </p>
          </div>

          <div className="sys-motion-grid">
            <div className="sys-motion-curve">
              <svg viewBox="0 0 100 100" role="img" aria-label="Ease curve: fast out, soft landing">
                <path className="sys-curve-grid" d="M0 25 H100 M0 50 H100 M0 75 H100 M25 0 V100 M50 0 V100 M75 0 V100" />
                <path className="sys-curve" d="M0 100 C23 0 32 0 100 0" />
              </svg>
              <code>cubic-bezier(0.23, 1, 0.32, 1)</code>
            </div>
            <ul className="sys-motion-list">
              {motionConventions.map((motion) => (
                <li key={motion.token}>
                  <div>
                    <strong>{motion.name}</strong>
                    <small>{motion.use}</small>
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
              {motionAcross ? "Reset" : "Play"} motion <span aria-hidden="true">▶</span>
            </button>
            <div className="sys-motion-track">
              <span className={`sys-motion-dot${motionAcross ? " is-far" : ""}`} />
            </div>
            <p>
              {reducedMotion
                ? "Reduced motion is on — this site swaps instantly, and demos here still respect it."
                : "Reduced motion is off. The same move with the preference on is immediate."}
            </p>
          </div>
        </section>

        <section className="sys-section" id="sys-components" aria-labelledby="sys-components-heading">
          <div className="sys-section__head">
            <h2 id="sys-components-heading">Components</h2>
            <p>Real classes from the site, rendered here so the spec can't drift from production.</p>
          </div>

          <div className="sys-component-grid">
            <div className="sys-component">
              <h3>Actions</h3>
              <div className="sys-component__row">
                <button type="button" className="hire-action hire-action--primary">Résumé (PDF) ↗</button>
                <button type="button" className="hire-action">Secondary</button>
                <button type="button" className="hire-action hire-action--ghost">Ghost</button>
              </div>
              <code>.hire-action · .hire-action--primary</code>
            </div>

            <div className="sys-component">
              <h3>Chips</h3>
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
              <h3>Input</h3>
              <div className="hire">
                <div className="hire__row">
                  <span className="hire__label">Name</span>
                  <input className="hire__input" placeholder="Your name" aria-label="Name sample" />
                </div>
              </div>
              <code>.hire__row · .hire__input</code>
            </div>

            <div className="sys-component">
              <h3>Panel</h3>
              <div className="toolkit-panel">
                <div className="toolkit-grid">
                  {["Figma", "Zed"].map((tool) => (
                    <div className="toolkit-cell" key={tool}>
                      <span className="toolkit-cell__icon" aria-hidden="true">
                        <SkillIcon name={tool} size={18} />
                      </span>
                      <div className="toolkit-cell__copy">
                        <strong className="toolkit-cell__name">{tool}</strong>
                        <span className="toolkit-cell__role">Toolkit cell</span>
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
              <h3>Focus ring</h3>
              <p>2px brand outline, 2px offset. Never removed, only restyled.</p>
            </div>
            <button type="button" className="sys-focus-target">Keyboard focus looks like this</button>
          </div>
        </section>

        <section className="sys-section" id="sys-accessibility" aria-labelledby="sys-accessibility-heading">
          <div className="sys-section__head">
            <h2 id="sys-accessibility-heading">Accessibility</h2>
            <p>What is enforced in the interface, and what is still manual.</p>
          </div>

          <div className="sys-a11y-grid">
            <div>
              <h3>Touch targets</h3>
              <p>Interactive controls aim for 44×44 CSS pixels; the gamepad exceeds it.</p>
              <div className="sys-targets">
                <div>
                  <span className="sys-target is-ok" />
                  <code>44 × 44</code>
                </div>
                <div>
                  <span className="sys-target is-small" />
                  <code>24 × 24 · inline only</code>
                </div>
              </div>
            </div>
            <div>
              <h3>Reduced motion</h3>
              <p>
                The stylesheet collapses every transition and animation, and the platformer refuses
                to auto-start.
              </p>
              <span className={`sys-status ${reducedMotion ? "is-on" : ""}`}>
                {reducedMotion ? "Preference detected" : "Not requested"}
              </span>
            </div>
            <div>
              <h3>Semantics</h3>
              <ul className="sys-list">
                <li>One h1 per route; sections use h2/h3 in order.</li>
                <li>Dialogs trap focus, restore it on close, and close on Esc.</li>
                <li>Icons are decorative or named; nothing is color-only.</li>
                <li>Skip links lead to the main content on every route.</li>
              </ul>
            </div>
            <div>
              <h3>Keyboard</h3>
              <ul className="sys-keys">
                {keyboardMap.map((item) => (
                  <li key={item.action}>
                    <span className="sys-keys__keys">
                      {item.keys.map((key) => <kbd key={key}>{key}</kbd>)}
                    </span>
                    {item.action}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="sys-section" id="sys-notes" aria-labelledby="sys-notes-heading">
          <div className="sys-section__head">
            <h2 id="sys-notes-heading">Notes &amp; open problems</h2>
            <p>A spec without its gaps is marketing.</p>
          </div>

          <div className="sys-notes-grid">
            <div>
              <h3>Craft notes</h3>
              <ul className="sys-list">
                {craftNotes.map((note) => <li key={note}>{note}</li>)}
              </ul>
            </div>
            <div>
              <h3>Open problems</h3>
              <ol className="sys-problems">
                {openProblems.map((problem) => <li key={problem}>{problem}</li>)}
              </ol>
            </div>
          </div>
        </section>

        <footer className="sys-foot">
          <p>
            Tokens: <code>src/index.css</code> · this page: <code>src/components/SystemPage.tsx</code>
          </p>
          <a href="#/">← back to the portfolio</a>
        </footer>
      </main>
    </div>
  );
}
