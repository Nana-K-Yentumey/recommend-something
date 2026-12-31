import { disk, resetPhone, startApp, storage } from "@/lib/test-support";

beforeEach(resetPhone);

/** The message after a restart of the app. */
const restart = () => startApp().opening.openingMessage();

test("every start shows another message, until all of them have been shown", async () => {
  const { OPENINGS } = startApp().opening;

  const shown: string[] = [];
  for (let start = 0; start < OPENINGS.length; start++) shown.push(await restart());

  expect(shown).toEqual([...OPENINGS]);
  expect(await restart()).toBe(OPENINGS[0]);
});

test("the message stays the same until the app restarts", async () => {
  const { openingMessage } = startApp().opening;
  expect(await openingMessage()).toBe(await openingMessage());
});

test.each(["not json", '"text"', "-3", "1.5", "999"])("stored %s still gives a message", async (raw) => {
  jest.spyOn(console, "warn").mockImplementation(() => {});
  disk.set("opening:v1", raw);
  const { OPENINGS } = startApp().opening;
  expect(OPENINGS).toContain(await restart());
});

test("there is a message when the phone can't be read", async () => {
  jest.spyOn(console, "warn").mockImplementation(() => {});
  storage.getItem.mockRejectedValue(new Error("no storage"));
  const { OPENINGS } = startApp().opening;
  expect(OPENINGS).toContain(await restart());
});
