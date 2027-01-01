import { cachedPool, type LoadedPage } from "../cache";
import { ANILIST_BLOCKED, ANILIST_TAGS, sourceNames, toCanonical, withGenre } from "../genres";
import { fetchJson, HttpError } from "../http";
import { pickName } from "../pick";
import { cleanText } from "../text";
import { youtubeTrailer } from "../trailers";
import { offerOf } from "./services";
import type { MediaItem, MediaLink, MediaType, PoolFilters, Source } from "./types";

const ENDPOINT = "https://graphql.anilist.co";
// The most AniList gives, since its limit counts requests, not titles.
const PER_PAGE = 50;
const MAX_PAGE = 6;

// Pool filters: averageScore is AniList's 0-100 score, and popularity is how
// many users have the title on a list. Together they keep obscure and poorly
// rated titles out of the pool. The second floor is for when the first leaves nothing.
const FLOORS = [
  { minScore: 65, minPop: 5000 },
  { minScore: 55, minPop: 1000 },
];

// How strongly a title has to match a tag, 0 to 100, as voted by users.
const MIN_TAG_RANK = 60;

const LATER_SEASON = /\bseason [2-9]\b|\b(2nd|3rd|[4-9]th) season\b/i;

// For a 429 that doesn't say how long to wait.
const DEFAULT_PAUSE_MS = 60_000;

const QUERY = `
query ($page: Int, $perPage: Int, $type: MediaType, $genres: [String], $tags: [String], $tagRank: Int, $blocked: [String], $minScore: Int, $minPop: Int) {
  Page(page: $page, perPage: $perPage) {
    pageInfo { lastPage }
    media(type: $type, genre_in: $genres, tag_in: $tags, minimumTagRank: $tagRank, genre_not_in: $blocked, format_not_in: [NOVEL, MUSIC], isAdult: false, averageScore_greater: $minScore, popularity_greater: $minPop, sort: POPULARITY_DESC) {
      id
      title { romaji english }
      description(asHtml: false)
      coverImage { large }
      genres
      averageScore
      popularity
      episodes
      chapters
      volumes
      status
      countryOfOrigin
      trailer { id site }
      siteUrl
      startDate { year month }
      externalLinks { site url type isDisabled }
      relations { edges { relationType(version: 2) node { type format popularity startDate { year month } } } }
    }
  }
}`;

interface AniDate {
  year: number | null;
  month?: number | null;
}

interface AniRelation {
  relationType: string | null;
  node: {
    type: string;
    format: string | null;
    popularity: number;
    startDate: AniDate | null;
  } | null;
}

export interface AniMedia {
  id: number;
  title: { romaji: string | null; english: string | null };
  description: string | null;
  coverImage: { large: string | null } | null;
  genres: string[] | null;
  averageScore: number | null;
  popularity: number;
  episodes: number | null;
  chapters: number | null;
  volumes: number | null;
  status: string | null;
  countryOfOrigin: string | null;
  // site is "youtube" or "dailymotion"; only YouTube is played.
  trailer: { id: string | null; site: string | null } | null;
  siteUrl: string | null;
  startDate: AniDate | null;
  externalLinks:
    | { site: string; url: string | null; type: string | null; isDisabled: boolean | null }[]
    | null;
  relations?: { edges: AniRelation[] } | null;
}

interface AniPage {
  pageInfo?: { lastPage: number | null } | null;
  media?: AniMedia[];
}

interface AniResponse {
  data?: { Page?: AniPage | null } | null;
  errors?: { message: string }[];
}

function aniType(type: MediaType): "ANIME" | "MANGA" {
  if (type === "anime") return "ANIME";
  if (type === "manga") return "MANGA";
  throw new Error(`AniList does not serve ${type}`);
}

export function formatLength(type: MediaType, media: AniMedia): string | null {
  const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
  if (type === "anime") return media.episodes ? plural(media.episodes, "episode") : null;
  if (media.chapters) return plural(media.chapters, "chapter");
  if (media.volumes) return plural(media.volumes, "volume");
  return media.status === "RELEASING" ? "Ongoing" : null;
}

// After a 429, AniList isn't asked again until this time (epoch ms).
let pausedUntil = 0;

async function post(variables: Record<string, unknown>, deadline: number): Promise<AniPage> {
  if (Date.now() < pausedUntil) throw new HttpError(429, pausedUntil - Date.now());
  let response: AniResponse;
  try {
    response = await fetchJson<AniResponse>(
      ENDPOINT,
      {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ query: QUERY, variables }),
      },
      { deadline }
    );
  } catch (error) {
    if (error instanceof HttpError && error.status === 429) {
      pausedUntil = Date.now() + (error.retryAfterMs ?? DEFAULT_PAUSE_MS);
    }
    throw error;
  }
  const page = response.data?.Page;
  if (!page && response.errors?.length) {
    throw new Error(`AniList: ${response.errors[0]?.message}`);
  }
  return page ?? {};
}

