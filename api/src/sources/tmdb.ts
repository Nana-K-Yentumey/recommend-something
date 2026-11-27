import { fetchJson } from "../http";
import { sourceNames, toCanonical } from "../genres";
import type { MediaItem, MediaLink, MediaType, Source } from "./types";

const BASE = "https://api.themoviedb.org/3";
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
interface DetailsResponse {
  runtime?: number | null;
  number_of_seasons?: number;
  "watch/providers"?: { results?: Record<string, RegionProviders> };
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
  let p = genreCache.get(kind);
  if (!p) {
    p = fetchJson<GenreListResponse>(
      `${BASE}/genre/${kind}/list?language=en`,
      authInit(),
      { retries: 0, deadline } // optional data: don't spend the time budget on it
    ).then((r) => new Map(r.genres.map((g) => [g.id, g.name] as const)));
    p.catch(() => genreCache.delete(kind)); // failed: retry on the next call
    genreCache.set(kind, p);
  }
  return p;
}

export function formatLength(kind: TmdbKind, d: DetailsResponse): string | null {
  if (kind === "movie") {
    const m = d.runtime;
    if (!m) return null;
    const h = Math.floor(m / 60);
    return h ? `${h}h ${m % 60}m` : `${m}m`;
  }
  const s = d.number_of_seasons;
  return s ? `${s} season${s === 1 ? "" : "s"}` : null;
}

async function fetchPool(
  type: MediaType,
  genres: string[],
  _region: string,
  deadline: number
): Promise<MediaItem[]> {
  const kind = kindOf(type);
  const key = kind === "movie" ? "tmdbMovie" : "tmdbTv";
  // Genres are a bonus: if the list fails, we just don't filter.
  const genreMap = await genreNames(kind, deadline).catch(() => new Map<number, string>());

  const params = new URLSearchParams({
    sort_by: "popularity.desc",
    "vote_average.gte": "7",
    "vote_count.gte": "500",
    include_adult: "false",
    language: "en-US",
  });
  const wanted = new Set(sourceNames(genres, key));
  const ids = [...genreMap]
    .filter(([, name]) => wanted.has(name))
    .map(([id]) => id);
  if (ids.length > 0) params.set("with_genres", ids.join("|")); // "|" means OR

  const get = (page: number) => {
    params.set("page", String(page));
    return fetchJson<DiscoverResponse>(
      `${BASE}/discover/${kind}?${params}`,
      authInit(),
      { deadline }
    );
  };
  const page = 1 + Math.floor(Math.random() * 20);
  let list = await get(page);
  // A genre filter shrinks the result set, so a random page can be past the end.
  if (list.results.length === 0 && page > 1) list = await get(1);

  return list.results
    .filter((r) => r.overview && r.poster_path)
    .map((r) => {
      const date = r.release_date ?? r.first_air_date ?? "";
      const names = (r.genre_ids ?? [])
        .map((id) => genreMap.get(id))
        .filter((n): n is string => !!n);
      return {
        id: `tmdb:${type}:${r.id}`,
        type,
        title: r.title ?? r.name ?? "Untitled",
        year: date ? Number(date.slice(0, 4)) : null,
        synopsis: r.overview,
        posterUrl: `https://image.tmdb.org/t/p/w500${r.poster_path}`,
        genres: toCanonical(key, names),
        rating: Math.round(r.vote_average * 10) / 10,
        popularity: r.popularity,
        length: null,
        links: [],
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

  // Length and where-to-watch are bonuses: if this fails, still return the item.
  let details: DetailsResponse = {};
  try {
    details = await fetchJson<DetailsResponse>(
      `${BASE}/${kind}/${tmdbId}?language=en-US&append_to_response=watch/providers`,
      authInit(),
      { retries: 0, deadline } // optional data: don't spend the time budget on it
    );
  } catch {
    details = {};
  }

  const links: MediaLink[] = [];
  const r = details["watch/providers"]?.results?.[region];
  if (r?.link) {
    for (const [kindName, list] of [
      ["stream", r.flatrate],
      ["rent", r.rent],
      ["buy", r.buy],
    ] as const) {
      for (const p of list ?? []) {
        links.push({ label: p.provider_name, url: r.link, kind: kindName });
      }
    }
  }
  links.push({
    label: "View on TMDB",
    url: `https://www.themoviedb.org/${kind}/${tmdbId}`,
    kind: "info",
  });

  return { ...item, length: formatLength(kind, details), links };
}

export const tmdb: Source = { types: ["movie", "series"], fetchPool, hydrate };
