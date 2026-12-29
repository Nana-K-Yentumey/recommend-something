// No imports, so that the offline test in api/eval can run this outside the app.

interface Marked {
  mark: "seen" | "hidden";
  genres: string[];
}

// In tenths, so that adding and taking away the same amount is exact.
const TENTHS_BY_MARK: Record<Marked["mark"], number> = { seen: 2, hidden: -3 };
const TENTHS_PER_SAVED = 3;
const MIN_WEIGHT = 0.25;
const MAX_WEIGHT = 2;

/**
 * How much each genre is liked, going by marks and saved titles; genres left
 * out weigh 1. Worked out afresh each time, so undoing a mark undoes its effect.
 */
export function genreWeights(
  marks: Record<string, Marked>,
  saved: { genres: string[] }[]
): Record<string, number> {
  const tenths = new Map<string, number>();
  const add = (genres: string[], amount: number) => {
    for (const genre of genres) tenths.set(genre, (tenths.get(genre) ?? 10) + amount);
  };
  for (const { genres, mark } of Object.values(marks)) add(genres, TENTHS_BY_MARK[mark]);
  for (const { genres } of saved) add(genres, TENTHS_PER_SAVED);

  return Object.fromEntries(
    [...tenths]
      .filter(([, amount]) => amount !== 10)
      .map(([genre, amount]) => [genre, Math.min(MAX_WEIGHT, Math.max(MIN_WEIGHT, amount / 10))])
  );
}
