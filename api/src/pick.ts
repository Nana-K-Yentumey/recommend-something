import type { MediaItem } from "./sources/types";

type Weights = Record<string, number>;

/** The parts of a title that the draw looks at. */
export type Candidate = Pick<MediaItem, "id" | "genres" | "rating" | "popularity">;

// Used when nothing in the pool is rated, so only relative weights matter.
const DEFAULT_RATING = 7;
// The odds of a title grow with its rating to this power.
const RATING_POWER = 2;
// How far popularity can move a title's weight either way.
const POPULARITY_EFFECT = 0.2;

const average = (values: number[]) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

export function weightedChoice<T>(values: T[], weights: number[], rng: () => number): T | null {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let remaining = rng() * total;
  for (const [index, value] of values.entries()) {
    remaining -= weights[index]!;
    if (remaining < 0) return value;
  }
  // Rounding can leave a sliver at the end of the range.
  return values.at(-1) ?? null;
}

/** One of the user's genres, liked ones more often. Null if there are none. */
export function pickGenre(genres: string[], weights: Weights, rng: () => number): string | null {
  return weightedChoice(
    genres,
    genres.map((genre) => weights[genre] ?? 1),
    rng
  );
}

/** How likely each candidate is to be picked, compared with the others. */
export function scoreItems(
  candidates: Candidate[],
  weights: Weights,
  ratingPower = RATING_POWER
): number[] {
  const ratings = candidates.flatMap((item) => item.rating ?? []);
  const averageRating = ratings.length > 0 ? average(ratings) : DEFAULT_RATING;
  // Popularity means something different in each source, so only its rank counts.
  const byPopularity = candidates.map((item) => item.popularity).sort((a, b) => a - b);
  const percentile = (popularity: number) =>
    byPopularity.length > 1 ? byPopularity.indexOf(popularity) / (byPopularity.length - 1) : 0.5;

  return candidates.map((item) => {
    const quality = (item.rating ?? averageRating) / 10;
    const taste =
      item.genres.length > 0 ? average(item.genres.map((genre) => weights[genre] ?? 1)) : 1;
    const popularity = 1 + POPULARITY_EFFECT * (2 * percentile(item.popularity) - 1);
    return quality ** ratingPower * taste * popularity;
  });
}

/**
 * One title that isn't excluded, or null if none is left. Better rated titles
 * and liked genres come up more often, and popular titles slightly more often.
 */
export function pickItem<T extends Candidate>(
  pool: T[],
  weights: Weights,
  exclude: ReadonlySet<string>,
  rng: () => number
): T | null {
  const candidates = pool.filter((item) => !exclude.has(item.id));
  return weightedChoice(candidates, scoreItems(candidates, weights), rng);
}
