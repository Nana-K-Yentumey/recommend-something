import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  books,
  cleanDescription,
  googleItem,
  looksEnglish,
  openLibraryItem,
  type GoogleVolume,
  type OpenLibraryDoc,
} from "./books";

const doc = (over: Partial<OpenLibraryDoc> = {}): OpenLibraryDoc => ({
  key: "/works/OL893415W",
  title: "Dune",
  author_name: ["Frank Herbert"],
  first_publish_year: 1965,
  cover_i: 11481354,
  ratings_average: 4.31,
  ratings_count: 500,
  number_of_pages_median: 592,
  ...over,
});

const volume = (over: Partial<GoogleVolume["volumeInfo"]> = {}): GoogleVolume => ({
  id: "abc123",
  volumeInfo: {
    title: "Shalako",
    authors: ["Louis L'Amour"],
    description: "<p>A lone rider &amp; a hunting party.</p>",
    categories: ["Fiction"],
    pageCount: 240,
    publishedDate: "2004-01-27",
    imageLinks: { thumbnail: "http://books.google.com/cover?id=abc123&zoom=1" },
    infoLink: "http://books.google.com/books?id=abc123",
    ...over,
  },
});

describe("openLibraryItem", () => {
  test("builds an item with a 0-10 rating and a link back", () => {
    expect(openLibraryItem(doc(), "Science Fiction")).toEqual({
      id: "openlibrary:book:OL893415W",
      type: "book",
      title: "Dune",
      year: 1965,
      synopsis: "By Frank Herbert.",
      posterUrl: "https://covers.openlibrary.org/b/id/11481354-L.jpg",
      genres: ["Science Fiction"],
      rating: 8.6,
      popularity: 500,
      length: "592 pages",
      links: [
        {
          label: "View on Open Library",
          url: "https://openlibrary.org/works/OL893415W",
          kind: "info",
        },
      ],
      origin: null,
      trailer: null,
    });
  });

  test("drops works without a cover, a valid id or a Latin-script title", () => {
    expect(openLibraryItem(doc({ cover_i: undefined }), "Drama")).toBeNull();
    expect(openLibraryItem(doc({ key: "/works/../admin" }), "Drama")).toBeNull();
    expect(openLibraryItem(doc({ title: "羊をめぐる冒険" }), "Drama")).toBeNull();
  });

  test("uses the first author name in Latin script", () => {
    expect(openLibraryItem(doc({ author_name: ["村上春樹", "Haruki Murakami"] }), "Drama")?.synopsis).toBe(
      "By Haruki Murakami."
    );
    expect(openLibraryItem(doc({ author_name: ["村上春樹"] }), "Drama")?.synopsis).toBe("");
  });
});

describe("googleItem", () => {
  test("builds an item with plain text, https links and Google's cover unaltered", () => {
    expect(googleItem(volume(), "Western")).toMatchObject({
      id: "gbooks:book:abc123",
      synopsis: "By Louis L'Amour. A lone rider & a hunting party.",
      posterUrl: "https://books.google.com/cover?id=abc123&zoom=1",
      year: 2004,
      rating: null,
      length: "240 pages",
      links: [
        {
          label: "View on Google Books",
          url: "https://books.google.com/books?id=abc123",
          kind: "info",
        },
      ],
    });
  });

  test("drops study aids and volumes without a cover or description", () => {
    expect(googleItem(volume({ categories: ["Literary Criticism"] }), "Western")).toBeNull();
    expect(googleItem(volume({ imageLinks: undefined }), "Western")).toBeNull();
    expect(googleItem(volume({ description: "<br>" }), "Western")).toBeNull();
  });
});

test("cleanDescription removes Markdown and the notes after a rule", () => {
  const raw =
    "**Dune** is set on [Arrakis](https://x.test) &mdash; see [this][1].\n\n----------\nContains: Dune\n[1]: https://y.test";
  expect(cleanDescription(raw)).toBe("Dune is set on Arrakis — see this.");
});

test("looksEnglish tells English from other languages", () => {
  expect(looksEnglish("The story of a boy and his dog in the last days of the war.")).toBe(true);
  expect(looksEnglish("La historia de un niño y su perro en los últimos días de la guerra.")).toBe(false);
  expect(looksEnglish("Это история о мальчике и его собаке в последние дни войны.")).toBe(false);
});

