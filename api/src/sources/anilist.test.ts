import { describe, expect, test } from "vitest";
import { cleanText, formatLength, toItem, type AniMedia } from "./anilist";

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

describe("cleanText", () => {
  test("strips tags, decodes entities and collapses whitespace", () => {
    expect(cleanText("Tom &amp; Jerry<br><br>\n  say &quot;hi&quot; &#039;there&#039;&nbsp;<i>now</i>")).toBe(
      `Tom & Jerry say "hi" 'there' now`
    );
  });

  test("leaves unknown entities alone", () => {
    expect(cleanText("a &mdash; b")).toBe("a &mdash; b");
  });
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
          { site: "Netflix", url: "https://nf.example", type: "STREAMING", isDisabled: true },
          { site: "Twitter", url: "https://x.example", type: "SOCIAL", isDisabled: false },
        ],
      }),
      "anime"
    )!;
    expect(item.links.filter((l) => l.kind === "stream")).toEqual([
      { label: "Crunchyroll", url: "https://cr.example/1", kind: "stream" },
    ]);
  });
});
