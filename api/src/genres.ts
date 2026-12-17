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
// No source reads the book subjects yet. They get checked against real
// Google Books results when that source is added (PLAN.md, Phase 2).
export const GENRES: Record<string, GenreDef> = {
  Action: genre(["Action"], ["Action & Adventure"], ["Action"], ["Action & Adventure"]),
  Adventure: genre(["Adventure"], ["Action & Adventure"], ["Adventure"], ["Adventure"]),
  Animation: genre(["Animation"], ["Animation"], [], []),
  Comedy: genre(["Comedy"], ["Comedy"], ["Comedy"], ["Humor"]),
  Crime: genre(["Crime"], ["Crime"], [], ["Crime"]),
  Documentary: genre(["Documentary"], ["Documentary"], [], []),
  Drama: genre(["Drama"], ["Drama"], ["Drama"], []),
  Family: genre(["Family"], ["Family", "Kids"], [], ["Juvenile Fiction"]),
  Fantasy: genre(["Fantasy"], ["Sci-Fi & Fantasy"], ["Fantasy"], ["Fantasy"]),
  History: genre(["History"], [], [], ["History"]),
  Horror: genre(["Horror"], [], ["Horror"], ["Horror"]),
  "Magical Girl": genre([], [], ["Mahou Shoujo"], []),
  Mecha: genre([], [], ["Mecha"], []),
  Music: genre(["Music"], [], ["Music"], ["Music"]),
  Mystery: genre(["Mystery"], ["Mystery"], ["Mystery"], ["Mystery & Detective"]),
  Psychological: genre([], [], ["Psychological"], ["Psychological"]),
  Romance: genre(["Romance"], [], ["Romance"], ["Romance"]),
  "Science Fiction": genre(["Science Fiction"], ["Sci-Fi & Fantasy"], ["Sci-Fi"], ["Science Fiction"]),
  "Slice of Life": genre([], [], ["Slice of Life"], []),
  Sports: genre([], [], ["Sports"], ["Sports & Recreation"]),
  Supernatural: genre([], [], ["Supernatural"], []),
  Thriller: genre(["Thriller"], [], ["Thriller"], ["Thrillers"]),
  War: genre(["War"], ["War & Politics"], [], ["War & Military"]),
  Western: genre(["Western"], ["Western"], [], ["Westerns"]),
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
