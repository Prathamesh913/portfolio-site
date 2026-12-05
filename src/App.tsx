import { useCallback, useEffect, useState } from "react";
import { bind } from "cuelume";
import { blogPosts, blogSeries, buildProjects, galleryItems, socialLinks } from "./data";
import type { BlogPost, GalleryItem } from "./data";
import { allCaseStudies, CASE_ORDER } from "./data/caseStudies";
import type { CaseStudy } from "./data/caseStudies";
import { CaseStudyPage } from "./components/CaseStudyPage";
import { BuildProjectPage } from "./components/BuildProjectPage";
import { CurrentlySection } from "./components/CurrentlySection";
import { ExperienceSection } from "./components/ExperienceSection";
import { InitialLoader } from "./components/InitialLoader";
import { GithubActivity } from "./components/GithubActivity";
import { HireForm } from "./components/HireForm";
import { ImageLightbox, useImageLightbox } from "./components/ImageLightbox";
import { OutsideOfWorkPage } from "./components/OutsideOfWork";
import { SkillsSection } from "./components/SkillsSection";
import { SystemPage } from "./components/SystemPage";
import { ToolkitSection } from "./components/ToolkitSection";
import { SocialIcon } from "./components/SkillIcons";
import { GoToTop, ScrollProgress, SiteHeader } from "./components/SiteHeader";

import { ScrollJumper } from "./components/ScrollJumper";
import { useInViewOnce } from "./lib/useInViewOnce";
import { SkeletonUntilView } from "./lib/skullet";
import { useKeyboardShortcuts } from "./lib/useKeyboardShortcuts";

const GITHUB_URL = "https://github.com/Prathamesh913";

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

