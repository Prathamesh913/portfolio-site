import { useEffect, useRef } from "react";
import type { BuildProject } from "../data/types";
import { GoToTop, ScrollProgress, SiteHeader } from "./SiteHeader";

/**
 * Detail view for Playground (build) projects, reached at #/work/<slug> —
 * the same URL shape as case studies. Status chip and external links sit in
 * the header, above the fold.
 */
export function BuildProjectPage({ project }: { project: BuildProject }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const hasFacts =
    project.technologies.length > 0 || project.version || project.year;
  const primaryHref = project.liveUrl ?? project.marketplaceUrl;

  useEffect(() => {
    document.title = `${project.title} — Prathamesh`;
    window.scrollTo(0, 0);
    headingRef.current?.focus({ preventScroll: true });
  }, [project.slug, project.title]);

  return (
    <div className="site-shell cs-page">
      <ScrollProgress />
      <GoToTop />
      <a className="skip-link" href="#cs-overview">Skip to overview</a>

      <SiteHeader
        wordmarkHref="#/"
        wordmarkLabel="Back to Prathamesh home"
        wordmarkText={<>← prathamesh</>}
        navLabel="Secondary navigation"
      >
        {project.marketplaceUrl && (
          <a href={project.marketplaceUrl} target="_blank" rel="noreferrer" aria-label={`View ${project.title} on the Omarchy marketplace (opens in new tab)`}>marketplace ↗</a>
        )}
      </SiteHeader>

      <main id="main-content" className="cs">
        <header className="cs-header section-frame">
          <p className="cs-kicker">Playground</p>
          <h1 ref={headingRef} tabIndex={-1}>{project.title}</h1>
          <p className="cs-meta">
            Independent{project.year ? ` · ${project.year}` : ""}
          </p>
          <p className="cs-status"><span className="status-chip">{project.statusLabel}</span></p>
          <p className="cs-summary">{project.tagline ?? project.cardSummary ?? project.description}</p>
          {(primaryHref || project.repositoryUrl) && (
            <p className="cs-extlinks">
              {primaryHref && (
                <a
                  className="cs-extlink cs-extlink--primary"
                  href={primaryHref}
                  target="_blank"
                  rel="noreferrer"
                >
                  {project.liveUrl ? "Visit live" : "View marketplace"} <span aria-hidden="true">↗</span>
                  <span className="sr-only">: {project.title} (opens in a new tab)</span>
                </a>
              )}
              {project.repositoryUrl && (
                <a className="cs-extlink" href={project.repositoryUrl} target="_blank" rel="noreferrer">
                  GitHub <span aria-hidden="true">↗</span>
                  <span className="sr-only">: {project.title} repository (opens in a new tab)</span>
                </a>
              )}
            </p>
          )}
          {hasFacts && (
            <dl className="cs-facts">
              {project.version && <div><dt>Version</dt><dd>{project.version}</dd></div>}
              {project.technologies.length > 0 && (
                <div><dt>Built with</dt><dd>{project.technologies.join(" · ")}</dd></div>
              )}
            </dl>
          )}
        </header>

        <section className="cs-section section-frame" id="cs-overview" tabIndex={-1}>
          <h2>Overview</h2>
          <p>{project.description}</p>
        </section>

        {project.story.map((block, i) => {
          if (block.kind === "text") {
            return (
              <section className="cs-section section-frame" key={i}>
                <h2>{block.eyebrow ?? "Notes"}</h2>
                <p>{block.body}</p>
              </section>
            );
          }
          if (block.kind === "image") {
            return (
              <section className="cs-section section-frame" key={i}>
                <div className="cs-screens">
                  <figure className="cs-screen">
                    <img src={block.media.src} alt={block.media.alt} loading="lazy" decoding="async" />
                    {block.caption && <figcaption>{block.caption}</figcaption>}
                  </figure>
                </div>
              </section>
            );
          }
          if (block.kind === "quote") {
            return (
              <section className="cs-section section-frame" key={i}>
                <p>{block.body}</p>
                {block.attribution && <p className="cs-meta">{block.attribution}</p>}
              </section>
            );
          }
          return null;
        })}

        <footer className="site-footer section-frame">
          <p>
            <a href="#/">← back to work</a>
            {primaryHref && (
              <>
                {" · "}
                <a href={primaryHref} target="_blank" rel="noreferrer">
                  {project.liveUrl ? "visit live ↗" : "view marketplace ↗"}
                </a>
              </>
            )}
          </p>
        </footer>
      </main>
    </div>
  );
}
