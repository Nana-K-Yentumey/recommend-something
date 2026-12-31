import { cachedPool, type LoadedPage } from "../cache";
import { sourceNames, TMDB_TV_KEYWORDS, toCanonical, withGenre } from "../genres";
import { fetchJson } from "../http";
import { pickName } from "../pick";
import { youtubeTrailer } from "../trailers";
import type { MediaItem, MediaLink, MediaType, PoolFilters, Source, Trailer } from "./types";

const BASE = "https://api.themoviedb.org/3";
const POSTER_BASE = "https://image.tmdb.org/t/p/w500";
const LOGO_BASE = "https://image.tmdb.org/t/p/w92";
// Pool filters: well rated, with enough votes for the rating to mean something.
// The second floor is for when the first leaves nothing.
const FLOORS = [
  { "vote_average.gte": "7", "vote_count.gte": "500" },
  { "vote_average.gte": "6", "vote_count.gte": "100" },
];
// Few series carry a genre's keyword, so they need fewer votes.
const KEYWORD_MIN_VOTES = "100";
// Random page in 1..MAX_PAGE of the popularity-sorted results.
const MAX_PAGE = 20;

type TmdbKind = "movie" | "tv";

// From /genre/movie/list and /genre/tv/list. TMDB doesn't renumber genres, and
// looking them up would add a request that can fail.
const GENRE_IDS: Record<TmdbKind, Record<string, number>> = {
  movie: {
    Action: 28,
    Adventure: 12,
    Animation: 16,
    Comedy: 35,
    Crime: 80,
    Documentary: 99,
    Drama: 18,
    Family: 10751,
    Fantasy: 14,
    History: 36,
    Horror: 27,
    Music: 10402,
    Mystery: 9648,
    Romance: 10749,
    "Science Fiction": 878,
    Thriller: 53,
    War: 10752,
    Western: 37,
  },
  tv: {
    "Action & Adventure": 10759,
    Animation: 16,
    Comedy: 35,
    Crime: 80,
    Documentary: 99,
    Drama: 18,
    Family: 10751,
    Kids: 10762,
    Mystery: 9648,
    "Sci-Fi & Fantasy": 10765,
    "War & Politics": 10768,
    Western: 37,
  },
};

// Keywords for erotic movies that include_adult lets through.
const BLOCKED_MOVIE_KEYWORDS = "155477,256466,298666";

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
  original_language?: string;
}

interface DiscoverResponse {
  results: DiscoverResult[];
  total_pages: number;
}

interface ProviderListResponse {
  results: {
    provider_id: number;
    provider_name: string;
    logo_path: string;
    display_priorities: Record<string, number>;
  }[];
}

export interface StreamingService {
  id: number;
  name: string;
  logoUrl: string;
}

interface ProviderEntry {
  provider_name: string;
}

interface RegionProviders {
  link?: string;
  flatrate?: ProviderEntry[];
  free?: ProviderEntry[];
  ads?: ProviderEntry[];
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
  belongs_to_collection?: { id: number } | null;
  "watch/providers"?: { results?: Record<string, RegionProviders> };
  videos?: { results?: TmdbVideo[] };
}

export interface CollectionPart {
  id: number;
  release_date?: string;
  vote_count: number;
}

