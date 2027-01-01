import { Image } from "expo-image";
import { useMemo } from "react";
import { AppState } from "react-native";

import {
  isGoogleBook,
  isMediaItem,
  recommend,
  type MediaItem,
  type MediaType,
  type RecommendRequest,
} from "@/lib/api";
import { coverCache } from "@/lib/covers";
import { genreWeights } from "@/lib/genre-weights";
import { marksStore, recordShown, shownStore, type Marks } from "@/lib/history";
import { savedStore } from "@/lib/saved";
import { createStored, useStored } from "@/lib/stored";
import { activeRegion, allowedTypes, tasteStore, type Taste } from "@/lib/taste";
import { typeWeights, variedTypes } from "@/lib/type-weights";

// Picks are fetched before they are asked for, so a tap shows one at once.
// Two hides a slow book unless someone taps every couple of seconds. More
// would mostly cost data and requests for picks nobody sees.
const READY_TARGET = 2;

// Older picks may link to a service that no longer has the title.
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

// After the last delay, the next tap or return to the app tries again.
const RETRY_DELAYS_MS = [10_000, 60_000];

// Long enough to choose several genres in a row before anything is fetched.
const TASTE_SETTLE_MS = 800;

// How many titles to ask for before giving up on getting one that is new.
const MAX_ATTEMPTS = 3;

// The API keeps only the first 500.
const MAX_EXCLUDED = 500;

interface ReadyPick {
  item: MediaItem;
  tasteKey: string;
  fetchedAt: number; // epoch ms
}

interface Load {
  types: MediaType[];
  tasteKey: string;
  done: Promise<void>;
}

/** What a pick was filtered by. A pick made with another key no longer fits. */
function tasteKey(taste: Taste): string {
  return JSON.stringify([activeRegion(taste), [...taste.genres].sort(), serviceIds(taste)]);
}

function serviceIds(taste: Taste): number[] {
  if (!taste.onlyMyServices) return [];
  return taste.services.map((service) => service.id).sort((a, b) => a - b);
}

/** Everything but books, which take several times longer. Used when someone may be waiting. */
function quickTypes(taste: Taste): MediaType[] {
  const allowed = allowedTypes(taste);
  const quick = allowed.filter((type) => type !== "book");
  return quick.length > 0 ? quick : allowed;
}

function isFresh(pick: ReadyPick): boolean {
  const age = Date.now() - pick.fetchedAt;
  return age >= 0 && age < MAX_AGE_MS;
}

function isReadyPick(value: unknown): value is ReadyPick {
  const pick = value as Partial<ReadyPick> | null;
  return (
    typeof pick?.tasteKey === "string" &&
    typeof pick.fetchedAt === "number" &&
    isMediaItem(pick.item)
  );
}

const readyStore = createStored<ReadyPick[]>({
  key: "ready:v2",
  initial: [],
  parse: (stored) => (Array.isArray(stored) ? stored.filter(isReadyPick).filter(isFresh) : []),
  // Google allows its results to be kept only as long as its cache header says.
  toStorage: (picks) => picks.filter((pick) => !isGoogleBook(pick.item)),
});

const loads = new Set<Load>();
let refilling = false;
let failures = 0;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let tasteTimer: ReturnType<typeof setTimeout> | undefined;
let onScreenId: string | undefined;

const inBackground = () => AppState.currentState === "background";

function fits(pick: ReadyPick, taste: Taste, marks: Marks): boolean {
  return (
    pick.tasteKey === tasteKey(taste) &&
    allowedTypes(taste).includes(pick.item.type) &&
    !marks[pick.item.id]
  );
}

const isUsable = (pick: ReadyPick) =>
  isFresh(pick) && fits(pick, tasteStore.get(), marksStore.get());

const usablePicks = () => readyStore.get().filter(isUsable);

async function prefetchCover(item: MediaItem) {
  if (!item.posterUrl) return;
  // Only a head start: without it, the card loads the cover itself.
  const cached = await Image.prefetch(item.posterUrl, coverCache(item)).catch(() => false);
  if (!cached && __DEV__) console.warn(`Couldn't prefetch the cover of ${item.id}`);
}

let hasRestored = false;

/** Reads everything a request or a pick depends on. Reads that failed are tried again. */
async function restore(): Promise<void> {
  const isFirst = !hasRestored;
  hasRestored = true;
  const stores = [tasteStore, marksStore, shownStore, savedStore, readyStore];
  await Promise.all(stores.map((store) => store.load()));
  if (!isFirst) return;
  for (const { item } of usablePicks()) void prefetchCover(item);
}

function excludedIds(): string[] {
  const marked = Object.entries(marksStore.get())
    .sort(([, a], [, b]) => b.at - a.at)
    .map(([id]) => id);
  const ready = readyStore.get().map((pick) => pick.item.id);
  const shown = shownStore.get().map((title) => title.item.id);
  return [...new Set([...marked, ...ready, ...shown])].slice(0, MAX_EXCLUDED);
}

/** How much each type is liked, going by which of the last titles were saved or seen. */
function likedTypes(): RecommendRequest["typeWeights"] {
  const marks = marksStore.get();
  const saved = new Set(savedStore.get().map((item) => item.id));
  // The one on screen is still being decided on.
  const decided = shownStore.get().filter(({ item }) => item.id !== onScreenId);
  return typeWeights(
    decided.map(({ item: { id, type } }) => ({
      type,
      isLiked: saved.has(id) || marks[id]?.mark === "seen",
    }))
  );
}

function buildRequest(types: MediaType[]): RecommendRequest {
  const taste = tasteStore.get();
  return {
    types,
    typeWeights: likedTypes(),
    region: activeRegion(taste),
    genres: taste.genres,
    weights: genreWeights(marksStore.get(), savedStore.get()),
    exclude: excludedIds(),
    services: serviceIds(taste),
  };
}

