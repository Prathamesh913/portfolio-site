import { lazy, Suspense, useCallback, useEffect, useState, useRef } from "react";
import { bind } from "cuelume";
import { blogPosts, blogSeries, buildProjects, galleryItems, socialLinks } from "./data";
import type { BlogPost, GalleryItem } from "./data";
import { allCaseStudies, CASE_ORDER } from "./data/caseStudies";
import type { CaseStudy } from "./data/caseStudies";
import { CurrentlySection } from "./components/CurrentlySection";
import { ExperienceSection } from "./components/ExperienceSection";
import { InitialLoader } from "./components/InitialLoader";
import { GithubActivity } from "./components/GithubActivity";
import { HireForm } from "./components/HireForm";
import { ImageLightbox, useImageLightbox } from "./components/ImageLightbox";
import { SkillsSection } from "./components/SkillsSection";
import { ToolkitSection } from "./components/ToolkitSection";
import { SocialIcon } from "./components/SkillIcons";
import { GoToTop, ScrollProgress, SiteHeader } from "./components/SiteHeader";

import { ScrollJumper } from "./components/ScrollJumper";
import { useInViewOnce } from "./lib/useInViewOnce";
import { SkeletonUntilView } from "./lib/skullet";
import { useKeyboardShortcuts } from "./lib/useKeyboardShortcuts";
import { effectiveReducedMotion } from "./lib/preferences";
import { buildSrcSet, SCREEN_VARIANTS, THUMB_VARIANTS } from "./lib/responsive";
import { localizedStatus, translate, useLang, type Lang } from "./lib/i18n";
import {
  galleryTypeLabel,
  localizeBlog,
  localizeCaseStudy,
} from "./data/localized";

const GITHUB_URL = "https://github.com/Prathamesh913";

// Route-level code splitting: the home page ships immediately, while subpage
// components (and their CSS) load on demand.
const CaseStudyPage = lazy(() =>
  import("./components/CaseStudyPage").then((m) => ({ default: m.CaseStudyPage }))
);
const BuildProjectPage = lazy(() =>
  import("./components/BuildProjectPage").then((m) => ({ default: m.BuildProjectPage }))
);
const OutsideOfWorkPage = lazy(() =>
  import("./components/OutsideOfWork").then((m) => ({ default: m.OutsideOfWorkPage }))
);
const SystemPage = lazy(() =>
  import("./components/SystemPage").then((m) => ({ default: m.SystemPage }))
);
const ExperimentsPage = lazy(() =>
  import("./components/ExperimentsPage").then((m) => ({ default: m.ExperimentsPage }))
);

const routeFallback = <div className="route-fallback" aria-busy="true" />;

/** Fade-and-rise a section the first time it scrolls into view. */
function useReveal<T extends Element>() {
  const { ref, inView } = useInViewOnce<T>();
  return { ref, revealClass: inView ? "reveal is-inview" : "reveal" };
}

const caseStudies: Record<string, CaseStudy> = Object.fromEntries(
  allCaseStudies.map((c) => [c.slug, c])
);

const buildProjectsBySlug: Record<string, (typeof buildProjects)[number]> = Object.fromEntries(
  buildProjects.map((p) => [p.slug, p])
);

