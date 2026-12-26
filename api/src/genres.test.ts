import { describe, expect, test } from "vitest";
import { CANONICAL_GENRES, GENRES, sourceNames, toCanonical, withGenre } from "./genres";

describe("sourceNames", () => {
  test("maps canonical genres to one source's names", () => {
    expect(sourceNames(["Science Fiction", "Magical Girl"], "anilist")).toEqual([
      "Sci-Fi",
      "Mahou Shoujo",
    ]);
  });

  test("deduplicates names shared by several canonical genres", () => {
    // TMDB TV folds Action and Adventure into one genre.
    expect(sourceNames(["Action", "Adventure"], "tmdbTv")).toEqual(["Action & Adventure"]);
  });

  test("drops genres the source doesn't have, and unknown names", () => {
    expect(sourceNames(["Mecha", "Not A Genre"], "tmdbMovie")).toEqual([]);
  });
});

describe("toCanonical", () => {
  test("maps source names back to canonical genres", () => {
    // Order isn't part of the contract, so compare sorted.
    expect(toCanonical("anilist", ["Sci-Fi", "Comedy"]).sort()).toEqual([
      "Comedy",
      "Science Fiction",
    ]);
  });

  test("a shared source name maps to every canonical genre that uses it", () => {
    expect(toCanonical("tmdbTv", ["Sci-Fi & Fantasy"]).sort()).toEqual([
      "Fantasy",
      "Science Fiction",
    ]);
  });

  test("drops unmapped names", () => {
    expect(toCanonical("anilist", ["Ecchi", "Unknown"])).toEqual([]);
  });
});

test("every canonical genre is served by at least one source", () => {
  for (const name of CANONICAL_GENRES) {
    const def = GENRES[name]!;
    const total = def.tmdbMovie.length + def.tmdbTv.length + def.anilist.length + def.books.length;
    expect(total, name).toBeGreaterThan(0);
  }
});

test("withGenre adds a genre once", () => {
  const item = { genres: ["Drama"] };
  expect(withGenre(item, "War").genres).toEqual(["Drama", "War"]);
  expect(withGenre(item, "Drama")).toBe(item);
});
