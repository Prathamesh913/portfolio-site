import { useEffect, useRef } from "react";
import { RecentlyWatched } from "./RecentlyWatched";
import { Bookshelf } from "./objects/Bookshelf";
import { PhotoLine } from "./PhotoLine";
import { GoToTop, ScrollProgress, SiteHeader } from "./SiteHeader";
import { books, photos, youtubeChannel, youtubeVideos } from "../data/outsideOfWork";
import { SkeletonUntilView } from "../lib/skullet";
import { translate, useLang } from "../lib/i18n";
import "../styles/outside.css";
import "../styles/case-study.css";

function PhotosBlock() {
  const lang = useLang();
  return (
    <section className="oow-block oow-photos-block" aria-labelledby="oow-photos">
      <h3 id="oow-photos">{translate(lang, "oow.photosHeading")}</h3>
      <SkeletonUntilView id="oow-photos" label={translate(lang, "oow.loadingPhotos")}>
        <PhotoLine photos={photos} />
      </SkeletonUntilView>
    </section>
  );
}

function BooksBlock() {
  const lang = useLang();
  return (
    <section className="oow-block" aria-labelledby="oow-books">
      <h3 id="oow-books">{translate(lang, "oow.booksHeading")}</h3>
      <SkeletonUntilView id="oow-books" label={translate(lang, "oow.loadingBooks")}>
        <Bookshelf />
      </SkeletonUntilView>
    </section>
  );
}

function YouTubeBlock() {
  const lang = useLang();
  return (
    <section className="oow-block" aria-labelledby="oow-youtube">
      <div className="oow-block__head">
        <h3 id="oow-youtube">{translate(lang, "oow.youtubeHeading")}</h3>
        <a className="oow-block__link" href={youtubeChannel.url} target="_blank" rel="noreferrer">
          {translate(lang, "oow.viewChannel")} ↗<span className="sr-only">: {youtubeChannel.name} {translate(lang, "card.openTab")}</span>
        </a>
      </div>
      <p className="oow-block__note">{translate(lang, "oow.note")}</p>
      <SkeletonUntilView id="oow-youtube" label={translate(lang, "oow.loadingVideos")}>
        <div
          className="oow-reel"
          role="list"
          tabIndex={0}
          aria-label={`${youtubeChannel.name}`}
        >
          <div className="oow-reel__row">
            {youtubeVideos.map((video) => {
              const isVideo = video.kind === "video";
              return (
                <a
                  className={`oow-reel__card oow-reel__card--${video.kind}`}
                  key={video.id}
                  role="listitem"
                  href={video.url}
                  target="_blank"
                  rel="noreferrer"
                  data-pf-sound="press"
                >
                  <img
                    src={video.thumbnail}
                    alt=""
                    width={video.w}
                    height={video.h}
                    loading="lazy"
                    decoding="async"
                  />
                  <span className="oow-reel__kind">
                    {isVideo ? translate(lang, "oow.video") : translate(lang, "oow.short")}
                  </span>
                  <span className="oow-reel__play" aria-hidden="true" />
                  <span className="oow-reel__cap">
                    {video.title ? (
                      <span className="oow-reel__title">{video.title}</span>
                    ) : video.tags ? (
                      <span className="oow-reel__tags">
                        {video.tags.slice(0, 3).map((tag) => `#${tag}`).join(" ")}
                      </span>
                    ) : (
                      <span className="oow-reel__title">{translate(lang, "oow.short")}</span>
                    )}
                  </span>
                  <span className="sr-only">{translate(lang, "card.openTab")}</span>
                </a>
              );
            })}
          </div>
        </div>
      </SkeletonUntilView>
    </section>
  );
}

export function OutsideOfWork() {
  const lang = useLang();
  return (
    <section className="outside-of-work section-frame" aria-label={translate(lang, "oow.title")}>
      <h2>{translate(lang, "oow.title")} <span className="section-count">{translate(lang, "oow.counts", { b: books.length, p: photos.length, v: youtubeVideos.length })}</span></h2>
      <p className="oow-intro">{translate(lang, "oow.intro")}</p>

      <RecentlyWatched />

      <PhotosBlock />
      <BooksBlock />
      <YouTubeBlock />
    </section>
  );
}

export function OutsideOfWorkPage() {
  const lang = useLang();
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    document.title = `${translate(lang, "oow.title")} — Prathamesh`;
    window.scrollTo(0, 0);
    headingRef.current?.focus({ preventScroll: true });
  }, [lang]);

  return (
    <div className="site-shell oow-page">
      <ScrollProgress />
      <GoToTop />

      <SiteHeader
        wordmarkHref="/"
        wordmarkLabel={translate(lang, "aria.homeBack")}
        wordmarkText={<>← prathamesh</>}
        navLabel={translate(lang, "nav.secondary")}
      >
        <a href="#oow-watching">{translate(lang, "oow.watching")}</a>
        <a href="#oow-photos">{translate(lang, "oow.photos")}</a>
        <a href="#oow-books">{translate(lang, "oow.books")}</a>
        <a href="#oow-youtube">{translate(lang, "oow.youtube")}</a>
      </SiteHeader>

      <main id="main-content">
        <header className="cs-header section-frame">
          <p className="cs-kicker">{translate(lang, "oow.kicker")}</p>
          <h1 ref={headingRef} tabIndex={-1}>{translate(lang, "oow.title")}</h1>
          <p className="cs-meta">
            {translate(lang, "oow.counts", { b: books.length, p: photos.length, v: youtubeVideos.length })}
          </p>
          <p className="cs-summary">{translate(lang, "oow.intro")}</p>
        </header>

        <div className="outside-of-work section-frame" id="oow-content" tabIndex={-1}>
          <div id="oow-watching">
            <RecentlyWatched />
          </div>
          <PhotosBlock />
          <BooksBlock />
          <YouTubeBlock />
        </div>

        <footer className="site-footer section-frame">
          <p>
            <a href="/">← {translate(lang, "oow.back")}</a>
          </p>
          <p className="footer-meta">© 2026 Prathamesh · <a href="#oow-content">{translate(lang, "footer.top")} ↑</a></p>
        </footer>
      </main>
    </div>
  );
}
