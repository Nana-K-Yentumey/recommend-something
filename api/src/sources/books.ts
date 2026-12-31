import { cachedPool, type LoadedPage } from "../cache";
import { GENRES } from "../genres";
import { fetchJson } from "../http";
import { pickName } from "../pick";
import { cleanText } from "../text";
import { BOOK_GENRES, bookGenres } from "./subjects";
import type { MediaItem, MediaType, PoolFilters, Source } from "./types";

const OPEN_LIBRARY = "https://openlibrary.org";
const OPEN_LIBRARY_ID = "openlibrary:book:";
const GOOGLE_BOOKS = "https://www.googleapis.com/books/v1/volumes";

const PAGE_SIZE = 40;
const OPEN_LIBRARY_MAX_PAGE = 5;
const GOOGLE_MAX_PAGE = 3;

// Open Library's search usually takes 1 to 4 s. It gets this long in total, so
// that a slow day still leaves time to ask Google Books.
const OPEN_LIBRARY_POOL_MS = 5000;

// Books below FLOOR are only used when nothing reaches it, before the fallback
// to Google, where few books are rated. Ratings are out of 10.
const FLOOR = { minCount: 20, minRating: 7.6 };
const LOW_FLOOR = { minCount: 5, minRating: 7 };
const meets = (floor: typeof FLOOR) => (item: MediaItem) =>
  item.popularity >= floor.minCount && (item.rating ?? 0) >= floor.minRating;

export interface OpenLibraryDoc {
  key?: string;
  title?: string;
  author_name?: string[];
  first_publish_year?: number;
  cover_i?: number;
  ratings_average?: number;
  ratings_count?: number;
  number_of_pages_median?: number;
  subject?: string[];
  series_position?: string[];
}

interface OpenLibrarySearch<Doc> {
  numFound?: number;
  docs?: Doc[];
}

interface Edition {
  title?: string;
  cover_i?: number;
  language?: string[];
}

interface OpenLibraryWork {
  description?: string | { value?: string };
}

export interface GoogleVolume {
  id: string;
  volumeInfo?: {
    title?: string;
    authors?: string[];
    description?: string;
    categories?: string[];
    averageRating?: number;
    ratingsCount?: number;
    pageCount?: number;
    publishedDate?: string;
    imageLinks?: { thumbnail?: string };
    infoLink?: string;
  };
}

interface GoogleSearch {
  items?: GoogleVolume[];
}

// Open Library allows 3 requests a second instead of 1 to apps that say who to
// contact: https://openlibrary.org/developers/api
function openLibraryInit(): RequestInit {
  const contact = process.env.OPEN_LIBRARY_CONTACT;
  const userAgent = contact ? `Unbored/0.1 (${contact})` : "Unbored/0.1";
  return { headers: { "user-agent": userAgent, accept: "application/json" } };
}

const coverUrl = (coverId: number) => `https://covers.openlibrary.org/b/id/${coverId}-L.jpg`;
const pickOne = <T>(values: T[]): T => values[Math.floor(Math.random() * values.length)]!;
const randomPage = (max: number) => 1 + Math.floor(Math.random() * max);
const outOfTen = (outOfFive: number) => Math.round(outOfFive * 20) / 10;
const pageCount = (pages: number | undefined) =>
  pages ? `${pages} page${pages === 1 ? "" : "s"}` : null;

// Latin letters and common punctuation: what an English-language card can show.
const isLatin = (text: string) => /^[\u0000-\u024F\u2000-\u206F]+$/.test(text);

/** Open Library's Markdown descriptions as plain text, without the source notes after a rule. */
export function cleanDescription(description: string): string {
  const beforeRule = description.split(/\r?\n\s*-{3,}/)[0]!;
  return cleanText(
    beforeRule
      .replace(/^\s*\[\d+\]:.*$/gm, "") // [1]: https://... definitions
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // [text](url)
      .replace(/\[([^\]]*)\]\[[^\]]*\]/g, "$1") // [text][1]
      .replace(/\*{1,3}/g, "")
  );
}

// Open Library descriptions can be in any language. English prose is full of
// these short words; other languages are not.
const COMMON_ENGLISH = new Set(
  "the and of to in is was he she it that with for his her as on by".split(" ")
);
const MIN_COMMON_SHARE = 0.12;
const MIN_WORDS_TO_JUDGE = 8;

