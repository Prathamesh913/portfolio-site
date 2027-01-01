import { useEffect, useRef, useState } from "react";
import type { RecentEpisode, RecentItem } from "../lib/trakt";
import { recentTitle, useRecentWatched } from "../lib/traktStore";
import { effectiveReducedMotion } from "../lib/preferences";
import { Skeleton } from "skullet/react";
import { localeTag, translate, useLang, type Lang } from "../lib/i18n";

type WatchGroup =
  | {
      kind: "show";
      key: string;
      title: string;
      poster?: string;
      items: RecentEpisode[];
    }
  | {
      kind: "movie";
      key: string;
      title: string;
      year?: number;
      poster?: string;
      items: [Extract<RecentItem, { type: "movie" }>];
    };

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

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

function epCode(item: RecentEpisode): string {
  if (item.season != null && item.episode != null) {
    return `S${pad(item.season)} E${pad(item.episode)}`;
  }
  if (item.episode != null) return `E${pad(item.episode)}`;
  return "";
}

function shortCode(item: RecentEpisode): string {
  return item.episode != null ? `E${pad(item.episode)}` : "";
}

function groupItems(items: RecentItem[]): WatchGroup[] {
  const groups: WatchGroup[] = [];
  const showGroups = new Map<string, Extract<WatchGroup, { kind: "show" }>>();
  items.forEach((item, index) => {
    if (item.type === "episode") {
      const key = `show:${item.showTitle.trim().toLowerCase()}`;
      const existing = showGroups.get(key);
      if (existing) {
        existing.items.push(item);
        if (!existing.poster && item.poster) existing.poster = item.poster;
        return;
      }
      const group: Extract<WatchGroup, { kind: "show" }> = {
        kind: "show",
        key,
        title: item.showTitle,
        poster: item.poster,
        items: [item],
      };
      showGroups.set(key, group);
      groups.push(group);
    } else {
      groups.push({
        kind: "movie",
        key: `movie:${item.title.trim().toLowerCase()}:${item.watchedAt}:${index}`,
        title: item.title,
        year: item.year,
        poster: item.poster,
        items: [item],
      });
    }
  });
  return groups;
}

function isSummaryShow(group: WatchGroup): boolean {
  return (
    group.kind === "show" &&
    group.items.length === 1 &&
    !group.items[0].episodeTitle &&
    group.items[0].episode == null &&
    group.items[0].season == null
  );
}

function rangeLabel(group: WatchGroup): string {
  if (group.kind === "movie") return group.year ? String(group.year) : "";
  if (isSummaryShow(group)) {
    const plays = group.items[0].plays;
    return plays != null ? `${plays} ${plays === 1 ? "play" : "plays"}` : "";
  }
  if (group.items.length === 1) return epCode(group.items[0]);
  const seasons = new Set(group.items.map((x) => x.season).filter((n) => n != null));
  const eps = group.items.map((x) => x.episode).filter((n): n is number => n != null);
  if (seasons.size === 1 && eps.length > 0) {
    const season = [...seasons][0];
    const min = Math.min(...eps);
    const max = Math.max(...eps);
    return min === max
      ? `S${pad(season)} E${pad(min)}`
      : `S${pad(season)} E${pad(min)}–${pad(max)}`;
  }
  return `${group.items.length} eps`;
}

function spineTag(group: WatchGroup): string {
  if (group.kind === "movie") return group.year ? String(group.year) : "FILM";
  if (isSummaryShow(group)) {
    const plays = group.items[0].plays;
    return plays != null ? `${plays} EP` : "SHOW";
  }
  if (group.items.length === 1) return shortCode(group.items[0]) || "EP";
  return `${group.items.length} EP`;
}

function SampleRack() {
  return (
    <div className="watch-rack" aria-hidden="true">
      <div className="watch-rack__scroll">
        <div className="watch-rack__row">
          <span className="watch-rack__item is-open" />
          {Array.from({ length: 5 }).map((_, i) => (
            <span className="watch-rack__item" key={i} />
          ))}
        </div>
      </div>
      <div className="watch-rack__plank" />
    </div>
  );
}