interface CollectionResponse {
  parts?: CollectionPart[];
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

// Some later films are watched on their own, such as The Dark Knight. They have at
// least this many times the votes of any film before them, and real sequels don't.
const STANDS_ALONE_VOTES = 1.5;

/** Whether a film carries on from an earlier one in its series, so it is no place to start. */
export function isSequel(filmId: number, series: CollectionPart[]): boolean {
  const film = series.find((part) => part.id === filmId);
  if (!film?.release_date) return false;
  const { release_date: released, vote_count: votes } = film;
  return series.some(
    (part) =>
      part.release_date &&
      part.release_date < released &&
      votes < part.vote_count * STANDS_ALONE_VOTES
  );
}

/** Year from a TMDB date such as "1995-12-15", or null when it's missing or malformed. */
export function yearOf(date: string | undefined): number | null {
  const year = Number(date?.slice(0, 4));
  return Number.isInteger(year) && year > 0 ? year : null;
}

const genreSource = (kind: TmdbKind) => (kind === "movie" ? "tmdbMovie" : "tmdbTv");

function toItem(result: DiscoverResult, type: MediaType): MediaItem | null {
  if (!result.overview || !result.poster_path) return null;
  const kind = kindOf(type);
  // Anime is its own type, from AniList.
  if (result.original_language === "ja" && result.genre_ids?.includes(GENRE_IDS[kind].Animation!)) {
    return null;
  }
  const names = Object.entries(GENRE_IDS[kind])
    .filter(([, id]) => result.genre_ids?.includes(id))
    .map(([name]) => name);
  return {
    id: `tmdb:${type}:${result.id}`,
    type,
    title: result.title ?? result.name ?? "Untitled",
    year: yearOf(result.release_date ?? result.first_air_date),
    synopsis: result.overview,
    posterUrl: `${POSTER_BASE}${result.poster_path}`,
    genres: toCanonical(genreSource(kind), names),
    rating: Math.round(result.vote_average * 10) / 10,
    popularity: result.popularity,
    length: null,
    links: [],
    // The app only labels by origin for comics, so TMDB doesn't need it.
    origin: null,
    trailer: null,
  };
}

/** The /discover filters for one genre, or null if TMDB can't filter by it. */
function genreParams(kind: TmdbKind, genre: string): Record<string, string> | null {
  const names = sourceNames([genre], genreSource(kind));
  if (names.length > 0) {
    // "|" means OR.
    return { with_genres: names.map((name) => GENRE_IDS[kind][name]).join("|") };
  }
  const keywords = kind === "tv" ? TMDB_TV_KEYWORDS[genre] : undefined;
  if (!keywords) return null;
  return {
    with_keywords: keywords,
    // Many of the matches are anime, which has its own type.
    without_genres: String(GENRE_IDS.tv.Animation),
    "vote_count.gte": KEYWORD_MIN_VOTES,
  };
}

/** The /discover filters for titles that stream in a region, on certain services if given. */
function streamingParams(services: number[], region: string): Record<string, string> {
  return {
    watch_region: region,
    with_watch_monetization_types: "flatrate|free|ads",
    ...(services.length > 0 && {
      with_watch_providers: [...services].sort((a, b) => a - b).join("|"),
    }),
  };
}

async function fetchPool(
  type: MediaType,
  genres: string[],
  region: string,
  deadline: number,
  { weights, exclude, services }: PoolFilters
): Promise<MediaItem[]> {
  const kind = kindOf(type);
  // One genre per request: TMDB would require both a genre and a keyword.
  const supported = genres.filter((name) => genreParams(kind, name));
  const genre = pickName(supported, weights, Math.random);

  // A title that streams nowhere is better than none, unless services were chosen.
  const places = [streamingParams(services, region), ...(services.length > 0 ? [] : [{}])];
  const searches = places.flatMap((place) => FLOORS.map((floor) => ({ ...floor, ...place })));

  for (const search of searches) {
    const params = new URLSearchParams({
      sort_by: "popularity.desc",
      include_adult: "false",
      language: "en-US",
      ...(kind === "movie" && { without_keywords: BLOCKED_MOVIE_KEYWORDS }),
      ...search,
      ...(genre && genreParams(kind, genre)),
    });
    const loadPage = async (page: number, loadDeadline: number): Promise<LoadedPage> => {
      const list = await fetchJson<DiscoverResponse>(
        `${BASE}/discover/${kind}?${params}&page=${page}`,
        authInit(),
        { deadline: loadDeadline }
      );
      const items = list.results.flatMap((result) => toItem(result, type) ?? []);
      return {
        // A series found by keyword doesn't list that genre, so add it.
        items: genre ? items.map((item) => withGenre(item, genre)) : items,
        lastPage: list.total_pages,
      };
    };
    // The genre is in the key too, because it's added to the items.
    const key = `tmdb|${kind}|${genre}|${params}`;
    const pool = await cachedPool(key, MAX_PAGE, exclude, deadline, loadPage);
    if (pool.length > 0) return pool;
  }
  return [];
}

/** The films of a series. Empty if the lookup fails: a sequel is better than no pick. */
async function filmSeries(collectionId: number, deadline: number): Promise<CollectionPart[]> {
  try {
    const { parts = [] } = await fetchJson<CollectionResponse>(
      `${BASE}/collection/${collectionId}?language=en-US`,
      authInit(),
      { retries: 0, deadline }
    );
    return parts;
  } catch (error) {
    console.warn(`tmdb: collection ${collectionId} failed, not checking for a sequel`, error);
    return [];
  }
}

async function hydrate(
  item: MediaItem,
  region: string,
  deadline: number
): Promise<MediaItem | null> {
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

  const collectionId = details.belongs_to_collection?.id;
  if (collectionId && isSequel(Number(tmdbId), await filmSeries(collectionId, deadline))) {
    return null;
  }

  const links: MediaLink[] = [];
  const providers = details["watch/providers"]?.results?.[region];
  if (providers?.link) {
    const { flatrate = [], free = [], ads = [] } = providers;
    // A service can be listed as both free and free with ads.
    const streams = new Map([...flatrate, ...free, ...ads].map((entry) => [entry.provider_name, entry]));
    for (const [linkKind, entries] of [
      ["stream", [...streams.values()]],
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

const MAX_SERVICES = 24;
// TMDB's list doesn't say how a provider charges. Left out: shops that only
// rent and sell, and cheaper tiers with ads.
const NOT_A_SERVICE =
  /store$|^(amazon video|google play movies|youtube|fandango at home|rakuten tv|curzon home cinema)$|^justwatch|with ads$/i;
// A service resold inside another one, such as "HBO Max Amazon Channel".
const RESOLD = / (amazon|apple tv|roku premium) channel$/i;

// Changes rarely, so a region is fetched once per warm Lambda.
const serviceCache = new Map<string, Promise<StreamingService[]>>();

async function loadServices(region: string, deadline: number): Promise<StreamingService[]> {
  const params = new URLSearchParams({ watch_region: region, language: "en-US" });
  const { results } = await fetchJson<ProviderListResponse>(
    `${BASE}/watch/providers/movie?${params}`,
    authInit(),
    { deadline }
  );
  // A service ranks as high as its best resold channel: TMDB puts HBO Max
  // itself 157th in the US, but its Amazon channel 17th.
  const ranks = new Map<string, number>();
  for (const { provider_name, display_priorities } of results) {
    const name = provider_name.trim().replace(RESOLD, "");
    const rank = display_priorities[region] ?? Number.MAX_SAFE_INTEGER;
    ranks.set(name, Math.min(rank, ranks.get(name) ?? rank));
  }
  return results
    .map((provider) => ({
      id: provider.provider_id,
      name: provider.provider_name.trim(),
      logoUrl: `${LOGO_BASE}${provider.logo_path}`,
    }))
    .filter(({ name }) => !NOT_A_SERVICE.test(name) && !RESOLD.test(name))
    .sort((a, b) => ranks.get(a.name)! - ranks.get(b.name)!)
    .slice(0, MAX_SERVICES);
}

/** The most prominent streaming services in a region; empty if TMDB has none there. */
export function fetchServices(region: string, deadline: number): Promise<StreamingService[]> {
  let cached = serviceCache.get(region);
  if (!cached) {
    cached = loadServices(region, deadline);
    cached.catch(() => serviceCache.delete(region)); // failed: retry on the next call
    serviceCache.set(region, cached);
  }
  return cached;
}
