import { isGoogleBook, isMediaItem, type MediaItem } from "@/lib/api";
import { createStored, useStored } from "@/lib/stored";

/**
 * Google's terms limit how long its data can be kept, so only a bookmark is
 * written to the phone: enough to list the title and link to it.
 */
function toBookmark(item: MediaItem): MediaItem {
  if (!isGoogleBook(item)) return item;
  return { ...item, synopsis: "", posterUrl: null, rating: null, length: null };
}

/** For other lib files; screens use `useSaved`. */
export const savedStore = createStored<MediaItem[]>({
  key: "saved:v1",
  initial: [],
  parse: (stored) => (Array.isArray(stored) ? stored.filter(isMediaItem) : []),
  toStorage: (items) => items.map(toBookmark),
});

/** Reads saved titles from the phone once; entries that don't parse are dropped. */
export function loadSaved(): Promise<void> {
  return savedStore.load();
}

/** Saves the title, or removes it if it is already saved. Newest first. */
export function toggleSaved(item: MediaItem): void {
  const without = (items: MediaItem[]) => items.filter((entry) => entry.id !== item.id);
  // Decided now, from what is on screen. Before the stored list has been read,
  // a title that looks unsaved must end up saved even if it already was.
  const isSaved = savedStore.get().some((entry) => entry.id === item.id);
  savedStore.update(isSaved ? without : (items) => [item, ...without(items)]);
}

/**
 * The saved titles, newest first. Work out whether a title is saved from this
 * list: the React Compiler caches calls such as isSaved(id) until id changes.
 */
export function useSaved(): MediaItem[] {
  return useStored(savedStore);
}
