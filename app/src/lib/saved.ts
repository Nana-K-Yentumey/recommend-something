import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import { isMediaItem, type MediaItem } from "@/lib/api";

// Versioned so a later change to MediaItem can migrate or drop old data.
const STORAGE_KEY = "saved:v1";

let saved: MediaItem[] = [];
let loaded = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

async function persist() {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch (error) {
    // The list still works for this session; it just won't survive a restart.
    if (__DEV__) console.warn("Couldn't store saved titles", error);
  }
}

/** Reads saved titles from the phone once; entries that don't parse are dropped. */
export async function loadSaved(): Promise<void> {
  if (loaded) return;
  loaded = true;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    saved = Array.isArray(parsed) ? parsed.filter(isMediaItem) : [];
  } catch (error) {
    if (__DEV__) console.warn("Couldn't read saved titles", error);
    saved = [];
  }
  emit();
}

export function isSaved(id: string): boolean {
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

export function findSaved(id: string): MediaItem | undefined {
  return saved.find((item) => item.id === id);
}

export function useSaved(): MediaItem[] {
  return useSyncExternalStore(subscribe, () => saved);
}
