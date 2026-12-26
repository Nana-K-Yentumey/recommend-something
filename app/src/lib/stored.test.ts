import { act, renderHook } from "@testing-library/react-native";

import { deferred, disk, resetPhone, startApp, storage } from "@/lib/test-support";

const parseNumbers = (stored: unknown) =>
  Array.isArray(stored) ? stored.filter((entry): entry is number => typeof entry === "number") : [];

function createNumbers() {
  const { stored } = startApp();
  const numbers = stored.createStored<number[]>({
    key: "numbers:v1",
    initial: [],
    parse: parseNumbers,
  });
  return { numbers, useNumbers: () => stored.useStored(numbers) };
}

const add = (number: number) => (numbers: number[]) => [...numbers, number];

beforeEach(() => {
  resetPhone();
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => jest.restoreAllMocks());

test("reads the phone once and drops what isn't valid", async () => {
  disk.set("numbers:v1", '[1, "two", 3]');
  const { numbers } = createNumbers();

  await Promise.all([numbers.load(), numbers.load()]);
  await numbers.load();

  expect(numbers.get()).toEqual([1, 3]);
  expect(storage.getItem).toHaveBeenCalledTimes(1);
});

test("starts empty when what is stored isn't JSON", async () => {
  disk.set("numbers:v1", "[1,");
  const { numbers } = createNumbers();
  await numbers.load();
  expect(numbers.get()).toEqual([]);
});

test("applies changes made during the read to the stored value", async () => {
  const read = deferred<string | null>();
  storage.getItem.mockReturnValueOnce(read.promise);
  const { numbers } = createNumbers();

  const loading = numbers.load();
  numbers.update(add(3));
  expect(numbers.get()).toEqual([3]);
  expect(storage.setItem).not.toHaveBeenCalled();

  read.resolve("[1, 2]");
  await loading;

  expect(numbers.get()).toEqual([1, 2, 3]);
  expect(disk.get("numbers:v1")).toBe("[1,2,3]");
});

test("a removal made during the read removes the stored entry", async () => {
  disk.set("numbers:v1", "[1, 2]");
  const { numbers } = createNumbers();

  numbers.update((current) => current.filter((number) => number !== 1));
  await numbers.load();

  expect(numbers.get()).toEqual([2]);
});

test("a failed read leaves the stored value alone and is tried again", async () => {
  disk.set("numbers:v1", "[1]");
  storage.getItem.mockRejectedValue(new Error("disk"));
  const { numbers } = createNumbers();

  await numbers.load();
  numbers.update(add(2));
  await numbers.load();
  expect(numbers.get()).toEqual([2]);
  expect(disk.get("numbers:v1")).toBe("[1]");

  storage.getItem.mockImplementation(async (key) => disk.get(key) ?? null);
  await numbers.load();
  expect(numbers.get()).toEqual([1, 2]);
  expect(disk.get("numbers:v1")).toBe("[1,2]");
});

test("a failed write keeps the value for the session", async () => {
  const { numbers } = createNumbers();
  await numbers.load();
  storage.setItem.mockRejectedValue(new Error("full"));

  numbers.update(add(1));
  await Promise.resolve();

  expect(numbers.get()).toEqual([1]);
});

test("a change to the same value neither notifies nor writes", async () => {
  const { numbers } = createNumbers();
  await numbers.load();
  const listener = jest.fn();
  numbers.subscribe(listener);

  numbers.update((current) => current);

  expect(listener).not.toHaveBeenCalled();
  expect(storage.setItem).not.toHaveBeenCalled();
});

test("the hook reads the phone by itself and rerenders on every change", async () => {
  disk.set("numbers:v1", "[1]");
  const { numbers, useNumbers } = createNumbers();

  const { result, rerender } = await renderHook(() => useNumbers());
  await act(() => numbers.load());
  expect(result.current).toEqual([1]);

  const before = result.current;
  await rerender(undefined);
  expect(result.current).toBe(before);

  await act(async () => numbers.update(add(2)));
  expect(result.current).toEqual([1, 2]);
});
