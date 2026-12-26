import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

interface StoredOptions<T> {
  /** Versioned, so a later change to the shape can migrate or drop old data. */
  key: string;
  /** Used until the phone has been read, and by the web build's static render. */
  initial: T;
  /** Turns parsed JSON of any shape into a value, dropping what isn't valid. */
  parse: (stored: unknown) => T;
  /** What to write, for a store that may not write everything it holds. */
  toStorage?: (value: T) => unknown;
}

/** Must return a new value rather than change the old one, or return the old one for no change. */
type Change<T> = (value: T) => T;

export interface Stored<T> {
  get: () => T;
  getInitial: () => T;
  /** Never rejects. A failed read is tried again at the next call. */
  load: () => Promise<void>;
  update: (change: Change<T>) => void;
  subscribe: (listener: () => void) => () => void;
}

/** One value kept in memory and on the phone. */
export function createStored<T>(options: StoredOptions<T>): Stored<T> {
  const { key, initial, parse, toStorage = (value: T): unknown => value } = options;
  const listeners = new Set<() => void>();
  let value = initial;
  let loading: Promise<void> | undefined;
  // Until the phone has been read, writing would replace what is stored there.
  // Changes made before that are applied again to the stored value.
  let isLoaded = false;
  let changesBeforeLoad: Change<T>[] = [];

  function show(next: T) {
    if (Object.is(next, value)) return;
    value = next;
    for (const listener of listeners) listener();
  }

  async function persist() {
    try {
      await AsyncStorage.setItem(key, JSON.stringify(toStorage(value)));
    } catch (error) {
      // The value still works for this session; it just won't survive a restart.
      if (__DEV__) console.warn(`Couldn't store ${key}`, error);
    }
  }

  function parseRaw(raw: string | null): T {
    if (raw === null) return initial;
    try {
      return parse(JSON.parse(raw));
    } catch (error) {
      if (__DEV__) console.warn(`${key} isn't valid JSON, starting empty`, error);
      return initial;
    }
  }

  async function read() {
    let raw: string | null;
    try {
      raw = await AsyncStorage.getItem(key);
    } catch (error) {
      // What is stored may be fine, so leave it alone and read it next time.
      if (__DEV__) console.warn(`Couldn't read ${key}`, error);
      loading = undefined;
      return;
    }
    const changes = changesBeforeLoad;
    changesBeforeLoad = [];
    isLoaded = true;
    show(changes.reduce((current, change) => change(current), parseRaw(raw)));
    if (changes.length > 0) await persist();
  }

  function load() {
    loading ??= read();
    return loading;
  }

  function update(change: Change<T>) {
    const next = change(value);
    if (!isLoaded) {
      // Kept even if it changes nothing yet: it may change the stored value.
      changesBeforeLoad.push(change);
      show(next);
      void load();
      return;
    }
    if (Object.is(next, value)) return;
    show(next);
    void persist();
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    void load();
    return () => {
      listeners.delete(listener);
    };
  }

  return { get: () => value, getInitial: () => initial, load, update, subscribe };
}

/** The current value. Rerenders when it changes, and reads it from the phone if needed. */
export function useStored<T>(stored: Stored<T>): T {
  return useSyncExternalStore(stored.subscribe, stored.get, stored.getInitial);
}
