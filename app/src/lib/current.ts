import type { MediaItem } from "@/lib/api";
import { findSaved } from "@/lib/saved";

// The title on the home screen. Routes only carry an id, so the details
// screen looks the item up here, or in the saved list.
let current: MediaItem | null = null;

export function setCurrent(item: MediaItem): void {
  current = item;
}

export function findItem(id: string): MediaItem | undefined {
  return current?.id === id ? current : findSaved(id);
}
