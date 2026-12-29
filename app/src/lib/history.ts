import { useMemo } from "react";

import { isGoogleBook, isMediaItem, type MediaItem } from "@/lib/api";
import { createStored, useStored } from "@/lib/stored";

export type Mark = "seen" | "hidden";

export interface HistoryEntry {
  item: MediaItem;
  mark: Mark | null;
  at: number; // when it was last shown, epoch ms
}

type ShownTitle = Omit<HistoryEntry, "mark">;

/** By title id. The genres are kept so a mark still counts once its title has aged out. */
export type Marks = Record<string, { mark: Mark; genres: string[]; at: number }>;

// Keeps the stored list well under the 2 MB Android allows for one key.
const MAX_SHOWN = 100;

function isShownTitle(value: unknown): value is ShownTitle {
  const shown = value as Partial<ShownTitle> | null;
  return typeof shown?.at === "number" && isMediaItem(shown.item);
}

function isStoredMark(value: unknown): value is Marks[string] {
  const stored = value as Partial<Marks[string]> | null;
  return (
    (stored?.mark === "seen" || stored?.mark === "hidden") &&
    typeof stored.at === "number" &&
    Array.isArray(stored.genres)
  );
}

function parseMarks(stored: unknown): Marks {
  return Object.fromEntries(
    Object.entries(stored ?? {}).filter((entry): entry is [string, Marks[string]] =>
      isStoredMark(entry[1])
    )
  );
}

/** For other lib files; screens use `useHistory`. Newest first. */
export const shownStore = createStored<ShownTitle[]>({
  key: "history:v1",
  initial: [],
  parse: (stored) => (Array.isArray(stored) ? stored.filter(isShownTitle) : []),
  // Google's terms limit how long its data can be kept.
  toStorage: (titles) => titles.filter(({ item }) => !isGoogleBook(item)),
});

/** For other lib files; screens use `useMark`. Kept apart from the list so marks never age out. */
export const marksStore = createStored<Marks>({
  key: "marks:v1",
  initial: {},
  parse: parseMarks,
});

/** The last 100 titles shown, newest first, each listed once. */
export function useHistory(): HistoryEntry[] {
  const shown = useStored(shownStore);
  const marks = useStored(marksStore);
  return useMemo(
    () => shown.map((title) => ({ ...title, mark: marks[title.item.id]?.mark ?? null })),
    [shown, marks]
  );
}

export function useMark(id: string): Mark | null {
  return useStored(marksStore)[id]?.mark ?? null;
}

export function recordShown(item: MediaItem): void {
  const at = Date.now();
  shownStore.update((titles) =>
    [{ item, at }, ...titles.filter((title) => title.item.id !== item.id)].slice(0, MAX_SHOWN)
  );
}

/** Marks a title, or takes its mark away with null. */
export function setMark(item: MediaItem, mark: Mark | null): void {
  const at = Date.now();
  marksStore.update((marks) => {
    if (mark) return { ...marks, [item.id]: { mark, genres: item.genres, at } };
    const { [item.id]: _removed, ...others } = marks;
    return others;
  });
}

/** Forgets the titles shown and every mark. */
export function clearHistory(): void {
  shownStore.update(() => []);
  marksStore.update(() => ({}));
}
