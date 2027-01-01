import { act, renderHook } from "@testing-library/react-native";

import {
  deferred,
  disk,
  fetchMock,
  jsonResponse,
  phone,
  resetPhone,
  sentRequests,
  serveNewTitles,
  setAppState,
  settle,
  startApp,
  storage,
  title,
} from "@/lib/test-support";

const DAY_MS = 24 * 60 * 60 * 1000;
const NETFLIX = { id: 8, name: "Netflix", logoUrl: "https://img.test/8.jpg" };
const SETTLED_MS = 800;

let stop: (() => void) | undefined;

beforeEach(() => {
  jest.useFakeTimers();
  resetPhone();
  serveNewTitles();
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  stop?.();
  stop = undefined;
  jest.useRealTimers();
  jest.restoreAllMocks();
});

/** An app that has filled its deck: t1 and t2 are ready. */
async function startWithDeck() {
  const app = startApp();
  stop = app.picks.keepPicksReady();
  await settle();
  return app;
}

const storedIds = () =>
  JSON.parse(disk.get("ready:v2") ?? "[]").map((pick: { item: { id: string } }) => pick.item.id);

/** Answers the next request only when the test says so. */
function holdNextRequest() {
  const response = deferred<Response>();
  fetchMock.mockReturnValueOnce(response.promise);
  return response;
}

