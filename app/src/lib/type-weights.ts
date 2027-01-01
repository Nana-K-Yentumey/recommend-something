// No imports, so that the simulation in api/eval can run this outside the app.

interface Decided<T extends string> {
  type: T;
  /** Saved or marked as seen, rather than skipped or marked as not for me. */
  isLiked: boolean;
}

// Every type starts with this many likes, both real and expected, so that a
// save or two don't change much.
const HEAD_START = 2;
const MIN_WEIGHT = 0.2;
const MAX_WEIGHT = 4;

// With fewer types than this, leaving one out would leave the API no other
// type to turn to when a source is down.
const MIN_TYPES_TO_VARY = 3;

// A type weighing this much is a clear favourite, so it may come twice in a row.
const FAVOURITE_WEIGHT = 2;

/**
 * How much each type is liked, going by how the last titles went; types left
 * out weigh 1. A type's likes are compared with what they would be if all types
 * were liked equally, so it doesn't matter how often someone saves anything.
 * The limits keep an unloved type from disappearing, in case the taste changes.
 */
export function typeWeights<T extends string>(titles: Decided<T>[]): Partial<Record<T, number>> {
  const countLiked = (some: Decided<T>[]) => some.filter((title) => title.isLiked).length;
  const likedShare = countLiked(titles) / titles.length;

  const weights: Partial<Record<T, number>> = {};
  for (const type of new Set(titles.map((title) => title.type))) {
    const ofType = titles.filter((title) => title.type === type);
    const expected = ofType.length * likedShare;
    const ratio = (countLiked(ofType) + HEAD_START) / (expected + HEAD_START);
    const weight = Math.min(MAX_WEIGHT, Math.max(MIN_WEIGHT, ratio ** 2));
    weights[type] = Math.round(weight * 100) / 100;
  }
  return weights;
}

/** The types without that of the pick before, so two in a row differ. */
export function variedTypes<T extends string>(
  types: T[],
  before: T,
  weights: Partial<Record<T, number>>
): T[] {
  const isFavourite = (weights[before] ?? 1) >= FAVOURITE_WEIGHT;
  if (types.length < MIN_TYPES_TO_VARY || isFavourite) return types;
  return types.filter((type) => type !== before);
}
