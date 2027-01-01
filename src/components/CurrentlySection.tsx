import { useEffect, useState } from "react";
import { currentlyFallback, type CurrentlySnapshot } from "../data/currently";
import { fetchCurrently } from "../lib/currently";
import { translate, useLang } from "../lib/i18n";
import { pickWatchPoster, useRecentWatched } from "../lib/traktStore";
import { Skeleton } from "skullet/react";
import { CRTScreen } from "./objects/CRTScreen";
import { ReadingBook } from "./objects/ReadingBook";
import { RecordPlayer } from "./objects/RecordPlayer";

const REFRESH_MS = 60_000;

function CardShell({ label, href, linkLabel, state, children }: {
  label: string;
  href?: string;
  linkLabel?: string;
  state?: React.ReactNode;
  children: React.ReactNode;
}) {
  const lang = useLang();
  return (
    <article className="currently-card">
      <div className="currently-card__head">
        <h3>{label}</h3>
      </div>
      {children}
      <div className="currently-foot">
        <span className="currently-state">{state}</span>
        {href && (
          <a className="currently-link" href={href} target="_blank" rel="noreferrer" data-pf-sound="press">
            {linkLabel} ↗<span className="sr-only"> {translate(lang, "card.openTab")}</span>
          </a>
        )}
      </div>
    </article>
  );
}

export function CurrentlySection() {
  const lang = useLang();
  const [data, setData] = useState<CurrentlySnapshot>(currentlyFallback);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const snapshot = await fetchCurrently();
      if (!cancelled) {
        setData(snapshot);
        setLoading(false);
      }
    };
    load();
    const id = setInterval(() => {
      if (!document.hidden) load();
    }, REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  // One shared Trakt source: the latest item in Recently Watched supplies the
  // Watching artwork (and is reused verbatim when the titles match).
  const { snapshot: recent } = useRecentWatched();
  const latestRecent = recent?.items[0] ?? null;

  const listeningLive = data.sources.spotify === "live";
  const reading = data.reading;
  const progressPercent =
    typeof reading?.progressPercent === "number"
      ? Math.min(100, Math.max(0, Math.round(reading.progressPercent)))
      : null;

  return (
    <section className="currently section-frame" id="currently" aria-label={translate(lang, "currently.heading")}>
      <h2>{translate(lang, "currently.heading")}</h2>
      {/* Skullet: fallback data is the measured sample, so the skeleton
          matches the real card layout exactly (no layout shift). */}
      <Skeleton id="currently" label={`${translate(lang, "aria.loading")} ${translate(lang, "currently.heading")}`} loading={loading}>
      <div className="currently-grid">
        <CardShell
          label={translate(lang, "currently.working")}
          state={translate(lang, "currently.inProgress")}
        >
          <div className="currently-object currently-object--working">
            <img
              className="currently-working__shot"
              src="/media/currently/cineprint-ios.webp"
              width={165}
              height={358}
              fetchPriority="high"
              alt="CinePrint iOS app — alternative movie posters and vintage ticket prints"
            />
          </div>
          <p className="currently-title">CinePrint iOS</p>
          <p className="currently-meta">
            {translate(lang, "currently.workingDesc")}
          </p>
        </CardShell>

        <CardShell
          label={translate(lang, "currently.watching")}
          href={data.watching?.url}
          linkLabel="Trakt"
          state={data.watching?.isNow ? translate(lang, "currently.watchingNow") : undefined}
        >
          {data.watching ? (
            <>
              <div className="currently-object">
                <CRTScreen
                  poster={pickWatchPoster(latestRecent, data.watching.title, data.watching.poster)}
                  title={data.watching.title}
                  live={data.sources.trakt === "live"}
                />
              </div>
              <p className="currently-title">{data.watching.title}</p>
              <p className="currently-meta">
                {[data.watching.kind === "show" ? "series" : "movie", data.watching.detail, data.watching.year]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </>
          ) : (
            <p className="currently-empty">{translate(lang, "currently.emptyWatching")}</p>
          )}
        </CardShell>

        <CardShell
          label={translate(lang, "currently.listening")}
          href={data.listening?.url}
          linkLabel="Spotify"
          state={listeningLive ? (data.listening?.isPlaying ? translate(lang, "currently.playingNow") : translate(lang, "currently.lastPlayed")) : undefined}
        >
          {data.listening ? (
            <>
              <div key={data.listening.track} className="currently-object currently-object--fade">
                <RecordPlayer
                  art={data.listening.albumArt}
                  album={data.listening.album}
                  playing={data.listening.isPlaying === true}
                  trackUrl={data.listening.url}
                />
              </div>
              <p className="currently-title">{data.listening.track}</p>
              <p className="currently-meta">
                {[data.listening.artist, data.listening.album].filter(Boolean).join(" · ")}
              </p>
              <p className="sr-only">
                {data.listening.isPlaying ? translate(lang, "currently.playingSr") : translate(lang, "currently.notPlayingSr")}
              </p>
            </>
          ) : (
            <p className="currently-empty">{translate(lang, "currently.emptyListening")}</p>
          )}
        </CardShell>

        <CardShell
          label={translate(lang, "currently.reading")}
          href={reading?.url}
          linkLabel="Hardcover"
          state={progressPercent !== null ? translate(lang, "currently.percentRead", { n: progressPercent }) : undefined}
        >
          {reading ? (
            <>
              <div key={reading.title} className="currently-object currently-object--reading currently-object--fade">
                <ReadingBook title={reading.title} author={reading.author} progress={reading.progressPercent} cover={reading.cover} />
              </div>
              <p className="currently-title">{reading.title}</p>
              <p className="currently-meta">{reading.author}</p>
            </>
          ) : (
            <p className="currently-empty">{translate(lang, "currently.emptyReading")}</p>
          )}
        </CardShell>
      </div>
      </Skeleton>
    </section>
  );
}
