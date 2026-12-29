import { expect, test } from "vitest";
import { parseRatings } from "./movielens.ts";

test("a film's rating is what everyone else gave it, out of 10", () => {
  const movies = "1::Alien (1979)::Horror|Sci-Fi\n2::Big (1988)::Comedy\n";
  // person::film::stars::time
  const ratings = "1::1::5::0\n1::2::4::0\n2::1::3::0\n3::1::2::0\n";

  expect(parseRatings(movies, ratings)[0]).toEqual({
    id: 1,
    films: [
      {
        id: "1",
        type: "movie",
        genres: ["Horror", "Sci-Fi"],
        rating: 5,
        popularity: 2,
        stars: 5,
      },
      { id: "2", type: "movie", genres: ["Comedy"], rating: null, popularity: 0, stars: 4 },
    ],
  });
});
