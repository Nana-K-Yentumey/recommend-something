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
  expect(new Set(first)).toEqual(new Set(["wind", "columns"]));
  first.forEach((scene, index) => expect(second[index]).not.toBe(scene));
});

test("a collage has no poster twice, and the next start has others", () => {
  const { collagePosters, COLLAGE_SIZE } = startApp().collage;
  expect(new Set(collagePosters(3)).size).toBe(COLLAGE_SIZE);
  expect(collagePosters(4)).not.toEqual(collagePosters(3));
});
