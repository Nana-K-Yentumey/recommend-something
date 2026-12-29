import { genreWeights } from "../../app/src/lib/genre-weights.ts";
import { pickItem, scoreItems, weightedChoice, type Candidate } from "../src/pick.ts";
import type { Rng } from "./random.ts";

/** What one person has said about the picks so far. */
export interface Feedback {
  liked: Candidate[];
  disliked: Candidate[];
}

/** Picks a film from the pool. It can't see the person's stars: `Candidate` has none. */
export type Method = <T extends Candidate>(pool: T[], feedback: Feedback, rng: Rng) => T;

/** Turns feedback into how much each genre is liked. */
type Learning = (pool: Candidate[], feedback: Feedback, rng: Rng) => Record<string, number>;

/** The phone's own code. A like counts as a save, and a dislike as "not for me". */
const appLearning: Learning = (_pool, { liked, disliked }) => {
  const marks = disliked.map(({ id, genres }) => [id, { mark: "hidden" as const, genres }]);
  return genreWeights(Object.fromEntries(marks), liked);
};

export const noLearning: Learning = () => ({});

function countGenres(films: Candidate[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const { genres } of films) {
    for (const genre of genres) counts.set(genre, (counts.get(genre) ?? 0) + 1);
  }
  return counts;
}

/**
 * A random guess at the share of a genre's films this person likes. The longer
 * the tally, the closer the guesses stay to it. This is a draw from the beta
 * distribution, which for whole numbers is one of a sorted list of random ones.
 */
function guessShareLiked(likes: number, dislikes: number, rng: Rng): number {
  const draws = Array.from({ length: likes + dislikes + 1 }, rng).sort((a, b) => a - b);
  return draws[likes]!;
}

const guesses: Learning = (pool, { liked, disliked }, rng) => {
  const likes = countGenres(liked);
  const dislikes = countGenres(disliked);
  const genres = new Set(pool.flatMap((film) => film.genres));
  return Object.fromEntries(
    [...genres].map((genre) => [
      genre,
      guessShareLiked(likes.get(genre) ?? 0, dislikes.get(genre) ?? 0, rng),
    ])
  );
};

export const random: Method = (pool, _feedback, rng) => pool[Math.floor(rng() * pool.length)]!;

/** Exactly what the app does. */
export const app: Method = (pool, feedback, rng) =>
  pickItem(pool, appLearning(pool, feedback, rng), new Set(), rng)!;

/** A draw like the app's, where a higher score only means better odds. */
export const lottery =
  (ratingPower: number, learn = appLearning): Method =>
  (pool, feedback, rng) =>
    weightedChoice(pool, scoreItems(pool, learn(pool, feedback, rng), ratingPower), rng)!;

/** No draw: always the film with the highest score. */
export const highestScore =
  (ratingPower: number, learn = appLearning): Method =>
  (pool, feedback, rng) => {
    const scores = scoreItems(pool, learn(pool, feedback, rng), ratingPower);
    return pool[scores.indexOf(Math.max(...scores))]!;
  };

/**
 * Thompson sampling: guess how much each genre is liked, then take the best film
 * as if the guesses were right. Genres it knows little about get wild guesses, so
 * they still win sometimes. That is how it keeps exploring.
 */
export const thompson = (ratingPower: number): Method => highestScore(ratingPower, guesses);