describe("keeping picks ready", () => {
  test("loads two, one at a time", async () => {
    const first = holdNextRequest();
    await startWithDeck();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    first.resolve(jsonResponse(title("a")));
    await settle();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(storedIds()).toEqual(["a", "t1"]);
  });

  test("a tap gets a ready pick at once, records it and refills", async () => {
    const { picks, history } = await startWithDeck();

    await expect(picks.takePick()).resolves.toMatchObject({ id: "t1" });
    await settle();

    expect(history.shownStore.get().map(({ item }) => item.id)).toEqual(["t1"]);
    expect(storedIds()).toEqual(["t2", "t3"]);
  });

  test("ready picks survive a restart, except those from Google Books", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(title("gbooks:1", { type: "book" })));
    await startWithDeck();
    stop?.();
    expect(storedIds()).toEqual(["t1"]);
    fetchMock.mockRejectedValue(new Error("offline"));

    await expect(startApp().picks.takePick()).resolves.toMatchObject({ id: "t1" });
  });

  test("a week-old pick is neither shown nor counted", async () => {
    await startWithDeck();
    stop?.();
    jest.setSystemTime(Date.now() + 7 * DAY_MS);

    const { picks } = await startWithDeck();

    expect(storedIds()).toEqual(["t3", "t4"]);
    await expect(picks.takePick()).resolves.toMatchObject({ id: "t3" });
  });

  test("picks that expire while the app is open are replaced when it is opened again", async () => {
    await startWithDeck();
    jest.setSystemTime(Date.now() + 7 * DAY_MS);

    setAppState("active");
    await settle();

    expect(storedIds()).toEqual(["t3", "t4"]);
  });

  test("loads nothing in the background", async () => {
    phone.appState = "background";
    await startWithDeck();
    expect(fetchMock).not.toHaveBeenCalled();

    setAppState("active");
    await settle();
    expect(storedIds()).toEqual(["t1", "t2"]);
  });

  test("a background failure is retried after 10 and 60 seconds, then left", async () => {
    fetchMock.mockRejectedValue(new TypeError("Network request failed"));
    await startWithDeck();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await jest.advanceTimersByTimeAsync(10_000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await jest.advanceTimersByTimeAsync(60_000);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    await jest.advanceTimersByTimeAsync(10 * 60_000);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  test("stops listening when told to", async () => {
    const { taste } = await startWithDeck();
    stop?.();
    fetchMock.mockClear();

    taste.updateTaste({ genres: ["Horror"] });
    setAppState("active");
    await jest.advanceTimersByTimeAsync(SETTLED_MS);

    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("a tap with nothing ready", () => {
  test("waits for the stored taste, marks and saved titles, then uses them", async () => {
    const first = startApp();
    first.taste.updateTaste({ genres: ["Horror"], mode: "watch" });
    first.history.setMark(title("seen", { genres: ["Comedy"] }), "seen");
    first.saved.toggleSaved(title("kept", { genres: ["Music"] }));
    await settle();

    await startApp().picks.takePick();

    expect(sentRequests()[0]).toEqual({
      types: ["movie", "series", "anime"],
      typeWeights: {},
      region: "US",
      genres: ["Horror"],
      weights: { Comedy: 1.2, Music: 1.3 },
      exclude: ["seen"],
      services: [],
    });
  });

  test("works when the phone can't be read, without writing over what is there", async () => {
    disk.set("history:v1", "[]");
    storage.getItem.mockRejectedValue(new Error("disk"));

    await expect(startApp().picks.takePick()).resolves.toMatchObject({ id: "t1" });
    await settle();

    expect(storage.setItem).not.toHaveBeenCalled();
  });

  test("rejects when every load fails, and the next tap tries again", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Network request failed"));
    const { picks, api } = startApp();

    const message = await picks.takePick().catch((error: unknown) => api.errorMessage(error));

    expect(message).toContain("offline");
    await expect(picks.takePick()).resolves.toMatchObject({ id: "t1" });
  });

  test("joins a quick load in flight instead of starting another", async () => {
    const inFlight = holdNextRequest();
    const { picks } = await startWithDeck();

    const pick = picks.takePick();
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    inFlight.resolve(jsonResponse(title("a")));
    await expect(pick).resolves.toMatchObject({ id: "a" });
  });

  test("races a load that may be a slow book against a quick type", async () => {
    const quick = holdNextRequest();
    const mayBeBook = holdNextRequest();
    const { picks } = await startWithDeck();
    quick.resolve(jsonResponse(title("a")));
    await settle();
    await picks.takePick(); // "a", so only the slow load is left

    await expect(picks.takePick()).resolves.toMatchObject({ id: "t1" });

    expect(sentRequests()[1]?.types).toContain("book");
    expect(sentRequests()[2]?.types).not.toContain("book");
    mayBeBook.resolve(jsonResponse(title("b", { type: "book" })));
    await settle();
    expect(storedIds()).toContain("b");
  });

  test("two taps at once get different titles", async () => {
    const { picks } = startApp();
    const [first, second] = await Promise.all([picks.takePick(), picks.takePick()]);
    expect(first.id).not.toBe(second.id);
  });
});

describe("requests", () => {
  test("ask for quick types first, then for any type but that of the pick before", async () => {
    await startWithDeck();
    expect(sentRequests().map((request) => request.types)).toEqual([
      ["movie", "series", "anime", "manga", "comic"],
      ["series", "anime", "manga", "comic", "book"],
    ]);
  });

  test("say which types were liked, leaving out the title still on screen", async () => {
    const { picks, history, saved } = startApp();
    for (const id of ["m1", "m2", "m3", "m4"]) history.recordShown(title(id));
    for (const id of ["c1", "c2", "c3", "c4"]) history.recordShown(title(id, { type: "comic" }));
    saved.toggleSaved(title("m1"));
    history.setMark(title("m2"), "seen");
    history.setMark(title("c1", { type: "comic" }), "hidden");

    await picks.takePick(); // t1, a movie
    await settle();

    // One like expected of each: (2 + 2) / (1 + 2) and (0 + 2) / (1 + 2), squared.
    const typeWeights = { movie: 1.78, comic: 0.44 };
    expect(sentRequests().map((request) => request.typeWeights)).toEqual([
      typeWeights,
      typeWeights,
      typeWeights,
    ]);
  });

  test("may repeat a type that is a clear favourite", async () => {
    const { history, saved } = startApp();
    for (let index = 0; index < 6; index++) {
      const movie = title(`m${index}`);
      history.recordShown(movie);
      saved.toggleSaved(movie);
      history.recordShown(title(`c${index}`, { type: "comic" }));
    }
    await settle();

    await startWithDeck();

    expect(sentRequests()[1]?.types).toContain("movie");
  });

  test("may repeat a type when only two are allowed", async () => {
    const { taste } = startApp();
    taste.updateTaste({ types: ["movie", "series"] });
    await settle();
    const app = await startWithDeck();
    expect(app.taste.tasteStore.get().types).toEqual(["movie", "series"]);
    expect(sentRequests()[1]?.types).toEqual(["movie", "series"]);
  });

  test("ask for books when nothing else is allowed", async () => {
    const { picks, taste } = startApp();
    taste.updateTaste({ types: ["book"], mode: "read" });
    await picks.takePick();
    expect(sentRequests()[0]?.types).toEqual(["book"]);
  });

  test("name the services only when the choice is on", async () => {
    const { picks, taste } = startApp();
    taste.updateTaste({ services: [NETFLIX], region: "GB" });
    await picks.takePick();
    expect(sentRequests()[0]).toMatchObject({ region: "GB", services: [] });

    taste.updateTaste({ onlyMyServices: true });
    await picks.takePick();
    expect(sentRequests().at(-1)?.services).toEqual([8]);
  });

  test("leave out marked, ready and shown titles, newest first and at most 500", async () => {
    const { picks, history } = startApp();
    for (let index = 0; index < 100; index++) {
      jest.advanceTimersByTime(1);
      history.recordShown(title(`shown${index}`));
    }
    for (let index = 0; index < 450; index++) {
      jest.advanceTimersByTime(1);
      history.setMark(title(`marked${index}`), "seen");
    }

    await picks.takePick(); // t1; the refill then has t2 ready when it asks for the next
    await settle();

    const exclude = sentRequests()[2]!.exclude;
    expect(exclude).toHaveLength(500);
    expect(exclude[0]).toBe("marked449");
    expect(exclude.slice(449, 453)).toEqual(["marked0", "t2", "t1", "shown99"]);
  });
});

describe("titles the API should have left out", () => {
  test("are asked for again: marked, ready or on screen", async () => {
    const { picks, history } = startApp();
    history.setMark(title("marked"), "hidden");
    for (const id of ["marked", "a", "a", "b", "b"]) {
      fetchMock.mockResolvedValueOnce(jsonResponse(title(id)));
    }

    // "marked" is refused, "a" goes on screen, so it is refused after that.
    await expect(picks.takePick()).resolves.toMatchObject({ id: "a" });
    await settle();

    expect(storedIds()).toEqual(["b", "t1"]);
  });

  test("fail the tap after three attempts", async () => {
    const { picks, history, api } = startApp();
    history.setMark(title("marked"), "hidden");
    fetchMock.mockResolvedValue(jsonResponse(title("marked")));

    const message = await picks.takePick().catch((error: unknown) => api.errorMessage(error));

    expect(message).toBe("Couldn't find one right now. Tap to retry.");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});

describe("when the taste changes", () => {
  test("replaces the picks once, 800 ms after the last change", async () => {
    const { taste } = await startWithDeck();
    fetchMock.mockClear();

    taste.updateTaste({ genres: ["Horror"] });
    await jest.advanceTimersByTimeAsync(SETTLED_MS - 1);
    taste.updateTaste({ genres: ["Horror", "Drama"] });
    await jest.advanceTimersByTimeAsync(SETTLED_MS - 1);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(storedIds()).toEqual(["t1", "t2"]);

    await jest.advanceTimersByTimeAsync(1);
    expect(sentRequests().map((request) => request.genres)).toEqual([
      ["Horror", "Drama"],
      ["Horror", "Drama"],
    ]);
    expect(storedIds()).toEqual(["t3", "t4"]);
  });

  test("a tap before that already gets a pick that fits", async () => {
    const { picks, taste } = await startWithDeck();
    taste.updateTaste({ mode: "read" });
    const pick = await picks.takePick();
    expect(["manga", "comic", "book"]).toContain(pick.type);
  });

  test("keeps the picks whose type is still allowed", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(title("m", { type: "manga" })));
    const { taste } = await startWithDeck(); // m and a movie

    taste.updateTaste({ mode: "read" });
    await jest.advanceTimersByTimeAsync(SETTLED_MS);

    expect(storedIds()[0]).toBe("m");
    expect(storedIds()).not.toContain("t1");
  });

  test("throws away a title that was asked for with the old taste", async () => {
    const old = holdNextRequest();
    const { picks, taste } = await startWithDeck();
    taste.updateTaste({ genres: ["Horror"] });

    // The tap doesn't wait for the old load.
    await expect(picks.takePick()).resolves.toMatchObject({ id: "t1" });
    old.resolve(jsonResponse(title("old")));
    await jest.advanceTimersByTimeAsync(SETTLED_MS);

    expect(storedIds()).toEqual(["t2", "t3"]);
  });

  test("a load that ends while it is still changing doesn't start another", async () => {
    const old = holdNextRequest();
    const { taste } = await startWithDeck();
    taste.updateTaste({ genres: ["Horror"] });
    old.resolve(jsonResponse(title("old")));
    await jest.advanceTimersByTimeAsync(SETTLED_MS - 1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("a load for the old taste that fails doesn't hold up the refill", async () => {
    const old = holdNextRequest();
    const { taste } = await startWithDeck();
    taste.updateTaste({ genres: ["Horror"] });
    await jest.advanceTimersByTimeAsync(SETTLED_MS);
    old.reject(new TypeError("Network request failed"));
    await settle();
    expect(storedIds()).toEqual(["t1", "t2"]);
  });

  test("picks fit again when a change is undone in time", async () => {
    const { taste } = await startWithDeck();
    fetchMock.mockClear();

    taste.updateTaste({ genres: ["Horror"] });
    taste.updateTaste({ genres: [] });
    await jest.advanceTimersByTimeAsync(SETTLED_MS);

    expect(storedIds()).toEqual(["t1", "t2"]);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("marks", () => {
  test("a marked title leaves the deck and is replaced", async () => {
    const { history } = await startWithDeck();
    history.setMark(title("t1"), "hidden");
    await settle();
    expect(storedIds()).toEqual(["t2", "t3"]);
  });

  test("a title marked while it was loading isn't added", async () => {
    const inFlight = holdNextRequest();
    const { history } = await startWithDeck();
    history.setMark(title("a"), "seen");
    inFlight.resolve(jsonResponse(title("a")));
    await settle();
    expect(storedIds()).toEqual(["t1", "t2"]);
  });
});

test("useReadyPicks shows the deck in the order it will be taken", async () => {
  const { picks, taste } = await startWithDeck();
  const { result } = await renderHook(() => picks.useReadyPicks());
  const ids = () => result.current.map((item) => item.id);
  expect(ids()).toEqual(["t1", "t2"]);

  await act(async () => {
    await picks.takePick();
    await settle();
  });
  expect(ids()).toEqual(["t2", "t3"]);

  await act(async () => taste.updateTaste({ genres: ["Horror"] }));
  expect(ids()).toEqual([]);
});