describe("requests", () => {
  const fetchMock = vi.fn<typeof fetch>();
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
  const deadline = () => Date.now() + 9000;
  const urls = () => fetchMock.mock.calls.map(([url]) => new URL(String(url)));

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("BOOKS_API_KEY", "test-key");
    vi.spyOn(Math, "random").mockReturnValue(0); // always page 1
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  test("searches Open Library for the requested genre", async () => {
    fetchMock.mockResolvedValueOnce(reply({ docs: [doc()] }));
    const pool = await books.fetchPool("book", ["Mecha", "Western"], "US", deadline());
    expect(pool.map((item) => item.title)).toEqual(["Dune"]);
    expect(urls()[0]!.searchParams.get("subject")).toBe("western");
  });

  test("relaxes the rating floor only when nothing passes the first one", async () => {
    const lesserKnown = doc({ key: "/works/OL1W", title: "Lesser", ratings_count: 6, ratings_average: 3.6 });
    fetchMock.mockResolvedValueOnce(reply({ docs: [doc(), lesserKnown] }));
    expect(await books.fetchPool("book", [], "US", deadline())).toHaveLength(1);
    fetchMock.mockResolvedValueOnce(reply({ docs: [lesserKnown] }));
    expect((await books.fetchPool("book", [], "US", deadline()))[0]!.title).toBe("Lesser");
  });

  test("falls back to Google Books when Open Library fails or has nothing", async () => {
    for (const openLibrary of [reply({}, 503), reply({ docs: [] })]) {
      fetchMock.mockReset();
      fetchMock.mockResolvedValueOnce(openLibrary).mockResolvedValueOnce(reply({ items: [volume()] }));
      const pool = await books.fetchPool("book", ["Western"], "US", deadline());
      expect(pool[0]!.id).toBe("gbooks:book:abc123");
      expect(console.warn).toHaveBeenCalled();
    }
  });

  test("tells Open Library who to contact, and nobody else", async () => {
    vi.stubEnv("OPEN_LIBRARY_CONTACT", "contact@example.org");
    fetchMock.mockResolvedValueOnce(reply({}, 503)).mockResolvedValueOnce(reply({ items: [volume()] }));
    await books.fetchPool("book", ["Western"], "US", deadline());
    const [openLibrary, google] = fetchMock.mock.calls.map(([, init]) => JSON.stringify(init!.headers));
    expect(openLibrary).toContain("RecommendSomething/0.1 (contact@example.org)");
    expect(google).not.toContain("contact@example.org");
  });

  test("sends the Google key in a header, never in the URL", async () => {
    fetchMock.mockResolvedValueOnce(reply({}, 503)).mockResolvedValueOnce(reply({ items: [volume()] }));
    await books.fetchPool("book", ["Western"], "US", deadline());
    expect(urls()[1]!.href).not.toContain("test-key");
    expect(fetchMock.mock.calls[1]![1]!.headers).toMatchObject({ "x-goog-api-key": "test-key" });
  });

  test("hydrate adds the English title, cover and description", async () => {
    fetchMock.mockImplementation(async (url) =>
      String(url).includes("/search.json")
        ? reply({ docs: [{ editions: { docs: [{ title: "Journey to the Center of the Earth", cover_i: 42 }] } }] })
        : reply({ description: { value: "A trip to the centre of the Earth." } })
    );
    const item = openLibraryItem(doc({ title: "Voyage au Centre de la Terre" }), "Adventure")!;
    expect(await books.hydrate(item, "US", deadline())).toMatchObject({
      title: "Journey to the Center of the Earth",
      posterUrl: "https://covers.openlibrary.org/b/id/42-L.jpg",
      synopsis: "By Frank Herbert. A trip to the centre of the Earth.",
    });
  });

  test("hydrate still returns the book, with a synopsis, when both lookups fail", async () => {
    fetchMock.mockImplementation(async () => reply({}, 500));
    const item = openLibraryItem(doc({ author_name: undefined }), "Adventure")!;
    const hydrated = await books.hydrate(item, "US", deadline());
    expect(hydrated).toMatchObject({ title: item.title, posterUrl: item.posterUrl });
    expect(hydrated.synopsis).not.toBe("");
    expect(console.warn).toHaveBeenCalledTimes(2);
  });
});
