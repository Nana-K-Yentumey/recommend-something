import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { clearPools } from "../cache";
import { anilist, formatLength, toItem, type AniMedia } from "./anilist";

const media = (over: Partial<AniMedia> = {}): AniMedia => ({
  id: 1,
  title: { romaji: "Shingeki no Kyojin", english: "Attack on Titan" },
  description: "Humanity fights titans.",
  coverImage: { large: "https://example.com/cover.jpg" },
  genres: ["Action", "Drama"],
  averageScore: 84,
  popularity: 900000,
  episodes: 25,
  chapters: null,
  volumes: null,
  status: "FINISHED",
  countryOfOrigin: "JP",
  trailer: null,
  siteUrl: "https://anilist.co/anime/1",
  startDate: { year: 2013 },
  externalLinks: [],
  ...over,
});

describe("formatLength", () => {
  test("anime counts episodes", () => {
    expect(formatLength("anime", media({ episodes: 1 }))).toBe("1 episode");
    expect(formatLength("anime", media({ episodes: 25 }))).toBe("25 episodes");
    expect(formatLength("anime", media({ episodes: null }))).toBeNull();
  });

  test("manga prefers chapters, then volumes, then ongoing status", () => {
    expect(formatLength("manga", media({ chapters: 139, volumes: 34 }))).toBe("139 chapters");
    expect(formatLength("manga", media({ volumes: 1 }))).toBe("1 volume");
    expect(formatLength("manga", media({ status: "RELEASING" }))).toBe("Ongoing");
    expect(formatLength("manga", media())).toBeNull();
  });
});

describe("toItem", () => {
  test("builds an item with English title, 0-10 rating and canonical genres", () => {
    const item = toItem(media(), "anime")!;
    expect(item).toMatchObject({
      id: "anilist:anime:1",
      title: "Attack on Titan",
      rating: 8.4,
      year: 2013,
      genres: ["Action", "Drama"],
      length: "25 episodes",
    });
    expect(item.links.at(-1)).toEqual({
      label: "View on AniList",
      url: "https://anilist.co/anime/1",
      kind: "info",
    });
  });

  test("passes the country of origin through, for the manhwa label", () => {
    expect(toItem(media(), "manga")?.origin).toBe("JP");
    expect(toItem(media({ countryOfOrigin: "KR" }), "manga")?.origin).toBe("KR");
    expect(toItem(media({ countryOfOrigin: null }), "manga")?.origin).toBeNull();
  });

  test("keeps YouTube trailers only", () => {
    expect(toItem(media({ trailer: { id: "dQw4w9WgXcQ", site: "youtube" } }), "anime")?.trailer).toEqual({
      site: "youtube",
      videoId: "dQw4w9WgXcQ",
      thumbnailUrl: "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
    });
    expect(toItem(media({ trailer: { id: "x7abcde", site: "dailymotion" } }), "anime")?.trailer).toBeNull();
    expect(toItem(media({ trailer: null }), "anime")?.trailer).toBeNull();
  });

  test("falls back to the romaji title", () => {
    expect(toItem(media({ title: { romaji: "Mushishi", english: null } }), "anime")?.title).toBe("Mushishi");
  });

  test("drops adult content", () => {
    expect(toItem(media({ genres: ["Comedy", "Ecchi"] }), "anime")).toBeNull();
    expect(toItem(media({ genres: ["Hentai"] }), "anime")).toBeNull();
  });

  describe("sequels", () => {
    type Node = { type: string; format: string; popularity: number; startDate: { year: number; month: number } };
    const related = (relationType: string, node: Partial<Node>) =>
      media({
        startDate: { year: 2013, month: 4 },
        relations: {
          edges: [
            {
              relationType,
              node: { type: "ANIME", format: "TV", popularity: 1, startDate: { year: 2013, month: 4 }, ...node },
            },
          ],
        },
      });

    test("are dropped when the title before them is older", () => {
      expect(toItem(related("PREQUEL", {}), "anime")).toBeNull();
      // Some seasons are only linked to the extra that came between.
      expect(toItem(related("PREQUEL", { format: "OVA" }), "anime")).toBeNull();
    });

    test("are not titles whose prequel came later, was a trial chapter or is of another medium", () => {
      const later = { startDate: { year: 2013, month: 5 } };
      for (const node of [later, { format: "ONE_SHOT" }, { type: "MANGA" }]) {
        expect(toItem(related("PREQUEL", node), "anime"), JSON.stringify(node)).not.toBeNull();
      }
    });

    test("include side stories of something better known", () => {
      expect(toItem(related("PARENT", { popularity: 900_001 }), "anime")).toBeNull();
      expect(toItem(related("PARENT", { popularity: 100 }), "anime")).not.toBeNull();
      expect(toItem(related("SIDE_STORY", { popularity: 900_001 }), "anime")).not.toBeNull();
    });

    test("are also known by their title", () => {
      const title = { romaji: null, english: "That Time I Got Reincarnated as a Slime Season 2" };
      expect(toItem(media({ title }), "anime")).toBeNull();
    });
  });

  test("drops items without synopsis or cover", () => {
    expect(toItem(media({ description: "<br>" }), "anime")).toBeNull();
    expect(toItem(media({ coverImage: null }), "anime")).toBeNull();
  });

  test("keeps one enabled streaming link per site", () => {
    const item = toItem(
      media({
        externalLinks: [
          { site: "Crunchyroll", url: "https://cr.example/1", type: "STREAMING", isDisabled: false },
          { site: "Crunchyroll", url: "https://cr.example/2", type: "STREAMING", isDisabled: false },
          { site: "Disney Plus", url: "https://dp.example", type: "STREAMING", isDisabled: false },
          { site: "Netflix", url: "https://nf.example", type: "STREAMING", isDisabled: true },
          { site: "Twitter", url: "https://x.example", type: "SOCIAL", isDisabled: false },
        ],
      }),
      "anime"
    )!;
    expect(item.links.filter((l) => l.kind === "stream")).toEqual([
      { label: "Crunchyroll", url: "https://cr.example/1", kind: "stream" },
      { label: "Disney+", url: "https://dp.example", kind: "stream" },
    ]);
  });
});

