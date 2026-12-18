import { useEffect, useRef } from "react";
import type { BuildProject } from "../data/types";
import { GoToTop, ScrollProgress, SiteHeader } from "./SiteHeader";
import { localizedStatus, translate, useLang } from "../lib/i18n";
import "../styles/case-study.css";

/**
 * Detail view for Playground (build) projects, reached at #/work/<slug> —
 * the same URL shape as case studies. Status chip and external links sit in
 * the header, above the fold.
 */
export function BuildProjectPage({ project }: { project: BuildProject }) {
  const lang = useLang();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const hasFacts = Boolean(project.version);
  const primaryHref = project.liveUrl ?? project.marketplaceUrl;
  const statusText = localizedStatus(lang, project.statusLabel);

  useEffect(() => {
    document.title = `${project.title} — Prathamesh`;
    window.scrollTo(0, 0);
    headingRef.current?.focus({ preventScroll: true });
  }, [project.slug, project.title]);

  return (
    <div className="site-shell cs-page">
      <ScrollProgress />
      <GoToTop />

      <SiteHeader
        wordmarkHref="/"
        wordmarkLabel={translate(lang, "aria.homeBack")}
        wordmarkText={<>← prathamesh</>}
        navLabel={translate(lang, "nav.secondary")}
      >
        {project.marketplaceUrl && (
          <a href={project.marketplaceUrl} target="_blank" rel="noreferrer" aria-label={`${translate(lang, "case.marketplaceAria", { title: project.title })} ${translate(lang, "card.openTab")}`}>marketplace ↗</a>
        )}
      </SiteHeader>

      <main id="main-content" className="cs">
        <header className="cs-header section-frame">
          <p className="cs-kicker">{translate(lang, "work.playground")}</p>
          <h1 ref={headingRef} tabIndex={-1}>{project.title}</h1>
          <p className="cs-meta">
            {translate(lang, "card.independent")}{project.year ? ` · ${project.year}` : ""}
          </p>
          {statusText && <p className="cs-status"><span className="status-chip">{statusText}</span></p>}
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
                  {project.liveUrl ? translate(lang, "build.visitLive") : translate(lang, "card.viewMarketplace")} <span aria-hidden="true">↗</span>
                  <span className="sr-only">: {project.title} {translate(lang, "card.openTab")}</span>
                </a>
              )}
              {project.repositoryUrl && (
                <a className="cs-extlink" href={project.repositoryUrl} target="_blank" rel="noreferrer">
                  {translate(lang, "card.github")} <span aria-hidden="true">↗</span>
                  <span className="sr-only">: {project.title} {translate(lang, "card.openTab")}</span>
                </a>
              )}
            </p>
          )}
          {hasFacts && (
            <dl className="cs-facts">
              {project.version && <div><dt>{translate(lang, "build.version")}</dt><dd>{project.version}</dd></div>}
            </dl>
          )}
        </header>

        <section className="cs-section section-frame" id="cs-overview" tabIndex={-1}>
          <h2>{translate(lang, "case.overview")}</h2>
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
                    <img src={block.media.src} alt={block.media.alt} loading="lazy" decoding="async" width={block.media.w} height={block.media.h} />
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
            <a href="/">← {translate(lang, "case.back")}</a>
            {primaryHref && (
              <>
                {" · "}
                <a href={primaryHref} target="_blank" rel="noreferrer">
                  {project.liveUrl ? `${translate(lang, "build.visitLiveLower")} ↗` : `${translate(lang, "build.viewMarketplaceLower")} ↗`}
                </a>
              </>
            )}
          </p>
        </footer>
      </main>
    </div>
  );
}
