// GET /api/trakt/recent — normalized, cached recent Trakt watch history.
//
// Auth: OAuth authorization-code tokens minted once via `npm run trakt:auth`
// and stored as env vars (reads /users/me, sees history regardless of
// privacy). When no usable token exists, falls back to the public username
// path (/users/:username) with just the client ID — same pattern as
// api/currently.ts — so public profiles stay live while tokens are expired.
// Trakt requires BOTH `trakt-api-key` and `Authorization: Bearer` on
// authenticated calls; either alone is rejected.
//
// Env: TRAKT_CLIENT_ID, TRAKT_CLIENT_SECRET, TRAKT_USERNAME,
//      TRAKT_ACCESS_TOKEN, TRAKT_ACCESS_EXPIRES_AT, TRAKT_REFRESH_TOKEN,
//      TRAKT_HISTORY_LIMIT (optional, default 100).
// Netlify mirror: netlify/functions/trakt-recent.mts.

type TraktIds = { slug?: string; trakt?: number };

type TraktMovie = {
  title?: string;
  year?: number;
  ids?: TraktIds;
  images?: { poster?: string[] };
};

type TraktEpisode = {
  title?: string;
  season?: number;
  number?: number;
  ids?: TraktIds;
};

type TraktShow = {
  title?: string;
  year?: number;
  ids?: TraktIds;
  images?: { poster?: string[] };
};

type TraktHistoryEntry = {
  watched_at?: string;
  type?: string;
  movie?: TraktMovie;
  episode?: TraktEpisode;
  show?: TraktShow;
};

type TraktWatchedMovie = {
  last_watched_at?: string;
  movie?: TraktMovie;
};

type TraktWatchedShow = {
  plays?: number;
  last_watched_at?: string;
  show?: TraktShow;
};

export type RecentMovie = {
  type: "movie";
  title: string;
  year?: number;
  watchedAt: string;
  poster?: string;
  traktUrl?: string;
};

export type RecentEpisode = {
  type: "episode";
  showTitle: string;
  episodeTitle?: string;
  season?: number;
  episode?: number;
  plays?: number;
  watchedAt: string;
  poster?: string;
  traktUrl?: string;
};

export type RecentItem = RecentMovie | RecentEpisode;

const TIMEOUT = 8_000;
const DEFAULT_LIMIT = 100;
const IMAGE_PATH = "/api/trakt/image";

// Warm-instance last-good response, used when Trakt rate-limits or errors.
let lastGood: { items: RecentItem[]; profileUrl?: string; updatedAt: string } | null = null;

function historyLimit(): number {
  const raw = Number(process.env.TRAKT_HISTORY_LIMIT);
  if (!Number.isFinite(raw) || raw <= 0) return DEFAULT_LIMIT;
  return Math.min(100, Math.floor(raw));
}

function absoluteImage(path?: string): string | undefined {
  if (!path) return undefined;
  return path.startsWith("http") ? path : `https://${path}`;
}

function proxiedPoster(path?: string): string | undefined {
  const absolute = absoluteImage(path);
  if (!absolute) return undefined;
  return `${IMAGE_PATH}?u=${encodeURIComponent(absolute)}`;
}

// Trakt access tokens live 7 days and refresh tokens are SINGLE-USE: every
// refresh returns a new refresh_token and immediately invalidates the old one.
// This deployment has no durable store, so the rotated token cannot be saved.
// Consequence: the integration runs ~7 days after `npm run trakt:auth`, then
// the stored refresh token is rejected and the owner must re-run it. That
// condition is detected and surfaced as `traktReauthRequired` instead of
// breaking the portfolio (the section simply hides / serves last-good).
type TokenResult = { token: string | null; reauth: boolean };

