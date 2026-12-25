import AsyncStorage from "@react-native-async-storage/async-storage";
import { Image } from "expo-image";
import * as Localization from "expo-localization";
import { AppState } from "react-native";

import {
  DEFAULT_REGION,
  isGoogleBook,
  isMediaItem,
  recommend,
  type MediaItem,
  type RequestType,
} from "@/lib/api";
import { coverCache } from "@/lib/covers";

// Picks are fetched before they are asked for, so a tap shows one at once.
// Two hides a slow book unless someone taps every couple of seconds. More
// would mostly cost data and requests for picks nobody sees.
const READY_TARGET = 2;

// Older picks may link to a service that no longer has the title.
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

// After the last delay, the next tap or return to the app tries again.
const RETRY_DELAYS_MS = [10_000, 60_000];

// Everything but books, which take several times longer. Used when nothing is
// ready and someone may be waiting.
const QUICK_TYPES: RequestType[] = ["movie", "series", "anime", "manga"];

// Versioned so a later change to MediaItem can migrate or drop old data.
const STORAGE_KEY = "ready:v1";

interface ReadyPick {
  item: MediaItem;
  region: string;
  fetchedAt: number; // epoch ms
}

interface Load {
  type: RequestType;
  done: Promise<void>;
}

let ready: ReadyPick[] = [];
const loads = new Set<Load>();
let restoring: Promise<void> | undefined;
let refilling = false;
let failures = 0;
let retryTimer: ReturnType<typeof setTimeout> | undefined;

const deviceRegion = () => Localization.getLocales()[0]?.regionCode ?? DEFAULT_REGION;
const quickType = () => QUICK_TYPES[Math.floor(Math.random() * QUICK_TYPES.length)]!;
const inBackground = () => AppState.currentState === "background";

function isUsable(pick: ReadyPick, region: string): boolean {
  const age = Date.now() - pick.fetchedAt;
  return pick.region === region && age >= 0 && age < MAX_AGE_MS;
}

function isReadyPick(value: unknown): value is ReadyPick {
  const pick = value as Partial<ReadyPick> | null;
  return (
    typeof pick?.region === "string" &&
    typeof pick.fetchedAt === "number" &&
    isMediaItem(pick.item)
  );
}

async function persist() {
  // Google allows its results to be kept only as long as its cache header says.
  const storable = ready.filter((pick) => !isGoogleBook(pick.item));
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(storable));
  } catch (error) {
    // The picks still work for this session; they just won't survive a restart.
    if (__DEV__) console.warn("Couldn't store the ready picks", error);
  }
}

async function prefetchCover(item: MediaItem) {
  if (!item.posterUrl) return;
  // Only a head start: without it, the card loads the cover itself.
  const cached = await Image.prefetch(item.posterUrl, coverCache(item)).catch(() => false);
  if (!cached && __DEV__) console.warn(`Couldn't prefetch the cover of ${item.id}`);
}

async function readStored() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const stored: unknown = raw ? JSON.parse(raw) : [];
    const region = deviceRegion();
    ready = Array.isArray(stored)
      ? stored.filter(isReadyPick).filter((pick) => isUsable(pick, region))
      : [];
  } catch (error) {
    // Losing these costs one wait, so start empty.
    if (__DEV__) console.warn("Couldn't read the ready picks", error);
  }
  for (const { item } of ready) void prefetchCover(item);
}

function restore(): Promise<void> {
  restoring ??= readStored();
  return restoring;
}

async function fetchPick(type: RequestType) {
  const region = deviceRegion();
  const item = await recommend(type, region);
  if (ready.some((pick) => pick.item.id === item.id)) return;
  ready = [...ready, { item, region, fetchedAt: Date.now() }];
  void prefetchCover(item);
  await persist();
}

function startLoad(type: RequestType): Load {
  const load: Load = { type, done: fetchPick(type).finally(() => loads.delete(load)) };
  loads.add(load);
  return load;
}

/** Tops the picks up one at a time: the API can only run a few requests at once. */
async function refill() {
  if (refilling) return;
  refilling = true;
  clearTimeout(retryTimer);
  try {
    while (ready.length < READY_TARGET && !inBackground()) {
      const [inFlight] = loads;
      await (inFlight ?? startLoad(ready.length === 0 ? quickType() : "any")).done;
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

function refillAfresh() {
  failures = 0;
  void refill();
}

/** Resolves when any load in flight succeeds; rejects once all have failed. */
function firstLoad(): Promise<void> {
  // The load in flight may be a slow book, so race it against a quick type.
  if (![...loads].some((load) => QUICK_TYPES.includes(load.type))) startLoad(quickType());
  let pending = loads.size;
  return new Promise((resolve, reject) => {
    for (const { done } of loads) {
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
    const region = deviceRegion();
    const [next, ...rest] = ready.filter((pick) => isUsable(pick, region));
    if (next) {
      ready = rest;
      void persist();
      refillAfresh();
      return next.item;
    }
    ready = [];
    await firstLoad();
  }
}

/** Starts keeping picks ready. Returns a function that stops listening to the app's state. */
export function keepPicksReady(): () => void {
  void restore().then(refillAfresh);
  const subscription = AppState.addEventListener("change", (state) => {
    if (state === "active") void restore().then(refillAfresh);
  });
  return () => subscription.remove();
}
