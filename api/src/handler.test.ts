import { inspect } from "node:util";
import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyStructuredResultV2,
  Context,
} from "aws-lambda";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { HttpError } from "./http";
import type { MediaItem, Source } from "./sources/types";

const { tmdb, anilist, comics, books, fetchServices } = vi.hoisted(() => {
  const fake = (types: string[]) => ({ types, fetchPool: vi.fn(), hydrate: vi.fn() });
  return {
    tmdb: fake(["movie", "series"]),
    anilist: fake(["anime", "manga"]),
    comics: fake(["comic"]),
    books: fake(["book"]),
    fetchServices: vi.fn(),
  };
});
vi.mock("./sources/tmdb", () => ({ tmdb, fetchServices }));
vi.mock("./sources/anilist", () => ({ anilist }));
vi.mock("./sources/comics", () => ({ comics }));
vi.mock("./sources/books", () => ({ books }));

const { handler } = await import("./handler");

const item = (over: Partial<MediaItem> = {}): MediaItem => ({
  id: "tmdb:movie:1",
  type: "movie",
  title: "Heat",
  year: 1995,
  synopsis: "A heist.",
  posterUrl: null,
  genres: [],
  rating: 8,
  popularity: 1,
  length: null,
  links: [],
  origin: null,
  trailer: null,
  ...over,
});

let callers = 0;
const event = (body: unknown, over: { method?: string; path?: string; ip?: string } = {}) =>
  ({
    // A new address each time, so tests don't add up to the rate limit.
    requestContext: {
      http: { method: over.method ?? "POST", sourceIp: over.ip ?? `caller-${callers++}` },
    },
    rawPath: over.path ?? "/recommend",
    body: JSON.stringify(body),
  }) as unknown as APIGatewayProxyEventV2;

async function call(e: APIGatewayProxyEventV2, context?: Context) {
  const res = (await handler(e, context)) as APIGatewayProxyStructuredResultV2;
  return { status: res.statusCode, body: JSON.parse(res.body as string) };
}

beforeEach(() => {
  for (const s of [tmdb, anilist, comics, books]) {
    s.fetchPool.mockResolvedValue([item()]);
    s.hydrate.mockImplementation(async (i: MediaItem) => ({ ...i, length: "1h 0m" }));
  }
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
});
afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

const loggedPicks = () => vi.mocked(console.log).mock.calls.map(([line]) => JSON.parse(line));
const everythingLogged = () =>
  inspect([console.log, console.warn, console.error].map((log) => vi.mocked(log).mock.calls), {
    depth: null,
  });

test("logs how a pick went, without the title or who asked", async () => {
  await call(event({ types: ["movie"], genres: ["Drama"] }));

  expect(loggedPicks()).toEqual([
    { event: "pick", type: "movie", outcome: "ok", provider: "tmdb", ms: expect.any(Number) },
  ]);
});

test("logs a failed attempt with its kind", async () => {
  tmdb.fetchPool.mockRejectedValue(new HttpError(500));

  await call(event({ types: ["movie"] }));

  expect(loggedPicks()).toEqual([
    { event: "pick", type: "movie", outcome: "upstream 500", ms: expect.any(Number) },
  ]);
});

test("404 for other methods and paths", async () => {
  expect((await call(event({}, { method: "GET" }))).status).toBe(404);
  expect((await call(event({}, { path: "/other" }))).status).toBe(404);
  expect((await call(event({}, { path: "/services" }))).status).toBe(404);
});

test("an invalid request is refused before any upstream call", async () => {
  expect(await call(event({ types: ["podcast"] }))).toEqual({
    status: 400,
    body: { error: "Invalid type" },
  });
  expect((await call(event({ pad: "x".repeat(70_000) }))).status).toBe(413);
  for (const source of [tmdb, anilist, comics, books]) {
    expect(source.fetchPool).not.toHaveBeenCalled();
  }
});

test("429 after 300 requests from one address, before any upstream call", async () => {
  for (let request = 0; request < 300; request++) {
    expect((await call(event({ type: "movie" }, { ip: "192.0.2.1" }))).status).toBe(200);
  }
  tmdb.fetchPool.mockClear();
  expect((await call(event({ type: "movie" }, { ip: "192.0.2.1" }))).status).toBe(429);
  expect(tmdb.fetchPool).not.toHaveBeenCalled();
});

