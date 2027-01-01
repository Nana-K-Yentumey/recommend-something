import { typeWeights, variedTypes } from "@/lib/type-weights";

type Type = "movie" | "manga" | "book";

const shown = (type: Type, count: number, likes = 0) =>
  Array.from({ length: count }, (_, index) => ({ type, isLiked: index < likes }));

describe("typeWeights", () => {
  test("types liked more than the average weigh more than 1, the others less", () => {
    const weights = typeWeights([...shown("movie", 10, 6), ...shown("manga", 10)]);
    // Three likes expected of each: (6 + 2) / (3 + 2) and (0 + 2) / (3 + 2), squared.
    expect(weights).toEqual({ movie: 2.56, manga: 0.2 });
  });

  test("all weigh 1 when they are liked equally, however rarely", () => {
    const often = [...shown("movie", 10, 5), ...shown("manga", 20, 10)];
    const rarely = [...shown("movie", 10, 1), ...shown("manga", 20, 2)];
    expect(typeWeights(often)).toEqual({ movie: 1, manga: 1 });
    expect(typeWeights(rarely)).toEqual({ movie: 1, manga: 1 });
  });

  test("skipping everything says nothing about the types", () => {
    const skipped = [...shown("movie", 12), ...shown("book", 3)];
    expect(typeWeights(skipped)).toEqual({ movie: 1, book: 1 });
    expect(typeWeights([])).toEqual({});
  });

  test("one save moves the odds only a little", () => {
    const { movie, manga } = typeWeights([...shown("movie", 1, 1), ...shown("manga", 1)]);
    expect(movie).toBeLessThan(1.5);
    expect(manga).toBeGreaterThan(0.6);
  });

  test("stays between 0.2 and 4", () => {
    const { movie, manga } = typeWeights([...shown("movie", 20, 20), ...shown("manga", 80)]);
    expect(movie).toBe(4);
    expect(manga).toBe(0.2);
  });
});

describe("variedTypes", () => {
  const types: Type[] = ["movie", "manga", "book"];

  test("leaves out the type of the pick before, unless it is a clear favourite", () => {
    expect(variedTypes(types, "movie", {})).toEqual(["manga", "book"]);
    expect(variedTypes(types, "movie", { movie: 1.9 })).toEqual(["manga", "book"]);
    expect(variedTypes(types, "movie", { movie: 2 })).toEqual(types);
  });

  test("leaves two types as they are", () => {
    expect(variedTypes(["movie", "book"], "movie", {})).toEqual(["movie", "book"]);
  });
});