// Routes resolve from the pathname first (real, crawlable URLs served by
// prerendered shells) and fall back to legacy hash routes (#/work/…), so old
// shared links keep working.
function getCaseSlug(): string | null {
  const pathMatch = window.location.pathname.match(/^\/work\/([a-z0-9-]+)\/?$/);
  if (pathMatch) return pathMatch[1];
  const hashMatch = window.location.hash.match(/^#\/work\/([a-z0-9-]+)/);
  return hashMatch ? hashMatch[1] : null;
}

function isOutsideRoute(): boolean {
  const { pathname, hash } = window.location;
  return pathname === "/outside" || pathname === "/outside/" || hash === "#/outside" || hash === "#/outside-of-work";
}

function isSystemRoute(): boolean {
  const { pathname, hash } = window.location;
  return pathname === "/system" || pathname === "/system/" || hash === "#/system" || hash === "#/design-system";
}

function getExperimentSlug(): string | null {
  const pathMatch = window.location.pathname.match(/^\/experiments\/([a-z0-9-]+)\/?$/);
  if (pathMatch) return pathMatch[1];
  const hashMatch = window.location.hash.match(/^#\/experiments\/([a-z0-9-]+)/);
  return hashMatch ? hashMatch[1] : null;
}

function isExperimentsRoute(): boolean {
  const { pathname, hash } = window.location;
  return pathname === "/experiments" || pathname === "/experiments/" || hash === "#/experiments" || getExperimentSlug() !== null;
}

function isNonEmpty(value: string | undefined): value is string {
  return !!value && value.trim().length > 0 && value.trim().toLowerCase() !== "placeholder";
}

type ArchiveView = "gallery" | "blogs";

// Honest local time — the one fact about "now" this page can always show,
// and the reason a message lands fastest at certain hours. Pure instrument:
// no words, no status copy.
function LocalClock() {
  const [time, setTime] = useState(() =>
    new Intl.DateTimeFormat("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "Asia/Kolkata",
    }).format(new Date())
  );
  useEffect(() => {
    const id = setInterval(
      () =>
        setTime(
          new Intl.DateTimeFormat("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
            timeZone: "Asia/Kolkata",
          }).format(new Date())
        ),
      15_000
    );
    return () => clearInterval(id);
  }, []);
  const lang = useLang();
  return (
    <span className="footer-clock" title={translate(lang, "footer.clockTitle")}>
      IST {time}
    </span>
  );
}

function getArchiveView(): ArchiveView {
  return new URLSearchParams(window.location.search).get("view") === "blogs" ? "blogs" : "gallery";
}

function formatBlogDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(
    new Date(`${iso}T00:00:00`)
  );
}

