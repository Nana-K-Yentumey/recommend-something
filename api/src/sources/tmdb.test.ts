import { expect, test } from "vitest";
import { formatLength, yearOf } from "./tmdb";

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
