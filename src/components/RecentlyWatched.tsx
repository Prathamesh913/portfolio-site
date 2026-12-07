import type { RecentItem } from "../lib/trakt";
import { recentTitle, useRecentWatched } from "../lib/traktStore";
import { Skeleton } from "skullet/react";
import { localeTag, translate, useLang, type Lang } from "../lib/i18n";

function relativeTime(iso: string, lang: Lang): string {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return "";
  const diffMs = Date.now() - then;
  if (diffMs < 0) return translate(lang, "recent.justNow");
  const minutes = Math.round(diffMs / 60_000);
  if (minutes < 1) return translate(lang, "recent.justNow");
  if (minutes < 60) return translate(lang, "recent.minAgo", { n: minutes });
  const hours = Math.round(minutes / 60);
  if (hours < 24)
    return translate(lang, hours === 1 ? "recent.hourAgo" : "recent.hoursAgo", { n: hours });
  const days = Math.round(hours / 24);
  if (days === 1) return translate(lang, "recent.yesterday");
  if (days < 7) return translate(lang, "recent.daysAgo", { n: days });
  const weeks = Math.round(days / 7);
  if (weeks < 5)
    return translate(lang, weeks === 1 ? "recent.weekAgo" : "recent.weeksAgo", { n: weeks });
  const months = Math.round(days / 30);
  if (months < 12)
    return translate(lang, months === 1 ? "recent.monthAgo" : "recent.monthsAgo", { n: months });
  return new Intl.DateTimeFormat(localeTag(lang), { month: "short", year: "numeric" }).format(
    new Date(then)
  );
}

function episodeMeta(item: Extract<RecentItem, { type: "episode" }>): string {
  const parts: string[] = [];
  if (item.season != null && item.episode != null) {
    parts.push(`S${String(item.season).padStart(2, "0")} E${String(item.episode).padStart(2, "0")}`);
  }
  if (item.episodeTitle) parts.push(item.episodeTitle);
  return parts.join(" · ");
}

function Card({ item }: { item: RecentItem }) {
  const lang = useLang();
  const title = recentTitle(item);
  const meta = item.type === "episode" ? episodeMeta(item) : item.year ? String(item.year) : "";
  const alt = item.type === "movie" ? `Poster for ${item.title}` : `Poster for ${item.showTitle}`;

  const body = (
    <>
      <span className="recently-card__media">
        {item.poster ? (
          <img src={item.poster} alt="" loading="lazy" decoding="async" width={200} height={300} />
        ) : (
          <span className="recently-card__fallback" aria-hidden="true">
            {title.charAt(0).toUpperCase()}
          </span>
        )}
      </span>
      <span className="recently-card__body">
        <span className="recently-card__title">{title}</span>
        {meta && <span className="recently-card__meta">{meta}</span>}
        <span className="recently-card__time">{relativeTime(item.watchedAt, lang)}</span>
      </span>
    </>
  );

  return (
    <article className="recently-card" role="listitem">
      {item.traktUrl ? (
        <a
          className="recently-card__link"
          href={item.traktUrl}
          target="_blank"
          rel="noreferrer"
          data-cuelume-tap
          aria-label={`${title}${meta ? `, ${meta}` : ""} ${translate(lang, "recent.onTrakt")} ${translate(lang, "card.openTab")}`}
        >
          {body}
        </a>
      ) : (
        <div className="recently-card__link" aria-label={`${title}${meta ? `, ${meta}` : ""}`}>
          {body}
        </div>
      )}
    </article>
  );
}

function SampleStrip() {
  const lang = useLang();
  return (
    <div className="recently-strip">
      {Array.from({ length: 6 }).map((_, i) => (
        <div className="recently-card" key={i}>
          <span className="recently-card__media" aria-hidden="true" />
          <span className="recently-card__body" aria-hidden="true">
            <span className="recently-card__title">{translate(lang, "recent.loadingTitle")}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

export function RecentlyWatched() {
  const lang = useLang();
  const { snapshot, loading } = useRecentWatched();

  if (loading) {
    return (
      <section className="oow-block oow-block--watching" aria-labelledby="oow-watching">
        <div className="oow-block__head">
          <h3 id="oow-watching">{translate(lang, "recent.heading")}</h3>
        </div>
        <Skeleton id="recently-watched" label={translate(lang, "recent.heading")} loading>
          <SampleStrip />
        </Skeleton>
      </section>
    );
  }
  if (!snapshot || snapshot.items.length === 0) return null;

  return (
    <section className="oow-block oow-block--watching" aria-labelledby="oow-watching">
      <div className="oow-block__head">
        <h3 id="oow-watching">{translate(lang, "recent.heading")}</h3>
        <p className="oow-block__meta">
          {translate(lang, "recent.count", { n: snapshot.items.length })}
        </p>
      </div>
      <div
        className="recently-strip"
        role="list"
        tabIndex={0}
        aria-label={translate(lang, "recent.stripAria", { n: snapshot.items.length })}
      >
        {snapshot.items.map((item) => (
          <Card item={item} key={`${item.type}-${item.watchedAt}-${recentTitle(item)}`} />
        ))}
      </div>
      {snapshot.profileUrl && (
        <p className="recently-profile">
          <a href={snapshot.profileUrl} target="_blank" rel="noreferrer" data-cuelume-tap>
            {translate(lang, "recent.viewTrakt")} ↗<span className="sr-only"> {translate(lang, "card.openTab")}</span>
          </a>
        </p>
      )}
    </section>
  );
}
