// Mirrored by app/src/lib/api.ts. Keep the two in sync.
export type MediaType = "movie" | "series" | "anime" | "manga" | "comic" | "book";

export interface MediaLink {
  label: string;
  url: string;
  kind: "stream" | "rent" | "buy" | "info";
}

export interface MediaItem {
  id: string; // "tmdb:movie:123"
  type: MediaType;
  title: string;
  year: number | null;
  synopsis: string;
  posterUrl: string | null;
  genres: string[];
  rating: number | null; // 0 to 10
  popularity: number; // source-specific; scoring uses its percentile within a pool
  length: string | null; // "2h 16m", "3 seasons"
  links: MediaLink[];
  // ISO 3166-1 alpha-2 country of origin when the source gives one ("KR"),
  // so the app can label Korean and Chinese comics as manhwa and manhua.
  origin: string | null;
  trailer: Trailer | null;
}

// YouTube only: the app plays trailers in YouTube's own embedded player.
export interface Trailer {
  site: "youtube";
  videoId: string;
  thumbnailUrl: string;
}

export interface PoolFilters {
  /** Canonical genre -> how much the user likes it; 1 when absent. */
  weights: Record<string, number>;
  /** Ids that won't be picked, so a source can tell when it needs fresh titles. */
  exclude: ReadonlySet<string>;
  /** TMDB provider ids. Movies and series only. */
  services: number[];
}

export interface Source {
  types: MediaType[];
  /**
   * Cheap candidates: length and links may still be missing, and excluded ids
   * may still be present. genres means "any of"; a source that has none of
   * them doesn't filter. deadline (epoch ms) is when the pool must be done;
   * pass it to every fetchJson call.
   */
  fetchPool(
    type: MediaType,
    genres: string[],
    region: string,
    deadline: number,
    filters: PoolFilters
  ): Promise<MediaItem[]>;
  /**
   * Fills in length and links for the one item that was picked. Links to the
   * services someone chose come first. Null means the title turned out to be
   * unusable, so another should be picked.
   */
  hydrate(
    item: MediaItem,
    region: string,
    deadline: number,
    services?: number[]
  ): Promise<MediaItem | null>;
}
