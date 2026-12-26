import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cachedPool, clearPools, type LoadedPage } from "./cache";
import type { MediaItem } from "./sources/types";

const NONE = new Set<string>();
const PER_PAGE = 10;
const SOON = Number.MAX_SAFE_INTEGER; // a deadline that never matters
const idsOf = (page: number) => Array.from({ length: PER_PAGE }, (_, i) => `p${page}-${i}`);
const pageOf = (page: number, lastPage: number | null = null): LoadedPage => ({
  items: idsOf(page).map((id) => ({ id }) as MediaItem),
  lastPage,
});
const endAt = (lastPage: number) => async (page: number) =>
  page > lastPage ? { items: [], lastPage } : pageOf(page, lastPage);
const loader = (load: (page: number) => Promise<LoadedPage>) => vi.fn(load);

beforeEach(() => {
  clearPools();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

test("loads a different page until three are held, then none", async () => {
  const load = loader(async (page) => pageOf(page));
  for (let request = 0; request < 6; request++) await cachedPool("key", 20, NONE, SOON, load);
  expect(load).toHaveBeenCalledTimes(3);
  expect(new Set(load.mock.calls.map(([page]) => page)).size).toBe(3);
  expect(await cachedPool("key", 20, NONE, SOON, load)).toHaveLength(3 * PER_PAGE);
});

test("keeps keys apart", async () => {
  const load = loader(async (page) => pageOf(page, 1));
  await cachedPool("a", 20, NONE, SOON, load);
  await cachedPool("b", 20, NONE, SOON, load);
  expect(load).toHaveBeenCalledTimes(2);
});

test("loads another page once fewer than 8 titles aren't excluded", async () => {
  const load = loader(async (page) => pageOf(page));
  for (let request = 0; request < 3; request++) await cachedPool("key", 20, NONE, SOON, load);
  const held = load.mock.calls.flatMap(([page]) => idsOf(page));

  await cachedPool("key", 20, new Set(held.slice(8)), SOON, load);
  expect(load).toHaveBeenCalledTimes(3);
  const pool = await cachedPool("key", 20, new Set(held), SOON, load);
  expect(load).toHaveBeenCalledTimes(4);
  expect(pool).toHaveLength(PER_PAGE);
  expect(pool.some((item) => held.includes(item.id))).toBe(false);
});

test("a page past the end is retried inside the real range, which is remembered", async () => {
  vi.spyOn(Math, "random").mockReturnValue(0.99); // always the last page allowed
  const load = loader(endAt(5));
  expect(await cachedPool("key", 20, NONE, SOON, load)).toHaveLength(PER_PAGE);
  expect(load.mock.calls.map(([page]) => page)).toEqual([20, 5]);
  vi.setSystemTime(Date.now() + 11 * 60_000);
  await cachedPool("key", 20, NONE, SOON, load);
  expect(load.mock.calls[2]?.[0]).toBe(5);
});

test("empty when every title is excluded, after at most three loads", async () => {
  const load = loader(async (page) => pageOf(page));
  const everything = new Set(Array.from({ length: 20 }, (_, i) => idsOf(i + 1)).flat());
  expect(await cachedPool("key", 20, everything, SOON, load)).toEqual([]);
  expect(load).toHaveBeenCalledTimes(3);
});

test("a key that was empty is asked again next time", async () => {
  const load = loader(endAt(0));
  expect(await cachedPool("key", 1, NONE, SOON, load)).toEqual([]);
  await cachedPool("key", 1, NONE, SOON, load);
  expect(load).toHaveBeenCalledTimes(2);
});

test("drops pages after ten minutes", async () => {
  const load = loader(endAt(1));
  await cachedPool("key", 1, NONE, SOON, load);
  vi.setSystemTime(Date.now() + 9 * 60_000);
  await cachedPool("key", 1, NONE, SOON, load);
  expect(load).toHaveBeenCalledTimes(1);
  vi.setSystemTime(Date.now() + 2 * 60_000);
  await cachedPool("key", 1, NONE, SOON, load);
  expect(load).toHaveBeenCalledTimes(2);
});

test("uses the pages held when a load fails, and throws when there are none", async () => {
  const load = loader(async (page) => pageOf(page));
  const failing = loader(async () => {
    throw new Error("down");
  });
  await expect(cachedPool("key", 20, NONE, SOON, failing)).rejects.toThrow("down");
  await cachedPool("key", 20, NONE, SOON, load);
  expect(await cachedPool("key", 20, NONE, SOON, failing)).toHaveLength(PER_PAGE);
  expect(console.warn).toHaveBeenCalledOnce();
});

test("a load gets less time when there are titles to use without it", async () => {
  const deadlines: number[] = [];
  const load = loader(async (page) => pageOf(page));
  const timed = (page: number, deadline: number) => {
    deadlines.push(deadline - Date.now());
    return load(page);
  };
  await cachedPool("key", 20, NONE, Date.now() + 9000, timed);
  await cachedPool("key", 20, NONE, Date.now() + 9000, timed);
  expect(deadlines).toEqual([9000, 2500]);
});

test("holds 100 keys, dropping the least recently used", async () => {
  const load = loader(endAt(1));
  for (let key = 0; key < 100; key++) await cachedPool(`key-${key}`, 1, NONE, SOON, load);
  await cachedPool("key-0", 1, NONE, SOON, load); // now the most recently used
  await cachedPool("key-100", 1, NONE, SOON, load);
  load.mockClear();
  await cachedPool("key-0", 1, NONE, SOON, load);
  expect(load).not.toHaveBeenCalled();
  await cachedPool("key-1", 1, NONE, SOON, load);
  expect(load).toHaveBeenCalledOnce();
});
