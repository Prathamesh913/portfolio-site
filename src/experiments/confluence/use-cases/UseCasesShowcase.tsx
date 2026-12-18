import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { HaloRunScene } from "./HaloRunScene";
import { WeaveLandingScene } from "./WeaveLandingScene";
import { WreathIntegrationsScene } from "./WreathIntegrationsScene";
import "./use-cases.css";

type SceneId = "landing" | "workflow" | "integrations";

const SCENES: Array<{
  id: SceneId;
  label: string;
  variant: string;
}> = [
  { id: "landing", label: "Landing", variant: "weave" },
  { id: "workflow", label: "Workflow", variant: "halo" },
  { id: "integrations", label: "Integrations", variant: "wreath" },
];

function readInitialScene(): SceneId {
  if (typeof window === "undefined") return "landing";
  const value = new URLSearchParams(window.location.search).get("scene");
  return value === "workflow" || value === "integrations" || value === "landing"
    ? value
    : "landing";
}

export function UseCasesShowcase() {
  const [scene, setScene] = useState<SceneId>(readInitialScene);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (scene === "landing") url.searchParams.delete("scene");
    else url.searchParams.set("scene", scene);
    window.history.replaceState(null, "", url);
  }, [scene]);

  const onTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % SCENES.length;
    else if (event.key === "ArrowLeft")
      next = (index - 1 + SCENES.length) % SCENES.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = SCENES.length - 1;
    else return;

    event.preventDefault();
    const nextScene = SCENES[next];
    if (!nextScene) return;
    setScene(nextScene.id);
    tabRefs.current[next]?.focus();
  };

  return (
    <section className="uc-showcase" aria-labelledby="uc-heading">
      <div className="uc-showcase__head">
        <h2 id="uc-heading">Where it fits</h2>
        <p className="uc-showcase__intro">
          How each Confluence variant sits inside a product interface — a
          landing hero, a running workflow, and a connected sources view.
        </p>
      </div>

      <div
        className="uc-tabs"
        role="tablist"
        aria-label="Confluence use case examples"
      >
        {SCENES.map((item, index) => {
          const selected = scene === item.id;
          return (
            <button
              key={item.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              type="button"
              role="tab"
              id={`uc-tab-${item.id}`}
              aria-selected={selected}
              aria-controls="uc-scene-panel"
              tabIndex={selected ? 0 : -1}
              className="uc-tab"
              onClick={() => setScene(item.id)}
              onKeyDown={(event) => onTabKeyDown(event, index)}
            >
              <span className="uc-tab__label">{item.label}</span>
              <span className="uc-tab__meta">{item.variant}</span>
            </button>
          );
        })}
      </div>

      <div
        id="uc-scene-panel"
        className="uc-scene-panel"
        role="tabpanel"
        aria-labelledby={`uc-tab-${scene}`}
      >
        {scene === "landing" ? <WeaveLandingScene key="landing" /> : null}
        {scene === "workflow" ? <HaloRunScene key="workflow" /> : null}
        {scene === "integrations" ? (
          <WreathIntegrationsScene key="integrations" />
        ) : null}
      </div>
    </section>
  );
}
