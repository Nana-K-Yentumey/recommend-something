import type { ImageProps } from "expo-image";

import { isGoogleBook, type MediaItem } from "@/lib/api";

/**
 * Where a cover is cached. Prefetching and showing it must use the same value,
 * or the card can miss the prefetched copy. Google's covers aren't written to
 * disk, because its terms limit how long they can be kept.
 */
export function coverCache(
  item: Pick<MediaItem, "id">
): Extract<ImageProps["cachePolicy"], "memory" | "memory-disk"> {
  return isGoogleBook(item) ? "memory" : "memory-disk";
}