function getCaseSlug(): string | null {
  const hash = window.location.hash;
  const match = hash.match(/^#\/work\/([a-z0-9-]+)/);
  return match ? match[1] : null;
}

function isOutsideRoute(): boolean {
  const hash = window.location.hash;
  return hash === "#/outside" || hash === "#/outside-of-work";
}

function isSystemRoute(): boolean {
  const hash = window.location.hash;
  return hash === "#/system" || hash === "#/design-system";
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
  return (
    <span className="footer-clock" title="My local time (IST)">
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
  return (
    <article className="coll-card" role="listitem">
      {post.image && (
        <img className="coll-cover" src={post.image.src} alt={post.image.alt} loading="lazy" decoding="async" width={600} height={400} />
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
          Read on Medium ↗<span className="sr-only">: {post.title} (opens in a new tab)</span>
        </a>
      </p>
    </article>
  );
}

function galleryMeta(item: GalleryItem): string {
  return [item.type, item.device].filter((part): part is string => !!part).join(" · ");
}

function GallerySection() {
  const galleryEntries = galleryItems.map((item) => ({
    src: item.image.src,
    alt: item.image.alt,
    w: item.image.w,
    h: item.image.h,
    title: item.title,
    meta: galleryMeta(item),
    description: item.description,
  }));
  const lightbox = useImageLightbox("gallery-thumb");

  return (
    <div>
      <p className="gallery-note">Select any image for a larger view.</p>
      <div className="gallery-strip" role="list" tabIndex={0} aria-label={`Gallery: scrollable list, ${galleryItems.length} UI screenshots`}>
        {galleryItems.map((item, i) => (
          <figure className="gallery-card" role="listitem" key={item.id}>
            <button
              type="button"
              id={`gallery-thumb-${i}`}
              className="gallery-thumb"
              aria-haspopup="dialog"
              aria-label={`Open larger view: ${item.title}`}
              data-cuelume-navigate
              onClick={() => lightbox.open(i)}
            >
              <img
                src={item.image.src}
                alt=""
                loading="lazy"
                decoding="async"
                width={item.image.w}
                height={item.image.h}
              />
            </button>
            <figcaption>
              <span className="gallery-title">{item.title}</span>
              <span className="gallery-meta">{galleryMeta(item)}</span>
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

  const caseProjects = CASE_ORDER.map((slug) => caseStudies[slug]).filter((c): c is CaseStudy => !!c);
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
  const [archiveView, setArchiveView] = useState<ArchiveView>(getArchiveView);

  const revealWork = useReveal<HTMLElement>();
  const revealArchive = useReveal<HTMLElement>();
  const revealExperience = useReveal<HTMLElement>();
  const revealSkills = useReveal<HTMLElement>();
  const revealContact = useReveal<HTMLElement>();
  // Keyboard instruments: t theme, w/a/e/c sections.
  useKeyboardShortcuts();

  const toggleArchiveView = (view: ArchiveView) => {
    setArchiveView(view);
    const url = new URL(window.location.href);
    if (view === "gallery") url.searchParams.delete("view");
    else url.searchParams.set("view", "blogs");
    history.replaceState(null, "", url.pathname + url.search + url.hash);
  };

  useEffect(() => {
    const onHashChange = () => {
      const hash = window.location.hash;
      // In-page anchors (e.g. "#cs-overview" from the skip link) are not
      // routes — ignore them so they don't unload the current page.
      if (hash && !hash.startsWith("#/") && hash !== "#") return;
      setCaseSlug(getCaseSlug());
      setOutsideRoute(isOutsideRoute());
      setSystemRoute(isSystemRoute());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    // Subpages set their own title; restore the default on home.
    if (
      !outsideRoute &&
      !systemRoute &&
      (!caseSlug || (!caseStudies[caseSlug] && !buildProjectsBySlug[caseSlug]))
    ) {
      document.title = "Prathamesh | Design, build, explore";
    }
  }, [caseSlug, outsideRoute, systemRoute]);

  useEffect(() => {
    if (
      systemRoute ||
      outsideRoute ||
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
  }, [caseSlug, outsideRoute, systemRoute]);

  if (systemRoute) {
    return (
      <>
        {booted && <InitialLoader onDone={handleBootDone} />}
        <SystemPage />
      </>
    );
  }

  if (outsideRoute) {
    return (
      <>
        {booted && <InitialLoader onDone={handleBootDone} />}
        <OutsideOfWorkPage />
      </>
    );
  }

  if (caseSlug && caseStudies[caseSlug]) {
    return (
      <>
        {booted && <InitialLoader onDone={handleBootDone} />}
        <CaseStudyPage key={caseSlug} data={caseStudies[caseSlug]} />
      </>
    );
  }

  if (caseSlug && buildProjectsBySlug[caseSlug]) {
    return (
      <>
        {booted && <InitialLoader onDone={handleBootDone} />}
        <BuildProjectPage key={caseSlug} project={buildProjectsBySlug[caseSlug]} />
      </>
    );
  }

  return (
    <>
      {booted && <InitialLoader onDone={handleBootDone} />}
      <div className="site-shell">
        <ScrollProgress />
        <GoToTop />
        <ScrollJumper ready={!booted} />
        <a className="skip-link" href="#work">Skip to work</a>

        <SiteHeader
          wordmarkHref="#top"
          wordmarkLabel="Prathamesh home"
          wordmarkText="prathamesh"
          navLabel="Primary navigation"
        >
          <a href="#work" className={activeSection === "work" ? "is-active" : ""} data-shortcut="w" aria-keyshortcuts="w">work</a>
          <a href="#archive" className={activeSection === "archive" ? "is-active" : ""} data-shortcut="a" aria-keyshortcuts="a">archive</a>
          <a href="#experience" className={activeSection === "experience" ? "is-active" : ""} data-shortcut="e" aria-keyshortcuts="e">experience</a>
          <a href="#/outside">outside</a>
          <a href="#contact" className={activeSection === "contact" ? "is-active" : ""} data-shortcut="c" aria-keyshortcuts="c">contact</a>
        </SiteHeader>

        <main id="main-content">
          <section className="intro section-frame" id="top">
            <h1>Prathamesh Jadhav</h1>
            <p>I design interfaces for operational software and build small tools.</p>
          </section>

          <CurrentlySection />

          <GithubActivity />

          <section className={`work section-frame ${revealWork.revealClass}`} ref={revealWork.ref} id="work" aria-label="Work">
            <h2>Work <span className="section-count">{caseProjects.length} case studies · {toolProjects.length} tools</span></h2>
            <p className="work-index-note">Shipped products, client work, and independent explorations.</p>

            <div className="collections-strip" role="list" tabIndex={0} aria-label={`Case studies: scrollable list, ${caseProjects.length} projects`}>
              {caseProjects.map((cs) => {
                const preview = cs.galleries[0]?.screens[0];
                const isExploration = cs.kind === "exploration";
                const context = isExploration ? "Independent" : cs.company;
                const kindLabel = isExploration ? "exploration" : "case study";
                const actionLabel = isExploration ? "View exploration" : "Read case study";
                const href = `#/work/${cs.slug}`;
                return (
                  <article className="coll-card coll-card--project" role="listitem" key={cs.slug} id={cs.slug}>
                    {preview && (
                      <a className="coll-media coll-media--link" href={href} aria-label={`Open ${cs.title} ${kindLabel}`}>
                        <img className="coll-cover coll-project-cover" src={preview.src} alt="" loading="lazy" decoding="async" width={preview.w} height={preview.h} />
                        <span className="coll-media__cta" aria-hidden="true">View <span className="coll-link__arrow">→</span></span>
                      </a>
                    )}
                    <h3 className="coll-title"><a className="work-title-link" href={href}>{cs.title}</a></h3>
                    <p className="coll-meta">{context} · {cs.year} · {cs.status}</p>
                    <p className="coll-desc">{cs.cardSummary ?? cs.summary}</p>
                    <p className="coll-links">
                      <a className="coll-link coll-link--primary" href={href}>
                        {actionLabel}<span className="coll-link__arrow" aria-hidden="true">→</span>
                      </a>
                      {cs.marketplaceUrl && (
                        <a href={cs.marketplaceUrl} target="_blank" rel="noreferrer">
                          Marketplace ↗<span className="sr-only">: {cs.title} on the Omarchy marketplace (opens in a new tab)</span>
                        </a>
                      )}
                    </p>
                  </article>
                );
              })}
            </div>

            <h3 className="work-group-label">Playground</h3>
            <div className="collections-strip" role="list" tabIndex={0} aria-label={`Playground: scrollable list, ${toolProjects.length} tools`}>
              {toolProjects.map((project) => {
                const primaryHref = project.liveUrl ?? project.marketplaceUrl;
                const primaryLabel = project.liveUrl ? "Visit" : "View marketplace";
                const primaryArrow = project.liveUrl ? "↗" : "→";
                const secondary = [
                  project.repositoryUrl && {
                    href: project.repositoryUrl,
                    label: "GitHub",
                    note: `${project.title} repository`,
                  },
                  project.marketplaceUrl &&
                  project.marketplaceUrl !== primaryHref && {
                    href: project.marketplaceUrl,
                    label: "Marketplace",
                    note: `${project.title} on the Omarchy marketplace`,
                  },
                ].filter((link): link is { href: string; label: string; note: string } => !!link);
                return (
                  <article className="coll-card" role="listitem" key={project.slug} id={project.slug}>
                    {project.cover && !project.cover.src.includes("/placeholder/") && (
                      <span className="coll-media">
                        <img className="coll-cover coll-project-cover" src={project.cover.src} alt="" loading="lazy" decoding="async" />
                      </span>
                    )}
                    <h3 className="coll-title"><a className="work-title-link" href={`#/work/${project.slug}`}>{project.title}</a></h3>
                    <p className="coll-meta">
                      Independent{isNonEmpty(project.year) ? ` · ${project.year}` : ""} · {project.statusLabel}
                    </p>
                    <p className="coll-desc">{project.cardSummary ?? project.tagline ?? project.description}</p>
                    {(primaryHref || secondary.length > 0) && (
                      <p className="coll-links">
                        {primaryHref && (
                          <a className="coll-link coll-link--primary" href={primaryHref} target="_blank" rel="noreferrer">
                            {primaryLabel}<span className="coll-link__arrow" aria-hidden="true">{primaryArrow}</span>
                            <span className="sr-only"> (opens in a new tab)</span>
                          </a>
                        )}
                        {secondary.map((link) => (
                          <a key={link.label} href={link.href} target="_blank" rel="noreferrer">
                            {link.label} ↗<span className="sr-only">: {link.note} (opens in a new tab)</span>
                          </a>
                        ))}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          </section>

          <section className={`collections section-frame ${revealArchive.revealClass}`} ref={revealArchive.ref} id="archive" aria-label="Archive">
            <div className="collections-head">
              <h2>Archive <span className="section-count">{galleryItems.length} images · {blogPosts.length} posts</span></h2>
              <div className="collections-toggle" role="group" aria-label="Switch between gallery and blogs">
                <button type="button" aria-pressed={archiveView === "gallery"} data-cuelume-select onClick={() => toggleArchiveView("gallery")}>Gallery</button>
                <button type="button" aria-pressed={archiveView === "blogs"} data-cuelume-select onClick={() => toggleArchiveView("blogs")}>Blogs</button>
              </div>
            </div>

            {archiveView === "gallery" ? (
              <div className="archive-panel" key="gallery">
                <GallerySection />
              </div>
            ) : (
              <div className="archive-panel" key="blogs">
                {(() => {
                  const seriesPosts = blogPosts.filter((p) => p.series === "enterprise-ux").sort((a, b) => (a.seriesOrder ?? 0) - (b.seriesOrder ?? 0));
                  const standalonePosts = blogPosts.filter((p) => !p.series).sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
                  return (
                    <>
                      <h3 className="blog-series-label">{blogSeries["enterprise-ux"]}<span> · series · {seriesPosts.length} parts</span></h3>
                      <div className="collections-strip" role="list" tabIndex={0} aria-label={`Enterprise UX series: scrollable list, ${seriesPosts.length} articles`}>
                        {seriesPosts.map((post) => <BlogCard key={post.slug} post={post} />)}
                      </div>
                      <h3 className="blog-series-label">Articles<span> · {standalonePosts.length}</span></h3>
                      <div className="collections-strip" role="list" tabIndex={0} aria-label={`Articles: scrollable list, ${standalonePosts.length} articles`}>
                        {standalonePosts.map((post) => <BlogCard key={post.slug} post={post} />)}
                      </div>
                    </>
                  );
                })()}
              </div>
            )}
          </section>

          <div id="experience" className="experience-anchor" aria-hidden="true" />

          <section className={`experience section-frame ${revealExperience.revealClass}`} ref={revealExperience.ref} aria-label="Experience">
            <h2>Experience</h2>
            {/* Below-fold static list: measured skeleton until first view. */}
            <SkeletonUntilView id="experience" label="Loading experience">
              <ExperienceSection />
            </SkeletonUntilView>
          </section>

          <section className={`skills section-frame ${revealSkills.revealClass}`} ref={revealSkills.ref} aria-label="Skills">
            <h2>Skills</h2>
            <SkillsSection />
          </section>

          <section className="toolkit section-frame" aria-label="Current toolkit">
            <h2>Toolkit</h2>
            <ToolkitSection />
          </section>

          <footer className={`site-footer section-frame ${revealContact.revealClass}`} ref={revealContact.ref} id="contact">
            <HireForm />

            <div className="contact-links">
              <h3 className="contact-links__title">reach out to me at</h3>
              <div className="skill-chips">
                {contactLinks.map((link) => (
                  <a className="skill-chip" href={link.href} target="_blank" rel="noreferrer" key={link.label} data-cuelume-tap>
                    <span className="skill-chip__icon" aria-hidden="true"><SocialIcon name={link.label} /></span>
                    {link.label}
                    <span className="sr-only">: {link.note} (opens in a new tab)</span>
                  </a>
                ))}
              </div>
            </div>

            <p className="footer-meta">
              <LocalClock /> · <span className="footer-keys">t theme · w/a/e/c sections · ← → images</span>
            </p>
            <p className="footer-meta">
              © 2026 Prathamesh · <a href="#top">top ↑</a> ·{" "}
              <a href="#/system">the system</a> ·{" "}
              <button
                type="button"
                className="footer-play"
                data-cuelume-tap
                onClick={() => window.dispatchEvent(new CustomEvent("portfolio:play-game"))}
              >
                play mini-game
              </button>
            </p>
          </footer>
        </main>
      </div>
    </>
  );
}

export default App;