describe("GET /services", () => {
  const services = [{ id: 8, name: "Netflix", logoUrl: "https://image.test/8.jpg" }];
  const servicesEvent = (region: string) => ({
    ...event(undefined, { method: "GET", path: "/services" }),
    queryStringParameters: { region },
  });

  test("returns the region's services", async () => {
    fetchServices.mockResolvedValue(services);
    expect(await call(servicesEvent("gb"))).toEqual({ status: 200, body: { services } });
    expect(fetchServices.mock.calls[0]![0]).toBe("GB");
  });

  test("falls back to the US for a region without any", async () => {
    fetchServices.mockResolvedValueOnce([]).mockResolvedValueOnce(services);
    expect((await call(servicesEvent("ZZ"))).body).toEqual({ services });
    expect(fetchServices.mock.calls.map(([region]) => region)).toEqual(["ZZ", "US"]);
  });

  test("503 when TMDB fails, logged without the country", async () => {
    fetchServices.mockRejectedValue(new HttpError(500));
    expect((await call(servicesEvent("GB"))).status).toBe(503);
    expect(everythingLogged()).toContain("services failed (upstream 500)");
    expect(everythingLogged()).not.toContain("GB");
  });
});

describe("recommending", () => {
  const stream = { label: "Netflix", url: "https://nf.test", kind: "stream" } as const;
  const info = { label: "View on TMDB", url: "https://tmdb.test", kind: "info" } as const;

  test("returns the hydrated pick", async () => {
    tmdb.fetchPool.mockResolvedValue([item({ links: [stream] })]);
    expect(await call(event({ type: "movie" }))).toEqual({
      status: 200,
      body: { ...item({ links: [stream] }), length: "1h 0m" },
    });
  });

  test("passes the filters to the source", async () => {
    await call(
      event({
        types: ["movie"],
        region: "gb",
        genres: ["War"],
        weights: { War: 2 },
        exclude: ["x"],
        services: [8],
      })
    );
    expect(tmdb.fetchPool).toHaveBeenCalledWith("movie", ["War"], "GB", expect.any(Number), {
      weights: { War: 2 },
      exclude: new Set(["x"]),
      services: [8],
    });
  });

  test("tells the source which services to link first", async () => {
    tmdb.fetchPool.mockResolvedValue([item({})]);
    await call(event({ types: ["movie"], services: [8] }));
    expect(tmdb.hydrate.mock.calls[0]![3]).toEqual([8]);
  });

  test("adds a web search after the source's link when there's nowhere to watch it", async () => {
    tmdb.fetchPool.mockResolvedValue([item({ title: "Heat & Dust", links: [info] })]);
    expect((await call(event({ type: "movie" }))).body.links).toEqual([
      info,
      {
        label: "Search the web",
        kind: "info",
        url: "https://www.google.com/search?q=Heat+%26+Dust+1995+movie",
      },
    ]);
  });

  test("picks another title when one turns out to be unusable, at most four times", async () => {
    books.fetchPool.mockResolvedValue(["a", "b", "c", "d", "e", "f"].map((id) => item({ id })));
    books.hydrate.mockResolvedValue(null);
    expect((await call(event({ type: "book" }))).status).toBe(404);
    const tried = books.hydrate.mock.calls.map(([book]) => book.id);
    expect(new Set(tried).size).toBe(5);
    expect(tried).toHaveLength(5);

    books.hydrate.mockResolvedValueOnce(null).mockResolvedValueOnce(item({ id: "second" }));
    expect((await call(event({ type: "book" }))).body.id).toBe("second");
  });

  test("draws liked types more often", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.3);
    const types = ["movie", "comic", "book"];
    await call(event({ types }));
    expect(tmdb.fetchPool).toHaveBeenCalledOnce();
    await call(event({ types, typeWeights: { movie: 0.2, comic: 3 } }));
    expect(tmdb.fetchPool).toHaveBeenCalledOnce();
    expect(comics.fetchPool).toHaveBeenCalledOnce();
  });

  test("tries a type from another source when the first fails", async () => {
    tmdb.fetchPool.mockRejectedValue(new HttpError(500));
    vi.spyOn(Math, "random").mockReturnValue(0); // movie first
    const { status } = await call(event({ types: ["movie", "series", "comic"] }));
    expect(status).toBe(200);
    expect(tmdb.fetchPool).toHaveBeenCalledOnce();
    expect(comics.fetchPool).toHaveBeenCalledOnce();
  });

  test("tries another type when every title is excluded, and never relaxes that", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    comics.fetchPool.mockResolvedValue([item({ id: "comic:comic:maus" })]);
    const types = ["movie", "comic"];
    const { body } = await call(event({ types, exclude: ["tmdb:movie:1"] }));
    expect(body.id).toBe("comic:comic:maus");
    const exclude = ["tmdb:movie:1", "comic:comic:maus"];
    expect((await call(event({ types, exclude }))).status).toBe(404);
  });

  test("keeps 2.5 s back for another type, and skips it when less is left", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(5_000_000);
    vi.spyOn(Math, "random").mockReturnValue(0);
    tmdb.fetchPool.mockImplementation(async () => {
      vi.setSystemTime(5_006_501);
      throw new HttpError(500);
    });
    expect((await call(event({ types: ["movie", "comic"] }))).status).toBe(503);
    vi.useRealTimers();
    expect(tmdb.fetchPool.mock.calls[0]![3]).toBe(5_000_000 + 6_250);
    expect(comics.fetchPool).not.toHaveBeenCalled();
  });

  test("routes each type to its source", async () => {
    await call(event({ type: "manga" }));
    expect(anilist.fetchPool).toHaveBeenCalledOnce();
    await call(event({ type: "book" }));
    expect(books.fetchPool).toHaveBeenCalledOnce();
    await call(event({ type: "comic" }));
    expect(comics.fetchPool).toHaveBeenCalledOnce();
    expect(tmdb.fetchPool).not.toHaveBeenCalled();
  });

  // The alarm counts every 5xx, so one that isn't a failure sets it off for nothing.
  test("404 when nothing is left, which isn't logged as an error", async () => {
    tmdb.fetchPool.mockResolvedValue([]);
    expect((await call(event({ type: "movie" }))).status).toBe(404);
    expect(loggedPicks()).toMatchObject([{ type: "movie", outcome: "nothing left" }]);
    expect(console.error).not.toHaveBeenCalled();
  });

  // PRIVACY.md and the answers for Google Play promise this.
  test.each([
    { name: "nothing is left", fetchPool: async () => [] },
    { name: "the source fails", fetchPool: async () => Promise.reject(new HttpError(500)) },
  ])("doesn't log what someone chose when $name", async ({ fetchPool }) => {
    tmdb.fetchPool.mockImplementation(fetchPool);
    await call(event({ types: ["movie"], genres: ["War"], region: "GB", services: [4321] }));
    expect(everythingLogged()).toContain("movie");
    expect(everythingLogged()).not.toMatch(/War|GB|4321/);
  });

  test("503 when the source fails, with the cause logged", async () => {
    const cause = new Error("TMDB down");
    tmdb.fetchPool.mockRejectedValue(cause);
    expect(await call(event({ type: "series" }))).toEqual({
      status: 503,
      body: { error: "Couldn't find one right now. Tap to retry." },
    });
    expect(console.error).toHaveBeenCalledWith(
      "recommend failed (error)",
      { type: "series" },
      cause
    );
  });

  test("503 for an upstream HTTP error, logged with its status", async () => {
    tmdb.fetchPool.mockRejectedValue(new HttpError(500));
    expect((await call(event({ type: "movie" }))).status).toBe(503);
    expect(vi.mocked(console.error).mock.calls[0]![0]).toBe("recommend failed (upstream 500)");
  });

  test.each([
    { failing: tmdb, empty: comics, order: "first" },
    { failing: comics, empty: tmdb, order: "last" },
  ])("still 503 when one source has nothing left and the one tried $order fails", async ({ failing, empty }) => {
    vi.spyOn(Math, "random").mockReturnValue(0); // movie first
    failing.fetchPool.mockRejectedValue(new HttpError(500));
    empty.fetchPool.mockResolvedValue([]);
    expect((await call(event({ types: ["movie", "comic"] }))).status).toBe(503);
    expect(tmdb.fetchPool).toHaveBeenCalledOnce();
    expect(comics.fetchPool).toHaveBeenCalledOnce();
  });

  test("504 when an upstream call timed out", async () => {
    tmdb.hydrate.mockRejectedValue(new DOMException("The operation timed out.", "TimeoutError"));
    expect((await call(event({ type: "movie" }))).status).toBe(504);
    expect(vi.mocked(console.error).mock.calls[0]![0]).toBe("recommend failed (timeout)");
  });

  test("deadline leaves 1s of the Lambda's remaining time for the response", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(5_000_000);
    const context = { getRemainingTimeInMillis: () => 10_000 } as Context;
    await call(event({ type: "movie" }), context);
    vi.useRealTimers();
    expect(tmdb.fetchPool.mock.calls[0]![3]).toBe(5_000_000 + 9_000);
    expect(tmdb.hydrate.mock.calls[0]![2]).toBe(5_000_000 + 9_000);
  });
});

// Keeps the fakes honest if the Source interface changes.
const _typecheck: Source[] = [tmdb, anilist, comics, books].map((source) => source as unknown as Source);
void _typecheck;
