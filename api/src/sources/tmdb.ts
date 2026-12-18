import { sourceNames, toCanonical } from "../genres";
import { fetchJson } from "../http";
import { youtubeTrailer } from "../trailers";
import type { MediaItem, MediaLink, MediaType, Source, Trailer } from "./types";

const BASE = "https://api.themoviedb.org/3";
const POSTER_BASE = "https://image.tmdb.org/t/p/w500";
// Pool filters: well rated, with enough votes for the rating to mean something.
const MIN_VOTE_AVERAGE = "7";
const MIN_VOTE_COUNT = "500";
// Random page in 1..MAX_PAGE of the popularity-sorted results.
const MAX_PAGE = 20;

type TmdbKind = "movie" | "tv";

interface DiscoverResult {
  id: number;
  title?: string;
  name?: string;
  overview: string;
  poster_path: string | null;
  release_date?: string;
  first_air_date?: string;
  vote_average: number;
  popularity: number;
  genre_ids?: number[];
}

interface DiscoverResponse {
  results: DiscoverResult[];
}

interface GenreListResponse {
  genres: { id: number; name: string }[];
}

interface ProviderEntry {
  provider_name: string;
}

interface RegionProviders {
  link?: string;
  flatrate?: ProviderEntry[];
  rent?: ProviderEntry[];
  buy?: ProviderEntry[];
}

export interface TmdbVideo {
  site: string;
  key: string;
  type: string;
  official?: boolean;
}

interface DetailsResponse {
  runtime?: number | null;
  number_of_seasons?: number;
  "watch/providers"?: { results?: Record<string, RegionProviders> };
  videos?: { results?: TmdbVideo[] };
}

function authInit(): RequestInit {
  const token = process.env.TMDB_TOKEN;
  if (!token) throw new Error("TMDB_TOKEN is not set");
  return { headers: { Authorization: `Bearer ${token}`, accept: "application/json" } };
}

function kindOf(type: MediaType): TmdbKind {
  if (type === "movie") return "movie";
  if (type === "series") return "tv";
  throw new Error(`TMDB does not serve ${type}`);
}

// TMDB genre id -> name, fetched once per warm Lambda.
const genreCache = new Map<TmdbKind, Promise<Map<number, string>>>();

function genreNames(kind: TmdbKind, deadline: number): Promise<Map<number, string>> {
  let cached = genreCache.get(kind);
  if (!cached) {
    cached = fetchJson<GenreListResponse>(
      `${BASE}/genre/${kind}/list?language=en`,
      authInit(),
      { retries: 0, deadline } // optional data: don't spend the time budget on it
    ).then((list) => new Map(list.genres.map((genre) => [genre.id, genre.name] as const)));
    cached.catch(() => genreCache.delete(kind)); // failed: retry on the next call
    genreCache.set(kind, cached);
  }
  return cached;
}

export function formatLength(kind: TmdbKind, details: DetailsResponse): string | null {
  if (kind === "movie") {
    const minutes = details.runtime;
    if (!minutes) return null;
    const hours = Math.floor(minutes / 60);
    return hours ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
  }
  const seasons = details.number_of_seasons;
  return seasons ? `${seasons} season${seasons === 1 ? "" : "s"}` : null;
}

// Best first: a full trailer beats a teaser, and the studio's own upload
// beats a fan or press re-upload of the same type.
const VIDEO_PREFERENCE: { type: string; official: boolean }[] = [
  { type: "Trailer", official: true },
  { type: "Trailer", official: false },
  { type: "Teaser", official: true },
  { type: "Teaser", official: false },
];

/** The best YouTube trailer or teaser in a TMDB video list, or null. */
export function pickTrailer(videos: TmdbVideo[] | undefined): Trailer | null {
  const youtube = (videos ?? []).filter((video) => video.site === "YouTube");
  for (const preference of VIDEO_PREFERENCE) {
    for (const video of youtube) {
      if (video.type !== preference.type || (video.official ?? false) !== preference.official) {
        continue;
      }
      const trailer = youtubeTrailer(video.key);
      if (trailer) return trailer;
    }
  }
  return null;
}

