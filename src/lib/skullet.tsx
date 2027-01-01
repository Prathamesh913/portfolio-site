import type { ReactNode } from "react";
import { Skeleton, SkulletProvider } from "skullet/react";
import { useInViewOnce } from "./useInViewOnce";

/**
 * Site-wide Skullet setup (`npm i skullet`), locked to the dark portfolio palette.
 */
export function PortfolioSkullet({ children }: { children: ReactNode }) {
  return (
    <SkulletProvider
      mode="dark"
      reveal="smart"
      theme={{
        dark: { base: "rgb(255 255 255 / 0.08)", highlight: "rgb(255 255 255 / 0.1)" },
        animation: "shimmer",
        speed: "slow",
        radius: "6px",
      }}
      text={{ top: "ascender", bottom: "descender" }}
    >
      {children}
    </SkulletProvider>
  );
}

/**
 * Below-fold helper for sections whose data ships bundled (no fetch to wait
 * for). The section shows a measured skeleton until its first scroll into
 * view, then reveals into the real content — whose lazy images get their own
 * per-image crossfade. The observer lives on this stable wrapper (never
 * inside the skeleton panes), so the reveal fires exactly once.
 */
export function SkeletonUntilView({
  id,
  label,
  children,
}: {
  id?: string;
  label?: string;
  children: ReactNode;
}) {
  const { ref, inView } = useInViewOnce<HTMLDivElement>();
  return (
    <div ref={ref} className="skullet-reveal">
      <Skeleton id={id} label={label} loading={!inView}>
        {children}
      </Skeleton>
    </div>
  );
}