export function looksEnglish(text: string): boolean {
  const words = text.toLowerCase().match(/[\p{L}']+/gu) ?? [];
  if (words.length < MIN_WORDS_TO_JUDGE) return isLatin(text);
  const common = words.filter((word) => COMMON_ENGLISH.has(word)).length;
  return common / words.length >= MIN_COMMON_SHARE;
}

// Common short words in other European languages' titles. Words that are also
// English, such as "die" and "on", are left out.
const COMMON_FOREIGN = new Set(
  "la le les des du et au aux une un el los las del una il gli della di der das und ein eine het een og och os uma".split(" ")
);

/** True for titles that are clearly in another language, such as "Cien años de soledad". */
export function looksForeign(title: string): boolean {
  const words = title.toLowerCase().match(/[\p{L}']+/gu) ?? [];
  if (words.some((word) => COMMON_ENGLISH.has(word))) return false;
  return /[\u00C0-\u024F]/.test(title) || words.some((word) => COMMON_FOREIGN.has(word));
}

/** Whether a book comes after the first in its series. A set such as "1-3" doesn't. */
export function isLaterPart(seriesPositions: string[] = []): boolean {
  const places = seriesPositions.map((position) => parseFloat(position)).filter(Number.isFinite);
  return places.length > 0 && places.every((place) => place > 1);
}

// Works whose record mixes up different books, so the title and cover are wrong.
const BLOCKED_WORKS = ["OL17209694W"];

export function openLibraryItem(doc: OpenLibraryDoc, genre: string): MediaItem | null {
  const workId = doc.key?.match(/^\/works\/(OL\d+W)$/)?.[1];
  if (!workId || BLOCKED_WORKS.includes(workId)) return null;
  if (!doc.title || !isLatin(doc.title) || !doc.cover_i) return null;
  if (isLaterPart(doc.series_position)) return null;
  // The search also finds books that barely touch the genre, such as a Harry
  // Potter with one subject about humor among a hundred.
  const genres = bookGenres(doc.subject ?? [], genre);
  if (!genres.includes(genre)) return null;
  const author = doc.author_name?.find(isLatin);
  return {
    id: `${OPEN_LIBRARY_ID}${workId}`,
    type: "book",
    title: doc.title,
    year: doc.first_publish_year ?? null,
    synopsis: author ? `By ${author}.` : "",
    posterUrl: coverUrl(doc.cover_i),
    genres,
    rating: doc.ratings_average ? outOfTen(doc.ratings_average) : null,
    popularity: doc.ratings_count ?? 0,
    length: pageCount(doc.number_of_pages_median),
    links: [
      { label: "View on Open Library", url: `${OPEN_LIBRARY}/works/${workId}`, kind: "info" },
    ],
    origin: null,
    trailer: null,
  };
}

// Study guides and books about a genre rather than in it.
const NOT_FOR_LEISURE = /criticism|study aids|reference|education|language arts/i;

export function googleItem(volume: GoogleVolume, genre: string): MediaItem | null {
  const info = volume.volumeInfo;
  const cover = info?.imageLinks?.thumbnail;
  const description = cleanText(info?.description ?? "");
  if (!info?.title || !description || !cover || !info.infoLink) return null;
  if (info.categories?.some((category) => NOT_FOR_LEISURE.test(category))) return null;
  const authors = info.authors?.slice(0, 2).join(" and ");
  const year = Number(info.publishedDate?.slice(0, 4));
  return {
    id: `gbooks:book:${volume.id}`,
    type: "book",
    title: info.title,
    year: Number.isInteger(year) && year > 0 ? year : null,
    synopsis: authors ? `By ${authors}. ${description}` : description,
    // Google's branding rules say not to alter results, so only the scheme changes.
    posterUrl: cover.replace(/^http:/, "https:"),
    genres: [genre],
    rating: info.averageRating ? outOfTen(info.averageRating) : null,
    popularity: info.ratingsCount ?? 0,
    length: pageCount(info.pageCount),
    links: [
      {
        label: "View on Google Books",
        url: info.infoLink.replace(/^http:/, "https:"),
        kind: "info",
      },
    ],
    origin: null,
    trailer: null,
  };
}

function searchOpenLibrary<Doc>(
  params: Record<string, string>,
  timeoutMs: number,
  deadline: number
): Promise<OpenLibrarySearch<Doc>> {
  return fetchJson<OpenLibrarySearch<Doc>>(
    `${OPEN_LIBRARY}/search.json?${new URLSearchParams(params)}`,
    openLibraryInit(),
    { timeoutMs, retries: 0, deadline }
  );
}

async function openLibraryPool(
  genre: string,
  subject: string,
  exclude: ReadonlySet<string>,
  deadline: number
): Promise<MediaItem[]> {
  const poolDeadline = Math.min(deadline, Date.now() + OPEN_LIBRARY_POOL_MS);
  const loadPage = async (page: number, loadDeadline: number): Promise<LoadedPage> => {
    const { docs = [], numFound } = await searchOpenLibrary<OpenLibraryDoc>(
      {
        q: "language:eng",
        subject,
        sort: "rating",
        limit: String(PAGE_SIZE),
        page: String(page),
        // Not "editions": it makes this search 2 to 3 times slower. hydrate
        // asks for it for the one book that was picked.
        fields:
          "key,title,author_name,first_publish_year,cover_i,ratings_average,ratings_count,number_of_pages_median,subject,series_position",
      },
      OPEN_LIBRARY_POOL_MS,
      loadDeadline
    );
    return {
      items: docs.flatMap((doc) => openLibraryItem(doc, genre) ?? []).filter(meets(LOW_FLOOR)),
      lastPage: numFound === undefined ? null : Math.ceil(numFound / PAGE_SIZE),
    };
  };
  const pool = await cachedPool(
    `books|${subject}`,
    OPEN_LIBRARY_MAX_PAGE,
    exclude,
    poolDeadline,
    loadPage
  );
  const wellRated = pool.filter(meets(FLOOR));
  return wellRated.length > 0 ? wellRated : pool;
}

async function googlePool(genre: string, subject: string, deadline: number): Promise<MediaItem[]> {
  const key = process.env.BOOKS_API_KEY;
  if (!key) throw new Error("BOOKS_API_KEY is not set");
  const getPage = async (page: number) => {
    const params = new URLSearchParams({
      q: `subject:"${subject}"`,
      printType: "books",
      langRestrict: "en",
      maxAllowedMaturityRating: "not-mature",
      maxResults: String(PAGE_SIZE),
      startIndex: String((page - 1) * PAGE_SIZE),
    });
    // The key goes in a header, so it can't end up in a logged URL.
    const response = await fetchJson<GoogleSearch>(
      `${GOOGLE_BOOKS}?${params}`,
      { headers: { "x-goog-api-key": key, accept: "application/json" } },
      { deadline }
    );
    return response.items ?? [];
  };
  const page = randomPage(GOOGLE_MAX_PAGE);
  let volumes = await getPage(page);
  if (volumes.length === 0 && page > 1) volumes = await getPage(1);
  return volumes.flatMap((volume) => googleItem(volume, genre) ?? []);
}

async function fetchPool(
  type: MediaType,
  genres: string[],
  _region: string,
  deadline: number,
  { weights, exclude }: PoolFilters
): Promise<MediaItem[]> {
  if (type !== "book") throw new Error(`Books source does not serve ${type}`);
  // One subject per search; any of the requested genres will do.
  const wanted = genres.filter((name) => BOOK_GENRES.includes(name));
  const genre = pickName(wanted.length > 0 ? wanted : BOOK_GENRES, weights, Math.random)!;
  const subject = pickOne(GENRES[genre]!.books);
  try {
    const pool = await openLibraryPool(genre, subject, exclude, deadline);
    if (pool.length > 0) return pool;
    console.warn(`books: nothing rated on Open Library for ${subject}, using Google Books`);
  } catch (error) {
    console.warn("books: Open Library search failed, using Google Books", error);
  }
  return googlePool(genre, subject, deadline);
}

/** The work's first English edition, or null if it has none. */
async function englishEdition(workId: string, deadline: number): Promise<Edition | null> {
  // With a language in the query, the edition listed first is in that language.
  const { docs } = await searchOpenLibrary<{ editions?: { docs?: Edition[] } }>(
    {
      q: `key:"/works/${workId}" language:eng`,
      limit: "1",
      // Without "key", Open Library always answers with no editions.
      fields: "key,editions,editions.title,editions.cover_i,editions.language",
    },
    3000,
    deadline
  );
  const edition = docs?.[0]?.editions?.docs?.[0];
  // Bilingual editions can carry the title in the other language.
  const isEnglish = edition?.language?.length === 1 && edition.language[0] === "eng";
  if (isEnglish && edition.title && isLatin(edition.title)) return edition;
  console.warn(`books: no English edition of ${workId} on Open Library`);
  return null;
}

async function englishDescription(workId: string, deadline: number): Promise<string | undefined> {
  const work = await fetchJson<OpenLibraryWork>(
    `${OPEN_LIBRARY}/works/${workId}.json`,
    openLibraryInit(),
    { retries: 0, deadline }
  );
  const raw = typeof work.description === "string" ? work.description : work.description?.value;
  const description = cleanDescription(raw ?? "");
  return description && looksEnglish(description) ? description : undefined;
}

// Google Books results are complete already. Open Library's search has neither
// descriptions nor, for translated works, the English title and cover.
async function hydrate(
  item: MediaItem,
  _region: string,
  deadline: number
): Promise<MediaItem | null> {
  if (!item.id.startsWith(OPEN_LIBRARY_ID)) return item;
  const workId = item.id.slice(OPEN_LIBRARY_ID.length);
  // Both are bonuses: if one fails, log it and still return the book.
  const optional = <T>(name: string, value: Promise<T | undefined>) =>
    value.catch((error: unknown) => {
      console.warn(`books: ${name} for ${item.id} failed, returning it without`, error);
      return undefined;
    });
  const [edition, description] = await Promise.all([
    optional("English edition", englishEdition(workId, deadline)),
    optional("description", englishDescription(workId, deadline)),
  ]);
  // Only when there is none: a failed lookup (undefined) says nothing about the
  // title, and some English ones look foreign, such as "Les Misérables".
  if (edition === null && looksForeign(item.title)) return null;
  return {
    ...item,
    title: edition?.title ?? item.title,
    posterUrl: edition?.cover_i ? coverUrl(edition.cover_i) : item.posterUrl,
    synopsis:
      [item.synopsis, description].filter(Boolean).join(" ") ||
      "Open Library has no description for this one yet.",
  };
}

export const books: Source = { types: ["book"], fetchPool, hydrate };
