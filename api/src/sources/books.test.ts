import { inspect } from "node:util";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { clearPools } from "../cache";
import {
  books,
  cleanDescription,
  googleItem,
  isLaterPart,
  looksEnglish,
  looksForeign,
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
  subject: ["Science fiction", "Adventure stories", "Action & Adventure", "Western stories"],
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
    const subject = ["Science fiction", "Fiction, science fiction, general", "Ecology", "Adventure stories"];
    expect(openLibraryItem(doc({ subject }), "Science Fiction")).toEqual({
      id: "openlibrary:book:OL893415W",
      type: "book",
      title: "Dune",
      year: 1965,
      synopsis: "By Frank Herbert.",
      posterUrl: "https://covers.openlibrary.org/b/id/11481354-L.jpg",
      genres: ["Science Fiction", "Adventure"],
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
    expect(openLibraryItem(doc({ cover_i: undefined }), "Adventure")).toBeNull();
    expect(openLibraryItem(doc({ key: "/works/../admin" }), "Adventure")).toBeNull();
    expect(openLibraryItem(doc({ title: "羊をめぐる冒険" }), "Adventure")).toBeNull();
  });

  test("drops works whose record is known to be mixed up", () => {
    expect(openLibraryItem(doc({ key: "/works/OL17209694W" }), "Adventure")).toBeNull();
  });

  test("drops later parts of a series", () => {
    expect(openLibraryItem(doc({ series_position: ["2"] }), "Adventure")).toBeNull();
    expect(openLibraryItem(doc({ series_position: ["1"] }), "Adventure")).not.toBeNull();
  });

  test("drops works that have little to do with the genre", () => {
    const subject = ["Fantasy", "Fantasy fiction", "Fiction, fantasy, general", "Fantasy & Magic", "Humor"];
    expect(openLibraryItem(doc({ subject }), "Comedy")).toBeNull();
    expect(openLibraryItem(doc({ subject }), "Fantasy")?.genres).toEqual(["Fantasy"]);
    expect(openLibraryItem(doc({ subject: undefined }), "Fantasy")).toBeNull();
  });

  test("uses the first author name in Latin script", () => {
    const synopsisBy = (...author_name: string[]) =>
      openLibraryItem(doc({ author_name }), "Adventure")!.synopsis;
    expect(synopsisBy("村上春樹", "Haruki Murakami")).toBe("By Haruki Murakami.");
    expect(synopsisBy("村上春樹")).toBe("");
  });
});

