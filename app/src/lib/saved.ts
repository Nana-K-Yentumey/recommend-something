import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import { isMediaItem, type MediaItem } from "@/lib/api";

// Versioned so a later change to MediaItem can migrate or drop old data.
const STORAGE_KEY = "saved:v1";

// What the web build's static render shows: storage is only read on the client.
const NONE_SAVED: MediaItem[] = [];

let saved: MediaItem[] = NONE_SAVED;
let loading: Promise<void> | undefined;
// Until the stored list has been read, writing would replace it with whatever
// was saved in the meantime.
let canPersist = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

async function persist() {
  if (!canPersist) return;
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch (error) {
    // The list still works for this session; it just won't survive a restart.
    if (__DEV__) console.warn("Couldn't store saved titles", error);
  }
}

function parseStored(raw: string | null): MediaItem[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isMediaItem) : [];
  } catch (error) {
    if (__DEV__) console.warn("Stored titles aren't valid JSON, starting empty", error);
    return [];
  }
}

async function readStored(): Promise<void> {
  let raw: string | null;
  try {
    raw = await AsyncStorage.getItem(STORAGE_KEY);
  } catch (error) {
    // The stored list may be fine, so leave it alone: this session's saves
    // are kept in memory only.
    if (__DEV__) console.warn("Couldn't read saved titles", error);
    return;
  }
  const savedMeanwhile = saved;
  const stored = parseStored(raw).filter((item) => !isSaved(item.id));
  saved = [...savedMeanwhile, ...stored];
  canPersist = true;
  emit();
  if (savedMeanwhile.length > 0) await persist();
}

/** Reads saved titles from the phone once; entries that don't parse are dropped. */
export function loadSaved(): Promise<void> {
  loading ??= readStored();
  return loading;
}

function isSaved(id: string): boolean {
  return saved.some((item) => item.id === id);
}

/** Saves the title, or removes it if it is already saved. Newest first. */
export function toggleSaved(item: MediaItem): void {
  saved = isSaved(item.id)
    ? saved.filter((entry) => entry.id !== item.id)
    : [item, ...saved];
  emit();
  void persist();
}

/**
 * The saved titles, newest first. Work out whether a title is saved from this
 * list: the React Compiler caches calls such as isSaved(id) until id changes.
 */
export function useSaved(): MediaItem[] {
  return useSyncExternalStore(subscribe, () => saved, () => NONE_SAVED);
}
