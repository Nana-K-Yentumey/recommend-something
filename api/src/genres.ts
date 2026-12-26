export interface GenreDef {
  tmdbMovie: string[];
  tmdbTv: string[];
  anilist: string[];
  books: string[];
}

const genre = (
  tmdbMovie: string[],
  tmdbTv: string[],
  anilist: string[],
  books: string[]
): GenreDef => ({ tmdbMovie, tmdbTv, anilist, books });

// Canonical genre -> the names each source uses. TMDB names come from its own
// genre lists (movie and TV differ); AniList names from its GenreCollection.
// Book subjects are searched on Open Library and, as a fallback, on Google
// Books; both match them as case-insensitive text.
export const GENRES: Record<string, GenreDef> = {
  Action: genre(["Action"], ["Action & Adventure"], ["Action"], ["action and adventure"]),
  Adventure: genre(["Adventure"], ["Action & Adventure"], ["Adventure"], ["adventure"]),
  Animation: genre(["Animation"], ["Animation"], [], []),
  Comedy: genre(["Comedy"], ["Comedy"], ["Comedy"], ["humor"]),
  Crime: genre(["Crime"], ["Crime"], [], ["crime"]),
  Documentary: genre(["Documentary"], ["Documentary"], [], []),
  Drama: genre(["Drama"], ["Drama"], ["Drama"], []),
  Family: genre(["Family"], ["Family", "Kids"], [], ["juvenile fiction"]),
  Fantasy: genre(["Fantasy"], ["Sci-Fi & Fantasy"], ["Fantasy"], ["fantasy"]),
  History: genre(["History"], [], [], ["history"]),
  Horror: genre(["Horror"], [], ["Horror"], ["horror"]),
  "Magical Girl": genre([], [], ["Mahou Shoujo"], []),
  Mecha: genre([], [], ["Mecha"], []),
  Music: genre(["Music"], [], ["Music"], ["music"]),
  Mystery: genre(["Mystery"], ["Mystery"], ["Mystery"], ["mystery"]),
  Psychological: genre([], [], ["Psychological"], ["psychological fiction"]),
  Romance: genre(["Romance"], [], ["Romance"], ["romance"]),
  "Science Fiction": genre(["Science Fiction"], ["Sci-Fi & Fantasy"], ["Sci-Fi"], ["science fiction"]),
  "Slice of Life": genre([], [], ["Slice of Life"], []),
  Sports: genre([], [], ["Sports"], ["sports"]),
  Supernatural: genre([], [], ["Supernatural"], ["supernatural"]),
  Thriller: genre(["Thriller"], [], ["Thriller"], ["thriller"]),
  War: genre(["War"], ["War & Politics"], [], ["war"]),
  Western: genre(["Western"], ["Western"], [], ["western"]),
};

// TMDB has no TV genre for these, so series are found by keyword instead:
// horror, romance, and thriller or suspense. "|" means OR.
export const TMDB_TV_KEYWORDS: Record<string, string> = {
  Horror: "315058",
  Romance: "9840",
  Thriller: "316362|12565",
};

// AniList has no genre for these, but does have a tag.
export const ANILIST_TAGS: Record<string, string> = {
  Crime: "Crime",
  Family: "Family Life",
  History: "Historical",
  War: "War",
};

export const CANONICAL_GENRES = Object.keys(GENRES);

// AniList genres that mark adult content. Never requested; items carrying
// them are dropped.
export const ANILIST_BLOCKED = ["Ecchi", "Hentai"];

export type GenreSource = keyof GenreDef;

/** Canonical genres -> the names one source uses for them (deduplicated). */
export function sourceNames(canonical: string[], source: GenreSource): string[] {
  const names = new Set<string>();
  for (const name of canonical) {
    for (const sourceName of GENRES[name]?.[source] ?? []) names.add(sourceName);
  }
  return [...names];
}

/** A source's genre names -> canonical genres. Unmapped names are dropped. */
export function toCanonical(source: GenreSource, names: string[]): string[] {
  const canonical = new Set<string>();
  for (const [name, definition] of Object.entries(GENRES)) {
    if (definition[source].some((sourceName) => names.includes(sourceName))) canonical.add(name);
  }
  return [...canonical];
}

/** The item with a genre added, if it isn't there already. */
export function withGenre<T extends { genres: string[] }>(item: T, genre: string): T {
  return item.genres.includes(genre) ? item : { ...item, genres: [...item.genres, genre] };
}