test("isLaterPart goes by a book's place in its series, if it has one", () => {
  expect(isLaterPart(["2"])).toBe(true);
  expect(isLaterPart(["4.5", "7"])).toBe(true);
  // The first part, a set, a prequel, and the first part of another series too.
  for (const positions of [["1"], ["1-3"], ["0.5"], ["3", "1"]]) {
    expect(isLaterPart(positions), positions.join()).toBe(false);
  }
  expect(isLaterPart(undefined)).toBe(false);
  expect(isLaterPart(["Book Two"])).toBe(false);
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

test("looksForeign spots titles that are clearly not English", () => {
  for (const title of [
    "Voyage au Centre de la Terre",
    "Cien años de soledad",
    "Il nome della rosa",
    "Der Prozess",
  ]) {
    expect(looksForeign(title), title).toBe(true);
  }
  for (const title of ["Dune", "Die Trying", "The Man of La Mancha", "Emma", "It"]) {
    expect(looksForeign(title), title).toBe(false);
  }
});

describe("requests", () => {
  const fetchMock = vi.fn<typeof fetch>();
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
  const deadline = () => Date.now() + 9000;
  const filters = { weights: {}, exclude: new Set<string>(), services: [] };
  const urls = () => fetchMock.mock.calls.map(([url]) => new URL(String(url)));

  beforeEach(() => {
    clearPools();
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
    const pool = await books.fetchPool("book", ["Mecha", "Western"], "US", deadline(), filters);
    expect(pool.map((item) => item.title)).toEqual(["Dune"]);
    expect(urls()[0]!.searchParams.get("subject")).toBe("western");
  });

  test("relaxes the rating floor only when nothing passes the first one", async () => {
    const lesserKnown = doc({ key: "/works/OL1W", title: "Lesser", ratings_count: 6, ratings_average: 3.6 });
    fetchMock.mockResolvedValueOnce(reply({ docs: [doc(), lesserKnown] }));
    expect(await books.fetchPool("book", [], "US", deadline(), filters)).toHaveLength(1);
    clearPools();
    fetchMock.mockResolvedValueOnce(reply({ docs: [lesserKnown] }));
    expect((await books.fetchPool("book", [], "US", deadline(), filters))[0]!.title).toBe("Lesser");
  });

  test("falls back to Google Books when Open Library fails or has nothing", async () => {
    for (const openLibrary of [reply({}, 503), reply({ docs: [], numFound: 0 })]) {
      clearPools();
      fetchMock.mockReset();
      fetchMock.mockResolvedValueOnce(openLibrary).mockResolvedValueOnce(reply({ items: [volume()] }));
      const pool = await books.fetchPool("book", ["Western"], "US", deadline(), filters);
      expect(pool[0]!.id).toBe("gbooks:book:abc123");
      expect(console.warn).toHaveBeenCalled();
      // The subject would give away the chosen genre.
      expect(inspect(vi.mocked(console.warn).mock.calls)).not.toMatch(/western/i);
    }
  });

  test("tells Open Library who to contact, and nobody else", async () => {
    vi.stubEnv("OPEN_LIBRARY_CONTACT", "contact@example.org");
    fetchMock.mockResolvedValueOnce(reply({}, 503)).mockResolvedValueOnce(reply({ items: [volume()] }));
    await books.fetchPool("book", ["Western"], "US", deadline(), filters);
    const [openLibrary, google] = fetchMock.mock.calls.map(([, init]) => JSON.stringify(init!.headers));
    expect(openLibrary).toContain("Unbored/0.1 (contact@example.org)");
    expect(google).not.toContain("contact@example.org");
  });

  test("sends the Google key in a header, never in the URL", async () => {
    fetchMock.mockResolvedValueOnce(reply({}, 503)).mockResolvedValueOnce(reply({ items: [volume()] }));
    await books.fetchPool("book", ["Western"], "US", deadline(), filters);
    expect(urls()[1]!.href).not.toContain("test-key");
    expect(fetchMock.mock.calls[1]![1]!.headers).toMatchObject({ "x-goog-api-key": "test-key" });
  });

  // The shape Open Library really sends. Without "key" in the requested
  // fields, "editions" comes back with no docs.
  const workWith = (edition: object | null) => (url: string) => {
    const hasKey = new URL(url).searchParams.get("fields")!.split(",").includes("key");
    const docs = hasKey && edition ? [edition] : [];
    return reply({
      numFound: 1,
      start: 0,
      numFoundExact: true,
      docs: [
        {
          key: "/works/OL1099958W",
          editions: { numFound: docs.length, start: 0, numFoundExact: true, docs },
        },
      ],
    });
  };
  const answer = (search: (url: string) => Response) =>
    fetchMock.mockImplementation(async (url) =>
      String(url).includes("/search.json")
        ? search(String(url))
        : reply({ description: { value: "A trip to the centre of the Earth." } })
    );
  const french = () => openLibraryItem(doc({ title: "Voyage au Centre de la Terre" }), "Adventure")!;

  test("hydrate adds the English title, cover and description", async () => {
    answer(workWith({ title: "Journey to the Center of the Earth", cover_i: 42, language: ["eng"] }));
    expect(await books.hydrate(french(), "US", deadline())).toMatchObject({
      title: "Journey to the Center of the Earth",
      posterUrl: "https://covers.openlibrary.org/b/id/42-L.jpg",
      synopsis: "By Frank Herbert. A trip to the centre of the Earth.",
    });
    expect(console.warn).not.toHaveBeenCalled();
  });

  test("hydrate only accepts an edition that is in English alone", async () => {
    for (const language of [["fre"], ["eng", "fre"], undefined]) {
      answer(workWith({ title: "Wrong edition", cover_i: 42, language }));
      const item = openLibraryItem(doc(), "Adventure")!;
      expect((await books.hydrate(item, "US", deadline()))!.title).toBe("Dune");
    }
    expect(console.warn).toHaveBeenCalledTimes(3);
  });

  test("hydrate rejects a foreign title without an English edition", async () => {
    answer(workWith(null));
    expect(await books.hydrate(french(), "US", deadline())).toBeNull();
    expect(console.warn).toHaveBeenCalledWith(
      "books: no English edition of OL893415W on Open Library"
    );
  });

  test("Google Books results are never cached", async () => {
    fetchMock.mockImplementation(async (url) =>
      String(url).includes("googleapis") ? reply({ items: [volume()] }) : reply({}, 503)
    );
    await books.fetchPool("book", ["Western"], "US", deadline(), filters);
    await books.fetchPool("book", ["Western"], "US", deadline(), filters);
    expect(urls().filter((url) => url.host === "www.googleapis.com")).toHaveLength(2);
  });

  test("hydrate still returns the book, with a synopsis, when both lookups fail", async () => {
    fetchMock.mockImplementation(async () => reply({}, 500));
    const item = openLibraryItem(doc({ author_name: undefined }), "Adventure")!;
    const hydrated = await books.hydrate(item, "US", deadline());
    expect(hydrated).toMatchObject({ title: item.title, posterUrl: item.posterUrl });
    expect(hydrated!.synopsis).not.toBe("");

    const famous = openLibraryItem(doc({ title: "Les Misérables" }), "Adventure")!;
    expect(await books.hydrate(famous, "US", deadline())).toMatchObject({ title: "Les Misérables" });
    expect(console.warn).toHaveBeenCalledTimes(4);
  });
});
