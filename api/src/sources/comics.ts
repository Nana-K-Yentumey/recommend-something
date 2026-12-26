import data from "./comics.json";
import type { MediaItem, MediaType, Source } from "./types";

// A hand-picked list instead of a search: no free API says which comics are good,
// and a fixed list costs nothing and can't be down. `npm run check-comics`
// confirms that Open Library still has every work and cover.
export interface ComicEntry {
  slug: string;
  title: string;
  creators: string[];
  year: number;
  genres: string[];
  olWork: string;
  coverId: number;
  rating: number | null; // 0 to 10
  ratingCount: number;
  length: string | null; // "Volume 1 of 11", "Standalone"
  synopsis: string;
}

export const COMICS: readonly ComicEntry[] = data;

const listed = new Intl.ListFormat("en-GB", { style: "long", type: "conjunction" });

function toItem(comic: ComicEntry): MediaItem {
  return {
    id: `comic:comic:${comic.slug}`,
    type: "comic",
    title: comic.title,
    year: comic.year,
    synopsis: `By ${listed.format(comic.creators)}. ${comic.synopsis}`,
    posterUrl: `https://covers.openlibrary.org/b/id/${comic.coverId}-L.jpg`,
    genres: comic.genres,
    rating: comic.rating,
    popularity: comic.ratingCount,
    length: comic.length,
    links: [
      {
        label: "View on Open Library",
        url: `https://openlibrary.org/works/${comic.olWork}`,
        kind: "info",
      },
    ],
    origin: null,
    trailer: null,
  };
}

// Any of the requested genres will do. If no comic carries any of them, the
// request doesn't restrict comics, the same as for the other sources.
function matching(genres: string[]): readonly ComicEntry[] {
  const found = COMICS.filter((comic) => comic.genres.some((genre) => genres.includes(genre)));
  return found.length > 0 ? found : COMICS;
}

async function fetchPool(type: MediaType, genres: string[]): Promise<MediaItem[]> {
  if (type !== "comic") throw new Error(`Comics source does not serve ${type}`);
  return matching(genres).map(toItem);
}

// The list's items are complete already.
async function hydrate(item: MediaItem): Promise<MediaItem> {
  return item;
}

export const comics: Source = { types: ["comic"], fetchPool, hydrate };
