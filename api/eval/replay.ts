import type { Feedback, Method } from "./methods.ts";
import type { Person, RatedFilm } from "./movielens.ts";
import { seeded, type Rng } from "./random.ts";

const PICKS = 30;
// Each person is replayed this often, with other random numbers each time.
const RUNS = 2;
const MOST_SHOWN = 50;
const DISLIKED_UP_TO = 2; // stars

export interface Setup {
  /** Films to choose from at each step. */
  poolSize: number;
  /** The fewest stars that count as liked. */
  likedFrom: number;
  /** The share of picks the person gives any feedback on. */
  feedbackRate: number;
}

export interface Result {
  /** For each person, the share of picks they liked. */
  liked: number[];
  /** For each person, how many genres came up in a run. */
  genres: number[];
  /** The share of everyone's picks that went to the 50 films shown most. */
  mostShownShare: number;
}

const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

/** An average with its margin of error: the half-width of its 95% confidence interval. */
export function estimate(values: number[]): { mean: number; margin: number } {
  const average = mean(values);
  const squares = values.reduce((sum, value) => sum + (value - average) ** 2, 0);
  const variance = squares / (values.length - 1);
  return { mean: average, margin: 1.96 * Math.sqrt(variance / values.length) };
}

/** Films at random. Shuffles them to the front of the list, so it needn't be copied. */
function sample(films: RatedFilm[], size: number, rng: Rng): RatedFilm[] {
  const count = Math.min(size, films.length);
  for (let index = 0; index < count; index++) {
    const other = index + Math.floor(rng() * (films.length - index));
    [films[index], films[other]] = [films[other]!, films[index]!];
  }
  return films.slice(0, count);
}

/** The films a method picks for one person, learning from their real stars as it goes. */
export function replay(person: Person, method: Method, setup: Setup, rng: Rng): RatedFilm[] {
  const unseen = [...person.films];
  const feedback: Feedback = { liked: [], disliked: [] };
  const picks: RatedFilm[] = [];
  while (picks.length < PICKS) {
    const pick = method(sample(unseen, setup.poolSize, rng), feedback, rng);
    unseen.splice(unseen.indexOf(pick), 1);
    picks.push(pick);
    if (rng() >= setup.feedbackRate) continue;
    if (pick.stars >= setup.likedFrom) feedback.liked.push(pick);
    else if (pick.stars <= DISLIKED_UP_TO) feedback.disliked.push(pick);
  }
  return picks;
}

export function measure(people: Person[], method: Method, setup: Setup): Result {
  const timesShown = new Map<string, number>();
  const liked: number[] = [];
  const genres: number[] = [];
  for (const person of people) {
    const runs = Array.from({ length: RUNS }, (_, run) =>
      replay(person, method, setup, seeded(person.id * RUNS + run))
    );
    const picks = runs.flat();
    liked.push(picks.filter((film) => film.stars >= setup.likedFrom).length / picks.length);
    genres.push(mean(runs.map((run) => new Set(run.flatMap((film) => film.genres)).size)));
    for (const { id } of picks) timesShown.set(id, (timesShown.get(id) ?? 0) + 1);
  }
  const mostShown = [...timesShown.values()].sort((a, b) => b - a).slice(0, MOST_SHOWN);
  const allPicks = people.length * RUNS * PICKS;
  return { liked, genres, mostShownShare: mostShown.reduce((a, b) => a + b, 0) / allPicks };
}
