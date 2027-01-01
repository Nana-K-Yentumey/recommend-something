/// <reference types="jest" />
import * as React from "react";

import type { MediaItem, MediaType, RecommendRequest } from "@/lib/api";

// Shared by the tests in this folder. The app itself never imports it.

export const API_URL = "https://api.test";

/** What is on the phone. It outlives `startApp`, as it would a restart. */
export const disk = new Map<string, string>();

export const storage = {
  getItem: jest.fn<Promise<string | null>, [string]>(),
  setItem: jest.fn<Promise<void>, [string, string]>(),
};

export const phone = {
  /** The country of its language. */
  region: "US" as string | null,
  timeZone: "America/New_York" as string | null,
  appState: "active",
  appStateListeners: new Set<(state: string) => void>(),
};

/** Moves the app to the background or back. */
export function setAppState(state: "active" | "background") {
  phone.appState = state;
  for (const listener of phone.appStateListeners) listener(state);
}

export const fetchMock = jest.fn<Promise<Response>, [string, RequestInit?]>();

export function resetPhone() {
  disk.clear();
  storage.getItem.mockReset().mockImplementation(async (key) => disk.get(key) ?? null);
  storage.setItem.mockReset().mockImplementation(async (key, value) => void disk.set(key, value));
  phone.region = "US";
  phone.timeZone = "America/New_York";
  phone.appState = "active";
  phone.appStateListeners.clear();
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
}

/** Fresh copies of every lib module, as after a restart of the app. */
export function startApp() {
  process.env.EXPO_PUBLIC_API_URL = API_URL;
  phone.appStateListeners.clear();
  jest.resetModules();
  // The renderer of the hook tests holds on to this copy of React.
  jest.doMock("react", () => React);
  jest.doMock("@react-native-async-storage/async-storage", () => ({
    __esModule: true,
    default: storage,
  }));
  jest.doMock("expo-localization", () => ({
    getLocales: () => [{ regionCode: phone.region }],
    getCalendars: () => [{ timeZone: phone.timeZone }],
  }));
  jest.doMock("expo-image", () => ({ Image: { prefetch: async () => true } }));
  jest.doMock("react-native", () => ({
    AppState: {
      get currentState() {
        return phone.appState;
      },
      addEventListener: (_event: string, listener: (state: string) => void) => {
        phone.appStateListeners.add(listener);
        return { remove: () => phone.appStateListeners.delete(listener) };
      },
    },
  }));
  return {
    api: jest.requireActual<typeof import("@/lib/api")>("@/lib/api"),
    stored: jest.requireActual<typeof import("@/lib/stored")>("@/lib/stored"),
    saved: jest.requireActual<typeof import("@/lib/saved")>("@/lib/saved"),
    taste: jest.requireActual<typeof import("@/lib/taste")>("@/lib/taste"),
    history: jest.requireActual<typeof import("@/lib/history")>("@/lib/history"),
    collage: jest.requireActual<typeof import("@/lib/collage")>("@/lib/collage"),
    opening: jest.requireActual<typeof import("@/lib/opening")>("@/lib/opening"),
    picks: jest.requireActual<typeof import("@/lib/ready-picks")>("@/lib/ready-picks"),
  };
}

export type App = ReturnType<typeof startApp>;

export function title(id: string, fields: Partial<MediaItem> = {}): MediaItem {
  return {
    id,
    type: "movie",
    title: `Title ${id}`,
    year: 2020,
    synopsis: "A story.",
    posterUrl: `https://img.test/${id}.jpg`,
    genres: ["Drama"],
    rating: 8,
    popularity: 10,
    length: "2h",
    links: [{ label: "TMDB", url: "https://tmdb.test", kind: "info" }],
    origin: null,
    trailer: null,
    ...fields,
  };
}

export function jsonResponse(body: unknown, status = 200): Response {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
  } as unknown as Response;
}

/** A promise that the test settles itself. */
export function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

/** The bodies sent to /recommend so far, oldest first. */
export function sentRequests(): RecommendRequest[] {
  return fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init?.body)));
}

/** Answers /recommend with a new title each time, of the first type asked for. */
export function serveNewTitles() {
  let count = 0;
  fetchMock.mockImplementation(async (_url, init) => {
    const { types } = JSON.parse(String(init?.body)) as { types: MediaType[] };
    count += 1;
    return jsonResponse(title(`t${count}`, { type: types[0] }));
  });
}

/** Lets everything that isn't waiting for a timer finish. Needs fake timers. */
export async function settle() {
  await jest.advanceTimersByTimeAsync(0);
}
