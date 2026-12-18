import { expect, test } from "vitest";
import { formatLength, pickTrailer, yearOf, type TmdbVideo } from "./tmdb";

test("movie runtime as hours and minutes", () => {
  expect(formatLength("movie", { runtime: 136 })).toBe("2h 16m");
  expect(formatLength("movie", { runtime: 120 })).toBe("2h 0m");
  expect(formatLength("movie", { runtime: 45 })).toBe("45m");
  expect(formatLength("movie", { runtime: null })).toBeNull();
  expect(formatLength("movie", {})).toBeNull();
});

test("series as a season count", () => {
  expect(formatLength("tv", { number_of_seasons: 1 })).toBe("1 season");
  expect(formatLength("tv", { number_of_seasons: 3 })).toBe("3 seasons");
  expect(formatLength("tv", {})).toBeNull();
});

test("year from a TMDB date, null when missing or malformed", () => {
  expect(yearOf("1995-12-15")).toBe(1995);
  expect(yearOf(undefined)).toBeNull();
  expect(yearOf("")).toBeNull();
  expect(yearOf("TBA")).toBeNull();
});

const video = (over: Partial<TmdbVideo>): TmdbVideo => ({
  site: "YouTube",
  key: "aaaaaaaaaaa",
  type: "Trailer",
  official: true,
  ...over,
});

test("trailer: official trailer first, then any trailer, then teasers", () => {
  const teaser = video({ key: "teaser00001", type: "Teaser" });
  const fanTrailer = video({ key: "fantrailer1", official: false });
  const officialTrailer = video({ key: "official001" });
  expect(pickTrailer([teaser, fanTrailer, officialTrailer])?.videoId).toBe("official001");
  expect(pickTrailer([teaser, fanTrailer])?.videoId).toBe("fantrailer1");
  expect(pickTrailer([teaser])?.videoId).toBe("teaser00001");
});

test("trailer: ignores other sites, other video types and bad ids", () => {
  expect(pickTrailer([video({ site: "Vimeo" })])).toBeNull();
  expect(pickTrailer([video({ type: "Featurette" })])).toBeNull();
  expect(pickTrailer([video({ key: "not-an-id" })])).toBeNull();
  expect(pickTrailer([])).toBeNull();
  expect(pickTrailer(undefined)).toBeNull();
});