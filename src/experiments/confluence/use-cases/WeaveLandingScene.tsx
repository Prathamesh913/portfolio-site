import { Confluence } from "../index";
import { TENDRIL_SOURCES } from "./constants";
import { TendrilBrand } from "./TendrilBrand";
import { useSceneActive } from "./useSceneActive";

/** Scene 1 — `weave` inhabits the landing hero: roots rise directly out of
 *  the four source chips and braid into the live answer card at the crown. */
export function WeaveLandingScene() {
  const { ref, active } = useSceneActive<HTMLDivElement>();

  return (
    <div ref={ref} className="uc-scene">
      <div className="uc-surface uc-landing" aria-hidden="true">
        <header className="uc-nav">
          <TendrilBrand />
          <div className="uc-nav__links">
            <span>Product</span>
            <span>Docs</span>
            <span>Customers</span>
            <span>Pricing</span>
          </div>
          <div className="uc-nav__actions">
            <span className="uc-nav__signin">Sign in</span>
            <span className="uc-btn uc-btn--primary uc-btn--sm">Get started</span>
          </div>
        </header>

        <div className="uc-hero">
          <div className="uc-hero__copy">
            <p className="uc-hero__title">
              <span>Every source,</span>
              <span>one answer.</span>
            </p>
            <p className="uc-hero__lede">
              Tendril reads your{" "}
              <em className="uc-inline-src" style={{ "--src": TENDRIL_SOURCES[0]!.color } as React.CSSProperties}>
                interviews
              </em>
              ,{" "}
              <em className="uc-inline-src" style={{ "--src": TENDRIL_SOURCES[1]!.color } as React.CSSProperties}>
                docs
              </em>
              ,{" "}
              <em className="uc-inline-src" style={{ "--src": TENDRIL_SOURCES[2]!.color } as React.CSSProperties}>
                tickets
              </em>
              , and{" "}
              <em className="uc-inline-src" style={{ "--src": TENDRIL_SOURCES[3]!.color } as React.CSSProperties}>
                CRM
              </em>
              , then compiles them into one brief.
            </p>
            <div className="uc-hero__actions">
              <span className="uc-btn uc-btn--primary">Get started</span>
              <span className="uc-btn uc-btn--ghost">
                View sample brief
                <span className="uc-btn__arrow" aria-hidden="true">
                  →
                </span>
              </span>
            </div>
          </div>

          <div className="uc-hero__visual">
            <div className="uc-answer-node">
              <div className="uc-answer-node__top">
                <span className="uc-art-label">Q3 Onboarding Brief</span>
                <span className="uc-art-meta">12 citations</span>
              </div>
              <p className="uc-answer-node__copy">
                Sample datasets cut team setup from 18m to 4m across 41% of accounts.
              </p>
            </div>

            <div className="uc-landing-art__stage">
              <Confluence
                variant="weave"
                active={active}
                interactive={false}
                showPlate={false}
                speed={0.9}
                sources={TENDRIL_SOURCES}
                className="uc-confluence uc-confluence--landing"
              />
            </div>

            <ul className="uc-source-anchors">
              {TENDRIL_SOURCES.map((source) => (
                <li
                  key={source.name}
                  style={{ "--src": source.color } as React.CSSProperties}
                >
                  <i style={{ backgroundColor: source.color }} />
                  <span>{source.name}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
