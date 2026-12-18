import type { MediaItem } from "@/lib/api";

// AniList files Korean and Chinese comics under MANGA; readers call them
// manhwa and manhua, so the card names them by country of origin.
const COMIC_NAMES_BY_ORIGIN: Record<string, string> = {
  KR: "manhwa",
  CN: "manhua",
  TW: "manhua",
};

/** The lowercase type name shown on the card, e.g. "movie" or "manhwa". */
export function typeLabel(item: Pick<MediaItem, "type" | "origin">): string {
  if (item.type === "manga" && item.origin) {
    return COMIC_NAMES_BY_ORIGIN[item.origin] ?? "manga";
  }
  return item.type;
}

/** "2013 · 8.4 · 25 episodes", skipping whatever the source didn't give. */
export function metaLine(item: Pick<MediaItem, "year" | "rating" | "length">): string {
  return [item.year, item.rating, item.length]
    .filter((part) => part !== null && part !== "")
    .join(" · ");
}
