import * as Localization from "expo-localization";
import { useSyncExternalStore } from "react";

import {
  DEFAULT_REGION,
  isStreamingService,
  type MediaType,
  type StreamingService,
} from "@/lib/api";
import { createStored, useStored } from "@/lib/stored";
import { countriesIn } from "@/lib/time-zones";

export type Mode = "anything" | "watch" | "read";

export interface Taste {
  types: MediaType[];
  /** Empty means any genre. */
  genres: string[];
  /** Null means the country the phone is in. */
  region: string | null;
  services: StreamingService[];
  onlyMyServices: boolean;
  mode: Mode;
}

export const WATCH_TYPES: MediaType[] = ["movie", "series", "anime"];
export const READ_TYPES: MediaType[] = ["manga", "comic", "book"];
export const ALL_TYPES: MediaType[] = [...WATCH_TYPES, ...READ_TYPES];

const TYPES_BY_MODE: Record<Mode, MediaType[]> = {
  anything: ALL_TYPES,
  watch: WATCH_TYPES,
  read: READ_TYPES,
};

// Which types can be filtered by each genre. Mirrors api/src/genres.ts and the
// genres in its comics list; genres.test.ts checks that they agree.
const ANILIST: MediaType[] = ["anime", "manga"];
const TYPES_BY_GENRE: Record<string, MediaType[]> = {
  Action: ["movie", "series", ...ANILIST, "comic", "book"],
  Adventure: ["movie", "series", ...ANILIST, "comic", "book"],
  Animation: ["movie", "series"],
  Comedy: ["movie", "series", ...ANILIST, "comic", "book"],
  Crime: ["movie", "series", ...ANILIST, "comic", "book"],
  Documentary: ["movie", "series", "comic"],
  Drama: ["movie", "series", ...ANILIST, "comic"],
  Family: ["movie", "series", ...ANILIST, "comic", "book"],
  Fantasy: ["movie", "series", ...ANILIST, "comic", "book"],
  History: ["movie", ...ANILIST, "comic", "book"],
  Horror: ["movie", "series", ...ANILIST, "comic", "book"],
  "Magical Girl": [...ANILIST],
  Mecha: [...ANILIST],
  Music: ["movie", ...ANILIST, "comic", "book"],
  Mystery: ["movie", "series", ...ANILIST, "comic", "book"],
  Psychological: [...ANILIST, "comic", "book"],
  Romance: ["movie", "series", ...ANILIST, "comic", "book"],
  "Science Fiction": ["movie", "series", ...ANILIST, "comic", "book"],
  "Slice of Life": [...ANILIST, "comic"],
  Sports: [...ANILIST, "comic", "book"],
  Supernatural: [...ANILIST, "comic", "book"],
  Thriller: ["movie", "series", ...ANILIST, "comic", "book"],
  War: ["movie", "series", ...ANILIST, "comic", "book"],
  Western: ["movie", "series", "comic", "book"],
};

export const GENRES: string[] = Object.keys(TYPES_BY_GENRE);

/** The genres that at least one of the types can be filtered by. */
export function genresFor(types: MediaType[]): string[] {
  return GENRES.filter((genre) => TYPES_BY_GENRE[genre]?.some((type) => types.includes(type)));
}

const DEFAULT_TASTE: Taste = {
  types: ALL_TYPES,
  genres: [],
  region: null,
  services: [],
  onlyMyServices: false,
  mode: "anything",
};

function parseTaste(stored: unknown): Taste {
  const taste = (stored ?? {}) as Partial<Taste>;
  const { types, genres, region, services, onlyMyServices, mode } = taste;
  return {
    types: Array.isArray(types) ? ALL_TYPES.filter((type) => types.includes(type)) : ALL_TYPES,
    genres: Array.isArray(genres) ? GENRES.filter((genre) => genres.includes(genre)) : [],
    region: typeof region === "string" ? region : null,
    services: Array.isArray(services) ? services.filter(isStreamingService) : [],
    onlyMyServices: onlyMyServices === true,
    mode: mode === "watch" || mode === "read" ? mode : "anything",
  };
}

/** For other lib files; screens use `useTaste`. */
export const tasteStore = createStored<Taste>({
  key: "taste:v1",
  initial: DEFAULT_TASTE,
  parse: parseTaste,
});

export function useTaste(): Taste {
  return useStored(tasteStore);
}

export function updateTaste(change: Partial<Taste>): void {
  tasteStore.update((taste) => {
    const next = { ...taste, ...change };
    // Each region has its own services.
    const hasMoved = activeRegion(next) !== activeRegion(taste);
    return hasMoved && !change.services ? { ...next, services: [] } : next;
  });
}

export function resetTaste(): void {
  tasteStore.update(() => DEFAULT_TASTE);
}

/**
 * The country the phone is in, going by its time zone. That needs no permission, and
 * phones set it by themselves. Android's own answer is the country of the phone's
 * language, so English (United States) would put anyone in the US.
 */
function phoneRegion(): string {
  const languageRegion = Localization.getLocales()[0]?.regionCode;
  const countries = countriesIn(Localization.getCalendars()[0]?.timeZone ?? "");
  if (languageRegion && countries.includes(languageRegion)) return languageRegion;
  return countries[0] ?? languageRegion ?? DEFAULT_REGION;
}

export function activeRegion(taste: Taste): string {
  return taste.region ?? phoneRegion();
}

const neverChanges = () => () => {};

/**
 * The region to show. The web build's pages are made before anyone's region is
 * known, so they say the default until the app has started.
 */
export function useActiveRegion(): string {
  const taste = useTaste();
  return useSyncExternalStore(
    neverChanges,
    () => activeRegion(taste),
    () => DEFAULT_REGION
  );
}

/**
 * The types to pick from now: those of the mode that were chosen and that have
 * one of the chosen genres. Never empty: the mode wins over the types, and the
 * types over the genres.
 */
export function allowedTypes(taste: Taste): MediaType[] {
  const modeTypes = TYPES_BY_MODE[taste.mode];
  const chosen = modeTypes.filter((type) => taste.types.includes(type));
  const types = chosen.length > 0 ? chosen : modeTypes;
  // Without this, choosing only mecha would still give any movie at all.
  const withGenre = types.filter((type) =>
    taste.genres.some((genre) => TYPES_BY_GENRE[genre]?.includes(type))
  );
  return withGenre.length > 0 ? withGenre : types;
}

/** Whether anything but the mode differs from the default. */
export function isTasteSet(taste: Taste): boolean {
  return (
    !ALL_TYPES.every((type) => taste.types.includes(type)) ||
    taste.genres.length > 0 ||
    taste.region !== null ||
    taste.services.length > 0 ||
    taste.onlyMyServices
  );
}
