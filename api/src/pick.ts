import type { MediaItem, MediaType } from "./sources/types";

type Weights = Record<string, number>;

/** The parts of a title that the draw looks at. */
export type Candidate = Pick<MediaItem, "id" | "type" | "genres" | "rating" | "popularity">;

// Used when nothing in the pool is rated, so only relative weights matter.
const DEFAULT_RATING = 7;
// The odds of a title grow with its rating to this power. A replay of real film
// ratings chose the 12 (eval/README.md). Books and comics can be rated by only a
// few people, so a high rating says less about them.
const RATING_POWER: Record<MediaType, number> = {
  movie: 12,
  series: 12,
  anime: 12,
  manga: 12,
  book: 2,
  comic: 2,
};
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

/** One of the names, such as genres, liked ones more often. Null if there are none. */
export function pickName<T extends string>(
  names: T[],
  weights: Weights,
  rng: () => number
): T | null {
  return weightedChoice(
    names,
    names.map((name) => weights[name] ?? 1),
    rng
  );
}

/**
 * How likely each candidate is to be picked, compared with the others. Only the
 * replay in eval/ sets ratingPower, to compare the app with other settings.
 */
export function scoreItems(
  candidates: Candidate[],
  weights: Weights,
  ratingPower?: number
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
    return quality ** (ratingPower ?? RATING_POWER[item.type]) * taste * popularity;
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
