import { expect, test } from "vitest";
import { random, type Feedback, type Method } from "./methods.ts";
import type { Person } from "./movielens.ts";
import { seeded } from "./random.ts";
import { estimate, measure, replay } from "./replay.ts";

const SETUP = { poolSize: 20, likedFrom: 4, feedbackRate: 1 };

/** Gives 1 to 5 stars in turn, one genre for each. */
const person = (id: number, filmCount: number): Person => ({
  id,
  films: Array.from({ length: filmCount }, (_, index) => ({
    id: `${id}-${index}`,
    type: "movie",
    genres: [`Genre ${index % 5}`],
    rating: 8,
    popularity: 1,
    stars: (index % 5) + 1,
  })),
});

test("a replay is 30 different films", () => {
  const picks = replay(person(1, 40), random, SETUP, seeded(1));
  expect(new Set(picks).size).toBe(30);
});

test("a method learns the stars of a film only once it has picked it", () => {
  const seen: Feedback[] = [];
  const spy: Method = (pool, feedback, rng) => {
    seen.push(structuredClone(feedback));
    return random(pool, feedback, rng);
  };
  const picks = replay(person(1, 40), spy, SETUP, seeded(1));

  for (const [step, { liked, disliked }] of seen.entries()) {
    const earlier = picks.slice(0, step);
    expect(liked).toEqual(earlier.filter(({ stars }) => stars >= 4));
    expect(disliked).toEqual(earlier.filter(({ stars }) => stars <= 2));
  }
});

test("measures what was liked, how many genres came up and how often films repeat", () => {
  // With only 30 films each, everything gets picked: 60 films, equally often.
  const result = measure([person(1, 30), person(2, 30)], random, SETUP);
  expect(result.liked).toEqual([0.4, 0.4]);
  expect(result.genres).toEqual([5, 5]);
  expect(result.mostShownShare).toBeCloseTo(50 / 60);
});

test("an average comes with its 95% margin of error", () => {
  const { mean, margin } = estimate([1, 2, 3, 4, 5]);
  expect(mean).toBe(3);
  expect(margin).toBeCloseTo(1.96 * Math.sqrt(2.5 / 5));
});
