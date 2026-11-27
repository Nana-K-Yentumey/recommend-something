// Mirrored by app/src/lib/api.ts. Keep the two in sync.
export type MediaType = "movie" | "series" | "anime" | "manga" | "book";
export type RequestType = MediaType | "any";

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
}

export interface Source {
  types: MediaType[];
  /** Cheap candidates: length is null and links is empty. */
  fetchPool(
    type: MediaType,
    genres: string[],
    region: string
  ): Promise<MediaItem[]>;
  /** Fills in length and links for the one item that was picked. */
  hydrate(item: MediaItem, region: string): Promise<MediaItem>;
}