function BlogCard({ post }: { post: BlogPost }) {
  const lang = useLang();
  return (
    <article className="coll-card">
      {post.image && (
        <img
          className="coll-cover"
          src={post.image.src}
          srcSet={buildSrcSet(post.image.src, post.image.w, THUMB_VARIANTS)}
          sizes="(max-width: 600px) 85vw, 320px"
          alt={post.image.alt}
          loading="lazy"
          decoding="async"
          width={post.image.w ?? 600}
          height={post.image.h ?? 400}
        />
      )}
      <p className="coll-meta">
        {formatBlogDate(post.date)}
        {post.readingTime ? ` · ${post.readingTime} min read` : ""}
      </p>
      <h4 className="coll-title">{post.title}</h4>
      <p className="coll-desc">{post.description}</p>
      <p className="coll-tags">
        {post.tags.slice(0, 3).map((tag) => <span key={tag}>#{tag} </span>)}
      </p>
      <p className="coll-links">
        <a href={post.url} target="_blank" rel="noreferrer">
          {translate(lang, "blog.readMedium")} ↗<span className="sr-only">: {post.title} {translate(lang, "card.openTab")}</span>
        </a>
      </p>
    </article>
  );
}

function galleryMeta(item: GalleryItem, lang: Lang): string {
  return [galleryTypeLabel(lang, item.type), item.device].filter((part): part is string => !!part).join(" · ");
}

function GallerySection() {
  const lang = useLang();
  const galleryEntries = galleryItems.map((item) => ({
    src: item.image.src,
    alt: item.image.alt,
    w: item.image.w,
    h: item.image.h,
    title: item.title,
    meta: galleryMeta(item, lang),
  }));
  const lightbox = useImageLightbox("gallery-thumb");

  return (
    <div>
      <p className="gallery-note">{translate(lang, "gallery.note")}</p>
      <div className="gallery-strip" role="group" tabIndex={0} aria-label={translate(lang, "gallery.stripAria", { n: galleryItems.length })}>
        {galleryItems.map((item, i) => (
          <figure className="gallery-card" key={item.id}>
            <button
              type="button"
              id={`gallery-thumb-${i}`}
              className="gallery-thumb"
              aria-haspopup="dialog"
              aria-label={translate(lang, "gallery.openAria", { title: item.title })}
              data-cuelume-navigate
              onClick={() => lightbox.open(i)}
            >
              <img
                src={item.image.src}
                srcSet={buildSrcSet(item.image.src, item.image.w, SCREEN_VARIANTS)}
                sizes="(max-width: 600px) 58vw, 304px"
                alt=""
                loading="lazy"
                decoding="async"
                width={item.image.w}
                height={item.image.h}
              />
            </button>
            <figcaption>
              <span className="gallery-title">{item.title}</span>
              <span className="gallery-meta">{galleryMeta(item, lang)}</span>
            </figcaption>
          </figure>
        ))}
      </div>
      {lightbox.index !== null && (
        <ImageLightbox
          entries={galleryEntries}
          index={lightbox.index}
          onClose={lightbox.close}
          onNavigate={lightbox.navigate}
        />
      )}
    </div>
  );
}

function App() {
  const lang = useLang();
  const [booted, setBooted] = useState(() => {
    try { return sessionStorage.getItem("portfolio-booted") !== "1"; }
    catch { return true; }
  });
  const handleBootDone = useCallback(() => {
    try { sessionStorage.setItem("portfolio-booted", "1"); } catch { }
    setBooted(false);
  }, []);

  // Wire the declarative sound bindings once; bind() handles elements added
  // later, and returns an unbind for StrictMode's double-mount.
  useEffect(() => bind(), []);

  const caseProjects = CASE_ORDER.map((slug) => caseStudies[slug]).filter((c): c is CaseStudy => !!c).map((c) => localizeCaseStudy(lang, c));
  const localizedPosts = blogPosts.map((post) => localizeBlog(lang, post));
  const toolProjects = buildProjects;
  // Contact row: GitHub first, then whatever social/resume links have URLs.
  const contactLinks = [
    { label: "Github", href: GITHUB_URL, note: "GitHub profile" },
    ...socialLinks.filter((link) => link.href),
  ];
  const [activeSection, setActiveSection] = useState<string>("top");
  const [caseSlug, setCaseSlug] = useState<string | null>(getCaseSlug());
  const [outsideRoute, setOutsideRoute] = useState<boolean>(isOutsideRoute());
  const [systemRoute, setSystemRoute] = useState<boolean>(isSystemRoute());
  const [experimentsRoute, setExperimentsRoute] = useState<boolean>(isExperimentsRoute());
  const [experimentSlug, setExperimentSlug] = useState<string | null>(getExperimentSlug());
  const [archiveView, setArchiveView] = useState<ArchiveView>(getArchiveView);

  const revealWork = useReveal<HTMLElement>();
  const revealArchive = useReveal<HTMLElement>();
  const revealExperience = useReveal<HTMLElement>();
  const revealSkills = useReveal<HTMLElement>();
  const revealContact = useReveal<HTMLElement>();
  // Keyboard instruments: t theme, w/a/e/c sections.
  useKeyboardShortcuts();

  const [displayedArchiveView, setDisplayedArchiveView] = useState<ArchiveView>(archiveView);
  const [archiveLeaving, setArchiveLeaving] = useState(false);
  const archiveTimerRef = useRef<number | null>(null);
  useEffect(() => () => {
    if (archiveTimerRef.current !== null) window.clearTimeout(archiveTimerRef.current);
  }, []);

  const toggleArchiveView = (view: ArchiveView) => {
    setArchiveView(view);
    const url = new URL(window.location.href);
    if (view === "gallery") url.searchParams.delete("view");
    else url.searchParams.set("view", "blogs");
    history.replaceState(null, "", url.pathname + url.search + url.hash);
    if (view === displayedArchiveView) {
      if (archiveTimerRef.current !== null) {
        window.clearTimeout(archiveTimerRef.current);
        archiveTimerRef.current = null;
      }
      setArchiveLeaving(false);
      return;
    }
    if (effectiveReducedMotion()) {
      setDisplayedArchiveView(view);
      return;
    }
    if (archiveTimerRef.current !== null) window.clearTimeout(archiveTimerRef.current);
    setArchiveLeaving(true);
    archiveTimerRef.current = window.setTimeout(() => {
      setDisplayedArchiveView(view);
      setArchiveLeaving(false);
      archiveTimerRef.current = null;
    }, 140);
  };

  useEffect(() => {
    const onRouteChange = () => {
      const slug = getCaseSlug();
      const outside = isOutsideRoute();
      const system = isSystemRoute();
      const experiments = isExperimentsRoute();
      setCaseSlug(slug);
      setOutsideRoute(outside);
      setSystemRoute(system);
      setExperimentsRoute(experiments);
      setExperimentSlug(getExperimentSlug());
      // Only subpages reset scroll; in-page anchors (#work, #cs-overview)
      // keep the reader where they are.
      if (slug || outside || system || experiments) window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onRouteChange);
    window.addEventListener("popstate", onRouteChange);
    return () => {
      window.removeEventListener("hashchange", onRouteChange);
      window.removeEventListener("popstate", onRouteChange);
    };
  }, []);

  useEffect(() => {
    // Subpages set their own title; restore the default on home.
    if (
      !outsideRoute &&
      !systemRoute &&
      !experimentsRoute &&
      (!caseSlug || (!caseStudies[caseSlug] && !buildProjectsBySlug[caseSlug]))
    ) {
      document.title = "Prathamesh | Design, build, explore";
    }
  }, [caseSlug, outsideRoute, systemRoute, experimentsRoute]);

  useEffect(() => {
    if (
      systemRoute ||
      outsideRoute ||
      experimentsRoute ||
      (caseSlug && (caseStudies[caseSlug] || buildProjectsBySlug[caseSlug]))
    )
      return;
    const ids = ["work", "archive", "experience", "contact"];
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActiveSection(entry.target.id);
        }
      },
      { rootMargin: "-30% 0px -60% 0px", threshold: 0 }
    );
    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [caseSlug, outsideRoute, systemRoute, experimentsRoute]);

  if (experimentsRoute) {
    return (
      <>
        {booted && <InitialLoader onDone={handleBootDone} />}
        <Suspense fallback={routeFallback}>
          <ExperimentsPage slug={experimentSlug} />
        </Suspense>
      </>
    );
  }

  if (systemRoute) {
    return (
      <>
        {booted && <InitialLoader onDone={handleBootDone} />}
        <Suspense fallback={routeFallback}>
          <SystemPage />
        </Suspense>
      </>
    );
  }

  if (outsideRoute) {
    return (
      <>
        {booted && <InitialLoader onDone={handleBootDone} />}
        <Suspense fallback={routeFallback}>
          <OutsideOfWorkPage />
        </Suspense>
      </>
    );
  }

  if (caseSlug && caseStudies[caseSlug]) {
    return (
      <>
        {booted && <InitialLoader onDone={handleBootDone} />}
        <Suspense fallback={routeFallback}>
          <CaseStudyPage key={`${caseSlug}-${lang}`} data={localizeCaseStudy(lang, caseStudies[caseSlug])} />
        </Suspense>
      </>
    );
  }

  if (caseSlug && buildProjectsBySlug[caseSlug]) {
    return (
      <>
        {booted && <InitialLoader onDone={handleBootDone} />}
        <Suspense fallback={routeFallback}>
          <BuildProjectPage key={caseSlug} project={buildProjectsBySlug[caseSlug]} />
        </Suspense>
      </>
    );
  }

  return (
    <>
      {booted && <InitialLoader onDone={handleBootDone} />}
      <div className="site-shell home-page">
        <ScrollProgress />
        <GoToTop />
        <ScrollJumper ready={!booted} />

        <SiteHeader
          wordmarkHref="#top"
          wordmarkLabel={translate(lang, "aria.home")}
          wordmarkText="prathamesh"
          navLabel={translate(lang, "nav.primary")}
        >
          <a href="#work" className={activeSection === "work" ? "is-active" : ""} data-shortcut="w" aria-keyshortcuts="w">{translate(lang, "nav.work")}</a>
          <a href="#archive" className={activeSection === "archive" ? "is-active" : ""} data-shortcut="a" aria-keyshortcuts="a">{translate(lang, "nav.archive")}</a>
          <a href="#experience" className={activeSection === "experience" ? "is-active" : ""} data-shortcut="e" aria-keyshortcuts="e">{translate(lang, "nav.experience")}</a>
          <span className="site-nav__sep" aria-hidden="true" />
          <a href="/outside" data-shortcut="o" aria-keyshortcuts="o">{translate(lang, "nav.outside")}</a>
          <a href="#contact" className={activeSection === "contact" ? "is-active" : ""} data-shortcut="c" aria-keyshortcuts="c">{translate(lang, "nav.contact")}</a>
        </SiteHeader>

        <main id="main-content">
          <section className="intro section-frame" id="top">
            <h1>Prathamesh Jadhav</h1>
            <p>{translate(lang, "intro.tagline")}</p>
          </section>

          <CurrentlySection />

          <GithubActivity />

          <section className={`work section-frame ${revealWork.revealClass}`} ref={revealWork.ref} id="work" aria-label={translate(lang, "work.heading")}>
            <h2>{translate(lang, "work.heading")} <span className="section-count">{translate(lang, "work.count", { cases: caseProjects.length, tools: toolProjects.length })}</span></h2>
            <p className="work-index-note">{translate(lang, "work.note")}</p>

            <div className="collections-strip" role="group" tabIndex={0} aria-label={translate(lang, "work.stripAria", { n: caseProjects.length })}>
              {caseProjects.map((cs) => {
                const preview = cs.galleries[0]?.screens[0];
                const isExploration = cs.kind === "exploration";
                const context = isExploration ? translate(lang, "card.independent") : cs.company;
                const kindLabel = isExploration ? translate(lang, "card.exploration") : translate(lang, "card.caseStudy");
                const actionLabel = isExploration ? translate(lang, "card.viewExploration") : translate(lang, "card.readCaseStudy");
                const href = `/work/${cs.slug}`;
                return (
                  <article className="coll-card coll-card--project" key={cs.slug} id={cs.slug}>
                    {preview && (
                      <a className="coll-media coll-media--link" href={href} aria-label={translate(lang, "card.openProject", { title: cs.title, kind: kindLabel })}>
                        <img
                          className="coll-cover coll-project-cover"
                          src={preview.src}
                          srcSet={buildSrcSet(preview.src, preview.w, SCREEN_VARIANTS)}
                          sizes="(max-width: 600px) 60vw, 344px"
                          alt=""
                          loading="lazy"
                          decoding="async"
                          width={preview.w}
                          height={preview.h}
                        />
                        <span className="coll-media__cta" aria-hidden="true">View <span className="coll-link__arrow">→</span></span>
                      </a>
                    )}
                    <h3 className="coll-title"><a className="work-title-link" href={href}>{cs.title}</a></h3>
                    <p className="coll-meta">{context} · {cs.year} · {localizedStatus(lang, cs.status)}</p>
                    <p className="coll-desc">{cs.cardSummary ?? cs.summary}</p>
                    <p className="coll-links">
                      <a className="coll-link coll-link--primary" href={href}>
                        {actionLabel}<span className="coll-link__arrow" aria-hidden="true">→</span>
                      </a>
                      {cs.marketplaceUrl && (
                        <a href={cs.marketplaceUrl} target="_blank" rel="noreferrer">
                          {translate(lang, "card.marketplace")} ↗<span className="sr-only">: {cs.title} {translate(lang, "card.openTab")}</span>
                        </a>
                      )}
                    </p>
                  </article>
                );
              })}
            </div>

            <h3 className="work-group-label">{translate(lang, "work.playground")}</h3>
            <div className="collections-strip" role="group" tabIndex={0} aria-label={translate(lang, "work.playgroundAria", { n: toolProjects.length })}>
              {toolProjects.map((project) => {
                const primaryHref = project.liveUrl ?? project.marketplaceUrl;
                const primaryLabel = project.liveUrl ? translate(lang, "card.visit") : translate(lang, "card.viewMarketplace");
                const primaryArrow = project.liveUrl ? "↗" : "→";
                const secondary = [
                  project.repositoryUrl && {
                    href: project.repositoryUrl,
                    label: translate(lang, "card.github"),
                    note: `${project.title} repository`,
                  },
                  project.marketplaceUrl &&
                  project.marketplaceUrl !== primaryHref && {
                    href: project.marketplaceUrl,
                    label: translate(lang, "card.marketplace"),
                    note: `${project.title} on the Omarchy marketplace`,
                  },
                ].filter((link): link is { href: string; label: string; note: string } => !!link);
                return (
                  <article className="coll-card" key={project.slug} id={project.slug}>
                    {project.cover && !project.cover.src.includes("/placeholder/") && (
                      <span className="coll-media">
                        <img
                          className="coll-cover coll-project-cover"
                          src={project.cover.src}
                          srcSet={buildSrcSet(project.cover.src, project.cover.w, THUMB_VARIANTS)}
                          sizes="(max-width: 600px) 72vw, 328px"
                          alt=""
                          loading="lazy"
                          decoding="async"
                          width={project.cover.w}
                          height={project.cover.h}
                        />
                      </span>
                    )}
                    <h3 className="coll-title"><a className="work-title-link" href={`/work/${project.slug}`}>{project.title}</a></h3>
                    <p className="coll-meta">
                      {translate(lang, "card.independent")}{isNonEmpty(project.year) ? ` · ${project.year}` : ""} · {localizedStatus(lang, project.statusLabel)}
                    </p>
                    <p className="coll-desc">{project.cardSummary ?? project.tagline ?? project.description}</p>
                    {(primaryHref || secondary.length > 0) && (
                      <p className="coll-links">
                        {primaryHref && (
                          <a className="coll-link coll-link--primary" href={primaryHref} target="_blank" rel="noreferrer">
                            {primaryLabel}<span className="coll-link__arrow" aria-hidden="true">{primaryArrow}</span>
                            <span className="sr-only"> {translate(lang, "card.openTab")}</span>
                          </a>
                        )}
                        {secondary.map((link) => (
                          <a key={link.label} href={link.href} target="_blank" rel="noreferrer">
                            {link.label} ↗<span className="sr-only">: {link.note} {translate(lang, "card.openTab")}</span>
                          </a>
                        ))}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          </section>

          <section className={`collections section-frame ${revealArchive.revealClass}`} ref={revealArchive.ref} id="archive" aria-label={translate(lang, "archive.heading")}>
            <div className="collections-head">
              <h2>{translate(lang, "archive.heading")} <span className="section-count">{translate(lang, "archive.count", { n: galleryItems.length, m: blogPosts.length })}</span></h2>
              <div className="collections-toggle" role="group" aria-label={translate(lang, "archive.switchAria")}>
                <button type="button" aria-pressed={archiveView === "gallery"} data-cuelume-select onClick={() => toggleArchiveView("gallery")}>{translate(lang, "archive.gallery")}</button>
                <button type="button" aria-pressed={archiveView === "blogs"} data-cuelume-select onClick={() => toggleArchiveView("blogs")}>{translate(lang, "archive.blogs")}</button>
              </div>
            </div>

            {displayedArchiveView === "gallery" ? (
              <div className={`archive-panel${archiveLeaving ? " is-leaving" : ""}`} key="gallery">
                <GallerySection />
              </div>
            ) : (
              <div className={`archive-panel${archiveLeaving ? " is-leaving" : ""}`} key="blogs">
                {(() => {
                  const seriesPosts = localizedPosts.filter((p) => p.series === "enterprise-ux").sort((a, b) => (a.seriesOrder ?? 0) - (b.seriesOrder ?? 0));
                  const standalonePosts = localizedPosts.filter((p) => !p.series).sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
                  return (
                    <>
                      <h3 className="blog-series-label">{blogSeries["enterprise-ux"]}<span> · {translate(lang, "archive.seriesMeta", { n: seriesPosts.length })}</span></h3>
                      <div className="collections-strip" role="group" tabIndex={0} aria-label={translate(lang, "archive.enterpriseAria", { n: seriesPosts.length })}>
                        {seriesPosts.map((post) => <BlogCard key={post.slug} post={post} />)}
                      </div>
                      <h3 className="blog-series-label">{translate(lang, "archive.articles")}<span> · {standalonePosts.length}</span></h3>
                      <div className="collections-strip" role="group" tabIndex={0} aria-label={translate(lang, "archive.articlesAria", { n: standalonePosts.length })}>
                        {standalonePosts.map((post) => <BlogCard key={post.slug} post={post} />)}
                      </div>
                    </>
                  );
                })()}
              </div>
            )}
          </section>

          <div id="experience" className="experience-anchor" aria-hidden="true" />

          <section className={`experience section-frame ${revealExperience.revealClass}`} ref={revealExperience.ref} aria-label={translate(lang, "experience.heading")}>
            <h2>{translate(lang, "experience.heading")}</h2>
            {/* Below-fold static list: measured skeleton until first view. */}
            <SkeletonUntilView id="experience" label={`${translate(lang, "aria.loading")} ${translate(lang, "experience.heading")}`}>
              <ExperienceSection />
            </SkeletonUntilView>
          </section>

          <section className={`skills section-frame ${revealSkills.revealClass}`} ref={revealSkills.ref} aria-label={translate(lang, "skills.heading")}>
            <h2>{translate(lang, "skills.heading")}</h2>
            <SkillsSection />
          </section>

          <section className="toolkit section-frame" aria-label={translate(lang, "toolkit.aria")}>
            <h2>{translate(lang, "toolkit.heading")}</h2>
            <ToolkitSection />
          </section>

          <footer className={`site-footer section-frame ${revealContact.revealClass}`} ref={revealContact.ref} id="contact">
            <HireForm />

            <div className="contact-links">
              <h3 className="contact-links__title">{translate(lang, "contact.reachTitle")}</h3>
              <div className="skill-chips">
                {contactLinks.map((link) => (
                  <a className="skill-chip" href={link.href} target="_blank" rel="noreferrer" key={link.label} data-cuelume-tap>
                    <span className="skill-chip__icon" aria-hidden="true"><SocialIcon name={link.label} /></span>
                    {link.label}
                    <span className="sr-only">: {link.note} {translate(lang, "card.openTab")}</span>
                  </a>
                ))}
              </div>
            </div>

            <p className="footer-meta">
              <LocalClock /> · <span className="footer-keys">{translate(lang, "footer.keys")}</span>
            </p>
            <p className="footer-meta">
              © 2026 Prathamesh · <a href="#top">{translate(lang, "footer.top")} ↑</a> ·{" "}
              <a href="/system">{translate(lang, "footer.system")}</a> ·{" "}
              <a href="/experiments">Experiments</a> ·{" "}
              <button
                type="button"
                className="footer-play"
                data-cuelume-tap
                onClick={() => window.dispatchEvent(new CustomEvent("portfolio:play-game"))}
              >
                {translate(lang, "footer.play")}
              </button>
            </p>
          </footer>
        </main>
      </div>
    </>
  );
}

export default App;
