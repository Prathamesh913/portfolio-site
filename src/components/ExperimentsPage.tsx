import { useEffect } from "react";
import { SiteHeader } from "./SiteHeader";
import { translate, useLang } from "../lib/i18n";
import { Confluence } from "../experiments/confluence";
import { ConfluencePlay } from "../experiments/confluence/play";
import { UseCasesShowcase } from "../experiments/confluence/use-cases/UseCasesShowcase";
import { BookshelfPlay, BookshelfPreview } from "../experiments/bookshelf";
import "../experiments/experiments.css";

const EXPERIMENTS = [
  {
    slug: "confluence",
    title: "Confluence",
    meta: "React · SVG",
    summary: "Braided and radial layouts where four streams converge into one core.",
  },
  {
    slug: "bookshelf",
    title: "Bookshelf",
    meta: "React · CSS",
    summary: "Fanned book-cover stack paired with a height-locked index and filterable Kindle highlights.",
  },
] as const;

export function ExperimentsPage({ slug }: { slug: string | null }) {
  const lang = useLang();
  const piece = EXPERIMENTS.find((item) => item.slug === slug) ?? null;

  useEffect(() => {
    document.title = piece
      ? `${piece.title} — Experiments | Prathamesh`
      : "Experiments — Prathamesh";
    window.scrollTo(0, 0);
  }, [piece]);

  return (
    <div className="site-shell exp-page">
      <SiteHeader
        wordmarkHref={piece ? "/experiments" : "/"}
        wordmarkLabel={piece ? "Experiments" : translate(lang, "aria.portfolioBack")}
        wordmarkText={piece ? <>← Experiments</> : <>← prathamesh</>}
        navLabel={translate(lang, "nav.secondary")}
      />
      <main className="exp section-frame">
        {piece ? (
          <article className="exp-detail">
            <p className="exp-kicker">Experiment</p>
            <h1>{piece.title}</h1>
            <p className="exp-intro">{piece.summary}</p>
            {piece.slug === "confluence" ? (
              <>
                <ConfluencePlay />
                <UseCasesShowcase />
              </>
            ) : null}
            {piece.slug === "bookshelf" ? <BookshelfPlay /> : null}
          </article>
        ) : (
          <>
            <p className="exp-kicker">Experiments</p>
            <h1>Component studies</h1>
            <p className="exp-intro">
              Self-contained UI components exploring motion, layout, and tactile controls.
            </p>
            {slug ? <p className="exp-intro">That experiment is not on this page.</p> : null}
            <div className="exp-list">
              {EXPERIMENTS.map((item) => (
                <article className="coll-card coll-card--project" key={item.slug}>
                  <a
                    className="coll-media coll-media--link"
                    href={`/experiments/${item.slug}`}
                    aria-label={`Open ${item.title} experiment`}
                  >
                    <div className="exp-preview" aria-hidden="true">
                      {item.slug === "confluence" ? (
                        <Confluence
                          variant="weave"
                          speed={1}
                          active
                          interactive={false}
                          showPlate={false}
                        />
                      ) : null}
                      {item.slug === "bookshelf" ? <BookshelfPreview /> : null}
                    </div>
                    <span className="coll-media__cta" aria-hidden="true">
                      Open <span className="coll-link__arrow">→</span>
                    </span>
                  </a>
                  <h2 className="coll-title">
                    <a className="work-title-link" href={`/experiments/${item.slug}`}>
                      {item.title}
                    </a>
                  </h2>
                  <p className="coll-meta">{item.meta}</p>
                  <p className="coll-desc">{item.summary}</p>
                  <p className="coll-links">
                    <a className="coll-link coll-link--primary" href={`/experiments/${item.slug}`}>
                      Open experiment <span className="coll-link__arrow" aria-hidden="true">→</span>
                    </a>
                  </p>
                </article>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
