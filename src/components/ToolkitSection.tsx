import { toolkit } from "../data/profile";
import { effectiveReducedMotion } from "../lib/preferences";
import { SkillIcon } from "./SkillIcons";

type ToolMeta = {
  brandSlug: string;
  role: string;
};

const TOOL_META: Record<string, ToolMeta> = {
  Figma: { brandSlug: "figma", role: "Interface & systems" },
  Zed: { brandSlug: "zed", role: "Code editor" },
  Git: { brandSlug: "git", role: "Version control" },
  GitHub: { brandSlug: "github", role: "Open source" },
  Linux: { brandSlug: "linux", role: "Daily OS" },
  Hyprland: { brandSlug: "hyprland", role: "Tiling WM" },
};

// Hover light-up (after Max Podgorski's glass icons): each enter picks a
// vivid hue at least 60° away from the previous pick — never the same
// colour twice in a row.
let lastHue = -1;

function pickHue(): number {
  for (let attempt = 0; attempt < 16; attempt++) {
    const hue = Math.floor(Math.random() * 360);
    if (lastHue < 0) {
      lastHue = hue;
      return hue;
    }
    const diff = Math.abs(hue - lastHue) % 360;
    if (Math.min(diff, 360 - diff) >= 60) {
      lastHue = hue;
      return hue;
    }
  }
  lastHue = (lastHue + 137) % 360;
  return lastHue;
}

export function ToolkitSection() {
  const items = toolkit.split(" · ").map((name) => ({
    name,
    ...(TOOL_META[name] ?? { brandSlug: name.toLowerCase(), role: "Tool" }),
  }));

  const lightUp = (event: React.MouseEvent<HTMLDivElement>) => {
    if (effectiveReducedMotion()) return;
    const hue = pickHue();
    const el = event.currentTarget;
    el.style.setProperty("--toolkit-tint", `hsl(${hue} 85% 62%)`);
    el.style.setProperty("--toolkit-wash", `hsl(${hue} 85% 62% / 0.16)`);
    el.style.setProperty("--toolkit-glow", `hsl(${hue} 90% 65% / 0.45)`);
  };

  const settle = (event: React.MouseEvent<HTMLDivElement>) => {
    const el = event.currentTarget;
    el.style.removeProperty("--toolkit-tint");
    el.style.removeProperty("--toolkit-wash");
    el.style.removeProperty("--toolkit-glow");
  };

  return (
    <div className="toolkit-panel">
      <div className="toolkit-grid">
        {items.map((tool, idx) => (
          <div
            key={tool.name}
            className={`toolkit-cell toolkit-brand--${tool.brandSlug}`}
            style={{ animationDelay: `${idx * 35}ms` }}
            onMouseEnter={lightUp}
            onMouseLeave={settle}
          >
            <span className="toolkit-cell__icon" aria-hidden="true">
              <SkillIcon name={tool.name} size={20} />
            </span>
            <div className="toolkit-cell__copy">
              <strong className="toolkit-cell__name">{tool.name}</strong>
              <span className="toolkit-cell__role">{tool.role}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