/** Months since year 0, to compare dates by. Null without a year. */
function monthOf(date: AniDate | null): number | null {
  return date?.year ? date.year * 12 + (date.month ?? 1) : null;
}

/**
 * Whether it carries on from an earlier title, so it is no place to start.
 * Goes by release: many a series got a prequel years later. A short trial
 * chapter (ONE_SHOT) doesn't count, or One Piece would be left out.
 */
function isSequel(media: AniMedia, type: MediaType): boolean {
  if (LATER_SEASON.test(media.title.english ?? media.title.romaji ?? "")) return true;
  const released = monthOf(media.startDate);
  return (media.relations?.edges ?? []).some(({ relationType, node }) => {
    if (node?.type !== aniType(type)) return false;
    const relatedReleased = monthOf(node.startDate);
    if (!released || !relatedReleased || relatedReleased > released) return false;
    if (relationType === "PREQUEL") return node.format !== "ONE_SHOT";
    // A film or side story of something better known.
    return relationType === "PARENT" && node.popularity > media.popularity;
  });
}

export function toItem(media: AniMedia, type: MediaType): MediaItem | null {
  const genres = media.genres ?? [];
  if (genres.some((genre) => ANILIST_BLOCKED.includes(genre))) return null;
  if (isSequel(media, type)) return null;
  const synopsis = cleanText(media.description ?? "");
  const cover = media.coverImage?.large;
  const title = media.title.english ?? media.title.romaji;
  if (!synopsis || !cover || !title) return null;

  const links: MediaLink[] = [];
  const seen = new Set<string>();
  for (const { site, url, type: linkType, isDisabled } of media.externalLinks ?? []) {
    const { service } = offerOf(site);
    if (linkType === "STREAMING" && url && !isDisabled && !seen.has(service)) {
      seen.add(service);
      links.push({ label: service, url, kind: "stream" });
    }
  }
  if (media.siteUrl) {
    links.push({ label: "View on AniList", url: media.siteUrl, kind: "info" });
  }

  return {
    id: `anilist:${type}:${media.id}`,
    type,
    title,
    year: media.startDate?.year ?? null,
    synopsis,
    posterUrl: cover,
    genres: toCanonical("anilist", genres),
    rating: media.averageScore != null ? Math.round(media.averageScore) / 10 : null,
    popularity: media.popularity,
    length: formatLength(type, media),
    links,
    origin: media.countryOfOrigin,
    trailer: media.trailer?.site === "youtube" ? youtubeTrailer(media.trailer.id) : null,
  };
}

/** AniList's filter for one genre, or null if it can't filter by it. */
function genreVariables(genre: string): Record<string, unknown> | null {
  const names = sourceNames([genre], "anilist");
  if (names.length > 0) return { genres: names };
  const tag = ANILIST_TAGS[genre];
  return tag ? { tags: [tag], tagRank: MIN_TAG_RANK } : null;
}

async function fetchPool(
  type: MediaType,
  genres: string[],
  _region: string,
  deadline: number,
  { weights, exclude }: PoolFilters
): Promise<MediaItem[]> {
  // AniList's genre_in means ALL of the genres, but our contract is "any of",
  // so ask for one of them.
  const genre = pickName(genres.filter(genreVariables), weights, Math.random);
  const base = {
    perPage: PER_PAGE,
    type: aniType(type),
    blocked: ANILIST_BLOCKED,
    ...(genre && genreVariables(genre)),
  };

  for (const floor of FLOORS) {
    const loadPage = async (page: number, loadDeadline: number): Promise<LoadedPage> => {
      const { media = [], pageInfo } = await post({ ...base, ...floor, page }, loadDeadline);
      const items = media.flatMap((entry) => toItem(entry, type) ?? []);
      return {
        // A title found by its tag doesn't list that genre, so add it.
        items: genre ? items.map((item) => withGenre(item, genre)) : items,
        // AniList only counts the pages right when asked for one past the end.
        lastPage: media.length === 0 ? Math.min(pageInfo?.lastPage ?? page - 1, page - 1) : null,
      };
    };
    const key = `anilist|${type}|${genre}|${floor.minScore}`;
    const pool = await cachedPool(key, MAX_PAGE, exclude, deadline, loadPage);
    if (pool.length > 0) return pool;
  }
  return [];
}

// AniList returns everything (length, links) in the pool query already.
async function hydrate(
  item: MediaItem,
  _region: string,
  _deadline: number
): Promise<MediaItem> {
  return item;
}

export const anilist: Source = { types: ["anime", "manga"], fetchPool, hydrate };
