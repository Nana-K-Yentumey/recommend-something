import { ANILIST_BLOCKED, sourceNames, toCanonical } from "../genres";
import { fetchJson } from "../http";
import { youtubeTrailer } from "../trailers";
import type { MediaItem, MediaLink, MediaType, Source } from "./types";

const ENDPOINT = "https://graphql.anilist.co";
const PER_PAGE = 25;
const MAX_PAGE = 6;

// Pool filters: averageScore is AniList's 0-100 score, and popularity is how
// many users have the title on a list. Together they keep obscure and poorly
// rated titles out of the pool.
const MIN_SCORE = 65;
const MIN_POPULARITY = 5000;

const QUERY = `
query ($page: Int, $perPage: Int, $type: MediaType, $genres: [String], $blocked: [String], $minScore: Int, $minPop: Int) {
  Page(page: $page, perPage: $perPage) {
    media(type: $type, genre_in: $genres, genre_not_in: $blocked, isAdult: false, averageScore_greater: $minScore, popularity_greater: $minPop, sort: POPULARITY_DESC) {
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
      startDate { year }
      externalLinks { site url type isDisabled }
    }
  }
}`;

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
  startDate: { year: number | null } | null;
  externalLinks:
    | { site: string; url: string | null; type: string | null; isDisabled: boolean | null }[]
    | null;
}

interface AniResponse {
  data?: { Page?: { media?: AniMedia[] } | null } | null;
  errors?: { message: string }[];
}

function aniType(type: MediaType): "ANIME" | "MANGA" {
  if (type === "anime") return "ANIME";
  if (type === "manga") return "MANGA";
  throw new Error(`AniList does not serve ${type}`);
}

const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&quot;": '"',
  "&#039;": "'",
  "&lt;": "<",
  "&gt;": ">",
  "&nbsp;": " ",
};

export function cleanText(text: string): string {
  return text
    .replace(/<[^>]*>/g, " ")
    .replace(/&(?:amp|quot|#039|lt|gt|nbsp);/g, (entity) => ENTITIES[entity] ?? entity)
    .replace(/\s+/g, " ")
    .trim();
}

export function formatLength(type: MediaType, media: AniMedia): string | null {
  const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
  if (type === "anime") return media.episodes ? plural(media.episodes, "episode") : null;
  if (media.chapters) return plural(media.chapters, "chapter");
  if (media.volumes) return plural(media.volumes, "volume");
  return media.status === "RELEASING" ? "Ongoing" : null;
}

async function post(
  variables: Record<string, unknown>,
  deadline: number
): Promise<AniMedia[]> {
  const response = await fetchJson<AniResponse>(
    ENDPOINT,
    {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query: QUERY, variables }),
    },
    { deadline }
  );
  const media = response.data?.Page?.media;
  if (!media && response.errors?.length) {
    throw new Error(`AniList: ${response.errors[0]?.message}`);
  }
  return media ?? [];
}

export function toItem(media: AniMedia, type: MediaType): MediaItem | null {
  const genres = media.genres ?? [];
  if (genres.some((genre) => ANILIST_BLOCKED.includes(genre))) return null;
  const synopsis = cleanText(media.description ?? "");
  const cover = media.coverImage?.large;
  const title = media.title.english ?? media.title.romaji;
  if (!synopsis || !cover || !title) return null;

  const links: MediaLink[] = [];
  const seen = new Set<string>();
  for (const link of media.externalLinks ?? []) {
    if (link.type === "STREAMING" && link.url && !link.isDisabled && !seen.has(link.site)) {
      seen.add(link.site);
      links.push({ label: link.site, url: link.url, kind: "stream" });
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

async function fetchPool(
  type: MediaType,
  genres: string[],
  _region: string,
  deadline: number
): Promise<MediaItem[]> {
  // AniList's genre_in means ALL of the genres, but our contract is "any of",
  // so ask for one of them at random.
  const names = sourceNames(genres, "anilist");
  const aniGenres =
    names.length > 0 ? [names[Math.floor(Math.random() * names.length)]!] : [];
  const base = {
    perPage: PER_PAGE,
    type: aniType(type),
    genres: aniGenres.length > 0 ? aniGenres : undefined,
    blocked: ANILIST_BLOCKED,
    minScore: MIN_SCORE,
    minPop: MIN_POPULARITY,
  };
  const page = 1 + Math.floor(Math.random() * MAX_PAGE);
  let media = await post({ ...base, page }, deadline);
  // A genre filter shrinks the result set, so a random page can be past the end.
  if (media.length === 0 && page > 1) media = await post({ ...base, page: 1 }, deadline);
  return media.flatMap((entry) => {
    const item = toItem(entry, type);
    return item ? [item] : [];
  });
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
