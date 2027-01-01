import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { clearPools } from "../cache";
import {
  fetchServices,
  formatLength,
  isSequel,
  pickTrailer,
  tmdb,
  yearOf,
  type TmdbVideo,
} from "./tmdb";
import type { MediaItem } from "./types";

test("movie runtime as hours and minutes", () => {
  expect(formatLength("movie", { runtime: 136 })).toBe("2h 16m");
  expect(formatLength("movie", { runtime: 120 })).toBe("2h 0m");
  expect(formatLength("movie", { runtime: 45 })).toBe("45m");
  expect(formatLength("movie", { runtime: null })).toBeNull();
  expect(formatLength("movie", {})).toBeNull();
});

test("series as a season count", () => {
  expect(formatLength("tv", { number_of_seasons: 1 })).toBe("1 season");
  expect(formatLength("tv", { number_of_seasons: 3 })).toBe("3 seasons");
  expect(formatLength("tv", {})).toBeNull();
});

test("year from a TMDB date, null when missing or malformed", () => {
  expect(yearOf("1995-12-15")).toBe(1995);
  expect(yearOf(undefined)).toBeNull();
  expect(yearOf("")).toBeNull();
  expect(yearOf("TBA")).toBeNull();
});

const video = (over: Partial<TmdbVideo>): TmdbVideo => ({
  site: "YouTube",
  key: "aaaaaaaaaaa",
  type: "Trailer",
  official: true,
  ...over,
});

test("trailer: official trailer first, then any trailer, then teasers", () => {
  const teaser = video({ key: "teaser00001", type: "Teaser" });
  const fanTrailer = video({ key: "fantrailer1", official: false });
  const officialTrailer = video({ key: "official001" });
  expect(pickTrailer([teaser, fanTrailer, officialTrailer])?.videoId).toBe("official001");
  expect(pickTrailer([teaser, fanTrailer])?.videoId).toBe("fantrailer1");
  expect(pickTrailer([teaser])?.videoId).toBe("teaser00001");
});

test("trailer: ignores other sites, other video types and bad ids", () => {
  expect(pickTrailer([video({ site: "Vimeo" })])).toBeNull();
  expect(pickTrailer([video({ type: "Featurette" })])).toBeNull();
  expect(pickTrailer([video({ key: "not-an-id" })])).toBeNull();
  expect(pickTrailer([])).toBeNull();
  expect(pickTrailer(undefined)).toBeNull();
});

// Votes from TMDB, rounded.
const DARK_KNIGHT = [
  { id: 272, release_date: "2005-06-10", vote_count: 22_000 },
  { id: 155, release_date: "2008-07-16", vote_count: 35_000 },
  { id: 49026, release_date: "2012-07-17", vote_count: 24_000 },
];

describe("isSequel", () => {
  test("true for a later part, but not for the first or for one that stands on its own", () => {
    expect(DARK_KNIGHT.filter(({ id }) => isSequel(id, DARK_KNIGHT))).toEqual([DARK_KNIGHT[2]]);
  });

  test("goes by release, not by the order of the list, and ignores parts without a date", () => {
    const sequel = { id: 2, release_date: "2020-01-01", vote_count: 10 };
    const first = { id: 1, release_date: "2010-01-01", vote_count: 10 };
    expect(isSequel(2, [sequel, first])).toBe(true);
    expect(isSequel(1, [sequel, first])).toBe(false);
    expect(isSequel(2, [sequel, { ...first, release_date: "" }])).toBe(false);
    expect(isSequel(3, [sequel, first])).toBe(false);
  });
});

