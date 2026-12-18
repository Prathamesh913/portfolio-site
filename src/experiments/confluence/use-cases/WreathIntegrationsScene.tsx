import { Confluence } from "../index";
import { TENDRIL_SOURCES } from "./constants";
import { useSceneActive } from "./useSceneActive";

type IconKind = "chat" | "doc" | "ticket" | "users";

const INTEGRATIONS: Array<{
  name: string;
  desc: string;
  icon: IconKind;
  color: string;
  axis: "left" | "top" | "right" | "bottom";
}> = [
  {
    name: "Interviews",
    desc: "Call notes",
    icon: "chat",
    color: TENDRIL_SOURCES[0]!.color,
    axis: "left",
  },
  {
    name: "Docs",
    desc: "Specs & wikis",
    icon: "doc",
    color: TENDRIL_SOURCES[1]!.color,
    axis: "top",
  },
  {
    name: "Tickets",
    desc: "Support threads",
    icon: "ticket",
    color: TENDRIL_SOURCES[2]!.color,
    axis: "right",
  },
  {
    name: "CRM",
    desc: "Account notes",
    icon: "users",
    color: TENDRIL_SOURCES[3]!.color,
    axis: "bottom",
  },
];

function IntegrationIcon({ kind }: { kind: IconKind }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {kind === "chat" ? (
        <>
          <path d="M5 4.5h10a1.8 1.8 0 0 1 1.8 1.8v5.4A1.8 1.8 0 0 1 15 13.5H9.4L6 16.3v-2.8H5a1.8 1.8 0 0 1-1.8-1.8V6.3A1.8 1.8 0 0 1 5 4.5Z" />
          <path d="M7.2 8h5.6M7.2 10.5h3.4" />
        </>
      ) : null}
      {kind === "doc" ? (
        <>
          <path d="M6 3.5h5.6L15 7v9.5H6a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1Z" />
          <path d="M11.4 3.7V7H15M7.8 10h4.8M7.8 12.8h4.8" />
        </>
      ) : null}
      {kind === "ticket" ? (
        <>
          <path d="M3.5 6.8A1.8 1.8 0 0 1 5.3 5h9.4a1.8 1.8 0 0 1 1.8 1.8v1.4a1.8 1.8 0 0 0 0 3.6v1.4a1.8 1.8 0 0 1-1.8 1.8H5.3a1.8 1.8 0 0 1-1.8-1.8v-1.4a1.8 1.8 0 0 0 0-3.6Z" />
          <path d="M11.2 7.4v5.2" strokeDasharray="1.4 1.8" />
        </>
      ) : null}
      {kind === "users" ? (
        <>
          <circle cx="8.2" cy="7.8" r="2.2" />
          <path d="M4.5 15.2c.6-2.2 1.9-3.3 3.7-3.3s3.1 1.1 3.7 3.3" />
          <circle cx="14.3" cy="8.7" r="1.5" />
          <path d="M14.1 12.4c1.5-.1 2.6.7 3 2.2" />
        </>
      ) : null}
    </svg>
  );
}

/** Scene 3 — `wreath` inhabits the integrations compass: four connected tool
 *  cards plug directly into the four cardinal arms around the workspace hub. */
export function WreathIntegrationsScene() {
  const { ref, active } = useSceneActive<HTMLDivElement>();

  return (
    <div ref={ref} className="uc-scene">
      <div className="uc-surface uc-integrations" aria-hidden="true">
        <div className="uc-int-copy">
          <p className="uc-int-title">
            <span>Four sources in.</span>
            <span>One workspace out.</span>
          </p>
          <p className="uc-int-lede">
            Connect call notes, docs, support tickets, and CRM. Every update
            feeds directly into the shared brief.
          </p>

          <div className="uc-int-foot">
            <span className="uc-int-link">
              Explore integrations
              <span aria-hidden="true">→</span>
            </span>
          </div>
        </div>

        <div className="uc-int-compass">
          <div className="uc-int-art">
            <Confluence
              variant="wreath"
              active={active}
              interactive={false}
              showPlate={false}
              speed={0.85}
              sources={TENDRIL_SOURCES}
              className="uc-confluence uc-confluence--int"
            />
          </div>

          <div className="uc-int-nodes">
            {INTEGRATIONS.map((item) => (
              <div
                className={`uc-int-card uc-int-card--${item.axis}`}
                key={item.name}
              >
                <span
                  className="uc-int-icon"
                  style={{ color: item.color }}
                >
                  <IntegrationIcon kind={item.icon} />
                </span>
                <div className="uc-int-card__meta">
                  <div className="uc-int-card__name">{item.name}</div>
                  <div className="uc-int-card__desc">{item.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
