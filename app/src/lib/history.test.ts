import { act, renderHook } from "@testing-library/react-native";

import type { Mark } from "@/lib/history";
import { disk, resetPhone, startApp, title } from "@/lib/test-support";

beforeEach(resetPhone);

async function renderHistory() {
  const app = startApp();
  const { result } = await renderHook(() => app.history.useHistory());
  await act(() => Promise.all([app.history.shownStore.load(), app.history.marksStore.load()]));
  const ids = () => result.current.map((entry) => entry.item.id);
  return { ...app.history, result, ids };
}

test("lists titles newest first, each once", async () => {
  const { recordShown, ids } = await renderHistory();
  await act(async () => {
    recordShown(title("a"));
    recordShown(title("b"));
    recordShown(title("a"));
  });
  expect(ids()).toEqual(["a", "b"]);
});

test("keeps the last 100 titles, but every mark, and stays small", async () => {
  const { recordShown, setMark, ids } = await renderHistory();
  const long = { synopsis: "x".repeat(1500) };
  await act(async () => {
    for (let index = 0; index <= 100; index++) recordShown(title(`t${index}`, long));
    setMark(title("t0"), "hidden");
  });

  expect(ids()).toHaveLength(100);
  expect(ids()).not.toContain("t0");
  // Android's limit for one key is about 2 MB.
  expect(disk.get("history:v1")!.length).toBeLessThan(500_000);

  const { history } = startApp();
  await history.marksStore.load();
  expect(history.marksStore.get().t0?.mark).toBe("hidden");
});

test("shows and takes away a mark", async () => {
  const { recordShown, setMark, result } = await renderHistory();
  await act(async () => recordShown(title("a")));
  await act(async () => setMark(title("a"), "seen"));
  expect(result.current[0]?.mark).toBe("seen");
  await act(async () => setMark(title("a"), null));
  expect(result.current[0]?.mark).toBeNull();
  expect(disk.get("marks:v1")).toBe("{}");
});

test("useMark follows the mark of its title", async () => {
  const { history } = startApp();
  const { result } = await renderHook(() => history.useMark("a"));
  await act(() => history.marksStore.load());
  expect(result.current).toBeNull();
  await act(async () => history.setMark(title("a"), "hidden"));
  expect(result.current).toBe("hidden");
  await act(async () => history.setMark(title("b"), "seen"));
  expect(result.current).toBe("hidden");
  await act(async () => history.setMark(title("a"), null));
  expect(result.current).toBeNull();
});

test("doesn't write Google Books titles, only their marks", async () => {
  const book = title("gbooks:1", { type: "book", synopsis: "From Google." });
  const { recordShown, setMark, ids } = await renderHistory();
  await act(async () => {
    recordShown(book);
    recordShown(title("a"));
    setMark(book, "seen");
  });
  expect(ids()).toEqual(["a", "gbooks:1"]);
  expect([...disk.values()].join()).not.toContain("From Google.");

  const restarted = await renderHistory();
  expect(restarted.ids()).toEqual(["a"]);
  expect(restarted.marksStore.get()["gbooks:1"]?.mark).toBe("seen");
});

test("clearing forgets titles and marks, on the phone too", async () => {
  const { recordShown, setMark, clearHistory } = await renderHistory();
  await act(async () => {
    recordShown(title("a"));
    setMark(title("a"), "hidden");
  });
  await act(async () => clearHistory());

  const { ids, marksStore } = await renderHistory();
  expect(ids()).toEqual([]);
  expect(marksStore.get()).toEqual({});
});

describe("genreWeights", () => {
  const marked = (mark: Mark, genres: string[]) => ({ mark, genres, at: 1 });

  test("adds up marks and saved titles for each genre", async () => {
    const { history } = startApp();
    const marks = {
      a: marked("seen", ["Drama", "Comedy"]),
      b: marked("seen", ["Drama"]),
      c: marked("hidden", ["Horror"]),
    };
    expect(history.genreWeights(marks, [title("d", { genres: ["Drama"] })])).toEqual({
      Drama: 1.7,
      Comedy: 1.2,
      Horror: 0.7,
    });
  });

  test("leaves out genres that come to exactly 1", async () => {
    const { history } = startApp();
    const saved = [title("b", { genres: ["Drama"] })];
    expect(history.genreWeights({ a: marked("hidden", ["Drama"]) }, saved)).toEqual({});
    expect(history.genreWeights({}, [])).toEqual({});
  });

  test("stays between 0.25 and 2", async () => {
    const { history } = startApp();
    const marks = Object.fromEntries(
      Array.from({ length: 10 }, (_, index) => [
        `t${index}`,
        index < 5 ? marked("hidden", ["Horror"]) : marked("seen", ["Drama", "Music"]),
      ])
    );
    const saved = [title("s", { genres: ["Drama"] })];
    expect(history.genreWeights(marks, saved)).toEqual({ Horror: 0.25, Drama: 2, Music: 2 });
  });
});