describe("requests", () => {
  const fetchMock = vi.fn<typeof fetch>();
  const reply = (body: unknown) => new Response(JSON.stringify(body));
  const result = (id: number) => ({
    id,
    title: `Title ${id}`,
    overview: "A story.",
    poster_path: "/poster.jpg",
    vote_average: 7.6,
    popularity: 10,
    genre_ids: [18],
  });
  const deadline = () => Date.now() + 9000;
  const filters = { weights: {}, exclude: new Set<string>(), services: [] as number[] };
  const params = (call = 0) => new URL(String(fetchMock.mock.calls[call]![0])).searchParams;

  beforeEach(() => {
    clearPools();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("TMDB_TOKEN", "test-token");
    vi.spyOn(Math, "random").mockReturnValue(0); // always page 1
    fetchMock.mockImplementation(async () => reply({ results: [result(1)], total_pages: 1 }));
  });
  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  test("movies are filtered by genre and by blocked keywords", async () => {
    const [item] = await tmdb.fetchPool("movie", ["Horror"], "US", deadline(), filters);
    expect(params().get("with_genres")).toBe("27");
    expect(params().get("without_keywords")).toBe("155477,256466,298666");
    expect(params().has("with_watch_providers")).toBe(false);
    expect(item!.id).toBe("tmdb:movie:1");
  });

  test("series genres that TMDB lacks are found by keyword, and labelled", async () => {
    const [item] = await tmdb.fetchPool("series", ["Horror"], "US", deadline(), filters);
    expect(params().get("with_keywords")).toBe("315058");
    expect(params().get("without_genres")).toBe("16");
    expect(params().get("vote_count.gte")).toBe("100");
    expect(params().has("with_genres")).toBe(false);
    expect(item!.genres).toEqual(["Drama", "Horror"]);
  });

  test("asks for one of the supported genres, following the weights", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    const weights = { Horror: 0.25, Family: 2 };
    await tmdb.fetchPool("series", ["Mecha", "Horror", "Family"], "US", deadline(), {
      ...filters,
      weights,
    });
    expect(params().get("with_genres")).toBe("10751|10762");
    expect(params().has("with_keywords")).toBe(false);
  });

  test("a type with none of the genres isn't filtered", async () => {
    await tmdb.fetchPool("movie", ["Mecha"], "US", deadline(), filters);
    expect(params().has("with_genres")).toBe(false);
  });

  test("free services, with ads or without, count as streaming and are listed once", async () => {
    const link = "https://www.themoviedb.org/movie/1/watch";
    const tubi = { provider_id: 73, provider_name: "Tubi TV" };
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ "watch/providers": { results: { US: { link, free: [tubi], ads: [tubi] } } } }))
    );
    const item = { id: "tmdb:movie:1", type: "movie", title: "Heat" } as MediaItem;
    const { links } = (await tmdb.hydrate(item, "US", deadline()))!;
    expect(links.filter(({ kind }) => kind !== "info")).toEqual([
      { label: "Tubi", url: "https://tubitv.com/search/Heat", kind: "stream" },
    ]);
  });

  test("the services someone chose are linked first", async () => {
    const flatrate = [
      { provider_id: 9, provider_name: "Amazon Prime Video" },
      { provider_id: 8, provider_name: "Netflix" },
    ];
    const US = { link: "https://www.themoviedb.org/movie/1/watch", flatrate };
    fetchMock.mockImplementation(async () => reply({ "watch/providers": { results: { US } } }));
    const item = { id: "tmdb:movie:1", type: "movie", title: "Heat" } as MediaItem;
    const first = async (services?: number[]) =>
      (await tmdb.hydrate(item, "US", deadline(), services))!.links[0]!.label;
    expect(await first([8])).toBe("Netflix");
    expect(await first()).toBe("Prime Video");
  });

  describe("a film in a series", () => {
    const film = (id: number) => ({ id: `tmdb:movie:${id}`, type: "movie" }) as MediaItem;
    const answer = (series: () => Response) =>
      fetchMock.mockImplementation(async (url) =>
        String(url).includes("/collection/263") ? series() : reply({ belongs_to_collection: { id: 263 } })
      );

    test("is refused when it is a sequel", async () => {
      answer(() => reply({ parts: DARK_KNIGHT }));
      expect(await tmdb.hydrate(film(49026), "US", deadline())).toBeNull();
      expect(await tmdb.hydrate(film(155), "US", deadline())).toMatchObject({ id: "tmdb:movie:155" });
    });

    test("is kept when the series can't be looked up", async () => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      answer(() => new Response("{}", { status: 500 }));
      expect(await tmdb.hydrate(film(49026), "US", deadline())).not.toBeNull();
      expect(console.warn).toHaveBeenCalledOnce();
    });
  });

  test("leaves anime to AniList, but keeps other animation and Japanese live action", async () => {
    const results = [
      { ...result(1), genre_ids: [16], original_language: "ja" },
      { ...result(2), genre_ids: [16], original_language: "en" },
      { ...result(3), genre_ids: [18], original_language: "ja" },
    ];
    fetchMock.mockResolvedValueOnce(reply({ results, total_pages: 1 }));
    const pool = await tmdb.fetchPool("series", [], "US", deadline(), filters);
    expect(pool.map((item) => item.id)).toEqual(["tmdb:series:2", "tmdb:series:3"]);
  });

  test("titles that stream in the region come first, whatever their rating", async () => {
    fetchMock.mockImplementation(async (url) =>
      String(url).includes("watch_region")
        ? reply({ results: [], total_pages: 0 })
        : reply({ results: [result(1)], total_pages: 1 })
    );
    const pool = await tmdb.fetchPool("movie", ["War"], "GH", deadline(), filters);
    expect(pool.map((item) => item.id)).toEqual(["tmdb:movie:1"]);
    const searches = fetchMock.mock.calls.map((_, call) => [
      params(call).get("watch_region"),
      params(call).get("vote_average.gte"),
    ]);
    expect(searches).toEqual([
      ["GH", "7"],
      ["GH", "6"],
      [null, "7"],
    ]);
    expect(params(0).get("with_watch_monetization_types")).toBe("flatrate|free|ads");
  });

  test("a title that streams nowhere is never offered to someone who chose services", async () => {
    fetchMock.mockImplementation(async () => reply({ results: [], total_pages: 0 }));
    expect(await tmdb.fetchPool("movie", [], "GH", deadline(), { ...filters, services: [8] })).toEqual([]);
    for (const call of fetchMock.mock.calls.keys()) {
      expect(params(call).get("with_watch_providers")).toBe("8");
    }
  });

  test("services limit titles to those in the region", async () => {
    await tmdb.fetchPool("movie", [], "GB", deadline(), { ...filters, services: [337, 8] });
    expect(params().get("with_watch_providers")).toBe("8|337");
    expect(params().get("watch_region")).toBe("GB");
    expect(params().get("with_watch_monetization_types")).toBe("flatrate|free|ads");
  });

  test("each region has its own pool, since other titles stream there", async () => {
    await tmdb.fetchPool("movie", [], "GB", deadline(), filters);
    await tmdb.fetchPool("movie", [], "US", deadline(), filters);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await tmdb.fetchPool("movie", [], "GB", deadline(), filters);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("lowers the rating floor, not the filters, when nothing is left", async () => {
    fetchMock.mockImplementation(async (url) =>
      String(url).includes("vote_average.gte=7")
        ? reply({ results: [result(1)], total_pages: 1 })
        : reply({ results: [result(2)], total_pages: 1 })
    );
    const exclude = new Set(["tmdb:movie:1"]);
    const pool = await tmdb.fetchPool("movie", ["War"], "GB", deadline(), {
      ...filters,
      exclude,
      services: [8],
    });
    expect(pool.map((item) => item.id)).toEqual(["tmdb:movie:2"]);
    expect(params(1).get("vote_average.gte")).toBe("6");
    expect(params(1).get("with_genres")).toBe("10752");
    expect(params(1).get("with_watch_providers")).toBe("8");
  });

  test("services: plans of one service are listed once, with the best known one's id", async () => {
    const plan = (id: number, name: string, priority: number) => ({
      provider_id: id,
      provider_name: name,
      logo_path: `/${id}.jpg`,
      display_priorities: { CA: priority },
    });
    fetchMock.mockImplementation(async () =>
      reply({
        results: [
          plan(175, "Netflix Kids", 40),
          plan(8, "Netflix", 0),
          plan(2303, "Paramount Plus Premium", 9),
          plan(531, "Paramount Plus", 6),
          plan(1796, "Netflix Standard with Ads", 3),
        ],
      })
    );
    expect((await fetchServices("CA", deadline())).map(({ id, name }) => [id, name])).toEqual([
      [8, "Netflix"],
      [531, "Paramount+"],
    ]);
  });

  test("services: most prominent first, without shops and resold channels", async () => {
    const provider = (id: number, name: string, priority: number) => ({
      provider_id: id,
      provider_name: name,
      logo_path: `/${id}.jpg`,
      display_priorities: { GB: priority },
    });
    const many = Array.from({ length: 30 }, (_, i) => provider(1000 + i, `Service ${i}`, 50 + i));
    fetchMock.mockImplementation(async () =>
      reply({
        results: [
          ...many,
          provider(258, "Criterion Channel", 4),
          provider(2, "Apple TV Store", 2),
          provider(10, "Amazon Video", 3),
          provider(1825, "HBO Max Amazon Channel", 5),
          provider(1899, "HBO Max", 157),
          provider(8, "Netflix", 1),
        ],
      })
    );
    const services = await fetchServices("GB", deadline());
    expect(services).toHaveLength(24);
    expect(services.slice(0, 4)).toEqual([
      { id: 8, name: "Netflix", logoUrl: "https://image.tmdb.org/t/p/w92/8.jpg" },
      { id: 258, name: "Criterion Channel", logoUrl: "https://image.tmdb.org/t/p/w92/258.jpg" },
      { id: 1899, name: "HBO Max", logoUrl: "https://image.tmdb.org/t/p/w92/1899.jpg" },
      { id: 1000, name: "Service 0", logoUrl: "https://image.tmdb.org/t/p/w92/1000.jpg" },
    ]);
    await fetchServices("GB", deadline());
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("services: a failure isn't cached", async () => {
    fetchMock.mockImplementation(async () => new Response("{}", { status: 404 }));
    await expect(fetchServices("FR", deadline())).rejects.toThrow("HTTP 404");
    fetchMock.mockImplementation(async () => reply({ results: [] }));
    expect(await fetchServices("FR", deadline())).toEqual([]);
  });
});
