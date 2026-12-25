import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyStructuredResultV2,
  Context,
} from "aws-lambda";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { HttpError } from "./http";
import type { MediaItem, Source } from "./sources/types";

const { tmdb, anilist, books } = vi.hoisted(() => {
  const fake = (types: string[]) => ({ types, fetchPool: vi.fn(), hydrate: vi.fn() });
  return {
    tmdb: fake(["movie", "series"]),
    anilist: fake(["anime", "manga"]),
    books: fake(["book"]),
  };
});
vi.mock("./sources/tmdb", () => ({ tmdb }));
vi.mock("./sources/anilist", () => ({ anilist }));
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

const event = (body: unknown, method = "POST", path = "/recommend") =>
  ({
    requestContext: { http: { method } },
    rawPath: path,
    body: typeof body === "string" ? body : body === undefined ? undefined : JSON.stringify(body),
  }) as unknown as APIGatewayProxyEventV2;

async function call(e: APIGatewayProxyEventV2, context?: Context) {
  const res = (await handler(e, context)) as APIGatewayProxyStructuredResultV2;
  return { status: res.statusCode, body: JSON.parse(res.body as string) };
}

beforeEach(() => {
  for (const s of [tmdb, anilist, books]) {
    s.fetchPool.mockResolvedValue([item()]);
    s.hydrate.mockImplementation(async (i: MediaItem) => ({ ...i, length: "1h 0m" }));
  }
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

describe("routing", () => {
  test("404 for other methods and paths", async () => {
    expect((await call(event({}, "GET"))).status).toBe(404);
    expect((await call(event({}, "POST", "/other"))).status).toBe(404);
  });
});

describe("input validation", () => {
  test("400 for malformed JSON", async () => {
    expect(await call(event("{not json"))).toEqual({
      status: 400,
      body: { error: "Invalid JSON body" },
    });
  });

  test("400 for a JSON body that isn't an object", async () => {
    for (const body of ["null", "[]", "\"movie\"", "42"]) {
      expect(await call(event(body)), body).toEqual({
        status: 400,
        body: { error: "Body must be a JSON object" },
      });
    }
  });

  test("400 for an unknown type", async () => {
    expect(await call(event({ type: "podcast" }))).toEqual({
      status: 400,
      body: { error: "Invalid type" },
    });
  });

  test("region: two letters are upper-cased, anything else falls back to US", async () => {
    for (const [region, expected] of [
      ["gb", "GB"],
      ["USA", "US"],
      ["1A", "US"],
      [42, "US"],
    ] as const) {
      await call(event({ type: "movie", region }));
      expect(tmdb.fetchPool).toHaveBeenLastCalledWith("movie", [], expected, expect.any(Number));
    }
  });

  test("genres: keeps known names only, at most 5", async () => {
    await call(
      event({
        type: "anime",
        genres: ["Action", "Nope", 7, "Drama", "Comedy", "Horror", "Mecha", "Romance"],
      })
    );
    expect(anilist.fetchPool).toHaveBeenCalledWith(
      "anime",
      ["Action", "Drama", "Comedy", "Horror", "Mecha"],
      "US",
      expect.any(Number)
    );
  });

  test("a missing body means any type, region US, no genres", async () => {
    const { status } = await call(event(undefined));
    expect(status).toBe(200);
    const calls = [tmdb, anilist, books].flatMap((source) => source.fetchPool.mock.calls);
    expect(calls).toHaveLength(1);
    expect(["movie", "series", "anime", "manga", "book"]).toContain(calls[0]![0]);
    expect(calls[0]!.slice(1, 3)).toEqual([[], "US"]);
  });
});

describe("recommending", () => {
  test("returns the hydrated pick", async () => {
    expect(await call(event({ type: "movie" }))).toEqual({
      status: 200,
      body: { ...item(), length: "1h 0m" },
    });
  });

  test("routes each type to its source", async () => {
    await call(event({ type: "manga" }));
    expect(anilist.fetchPool).toHaveBeenCalledOnce();
    await call(event({ type: "book" }));
    expect(books.fetchPool).toHaveBeenCalledOnce();
    expect(tmdb.fetchPool).not.toHaveBeenCalled();
  });

  test("503 when the pool is empty, logged as a warning, not an error", async () => {
    tmdb.fetchPool.mockResolvedValue([]);
    expect((await call(event({ type: "movie" }))).status).toBe(503);
    expect(console.warn).toHaveBeenCalledWith("recommend: empty pool", { type: "movie", genres: [] });
    expect(console.error).not.toHaveBeenCalled();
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
      { type: "series", genres: [] },
      cause
    );
  });

  test("503 for an upstream HTTP error, logged with its status", async () => {
    tmdb.fetchPool.mockRejectedValue(new HttpError(500));
    expect((await call(event({ type: "movie" }))).status).toBe(503);
    expect(vi.mocked(console.error).mock.calls[0]![0]).toBe("recommend failed (upstream 500)");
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
const _typecheck: Source[] = [tmdb, anilist, books].map((source) => source as unknown as Source);
void _typecheck;
