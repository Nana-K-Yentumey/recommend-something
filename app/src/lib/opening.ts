import { createStored } from "@/lib/stored";

/**
 * What the first card says, one per start of the app. It is set very large: words
 * of up to ten letters, and four lines on a small phone, are what fits.
 */
export const OPENINGS = [
  "Bored?\nHere's one good thing.",
  "Can't decide?\nDon't.",
  "Nothing on?\nLook again.",
  "Seen it all?\nDoubt it.",
  "Stop scrolling.\nStart here.",
  "Bored again?\nGood timing.",
  "Too many choices?\nHave one.",
  "Got an hour?\nSpend it well.",
  "Nothing to do?\nNow there is.",
  "Boredom ends here.",
] as const;

const NONE_YET = -1;

/** What moves behind the message: columns or rows of posters, sliding past each other. */
export type Scene = "columns" | "rows";

export interface Opening {
  message: string;
  scene: Scene;
  /** Counts the starts of the app, from 0. */
  start: number;
}

/** The number of the last start. */
const lastStart = createStored<number>({
  key: "opening:v1",
  initial: NONE_YET,
  parse: (stored) =>
    typeof stored === "number" && Number.isSafeInteger(stored) && stored >= 0 ? stored : NONE_YET,
});

async function next(): Promise<Opening> {
  await lastStart.load();
  // In turn rather than at random, so none comes back before the others were shown.
  lastStart.update((last) => last + 1);
  const start = lastStart.get();
  const round = Math.floor(start / OPENINGS.length);
  return {
    message: OPENINGS[start % OPENINGS.length] ?? OPENINGS[0],
    // The other way around each round, so a message isn't tied to one scene.
    scene: (start + round) % 2 === 0 ? "columns" : "rows",
    start,
  };
}

let opening: Promise<Opening> | undefined;

/** What the first card shows at this start of the app, the same however often it is asked for. */
export function currentOpening(): Promise<Opening> {
  opening ??= next();
  return opening;
}
