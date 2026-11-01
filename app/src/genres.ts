// Canonical genre -> the names each source uses. TMDB names come from its own
// genre lists (movie and TV differ); AniList names from its GenreCollection.
// Book subjects are provisional: they get checked against real Google Books
// results in the Books step.
export interface GenreDef {
  tmdbMovie: string[];
  tmdbTv: string[];
  anilist: string[];
  books: string[];
}

const g = (
  tmdbMovie: string[],
  tmdbTv: string[],
  anilist: string[],
  books: string[]
): GenreDef => ({ tmdbMovie, tmdbTv, anilist, books });

export const GENRES: Record<string, GenreDef> = {
  Action: g(["Action"], ["Action & Adventure"], ["Action"], ["Action & Adventure"]),
  Adventure: g(["Adventure"], ["Action & Adventure"], ["Adventure"], ["Adventure"]),
  Animation: g(["Animation"], ["Animation"], [], []),
  Comedy: g(["Comedy"], ["Comedy"], ["Comedy"], ["Humor"]),
  Crime: g(["Crime"], ["Crime"], [], ["Crime"]),
  Documentary: g(["Documentary"], ["Documentary"], [], []),
  Drama: g(["Drama"], ["Drama"], ["Drama"], []),
  Family: g(["Family"], ["Family", "Kids"], [], ["Juvenile Fiction"]),
  Fantasy: g(["Fantasy"], ["Sci-Fi & Fantasy"], ["Fantasy"], ["Fantasy"]),
  History: g(["History"], [], [], ["History"]),
  Horror: g(["Horror"], [], ["Horror"], ["Horror"]),
  "Magical Girl": g([], [], ["Mahou Shoujo"], []),
  Mecha: g([], [], ["Mecha"], []),
  Music: g(["Music"], [], ["Music"], ["Music"]),
  Mystery: g(["Mystery"], ["Mystery"], ["Mystery"], ["Mystery & Detective"]),
  Psychological: g([], [], ["Psychological"], ["Psychological"]),
  Romance: g(["Romance"], [], ["Romance"], ["Romance"]),
  "Science Fiction": g(["Science Fiction"], ["Sci-Fi & Fantasy"], ["Sci-Fi"], ["Science Fiction"]),
  "Slice of Life": g([], [], ["Slice of Life"], []),
  Sports: g([], [], ["Sports"], ["Sports & Recreation"]),
  Supernatural: g([], [], ["Supernatural"], []),
  Thriller: g(["Thriller"], [], ["Thriller"], ["Thrillers"]),
  War: g(["War"], ["War & Politics"], [], ["War & Military"]),
  Western: g(["Western"], ["Western"], [], ["Westerns"]),
};

export const CANONICAL_GENRES = Object.keys(GENRES);

// AniList genres that mark adult content. Never requested, and items that
// carry them are dropped.
export const ANILIST_BLOCKED = ["Ecchi", "Hentai"];

export type GenreSource = keyof GenreDef;

/** Canonical genres -> the names one source uses for them (deduplicated). */
export function sourceNames(canonical: string[], source: GenreSource): string[] {
  const out = new Set<string>();
  for (const name of canonical) {
    for (const n of GENRES[name]?.[source] ?? []) out.add(n);
  }
  return [...out];
}

/** A source's genre names -> canonical genres. Names we don't map are dropped. */
export function toCanonical(source: GenreSource, names: string[]): string[] {
  const out = new Set<string>();
  for (const [canonical, def] of Object.entries(GENRES)) {
    if (def[source].some((n) => names.includes(n))) out.add(canonical);
  }
  return [...out];
}