/** Mint an access token: stored one while fresh, otherwise refresh once. */
async function getAccessToken(): Promise<TokenResult> {
  const id = process.env.TRAKT_CLIENT_ID;
  const secret = process.env.TRAKT_CLIENT_SECRET;
  const stored = process.env.TRAKT_ACCESS_TOKEN;
  const expiresAt = Number(process.env.TRAKT_ACCESS_EXPIRES_AT || 0);
  if (stored && Date.now() < expiresAt - 60_000) return { token: stored, reauth: false };
  const refresh = process.env.TRAKT_REFRESH_TOKEN;
  if (!id || !secret || !refresh) return { token: stored ?? null, reauth: false };
  try {
    const res = await fetch("https://api.trakt.tv/oauth/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "trakt-api-version": "2",
        "User-Agent": "portfolio-currently/1.0",
      },
      body: JSON.stringify({
        refresh_token: refresh,
        client_id: id,
        client_secret: secret,
        redirect_uri: process.env.TRAKT_REDIRECT_URI || "http://127.0.0.1:3000/trakt-callback",
        grant_type: "refresh_token",
      }),
      signal: AbortSignal.timeout(TIMEOUT),
    });
    if (!res.ok) {
      // invalid_grant here means the single-use refresh token was already
      // consumed (or expired) — the only fix is re-authorizing once.
      const body = await res.text().catch(() => "");
      const reauth =
        res.status === 400 || res.status === 401 || res.status === 403 || body.includes("invalid_grant");
      if (reauth) console.warn("[trakt] stored refresh token rejected — re-run `npm run trakt:auth`");
      return { token: null, reauth };
    }
    const body = (await res.json()) as { access_token?: string };
    return { token: body.access_token ?? null, reauth: false };
  } catch {
    return { token: null, reauth: false };
  }
}

function buildProfileUrl(): string | undefined {
  const username = process.env.TRAKT_USERNAME;
  return username ? `https://trakt.tv/users/${encodeURIComponent(username)}` : undefined;
}

function normalize(entries: TraktHistoryEntry[]): RecentItem[] {
  const items: RecentItem[] = [];
  for (const entry of entries) {
    if (!entry.watched_at) continue;
    if (entry.type === "movie" && entry.movie?.title) {
      const slug = entry.movie.ids?.slug;
      items.push({
        type: "movie",
        title: entry.movie.title,
        year: entry.movie.year,
        watchedAt: entry.watched_at,
        poster: proxiedPoster(entry.movie.images?.poster?.[0]),
        traktUrl: slug ? `https://trakt.tv/movies/${slug}` : undefined,
      });
    } else if (entry.type === "episode" && entry.show?.title) {
      const showSlug = entry.show.ids?.slug;
      const ep = entry.episode ?? {};
      const hasNumbers = ep.season != null && ep.number != null;
      items.push({
        type: "episode",
        showTitle: entry.show.title,
        episodeTitle: ep.title,
        season: ep.season,
        episode: ep.number,
        watchedAt: entry.watched_at,
        poster: proxiedPoster(entry.show.images?.poster?.[0]),
        traktUrl:
          showSlug && hasNumbers
            ? `https://trakt.tv/shows/${showSlug}/seasons/${ep.season}/episodes/${ep.number}`
            : showSlug
              ? `https://trakt.tv/shows/${showSlug}`
              : undefined,
      });
    }
  }
  return items;
}

function showPosterPath(show?: TraktShow): string | undefined {
  const direct = show?.images?.poster?.[0];
  if (direct) return direct;
  // Unauthenticated /watched/shows omits images; Trakt serves show posters deterministically by numeric id.
  const id = show?.ids?.trakt;
  if (typeof id === "number" && Number.isInteger(id) && id > 0) {
    return `https://media.trakt.tv/shows/${id}/medium/poster.webp`;
  }
  return undefined;
}

function normalizeWatchedExtras(
  movies: TraktWatchedMovie[],
  shows: TraktWatchedShow[],
  existing: RecentItem[]
): RecentItem[] {
  const seenMovies = new Set<string>();
  const seenShows = new Set<string>();
  for (const item of existing) {
    if (item.type === "movie") seenMovies.add(item.title.trim().toLowerCase());
    else seenShows.add(item.showTitle.trim().toLowerCase());
  }

  const extras: RecentItem[] = [];
  for (const entry of movies) {
    const title = entry.movie?.title;
    if (!title || !entry.last_watched_at) continue;
    const key = title.trim().toLowerCase();
    if (seenMovies.has(key)) continue;
    seenMovies.add(key);
    const slug = entry.movie?.ids?.slug;
    extras.push({
      type: "movie",
      title,
      year: entry.movie?.year,
      watchedAt: entry.last_watched_at,
      poster: proxiedPoster(entry.movie?.images?.poster?.[0]),
      traktUrl: slug ? `https://trakt.tv/movies/${slug}` : undefined,
    });
  }
  for (const entry of shows) {
    const title = entry.show?.title;
    if (!title || !entry.last_watched_at) continue;
    const key = title.trim().toLowerCase();
    if (seenShows.has(key)) continue;
    seenShows.add(key);
    const slug = entry.show?.ids?.slug;
    extras.push({
      type: "episode",
      showTitle: title,
      plays: typeof entry.plays === "number" && entry.plays > 0 ? entry.plays : undefined,
      watchedAt: entry.last_watched_at,
      poster: proxiedPoster(showPosterPath(entry.show)),
      traktUrl: slug ? `https://trakt.tv/shows/${slug}` : undefined,
    });
  }
  return extras;
}

