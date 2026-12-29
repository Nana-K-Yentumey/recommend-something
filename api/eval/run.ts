// Tests the recommender on real ratings: npm run eval (about a minute).
// README.md explains the method and the results.
import { writeFileSync } from "node:fs";
import { drawChart } from "./chart.ts";
import {
  app,
  highestScore,
  lottery,
  noLearning,
  random,
  thompson,
  type Method,
} from "./methods.ts";
import { loadMovieLens } from "./movielens.ts";
import { estimate, measure, type Result, type Setup } from "./replay.ts";

// The app asks TMDB for films rated 7 or more by enough people, so only those are used.
const MIN_RATING = 7;
const MIN_VOTES = 50;
// With far fewer films, every method would end up picking most of them.
const MIN_FILMS = 100;

// 20 films are one page of TMDB results. 4 or 5 stars count as liked.
const SETUP: Setup = { poolSize: 20, likedFrom: 4, feedbackRate: 1 };
// Other fair ways to set up the test. The result should hold in these too.
const OTHER_SETUPS: Record<string, Setup> = {
  "only 5 stars count as liked": { ...SETUP, likedFrom: 5 },
  "feedback on 3 picks in 10": { ...SETUP, feedbackRate: 0.3 },
  "60 films to choose from": { ...SETUP, poolSize: 60 },
};

// The bar for changing the app, set before there were any results: this many
// more liked picks, beyond the margin of error, with this share of the genres.
const MIN_GAIN = 0.03;
const MIN_GENRES_KEPT = 0.8;

// How much ratings can count. The app used the first before this test.
const RATING_POWERS = [2, 4, 8, 12, 16, 32, 64];
const POWER_BEFORE = RATING_POWERS[0]!;
const appBefore = lottery(POWER_BEFORE);

function compare(before: Result, result: Result) {
  const gain = estimate(result.liked.map((share, index) => share - before.liked[index]!));
  const genresKept = estimate(result.genres).mean / estimate(before.genres).mean;
  const clearsBar = gain.mean - gain.margin >= MIN_GAIN && genresKept >= MIN_GENRES_KEPT;
  return { gain, genresKept, clearsBar };
}

function row(before: Result, result: Result) {
  const { gain, genresKept, clearsBar } = compare(before, result);
  const percent = (share: number) => (100 * share).toFixed(1);
  const withMargin = ({ mean, margin }: typeof gain) => `${percent(mean)} ± ${percent(margin)}`;
  return {
    "liked %": withMargin(estimate(result.liked)),
    "against before": withMargin(gain),
    genres: estimate(result.genres).mean.toFixed(1),
    "genres kept %": Math.round(100 * genresKept),
    "from the same 50 films %": Math.round(100 * result.mostShownShare),
    "clears the bar": clearsBar,
  };
}

function printTable(title: string, before: Result, results: Record<string, Result>): void {
  console.log(`\n${title}`);
  console.table(
    Object.fromEntries(Object.entries(results).map(([name, result]) => [name, row(before, result)]))
  );
}

const everyone = (await loadMovieLens())
  .map(({ id, films }) => ({
    id,
    films: films.filter((film) => film.popularity >= MIN_VOTES && film.rating! >= MIN_RATING),
  }))
  .filter(({ films }) => films.length >= MIN_FILMS);
// Settings are chosen on one half of the people. The results come from the other.
const tuningHalf = everyone.filter(({ id }) => id % 2 === 1);
const reportHalf = everyone.filter(({ id }) => id % 2 === 0);
const beforeInTuning = measure(tuningHalf, appBefore, SETUP);

/**
 * Makes ratings count more, step by step, until a method clears the bar. Going
 * further would find more liked films, but more of the same ones for everyone.
 */
function tune(name: string, methodWith: (ratingPower: number) => Method): number {
  const tried: Record<string, Result> = {};
  for (const power of RATING_POWERS) {
    const result = measure(tuningHalf, methodWith(power), SETUP);
    tried[`ratings to the power ${power}`] = result;
    if (!compare(beforeInTuning, result).clearsBar) continue;
    printTable(`Tuning on ${tuningHalf.length} people: ${name}`, beforeInTuning, tried);
    return power;
  }
  throw new Error(`No setting of ${name} clears the bar`);
}

tune("the app's lottery", lottery);
const thompsonPower = tune("Thompson sampling", thompson);

const before = measure(reportHalf, appBefore, SETUP);
const results = {
  now: measure(reportHalf, app, SETUP),
  random: measure(reportHalf, random, SETUP),
  highestScore: measure(reportHalf, highestScore(POWER_BEFORE), SETUP),
  thompson: measure(reportHalf, thompson(thompsonPower), SETUP),
};
printTable(`Results on ${reportHalf.length} other people`, before, {
  Random: results.random,
  "The app before, learning off": measure(reportHalf, lottery(POWER_BEFORE, noLearning), SETUP),
  "The app before": before,
  "The app now": results.now,
  "Highest score": results.highestScore,
  "Thompson sampling": results.thompson,
});

const lotteries = Object.fromEntries(
  RATING_POWERS.map((power) => [power, measure(reportHalf, lottery(power), SETUP)])
);
printTable("The same people: the app's lottery by the power of ratings", before, lotteries);

console.log("\nThe app now, against the app before, in other setups");
console.table(
  Object.fromEntries(
    Object.entries(OTHER_SETUPS).map(([name, setup]) => [
      name,
      row(measure(reportHalf, appBefore, setup), measure(reportHalf, app, setup)),
    ])
  )
);

const bar = estimate(before.liked).mean + MIN_GAIN;
const chart = drawChart({ ...results, lotteries: Object.values(lotteries), bar });
writeFileSync(new URL("chart.svg", import.meta.url), chart);
