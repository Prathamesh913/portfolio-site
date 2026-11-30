import { toolkit } from "../data/profile";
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

export function ToolkitSection() {
  const items = toolkit.split(" · ").map((name) => ({
    name,
    ...(TOOL_META[name] ?? { brandSlug: name.toLowerCase(), role: "Tool" }),
  }));

  return (
    <div className="toolkit-panel">
      <div className="toolkit-grid">
        {items.map((tool, idx) => (
          <div
            key={tool.name}
            className={`toolkit-cell toolkit-brand--${tool.brandSlug}`}
            style={{ animationDelay: `${idx * 35}ms` }}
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
