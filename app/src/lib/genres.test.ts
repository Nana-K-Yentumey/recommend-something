import comics from "../../../api/src/sources/comics.json";
import * as api from "../../../api/src/genres";

import type { MediaType } from "@/lib/api";
import { startApp } from "@/lib/test-support";

const { ALL_TYPES, GENRES, genresFor } = startApp().taste;

const hasAniListName = (genre: string) =>
  api.GENRES[genre]!.anilist.length > 0 || genre in api.ANILIST_TAGS;

/** Whether the API can filter a type by a genre, going by its own mappings. */
const CAN_FILTER: Record<MediaType, (genre: string) => boolean> = {
  movie: (genre) => api.GENRES[genre]!.tmdbMovie.length > 0,
  series: (genre) => api.GENRES[genre]!.tmdbTv.length > 0 || genre in api.TMDB_TV_KEYWORDS,
  anime: hasAniListName,
  manga: hasAniListName,
  comic: (genre) => comics.some((comic) => comic.genres.includes(genre)),
  book: (genre) => api.GENRES[genre]!.books.length > 0,
};

test("the app offers the API's genres", () => {
  expect(GENRES).toEqual(api.CANONICAL_GENRES);
});

test.each(ALL_TYPES)("the genres offered for %s are those the API can filter by", (type) => {
  expect(genresFor([type])).toEqual(api.CANONICAL_GENRES.filter(CAN_FILTER[type]));
});
