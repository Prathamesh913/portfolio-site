import { Confluence } from "../index";
import { TENDRIL_SOURCES } from "./constants";
import { TendrilBrand } from "./TendrilBrand";
import { useSceneActive } from "./useSceneActive";

const RUNS = [
  { id: 184, title: "Q3 onboarding synthesis", status: "running", active: true },
  { id: 183, title: "Pricing page teardown", status: "ready", active: false },
  { id: 182, title: "Churn interview themes", status: "ready", active: false },
];

const SOURCE_NODES = [
  {
    name: "Interviews",
    meta: "4 calls · 38 quotes",
    color: TENDRIL_SOURCES[0]!.color,
    state: "Done",
    value: 100,
    axis: "left" as const,
  },
  {
    name: "Docs",
    meta: "6 specs · 112 pages",
    color: TENDRIL_SOURCES[1]!.color,
    state: "78%",
    value: 78,
    axis: "top" as const,
  },
  {
    name: "Tickets",
    meta: "14 threads · 3 themes",
    color: TENDRIL_SOURCES[2]!.color,
    state: "62%",
    value: 62,
    axis: "right" as const,
  },
  {
    name: "CRM",
    meta: "8 accounts · 12 notes",
    color: TENDRIL_SOURCES[3]!.color,
    state: "44%",
    value: 44,
    axis: "bottom" as const,
  },
];

/** Scene 2 — `halo` inhabits the synthesis run canvas: each radial root fan
 *  wires directly out of a live source node into the central brief. */
export function HaloRunScene() {
  const { ref, active } = useSceneActive<HTMLDivElement>();

  return (
    <div ref={ref} className="uc-scene">
      <div className="uc-surface uc-app" aria-hidden="true">
        <aside className="uc-app__sidebar">
          <TendrilBrand />

          <div className="uc-side-block">
            <span className="uc-side-label">Workspace</span>
            <div className="uc-workspace">
              <span className="uc-workspace__icon">A</span>
              <span>Acme Research</span>
              <span className="uc-workspace__caret">⌄</span>
            </div>
          </div>

          <div className="uc-side-block">
            <div className="uc-side-head">
              <span className="uc-side-label">Runs</span>
              <span className="uc-side-count">12</span>
            </div>
            <ul className="uc-runs">
              {RUNS.map((run) => (
                <li key={run.id} className={run.active ? "is-active" : ""}>
                  <span className="uc-runs__dot" />
                  <div>
                    <strong>{run.title}</strong>
                    <small>
                      #{run.id} · {run.status}
                    </small>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="uc-side-foot">
            <div className="uc-user">
              <span className="uc-avatar">P</span>
              <div>
                <strong>Prathamesh</strong>
                <small>Owner</small>
              </div>
            </div>
          </div>
        </aside>

        <div className="uc-app__main">
          <div className="uc-mobile-top">
            <TendrilBrand />
            <span className="uc-mobile-top__run">Acme Research · #184</span>
          </div>

          <header className="uc-topbar">
            <div className="uc-topbar__title">
              <span className="uc-back">←</span>
              <span className="uc-topbar__name">Q3 onboarding synthesis</span>
              <span className="uc-topbar__crumb">Run #184</span>
            </div>
            <div className="uc-topbar__actions">
              <span className="uc-status-pill">Synthesizing</span>
              <span className="uc-top-action">Share</span>
              <span className="uc-top-action uc-top-action--icon">···</span>
            </div>
          </header>

          <div className="uc-run-body">
            <div className="uc-run-stage">
              <div className="uc-run-stage__art">
                <Confluence
                  variant="halo"
                  active={active}
                  interactive={false}
                  showPlate={false}
                  speed={0.85}
                  sources={TENDRIL_SOURCES}
                  className="uc-confluence uc-confluence--run"
                />
              </div>

              <div className="uc-run-nodes">
                {SOURCE_NODES.map((node) => (
                  <div
                    key={node.name}
                    className={`uc-run-node uc-run-node--${node.axis}`}
                  >
                    <div className="uc-run-node__head">
                      <span className="uc-run-node__name">
                        <i style={{ backgroundColor: node.color }} />
                        {node.name}
                      </span>
                      <span
                        className={`uc-source-state${
                          node.state === "Done" ? " is-done" : ""
                        }`}
                      >
                        {node.state}
                      </span>
                    </div>
                    <span className="uc-run-node__meta">{node.meta}</span>
                    <div className="uc-source-bar">
                      <span
                        style={{
                          width: `${node.value}%`,
                          backgroundColor: node.color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <section className="uc-run-brief">
              <header className="uc-run-brief__head">
                <span className="uc-run-brief__label">Onboarding brief</span>
                <span className="uc-run-brief__meta">Drafting · 3 themes · 12 citations</span>
              </header>
              <p className="uc-draft__title">
                Getting new teams to their first project faster
              </p>
              <p className="uc-draft__excerpt">
                41% of new teams stall at empty workspace import; seeding a
                sample project cuts time-to-first-brief from 18m to 4m.
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
