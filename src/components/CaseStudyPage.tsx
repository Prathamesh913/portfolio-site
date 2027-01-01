import { useEffect, useRef } from "react";
import type { CaseStudy } from "../data/caseStudies";
import { CASE_ORDER, allCaseStudies } from "../data/caseStudies";
import { ImageLightbox, useImageLightbox } from "./ImageLightbox";
import { GoToTop, ScrollProgress, SiteHeader } from "./SiteHeader";
import { localizedStatus, translate, useLang } from "../lib/i18n";
import { buildSrcSet, SCREEN_VARIANTS } from "../lib/responsive";
import "../styles/case-study.css";

function getRelated(slug: string): { prev?: CaseStudy; next?: CaseStudy } {
  const i = CASE_ORDER.indexOf(slug);
  if (i === -1) return {};
  const bySlug = Object.fromEntries(allCaseStudies.map((c) => [c.slug, c]));
  return {
    prev: i > 0 ? bySlug[CASE_ORDER[i - 1]] : undefined,
    next: i < CASE_ORDER.length - 1 ? bySlug[CASE_ORDER[i + 1]] : undefined,
  };
}

function isLandscapeGallery(gallery: CaseStudy["galleries"][number]): boolean {
  const first = gallery.screens[0];
  return !!first && !!first.w && !!first.h && first.w >= first.h;
}

function CaseStudyGallery({ gallery }: { gallery: CaseStudy["galleries"][number] }) {
  const lang = useLang();
  const entries = gallery.screens.map((s) => ({
    src: s.src,
    alt: s.alt,
    w: s.w,
    h: s.h,
    title: s.alt,
    description: s.caption && s.caption !== s.alt ? s.caption : undefined,
  }));
  const lightbox = useImageLightbox(`cs-${gallery.id}`);

  return (
    <div className="cs-gallery" id={`cs-gallery-${gallery.id}`}>
      <h3>{gallery.title}</h3>
      {gallery.intro && <p className="cs-gallery-intro">{gallery.intro}</p>}
      <div
        className={`cs-screens${isLandscapeGallery(gallery) ? " cs-screens--landscape" : " cs-screens--portrait"}`}
        role="list"
        tabIndex={0}
        aria-label={translate(lang, "case.galleryAria", { title: gallery.title, n: gallery.screens.length })}
      >
        {gallery.screens.map((s, i) => (
          <figure className="cs-screen" role="listitem" key={s.src}>
            <button
              type="button"
              id={`cs-${gallery.id}-${i}`}
              className="cs-screen__btn"
              aria-haspopup="dialog"
              aria-label={translate(lang, "gallery.openAria", { title: s.alt })}
              data-pf-sound="reveal"
              data-pf-effect="whisper"
              onClick={() => lightbox.open(i)}
            >
              <img
                src={s.src}
                srcSet={buildSrcSet(s.src, s.w, SCREEN_VARIANTS)}
                sizes="(max-width: 600px) 60vw, 416px"
                alt={s.alt}
                loading="lazy"
                decoding="async"
                width={s.w}
                height={s.h}
              />
            </button>
            <figcaption>
              <span className="cs-screen-name">{s.alt}</span>
              {s.caption && s.caption !== s.alt && s.caption}
            </figcaption>
          </figure>
        ))}
      </div>
      {lightbox.index !== null && (
        <ImageLightbox
          entries={entries}
          index={lightbox.index}
          onClose={lightbox.close}
          onNavigate={lightbox.navigate}
        />
      )}
    </div>
  );
}

