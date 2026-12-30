import { genreLine, metaLine, typeLabel } from "@/lib/labels";

describe("labels", () => {
  it("start with a capital", () => {
    expect(typeLabel({ type: "movie", origin: null })).toBe("Movie");
    expect(typeLabel({ type: "manga", origin: "KR" })).toBe("Manhwa");
    expect(genreLine({ genres: ["Mystery", "Drama", "Thriller"] })).toBe("Mystery, Drama");
  });

  it("have one capital per line, whichever part comes first", () => {
    expect(metaLine({ year: 2013, rating: 8.4, length: "25 episodes" })).toBe(
      "2013, rated 8.4, 25 episodes"
    );
    expect(metaLine({ year: null, rating: 8.4, length: null })).toBe("Rated 8.4");
  });
});
