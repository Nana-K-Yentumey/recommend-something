import { expect, test } from "vitest";
import type { Candidate } from "../src/pick.ts";
import { app, highestScore, lottery, thompson, type Feedback, type Method } from "./methods.ts";
import { seeded } from "./random.ts";

const film = (id: string, over: Partial<Candidate> = {}): Candidate => ({
  id,
  type: "movie",
  genres: [],
  rating: 8,
  popularity: 1,
  ...over,
});
const horror = film("horror", { genres: ["Horror"] });
const war = film("war", { genres: ["War"] });
const nothingYet: Feedback = { liked: [], disliked: [] };

function picksOf(method: Method, pool: Candidate[], feedback = nothingYet): string[] {
  const rng = seeded(1);
  return Array.from({ length: 1000 }, () => method(pool, feedback, rng).id);
}

const shareOf = (id: string, picks: string[]) =>
  picks.filter((pick) => pick === id).length / picks.length;

test("the lottery at the app's own setting picks what the app picks", () => {
  const pool = [film("best", { rating: 9.5 }), horror, war, film("famous", { popularity: 9 })];
  const feedback = { liked: [horror], disliked: [war] };
  expect(picksOf(lottery(12), pool, feedback)).toEqual(picksOf(app, pool, feedback));
});

test("a higher power makes the lottery favour better rated films", () => {
  const pool = [film("good", { rating: 7 }), film("better", { rating: 8.5 })];
  const shares = [2, 12].map((power) => shareOf("better", picksOf(lottery(power), pool)));
  expect(shares[0]).toBeCloseTo(0.6, 1);
  expect(shares[1]).toBeCloseTo(0.91, 1);
});

test("the highest score leaves nothing to chance", () => {
  const pool = [film("good"), film("best", { rating: 8.1 }), film("fine", { rating: 7 })];
  expect(shareOf("best", picksOf(highestScore(2), pool))).toBe(1);
});

test("Thompson sampling tries both genres, then settles on the liked one", () => {
  const pool = [horror, war];
  const tenEach = { liked: Array(10).fill(horror), disliked: Array(10).fill(war) };
  expect(shareOf("horror", picksOf(thompson(2), pool))).toBeCloseTo(0.5, 1);
  expect(shareOf("horror", picksOf(thompson(2), pool, tenEach))).toBeGreaterThan(0.99);
});
