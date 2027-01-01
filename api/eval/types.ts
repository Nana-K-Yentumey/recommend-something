// How well does the app learn which types someone likes? Tried on made-up people,
// because nobody's real choices are tracked. Run it with `npm run eval:types`.
import { pathToFileURL } from "node:url";
import { typeWeights, variedTypes } from "../../app/src/lib/type-weights.ts";
import { pickName } from "../src/pick.ts";
import { seeded } from "./random.ts";

const TYPES = ["movie", "series", "anime", "manga", "comic", "book"];
const PICKS = 100;
const RUNS = 1000;
// The app asks for picks this far ahead, so what it learns shows a little later.
const READY_PICKS = 2;

/** The chance that they like a pick, for each type in turn. */
type Person = number[];

const PEOPLE: Record<string, Person> = {
  "Only likes movies and series": [0.45, 0.45, 0.02, 0.02, 0.02, 0.02],
  "Only likes manga": [0.02, 0.02, 0.02, 0.5, 0.02, 0.02],
  "Would rather watch than read": [0.4, 0.35, 0.2, 0.08, 0.08, 0.12],
  "Likes every type equally": TYPES.map(() => 0.3),
  "Likes every type equally, but rarely saves": TYPES.map(() => 0.05),
};

export interface Outcome {
  /** The share of the last 50 picks that they liked. */
  liked: number;
  /** The share of all picks that went to the type shown most. */
  mostShown: number;
}

export function simulate(person: Person, isLearning: boolean, runs = RUNS): Outcome {
  const rng = seeded(1);
  let liked = 0;
  let mostShown = 0;
  for (let run = 0; run < runs; run++) {
    const decided: { type: string; isLiked: boolean }[] = [];
    const picks: string[] = [];
    while (picks.length < PICKS) {
      const known = isLearning ? decided.slice(0, Math.max(0, picks.length - READY_PICKS)) : [];
      const weights = typeWeights(known) as Record<string, number>;
      const before = picks.at(-1);
      const types = before ? variedTypes(TYPES, before, weights) : TYPES;
      const type = pickName(types, weights, rng)!;
      picks.push(type);
      decided.push({ type, isLiked: rng() < person[TYPES.indexOf(type)]! });
    }
    liked += decided.slice(-50).filter((title) => title.isLiked).length / 50;
    const counts = TYPES.map((type) => picks.filter((pick) => pick === type).length);
    mostShown += Math.max(...counts) / PICKS;
  }
  return { liked: liked / runs, mostShown: mostShown / runs };
}

function report(): void {
  const percent = (share: number) => `${Math.round(share * 100)}%`;
  const rows = Object.entries(PEOPLE).map(([name, person]) => {
    const before = simulate(person, false);
    const now = simulate(person, true);
    return [name, percent(before.liked), percent(now.liked), percent(now.mostShown)];
  });
  const header = ["Someone who", "Liked before", "Liked now", "Most shown type"];
  for (const row of [header, header.map(() => "---"), ...rows]) console.log(`| ${row.join(" | ")} |`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) report();