export function CaseStudyPage({ data }: { data: CaseStudy }) {
  const lang = useLang();
  const { prev, next } = getRelated(data.slug);
  const hasFacts = data.role || data.scope.length > 0 || data.platform;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const galleriesHeading = data.kind === "exploration" ? translate(lang, "case.gallery") : translate(lang, "case.galleries");

  // Hash-router navigation renders a new page without a document load, so
  // update the title and move focus to the heading on every project change.
  useEffect(() => {
    document.title = `${data.title} — Prathamesh`;
    window.scrollTo(0, 0);
    headingRef.current?.focus({ preventScroll: true });
  }, [data.slug, data.title]);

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
        {data.marketplaceUrl && (
          <a href={data.marketplaceUrl} target="_blank" rel="noreferrer" aria-label={`${translate(lang, "case.marketplaceAria", { title: data.title })} ${translate(lang, "card.openTab")}`}>marketplace ↗</a>
        )}
      </SiteHeader>

      <main id="main-content" className="cs">
        <header className="cs-header section-frame">
          <p className="cs-kicker">{data.kind === "exploration" ? translate(lang, "case.kickerExploration") : translate(lang, "case.kicker")}</p>
          <h1 ref={headingRef} tabIndex={-1}>{data.title}</h1>
          <p className="cs-meta">{data.company} · {data.year}</p>
          {data.status && (
            <p className="cs-status"><span className="status-chip">{localizedStatus(lang, data.status)}</span></p>
          )}
          <p className="cs-summary">{data.summary}</p>
          {data.company === "Secoraa" && (
            <p className="cs-status-note">{translate(lang, "case.secoraaNote")}</p>
          )}
          {hasFacts && (
            <dl className="cs-facts">
              {data.role && (
                <div>
                  <dt>{translate(lang, "exp.role")}</dt>
                  <dd className="cs-facts__tags">
                    <span className="skills-tag">{data.role}</span>
                  </dd>
                </div>
              )}
              {data.scope.length > 0 && (
                <div>
                  <dt>{translate(lang, "exp.scope")}</dt>
                  <dd className="cs-facts__tags">
                    {data.scope.map((item) => (
                      <span className="skills-tag" key={item}>
                        {item}
                      </span>
                    ))}
                  </dd>
                </div>
              )}
              {data.platform && (
                <div>
                  <dt>{translate(lang, "case.platform")}</dt>
                  <dd className="cs-facts__tags">
                    <span className="skills-tag">{data.platform}</span>
                  </dd>
                </div>
              )}
            </dl>
          )}
        </header>

        <section className="cs-section section-frame" id="cs-overview" tabIndex={-1}>
          <h2>{translate(lang, "case.overview")}</h2>
          {data.overview.map((p, i) => <p key={i}>{p}</p>)}
        </section>

        {data.sections.map((section) => (
          <section className="cs-section section-frame" key={section.id} id={`cs-${section.id}`}>
            <h2>{section.heading}</h2>
            {section.paragraphs?.map((p, i) => <p key={i}>{p}</p>)}
            {section.bullets && (
              <ul>
                {section.bullets.map((b, i) => <li key={i}>{b}</li>)}
              </ul>
            )}
          </section>
        ))}

        {data.galleries.length > 0 && (
          <section className="cs-galleries section-frame" aria-labelledby="cs-galleries-heading">
            <h2 id="cs-galleries-heading">{galleriesHeading}</h2>
            {data.galleriesIntro && <p className="cs-galleries-intro">{data.galleriesIntro}</p>}
            {data.galleries.map((gallery) => (
              <CaseStudyGallery key={gallery.id} gallery={gallery} />
            ))}
            {data.omittedNote && (
              <div className="cs-omitted">
                <p>{data.omittedNote.intro}</p>
                <ul>
                  {data.omittedNote.items.map((item, i) => <li key={i}>{item}</li>)}
                </ul>
              </div>
            )}
          </section>
        )}

        {data.reflection.length > 0 && (
          <section className="cs-section section-frame" aria-labelledby="cs-reflection-heading">
            <h2 id="cs-reflection-heading">{translate(lang, "case.reflection")}</h2>
            {data.reflection.map((p, i) => <p key={i}>{p}</p>)}
          </section>
        )}

        <nav className="cs-related section-frame" aria-label={translate(lang, "case.moreProjects")}>
          {prev ? (
            <a href={`/work/${prev.slug}`} aria-label={translate(lang, "case.prevAria", { title: prev.title })}>
              <span className="cs-related__dir" aria-hidden="true">{translate(lang, "case.prev")}</span>
              <span className="cs-related__title" aria-hidden="true">{prev.title}</span>
            </a>
          ) : <span />}
          {next ? (
            <a href={`/work/${next.slug}`} aria-label={translate(lang, "case.nextAria", { title: next.title })}>
              <span className="cs-related__dir" aria-hidden="true">{translate(lang, "case.next")}</span>
              <span className="cs-related__title" aria-hidden="true">{next.title}</span>
            </a>
          ) : <span />}
        </nav>

        <footer className="site-footer section-frame">
          <p>
            <a href="/">← {translate(lang, "case.back")}</a>
            {data.marketplaceUrl && (
              <>
                {" · "}
                <a href={data.marketplaceUrl} target="_blank" rel="noreferrer" aria-label={`${translate(lang, "case.marketplaceAria", { title: data.title })} ${translate(lang, "card.openTab")}`}>marketplace ↗</a>
              </>
            )}
          </p>
        </footer>
      </main>
    </div>
  );
}
