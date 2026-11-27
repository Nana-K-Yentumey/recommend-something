import { ANILIST_BLOCKED, sourceNames, toCanonical } from "../genres";
import { fetchJson } from "../http";
import type { MediaItem, MediaLink, MediaType, Source } from "./types";

const ENDPOINT = "https://graphql.anilist.co";
const PER_PAGE = 25;
const MAX_PAGE = 6;

// Starting values, tuned later.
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
export function cleanText(s: string): string {
  return s
    .replace(/<[^>]*>/g, " ")
    .replace(/&(?:amp|quot|#039|lt|gt|nbsp);/g, (m) => ENTITIES[m] ?? m)
    .replace(/\s+/g, " ")
    .trim();
}

export function formatLength(type: MediaType, m: AniMedia): string | null {
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
  if (type === "anime") return m.episodes ? plural(m.episodes, "episode") : null;
  if (m.chapters) return plural(m.chapters, "chapter");
  if (m.volumes) return plural(m.volumes, "volume");
  return m.status === "RELEASING" ? "Ongoing" : null;
}

async function post(
  variables: Record<string, unknown>,
  deadline: number
): Promise<AniMedia[]> {
  const res = await fetchJson<AniResponse>(
    ENDPOINT,
    {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query: QUERY, variables }),
    },
    { deadline }
  );
  const media = res.data?.Page?.media;
  if (!media && res.errors?.length) {
    throw new Error(`AniList: ${res.errors[0]?.message}`);
  }
  return media ?? [];
}

export function toItem(m: AniMedia, type: MediaType): MediaItem | null {
  const genres = m.genres ?? [];
  if (genres.some((x) => ANILIST_BLOCKED.includes(x))) return null;
  const synopsis = cleanText(m.description ?? "");
  const cover = m.coverImage?.large;
  const title = m.title.english ?? m.title.romaji;
  if (!synopsis || !cover || !title) return null;

  const links: MediaLink[] = [];
  const seen = new Set<string>();
  for (const l of m.externalLinks ?? []) {
    if (l.type === "STREAMING" && l.url && !l.isDisabled && !seen.has(l.site)) {
      seen.add(l.site);
      links.push({ label: l.site, url: l.url, kind: "stream" });
    }
  }
  if (m.siteUrl) {
    links.push({ label: "View on AniList", url: m.siteUrl, kind: "info" });
  }

  return {
    id: `anilist:${type}:${m.id}`,
    type,
    title,
    year: m.startDate?.year ?? null,
    synopsis,
    posterUrl: cover,
    genres: toCanonical("anilist", genres),
    rating: m.averageScore != null ? Math.round(m.averageScore) / 10 : null,
    popularity: m.popularity,
    length: formatLength(type, m),
    links,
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
  return media.flatMap((m) => {
    const item = toItem(m, type);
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