export function RecentlyWatched() {
  const lang = useLang();
  const { snapshot, loading } = useRecentWatched();
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const itemRefs = useRef(new Map<string, HTMLButtonElement>());

  useEffect(() => {
    if (!selectedKey) return;
    const el = itemRefs.current.get(selectedKey);
    if (!el) return;
    const reduced = effectiveReducedMotion();
    const delay = reduced ? 0 : 230;
    const timer = window.setTimeout(() => {
      el.scrollIntoView({
        behavior: reduced ? "auto" : "smooth",
        block: "nearest",
        inline: "nearest",
      });
    }, delay);
    return () => window.clearTimeout(timer);
  }, [selectedKey]);

  if (loading) {
    return (
      <section className="oow-block oow-block--watching" aria-labelledby="oow-watching">
        <div className="oow-block__head">
          <h3 id="oow-watching">{translate(lang, "recent.heading")}</h3>
        </div>
        <Skeleton id="recently-watched" label={translate(lang, "recent.heading")} loading>
          <SampleRack />
        </Skeleton>
      </section>
    );
  }
  if (!snapshot || snapshot.items.length === 0) return null;

  const groups = groupItems(snapshot.items);
  const active = groups.find((g) => g.key === selectedKey) ?? groups[0];
  const latest = active.items[0];
  const activeMeta = rangeLabel(active);

  return (
    <section className="oow-block oow-block--watching" aria-labelledby="oow-watching">
      <div className="oow-block__head">
        <h3 id="oow-watching">{translate(lang, "recent.heading")}</h3>
        <p className="oow-block__meta">
          {translate(lang, "recent.count", { n: snapshot.items.length })}
        </p>
      </div>

      <div className="watch-rack">
        <div
          className="watch-rack__scroll"
          role="group"
          tabIndex={0}
          aria-label={translate(lang, "recent.stripAria", { n: groups.length })}
        >
          <div className="watch-rack__row">
            {groups.map((group) => {
              const isOpen = group.key === active.key;
              const meta = rangeLabel(group);
              return (
                <button
                  key={group.key}
                  ref={(node) => {
                    if (node) itemRefs.current.set(group.key, node);
                    else itemRefs.current.delete(group.key);
                  }}
                  type="button"
                  data-pf-sound="press"
                  aria-expanded={isOpen}
                  aria-label={`${group.title}${meta ? `, ${meta}` : ""}`}
                  className={`watch-rack__item watch-rack__item--${group.kind}${isOpen ? " is-open" : ""}`}
                  onClick={() => setSelectedKey(group.key)}
                >
                  <span className="watch-rack__spine" aria-hidden={isOpen}>
                    {group.poster ? (
                      <img
                        className="watch-rack__slice"
                        src={group.poster}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        width={200}
                        height={300}
                      />
                    ) : (
                      <span className="watch-rack__slice-fallback" aria-hidden="true" />
                    )}
                    <span className="watch-rack__scrim" aria-hidden="true" />
                    <span className="watch-rack__vtitle">{group.title}</span>
                    <span className="watch-rack__tag">{spineTag(group)}</span>
                  </span>

                  <span className="watch-rack__bevel" aria-hidden="true" />

                  <span className="watch-rack__cover">
                    {group.poster ? (
                      <img
                        src={group.poster}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        width={200}
                        height={300}
                      />
                    ) : (
                      <span className="watch-rack__fallback" aria-hidden="true">
                        {recentTitle(group.items[0]).charAt(0).toUpperCase()}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="watch-rack__plank" aria-hidden="true" />

        <div
          key={active.key}
          className={`watch-rack__plaque${selectedKey !== null ? " is-swapped" : ""}`}
        >
          <div className="watch-rack__lead">
            <span className="watch-rack__title">{active.title}</span>
            {activeMeta && <span className="watch-rack__meta">{activeMeta}</span>}
            <span className="watch-rack__time">{relativeTime(latest.watchedAt, lang)}</span>
          </div>
          {latest.traktUrl && (
            <a
              className="watch-rack__open"
              href={latest.traktUrl}
              target="_blank"
              rel="noreferrer"
              data-pf-sound="press"
            >
              {translate(lang, "recent.onTrakt")} ↗
              <span className="sr-only"> {translate(lang, "card.openTab")}</span>
            </a>
          )}
          {active.kind === "show" && !isSummaryShow(active) && (
            <div className="watch-rack__rail" role="list" aria-label={active.title}>
              {active.items.map((ep, i) => {
                const key = `${ep.watchedAt}-${ep.season ?? 0}-${ep.episode ?? 0}`;
                const cls = `watch-rack__ep${i === 0 ? " is-latest" : ""}`;
                return ep.traktUrl ? (
                  <a
                    key={key}
                    className={cls}
                    role="listitem"
                    href={ep.traktUrl}
                    target="_blank"
                    rel="noreferrer"
                    data-pf-sound="press"
                  >
                    {shortCode(ep) && <b>{shortCode(ep)}</b>}
                    <span>{ep.episodeTitle || epCode(ep)}</span>
                  </a>
                ) : (
                  <span key={key} className={cls} role="listitem">
                    {shortCode(ep) && <b>{shortCode(ep)}</b>}
                    <span>{ep.episodeTitle || epCode(ep)}</span>
                  </span>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {snapshot.profileUrl && (
        <p className="recently-profile">
          <a href={snapshot.profileUrl} target="_blank" rel="noreferrer" data-pf-sound="press">
            {translate(lang, "recent.viewTrakt")} ↗<span className="sr-only"> {translate(lang, "card.openTab")}</span>
          </a>
        </p>
      )}
    </section>
  );
}