/** The types of a load that still fit; none once its filters are out of date. */
function wantedTypes(load: Pick<Load, "types" | "tasteKey">): MediaType[] {
  const taste = tasteStore.get();
  if (load.tasteKey !== tasteKey(taste)) return [];
  const allowed = allowedTypes(taste);
  return load.types.filter((type) => allowed.includes(type));
}

function isNew(id: string): boolean {
  return id !== onScreenId && !readyStore.get().some((pick) => pick.item.id === id);
}

/** Adds a pick, or nothing if the taste changed so much meanwhile that none would fit. */
async function fetchPick(load: Pick<Load, "types" | "tasteKey">): Promise<void> {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    let item: MediaItem;
    try {
      item = await recommend(buildRequest(wantedTypes(load)));
    } catch (error) {
      if (wantedTypes(load).length === 0) return;
      throw error;
    }
    if (wantedTypes(load).length === 0) return;

    // The API leaves out what it is told to, but the request may be older than
    // the last tap, and it only takes so many ids.
    const pick: ReadyPick = { item, tasteKey: load.tasteKey, fetchedAt: Date.now() };
    if (isUsable(pick) && isNew(item.id)) {
      readyStore.update((picks) => [...picks, pick]);
      void prefetchCover(item);
      return;
    }
  }
  throw new Error("The API only returned titles that can't be shown");
}

function startLoad(types: MediaType[]): Load {
  const wanted = { types, tasteKey: tasteKey(tasteStore.get()) };
  const load: Load = { ...wanted, done: fetchPick(wanted).finally(() => loads.delete(load)) };
  loads.add(load);
  return load;
}

/** Tops the picks up one at a time: the API can only run a few requests at once. */
async function refill() {
  if (refilling) return;
  refilling = true;
  clearTimeout(retryTimer);
  try {
    while (usablePicks().length < READY_TARGET && !inBackground() && !tasteTimer) {
      const [inFlight] = loads;
      const taste = tasteStore.get();
      const last = usablePicks().at(-1);
      const types = last
        ? variedTypes(allowedTypes(taste), last.item.type, likedTypes())
        : quickTypes(taste);
      await (inFlight ?? startLoad(types)).done;
      failures = 0;
    }
  } catch (error) {
    // Nobody is waiting for this one, so it is only retried. If nothing is
    // ready at the next tap, that tap reports the problem.
    if (__DEV__) console.warn("Couldn't load a pick ahead of time", error);
    const delay = RETRY_DELAYS_MS[failures++];
    if (delay !== undefined) retryTimer = setTimeout(() => void refill(), delay);
  } finally {
    refilling = false;
  }
}

function dropUnusable() {
  readyStore.update((picks) => (picks.every(isUsable) ? picks : picks.filter(isUsable)));
}

function refillAfresh() {
  // While the taste is still being changed, a pick may fit again in a moment.
  if (tasteTimer) return;
  failures = 0;
  dropUnusable();
  void refill();
}

function refillOnceTasteSettles() {
  clearTimeout(tasteTimer);
  tasteTimer = setTimeout(() => {
    tasteTimer = undefined;
    refillAfresh();
  }, TASTE_SETTLE_MS);
}

/** Resolves when any load that can still help is done; rejects once all have failed. */
function firstLoad(): Promise<void> {
  const quick = quickTypes(tasteStore.get());
  const isHelpful = (load: Load) => wantedTypes(load).length > 0;
  const isQuick = (load: Load) => wantedTypes(load).every((type) => quick.includes(type));
  // The load in flight may be a slow book, so race it against a quick type.
  if (![...loads].some((load) => isHelpful(load) && isQuick(load))) startLoad(quick);
  const helpful = [...loads].filter(isHelpful);
  let pending = helpful.length;
  return new Promise((resolve, reject) => {
    for (const { done } of helpful) {
      done.then(resolve, (error: unknown) => {
        pending -= 1;
        if (pending === 0) reject(error);
      });
    }
  });
}

/**
 * The next pick: one that is ready if there is one, otherwise the first to
 * load. Rejects with the errors of `recommend`.
 */
export async function takePick(): Promise<MediaItem> {
  await restore();
  for (;;) {
    const [next] = usablePicks();
    if (next) {
      const { item } = next;
      onScreenId = item.id;
      readyStore.update((picks) => picks.filter((pick) => pick.item.id !== item.id));
      recordShown(item);
      refillAfresh();
      return item;
    }
    await firstLoad();
  }
}

/**
 * Starts keeping picks ready, and in step with the taste and marks. Returns a
 * function that stops listening to those and to the app's state.
 */
export function keepPicksReady(): () => void {
  let stopListening = () => {};
  let isStopped = false;
  void restore().then(() => {
    if (isStopped) return;
    // Only from here on, so reading the stored taste doesn't count as a change.
    const stopTaste = tasteStore.subscribe(refillOnceTasteSettles);
    const stopMarks = marksStore.subscribe(refillAfresh);
    stopListening = () => {
      stopTaste();
      stopMarks();
    };
    refillAfresh();
  });
  const subscription = AppState.addEventListener("change", (state) => {
    if (state === "active") void restore().then(refillAfresh);
  });
  return () => {
    isStopped = true;
    stopListening();
    clearTimeout(tasteTimer);
    tasteTimer = undefined;
    subscription.remove();
  };
}

/** The picks that would be shown next, in order. */
export function useReadyPicks(): MediaItem[] {
  const picks = useStored(readyStore);
  const taste = useStored(tasteStore);
  const marks = useStored(marksStore);
  return useMemo(
    () => picks.filter((pick) => fits(pick, taste, marks)).map((pick) => pick.item),
    [picks, taste, marks]
  );
}
