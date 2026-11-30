import { useEffect, useRef } from "react";
import { RecentlyWatched } from "./RecentlyWatched";
import { Bookshelf } from "./objects/Bookshelf";
import { PhotoLine } from "./PhotoLine";
import { GoToTop, ScrollProgress, SiteHeader } from "./SiteHeader";
import { books, photos, youtubeChannel, youtubeVideos } from "../data/outsideOfWork";
import { SkeletonUntilView } from "../lib/skullet";

function PhotosBlock() {
  return (
    <section className="oow-block oow-photos-block" aria-labelledby="oow-photos">
      <h3 id="oow-photos">Photos</h3>
      <SkeletonUntilView id="oow-photos" label="Loading photos">
        <PhotoLine photos={photos} />
      </SkeletonUntilView>
    </section>
  );
}

function BooksBlock() {
  return (
    <section className="oow-block" aria-labelledby="oow-books">
      <h3 id="oow-books">Books I've Read</h3>
      <SkeletonUntilView id="oow-books" label="Loading books">
        <Bookshelf />
      </SkeletonUntilView>
    </section>
  );
}

function YouTubeBlock() {
  return (
    <section className="oow-block" aria-labelledby="oow-youtube">
      <div className="oow-block__head">
        <h3 id="oow-youtube">My YouTube</h3>
        <a className="oow-block__link" href={youtubeChannel.url} target="_blank" rel="noreferrer">
          View my channel ↗<span className="sr-only">: {youtubeChannel.name} (opens in a new tab)</span>
        </a>
      </div>
      <p className="oow-block__note">Things I've made and shared.</p>
      <SkeletonUntilView id="oow-youtube" label="Loading videos">
      <div className="oow-videos">
        {youtubeVideos.map((video) => (
          <a
            className="oow-video"
            key={video.id}
            href={video.url}
            target="_blank"
            rel="noreferrer"
          >
            <span className="oow-video__media">
              <img
                src={video.thumbnail}
                alt=""
                width={video.w}
                height={video.h}
                loading="lazy"
                decoding="async"
              />
              <span className="oow-video__kind">{video.kind === "short" ? "Short" : "Video"}</span>
            </span>
            <span className="oow-video__body">
              {video.title ? (
                <span className="oow-video__title">{video.title}</span>
              ) : (
                <span className="oow-video__title oow-video__title--short">Short</span>
              )}
              {video.tags && (
                <span className="oow-video__tags">
                  {video.tags.slice(0, 4).map((tag) => (
                    <span key={tag}>#{tag}</span>
                  ))}
                </span>
              )}
            </span>
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        ))}
      </div>
      </SkeletonUntilView>
    </section>
  );
}

export function OutsideOfWork() {
  return (
    <section className="outside-of-work section-frame" aria-label="Outside of work">
      <h2>Outside of Work <span className="section-count">{books.length} books · {photos.length} photos · {youtubeVideos.length} videos</span></h2>
      <p className="oow-intro">
        A collection of things I enjoy outside of design — what I watch, photograph, read, and create.
      </p>

      <RecentlyWatched />

      <PhotosBlock />
      <BooksBlock />
      <YouTubeBlock />
    </section>
  );
}

export function OutsideOfWorkPage() {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    document.title = "Outside of Work — Prathamesh";
    window.scrollTo(0, 0);
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div className="site-shell oow-page">
      <ScrollProgress />
      <GoToTop />
      <a className="skip-link" href="#oow-content">Skip to content</a>

      <SiteHeader
        wordmarkHref="#/"
        wordmarkLabel="Back to Prathamesh home"
        wordmarkText={<>← prathamesh</>}
        navLabel="Secondary navigation"
      >
        <a href="#oow-watching">watching</a>
        <a href="#oow-photos">photos</a>
        <a href="#oow-books">books</a>
        <a href="#oow-youtube">youtube</a>
      </SiteHeader>

      <main id="main-content">
        <header className="cs-header section-frame">
          <p className="cs-kicker">Personal archive</p>
          <h1 ref={headingRef} tabIndex={-1}>Outside of Work</h1>
          <p className="cs-meta">
            {books.length} books · {photos.length} photos · {youtubeVideos.length} videos
          </p>
          <p className="cs-summary">
            A collection of things I enjoy outside of design — what I watch, photograph, read, and create.
          </p>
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
            <a href="#/">← back to portfolio</a>
          </p>
          <p className="footer-meta">© 2026 Prathamesh · <a href="#oow-content">top ↑</a></p>
        </footer>
      </main>
    </div>
  );
}
