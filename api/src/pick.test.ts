import { describe, expect, test } from "vitest";
import { pickGenre, pickItem } from "./pick";
import type { MediaItem } from "./sources/types";

// mulberry32: a small seeded generator, so the draws are the same every run.
function seeded(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let mixed = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}

const item = (id: string, over: Partial<MediaItem> = {}): MediaItem => ({
  id,
  type: "movie",
  title: id,
  year: null,
  synopsis: "",
  posterUrl: null,
  genres: [],
  rating: 8,
  popularity: 1,
  length: null,
  links: [],
  origin: null,
  trailer: null,
  ...over,
});

const DRAWS = 1000;
function countPicks(pool: MediaItem[], weights = {}, exclude = new Set<string>()) {
  const rng = seeded(1);
  const counts: Record<string, number> = Object.fromEntries(pool.map(({ id }) => [id, 0]));
  for (let draw = 0; draw < DRAWS; draw++) counts[pickItem(pool, weights, exclude, rng)!.id]!++;
  return counts;
}

describe("pickItem", () => {
  test("never returns an excluded title", () => {
    const pool = [item("a"), item("b", { rating: 10 }), item("c")];
    const counts = countPicks(pool, {}, new Set(["b"]));
    expect(counts.b).toBe(0);
    expect(counts.a! + counts.c!).toBe(DRAWS);
  });

  test("null when nothing is left", () => {
    expect(pickItem([item("a")], {}, new Set(["a"]), Math.random)).toBeNull();
    expect(pickItem([], {}, new Set(), Math.random)).toBeNull();
  });

  test("a genre weighted 2 comes up far more often than one weighted 0.25", () => {
    const pool = [item("liked", { genres: ["Horror"] }), item("disliked", { genres: ["War"] })];
    const { liked, disliked } = countPicks(pool, { Horror: 2, War: 0.25 });
    expect(liked!).toBeGreaterThan(disliked! * 5);
    expect(disliked!).toBeGreaterThan(0);
  });

  test("better rated titles come up more often, and unrated ones count as average", () => {
    const pool = [
      item("best", { rating: 10 }),
      item("unrated", { rating: null }),
      item("worst", { rating: 5 }),
    ];
    const { best, unrated, worst } = countPicks(pool);
    expect(best!).toBeGreaterThan(unrated!);
    expect(unrated!).toBeGreaterThan(worst!);
  });

  test("popularity has only a light effect", () => {
    const pool = [item("famous", { popularity: 1_000_000 }), item("obscure", { popularity: 1 })];
    const { famous, obscure } = countPicks(pool);
    expect(famous!).toBeGreaterThan(obscure!);
    expect(famous!).toBeLessThan(obscure! * 2);
  });

  test("works when nothing is rated", () => {
    expect(pickItem([item("a", { rating: null })], {}, new Set(), Math.random)?.id).toBe("a");
  });
});

test("pickGenre follows the weights, and is null without genres", () => {
  const rng = seeded(2);
  const picks = Array.from({ length: DRAWS }, () => pickGenre(["Drama", "War"], { War: 0.25 }, rng));
  const wars = picks.filter((genre) => genre === "War").length;
  expect(wars).toBeGreaterThan(DRAWS * 0.1);
  expect(wars).toBeLessThan(DRAWS * 0.3);
  expect(pickGenre([], {}, rng)).toBeNull();
});