describe("requests", () => {
  const fetchMock = vi.fn<typeof fetch>();
  const reply = (entries: AniMedia[], lastPage = 50) =>
    new Response(JSON.stringify({ data: { Page: { pageInfo: { lastPage }, media: entries } } }));
  const variables = (call: number) =>
    JSON.parse(String(fetchMock.mock.calls[call]![1]!.body)).variables;
  const pool = (genres: string[] = [], exclude = new Set<string>()) =>
    anilist.fetchPool("anime", genres, "US", Date.now() + 9000, {
      weights: {},
      exclude,
      services: [],
    });

  beforeEach(() => {
    clearPools();
    vi.stubGlobal("fetch", fetchMock);
    vi.useFakeTimers({ toFake: ["Date"] });
  });
  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  test("asks for one AniList genre", async () => {
    fetchMock.mockResolvedValueOnce(reply([media()]));
    await pool(["Science Fiction", "Western"]);
    expect(variables(0)).toMatchObject({ genres: ["Sci-Fi"] });
    expect(variables(0)).not.toHaveProperty("tags");
  });

  test("genres AniList lacks are found by tag, and labelled", async () => {
    fetchMock.mockResolvedValueOnce(reply([media()]));
    const [item] = await pool(["History"]);
    expect(variables(0)).toMatchObject({ tags: ["Historical"], tagRank: 60 });
    expect(variables(0)).not.toHaveProperty("genres");
    expect(item!.genres).toEqual(["Action", "Drama", "History"]);
  });

  test("believes the last page only when it comes with an empty page", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.99); // always the last page allowed
    fetchMock
      .mockResolvedValueOnce(reply([media()], 1)) // wrong, so not used
      .mockResolvedValueOnce(reply([], 2))
      .mockResolvedValueOnce(reply([media({ id: 2 })], 1));
    await pool();
    const items = await pool([], new Set(["anilist:anime:1"]));
    expect(items.map((item) => item.id)).toEqual(["anilist:anime:2"]);
    expect([0, 1, 2].map((call) => variables(call).page)).toEqual([6, 5, 2]);
  });

  test("after a 429, makes no calls until Retry-After has passed", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response("{}", { status: 429, headers: { "retry-after": "30" } })
    );
    await expect(pool()).rejects.toMatchObject({ status: 429 });
    vi.setSystemTime(Date.now() + 29_000);
    await expect(pool()).rejects.toMatchObject({ status: 429 });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    vi.setSystemTime(Date.now() + 1_000);
    fetchMock.mockResolvedValueOnce(reply([media()]));
    expect(await pool()).toHaveLength(1);
  });
});
