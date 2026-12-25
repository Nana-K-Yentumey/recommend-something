import { router } from "expo-router";

import type { MediaItem } from "@/lib/api";

// The title the details screen was last opened for. Routes only carry an id,
// so the screen looks the item up here.
let current: MediaItem | null = null;

export function openDetails(item: MediaItem): void {
  current = item;
  router.push({ pathname: "/details", params: { id: item.id } });
}

export function findCurrent(id: string): MediaItem | undefined {
  return current?.id === id ? current : undefined;
}
