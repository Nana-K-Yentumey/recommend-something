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

/** The place in the list of the last one shown. */
const lastShown = createStored<number>({
  key: "opening:v1",
  initial: NONE_YET,
  parse: (stored) =>
    typeof stored === "number" && Number.isInteger(stored) && stored >= 0 ? stored : NONE_YET,
});

async function next(): Promise<string> {
  await lastShown.load();
  // In turn rather than at random, so none comes back before the others were shown.
  lastShown.update((last) => (last + 1) % OPENINGS.length);
  return OPENINGS[lastShown.get()] ?? OPENINGS[0];
}

let opening: Promise<string> | undefined;

/** The message for this start of the app, the same however often it is asked for. */
export function openingMessage(): Promise<string> {
  opening ??= next();
  return opening;
}
