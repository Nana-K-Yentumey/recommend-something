import { describe, expect, test } from "vitest";
import { CANONICAL_GENRES } from "../genres";
import { COMICS, comics } from "./comics";

// Genres that describe a screen format or an anime tradition, not a comic.
const NOT_FOR_COMICS = ["Animation", "Magical Girl", "Mecha"];
const MIN_PER_GENRE = 3;
const deadline = () => Date.now() + 9000;
// The list ignores taste weights, exclusions and services; the handler applies them.
const filters = { weights: {}, exclude: new Set<string>(), services: [] };
const duplicates = (values: string[]) => values.filter((v, i) => values.indexOf(v) !== i);
const pool = (genres: string[]) => comics.fetchPool("comic", genres, "US", deadline(), filters);

describe("the list", () => {
  test("has unique slugs, works and covers", () => {
    expect(COMICS.length).toBeGreaterThanOrEqual(80);
    expect(duplicates(COMICS.map((c) => c.slug))).toEqual([]);
    expect(duplicates(COMICS.map((c) => c.olWork))).toEqual([]);
    expect(duplicates(COMICS.map((c) => String(c.coverId)))).toEqual([]);
  });

  test("has well-formed entries", () => {
    for (const c of COMICS) {
      const words = c.synopsis.split(/\s+/).length;
      expect(words, `${c.slug} synopsis`).toBeGreaterThanOrEqual(25);
      expect(words, `${c.slug} synopsis`).toBeLessThanOrEqual(50);
      expect(c.slug).toMatch(/^[a-z0-9-]+$/);
      expect(c.olWork).toMatch(/^OL\d+W$/);
      expect(c.coverId).toBeGreaterThan(0);
      expect(c.creators.length).toBeGreaterThan(0);
      expect(c.year).toBeGreaterThanOrEqual(1930);
      expect(c.year).toBeLessThanOrEqual(new Date().getFullYear());
      expect(c.ratingCount).toBeGreaterThanOrEqual(0);
      if (c.rating !== null) expect(c.rating).toBeLessThanOrEqual(10);
    }
  });

  test("uses canonical genres, with a few titles for each", () => {
    const used = COMICS.flatMap((c) => c.genres);
    expect(used.filter((genre) => !CANONICAL_GENRES.includes(genre))).toEqual([]);
    const thin = CANONICAL_GENRES.filter(
      (genre) =>
        !NOT_FOR_COMICS.includes(genre) && used.filter((g) => g === genre).length < MIN_PER_GENRE
    );
    expect(thin).toEqual([]);
  });
});

describe("source", () => {
  test("keeps comics that have any of the genres", async () => {
    const found = await pool(["Western", "Sports"]);
    expect(found.length).toBeGreaterThan(0);
    expect(found.length).toBeLessThan(COMICS.length);
    for (const item of found) {
      expect(item.genres.some((g) => g === "Western" || g === "Sports")).toBe(true);
    }
  });

  test("is unrestricted with no genres, or only ones comics don't have", async () => {
    expect(await pool([])).toHaveLength(COMICS.length);
    expect(await pool(["Mecha"])).toHaveLength(COMICS.length);
  });

  test("builds complete items", async () => {
    const saga = (await pool([])).find((item) => item.id === "comic:comic:saga")!;
    expect(saga).toMatchObject({
      type: "comic",
      title: "Saga",
      posterUrl: "https://covers.openlibrary.org/b/id/12679639-L.jpg",
      links: [{ label: "View on Open Library", url: "https://openlibrary.org/works/OL16799356W", kind: "info" }],
      origin: null,
      trailer: null,
    });
    expect(saga.synopsis).toMatch(/^By Brian K\. Vaughan and Fiona Staples\. /);
    expect(await comics.hydrate(saga, "US", deadline())).toBe(saga);
  });

  test("serves only comics", async () => {
    await expect(comics.fetchPool("book", [], "US", deadline(), filters)).rejects.toThrow("book");
  });
});