async function fetchJson<T>(url: string, headers: Record<string, string>): Promise<T | null> {
  try {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT) });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function fetchHistory(
  limit: number
): Promise<{ items: RecentItem[]; ok: boolean; reauth: boolean }> {
  const { token, reauth } = await getAccessToken();
  const clientId = process.env.TRAKT_CLIENT_ID;
  // Public profiles don't need OAuth: fall back to the username path (same
  // pattern as api/currently.ts) so a dead/rotated token doesn't hide the
  // section. Authenticated /users/me is preferred when a token exists since
  // it sees history regardless of privacy toggles.
  const username = process.env.TRAKT_USERNAME;
  const userPath = token ? "me" : username ? encodeURIComponent(username) : "me";
  if (!clientId && !token) return { items: [], ok: false, reauth };
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "trakt-api-version": "2",
    "trakt-api-key": clientId ?? "",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    "User-Agent": "portfolio-currently/1.0",
  };
  try {
    const res = await fetch(
      `https://api.trakt.tv/users/${userPath}/history?limit=${limit}&extended=full,images`,
      {
        headers,
        signal: AbortSignal.timeout(TIMEOUT),
      }
    );
    if (!res.ok) {
      // A 401 here with a token means the stored/rotated token was rejected —
      // same re-auth condition as a failed refresh, so surface it identically.
      const expired = (res.status === 401 || res.status === 403) && !!token;
      return { items: [], ok: false, reauth: reauth || expired };
    }
    const entries = (await res.json()) as TraktHistoryEntry[];
    const items = normalize(entries);

    // Unauthenticated public /history is capped at 25 rows by Trakt. Backfill
    // older unique titles from /watched/movies and /watched/shows so the shelf
    // stays full even while OAuth isn't active.
    if (items.length < limit) {
      const [movies, shows] = await Promise.all([
        fetchJson<TraktWatchedMovie[]>(
          `https://api.trakt.tv/users/${userPath}/watched/movies?extended=full,images`,
          headers
        ),
        fetchJson<TraktWatchedShow[]>(
          `https://api.trakt.tv/users/${userPath}/watched/shows?extended=full,images`,
          headers
        ),
      ]);
      const extras = normalizeWatchedExtras(movies ?? [], shows ?? [], items);
      if (extras.length > 0) {
        items.push(...extras);
        items.sort((a, b) => Date.parse(b.watchedAt) - Date.parse(a.watchedAt));
      }
    }

    return { items: items.slice(0, limit), ok: true, reauth };
  } catch {
    return { items: [], ok: false, reauth };
  }
}

export default async function handler(req: any, res: any) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { items, ok, reauth } = await fetchHistory(historyLimit());
  const profileUrl = buildProfileUrl();

  if (ok && items.length > 0) {
    lastGood = { items, profileUrl, updatedAt: new Date().toISOString() };
  }

  // Serve last-good on failure; otherwise an honest empty response the
  // frontend uses to hide the section.
  const payload =
    ok && items.length > 0
      ? { items, profileUrl, updatedAt: new Date().toISOString(), source: "live" }
      : lastGood
        ? { ...lastGood, source: "cached" }
        : { items: [], profileUrl, updatedAt: new Date().toISOString(), source: "empty" };

  res.setHeader("Cache-Control", "s-maxage=900, stale-while-revalidate=1800");
  return res.status(200).json({ ...payload, ...(reauth ? { traktReauthRequired: true } : {}) });
}