/** Year from a TMDB date such as "1995-12-15", or null when it's missing or malformed. */
export function yearOf(date: string | undefined): number | null {
  const year = Number(date?.slice(0, 4));
  return Number.isInteger(year) && year > 0 ? year : null;
}

async function fetchPool(
  type: MediaType,
  genres: string[],
  _region: string,
  deadline: number
): Promise<MediaItem[]> {
  const kind = kindOf(type);
  const key = kind === "movie" ? "tmdbMovie" : "tmdbTv";
  // Genres are a bonus: if the list fails, log it and don't filter.
  const genreMap = await genreNames(kind, deadline).catch((error: unknown) => {
    console.warn(`tmdb: genre list for ${kind} failed, not filtering by genre`, error);
    return new Map<number, string>();
  });

  const params = new URLSearchParams({
    sort_by: "popularity.desc",
    "vote_average.gte": MIN_VOTE_AVERAGE,
    "vote_count.gte": MIN_VOTE_COUNT,
    include_adult: "false",
    language: "en-US",
  });
  const wanted = new Set(sourceNames(genres, key));
  const ids = [...genreMap]
    .filter(([, name]) => wanted.has(name))
    .map(([id]) => id);
  if (ids.length > 0) params.set("with_genres", ids.join("|")); // "|" means OR

  const getPage = (page: number) => {
    params.set("page", String(page));
    return fetchJson<DiscoverResponse>(
      `${BASE}/discover/${kind}?${params}`,
      authInit(),
      { deadline }
    );
  };
  const page = 1 + Math.floor(Math.random() * MAX_PAGE);
  let list = await getPage(page);
  // A genre filter shrinks the result set, so a random page can be past the end.
  if (list.results.length === 0 && page > 1) list = await getPage(1);

  return list.results
    .filter((result) => result.overview && result.poster_path)
    .map((result) => {
      const names = (result.genre_ids ?? [])
        .map((id) => genreMap.get(id))
        .filter((name): name is string => !!name);
      return {
        id: `tmdb:${type}:${result.id}`,
        type,
        title: result.title ?? result.name ?? "Untitled",
        year: yearOf(result.release_date ?? result.first_air_date),
        synopsis: result.overview,
        posterUrl: `${POSTER_BASE}${result.poster_path}`,
        genres: toCanonical(key, names),
        rating: Math.round(result.vote_average * 10) / 10,
        popularity: result.popularity,
        length: null,
        links: [],
        // The app only labels by origin for comics, so TMDB doesn't need it.
        origin: null,
        trailer: null,
      };
    });
}

async function hydrate(
  item: MediaItem,
  region: string,
  deadline: number
): Promise<MediaItem> {
  const kind = kindOf(item.type);
  const tmdbId = item.id.slice(item.id.lastIndexOf(":") + 1);

  // Length and where-to-watch are bonuses: if this fails, log it and still
  // return the item with only the TMDB link.
  let details: DetailsResponse = {};
  try {
    details = await fetchJson<DetailsResponse>(
      `${BASE}/${kind}/${tmdbId}?language=en-US&append_to_response=watch/providers,videos`,
      authInit(),
      { retries: 0, deadline } // optional data: don't spend the time budget on it
    );
  } catch (error) {
    console.warn(`tmdb: details for ${item.id} failed, returning it without links`, error);
  }

  const links: MediaLink[] = [];
  const providers = details["watch/providers"]?.results?.[region];
  if (providers?.link) {
    for (const [linkKind, entries] of [
      ["stream", providers.flatrate],
      ["rent", providers.rent],
      ["buy", providers.buy],
    ] as const) {
      for (const entry of entries ?? []) {
        links.push({ label: entry.provider_name, url: providers.link, kind: linkKind });
      }
    }
  }
  links.push({
    label: "View on TMDB",
    url: `https://www.themoviedb.org/${kind}/${tmdbId}`,
    kind: "info",
  });

  return {
    ...item,
    length: formatLength(kind, details),
    links,
    trailer: pickTrailer(details.videos?.results),
  };
}

export const tmdb: Source = { types: ["movie", "series"], fetchPool, hydrate };
