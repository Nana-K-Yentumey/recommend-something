import { act, renderHook } from "@testing-library/react-native";

import type { Taste } from "@/lib/taste";
import { disk, phone, resetPhone, startApp } from "@/lib/test-support";

const NETFLIX = { id: 8, name: "Netflix", logoUrl: "https://img.test/8.jpg" };

beforeEach(resetPhone);

async function renderTaste() {
  const app = startApp();
  const { result } = await renderHook(() => app.taste.useTaste());
  await act(() => app.taste.tasteStore.load());
  const update = (change: Partial<Taste>) => act(async () => app.taste.updateTaste(change));
  return { ...app.taste, result, update };
}

test("starts with every type and no other choice", async () => {
  const { result, ALL_TYPES, isTasteSet } = await renderTaste();
  expect(result.current).toEqual({
    types: ALL_TYPES,
    genres: [],
    region: null,
    services: [],
    onlyMyServices: false,
    mode: "anything",
  });
  expect(isTasteSet(result.current)).toBe(false);
});

test("a change survives a restart, and a reset undoes it", async () => {
  const { update } = await renderTaste();
  await update({ genres: ["Horror"], types: ["movie"], mode: "watch" });

  const { result, resetTaste, isTasteSet } = await renderTaste();
  expect(result.current).toMatchObject({ genres: ["Horror"], types: ["movie"], mode: "watch" });
  expect(isTasteSet(result.current)).toBe(true);

  await act(async () => resetTaste());
  expect(isTasteSet(result.current)).toBe(false);
});

test("drops stored values it doesn't know", async () => {
  disk.set(
    "taste:v1",
    JSON.stringify({
      types: ["movie", "podcast"],
      genres: ["Drama", "Polka"],
      region: 7,
      services: [NETFLIX, { id: "x" }],
      onlyMyServices: "yes",
      mode: "listen",
    })
  );
  const { result } = await renderTaste();
  expect(result.current).toEqual({
    types: ["movie"],
    genres: ["Drama"],
    region: null,
    services: [NETFLIX],
    onlyMyServices: false,
    mode: "anything",
  });
});

test("the mode narrows the types, and wins when none are left", async () => {
  const { result, update, allowedTypes, WATCH_TYPES } = await renderTaste();
  await update({ types: ["movie", "book"], mode: "read" });
  expect(allowedTypes(result.current)).toEqual(["book"]);

  await update({ types: ["book"], mode: "watch" });
  expect(allowedTypes(result.current)).toEqual(WATCH_TYPES);
});

test("chosen genres leave out the types that have none of them", async () => {
  const { result, update, allowedTypes } = await renderTaste();
  await update({ genres: ["Mecha"] });
  expect(allowedTypes(result.current)).toEqual(["anime", "manga"]);

  // Nothing to read is animated, so the genre can't be asked for.
  await update({ genres: ["Animation"], mode: "read" });
  expect(allowedTypes(result.current)).toEqual(["manga", "comic", "book"]);
});

test("the mode alone doesn't count as a taste", async () => {
  const { result, update, isTasteSet } = await renderTaste();
  await update({ mode: "read" });
  expect(isTasteSet(result.current)).toBe(false);
});

test("uses the phone's region until another is chosen", async () => {
  phone.region = "GH";
  const { result, update, activeRegion } = await renderTaste();
  expect(activeRegion(result.current)).toBe("GH");
  await update({ region: "GB" });
  expect(activeRegion(result.current)).toBe("GB");
});

test("changing the region clears the services", async () => {
  const { result, update } = await renderTaste();
  await update({ services: [NETFLIX] });
  await update({ genres: ["Drama"] });
  expect(result.current.services).toEqual([NETFLIX]);
  await update({ region: "GB" });
  expect(result.current.services).toEqual([]);
});

test("offers only the genres that one of the types supports", async () => {
  const { genresFor, GENRES, ALL_TYPES } = await renderTaste();
  expect(genresFor(ALL_TYPES)).toEqual(GENRES);
  expect(genresFor(["movie"])).not.toContain("Mecha");
  expect(genresFor(["movie", "anime"])).toContain("Mecha");
  expect(genresFor(["series"])).toContain("Horror");
  expect(genresFor([])).toEqual([]);
});
