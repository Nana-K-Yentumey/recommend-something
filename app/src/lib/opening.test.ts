import { disk, resetPhone, startApp, storage } from "@/lib/test-support";

beforeEach(resetPhone);

/** What is shown after a restart of the app. */
const restart = () => startApp().opening.currentOpening();

test("every start shows another message, until all of them have been shown", async () => {
  const { OPENINGS } = startApp().opening;

  const shown: string[] = [];
  for (let start = 0; start < OPENINGS.length; start++) shown.push((await restart()).message);

  expect(shown).toEqual([...OPENINGS]);
  expect((await restart()).message).toBe(OPENINGS[0]);
});

test("the message stays the same until the app restarts", async () => {
  const { currentOpening } = startApp().opening;
  expect(await currentOpening()).toBe(await currentOpening());
});

test.each(["not json", '"text"', "-3", "1.5", "999"])("stored %s still gives a message", async (raw) => {
  jest.spyOn(console, "warn").mockImplementation(() => {});
  disk.set("opening:v1", raw);
  const { OPENINGS } = startApp().opening;
  expect(OPENINGS).toContain((await restart()).message);
});

test("there is a message when the phone can't be read", async () => {
  jest.spyOn(console, "warn").mockImplementation(() => {});
  storage.getItem.mockRejectedValue(new Error("no storage"));
  const { OPENINGS } = startApp().opening;
  expect(OPENINGS).toContain((await restart()).message);
});

test("a message comes with the other scene the next time around", async () => {
  const { OPENINGS } = startApp().opening;
  const scenes: string[] = [];
  for (let start = 0; start < OPENINGS.length * 2; start++) scenes.push((await restart()).scene);

  const [first, second] = [scenes.slice(0, OPENINGS.length), scenes.slice(OPENINGS.length)];
  expect(new Set(first)).toEqual(new Set(["columns", "rows"]));
  first.forEach((scene, index) => expect(second[index]).not.toBe(scene));
});

test("a collage has no poster twice, and the next start shows others first", () => {
  const { collagePosters, COLLAGE_SIZE, TOP_SPOTS } = startApp().collage;
  const shownFirst = (start: number) =>
    collagePosters(start).filter((_, spot) => TOP_SPOTS.has(spot));

  expect(new Set(collagePosters(3)).size).toBe(COLLAGE_SIZE);
  expect(shownFirst(4).filter((poster) => shownFirst(3).includes(poster))).toEqual([]);
});

test("the posters that show first are never among the others", () => {
  const { collagePosters, TOP_SPOTS } = startApp().collage;
  const [first, others] = [new Set<number>(), new Set<number>()];
  for (let start = 0; start < 20; start++) {
    collagePosters(start).forEach((poster, spot) =>
      (TOP_SPOTS.has(spot) ? first : others).add(poster)
    );
  }

  expect([...others].filter((poster) => first.has(poster))).toEqual([]);
});

test("eight starts in a row begin with eight posters, in both lists", () => {
  const { collagePosters } = startApp().collage;
  const starts = Array.from({ length: 8 }, (_, start) => collagePosters(start));

  // Spot 0 shows first, spot 1 doesn't.
  for (const spot of [0, 1]) {
    expect(new Set(starts.map((posters) => posters[spot])).size).toBe(8);
  }
});
