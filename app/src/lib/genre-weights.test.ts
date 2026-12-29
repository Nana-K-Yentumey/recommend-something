import { genreWeights } from "@/lib/genre-weights";

const marked = (mark: "seen" | "hidden", genres: string[]) => ({ mark, genres });

test("adds up marks and saved titles for each genre", () => {
  const marks = {
    a: marked("seen", ["Drama", "Comedy"]),
    b: marked("seen", ["Drama"]),
    c: marked("hidden", ["Horror"]),
  };
  expect(genreWeights(marks, [{ genres: ["Drama"] }])).toEqual({
    Drama: 1.7,
    Comedy: 1.2,
    Horror: 0.7,
  });
});

test("leaves out genres that come to exactly 1", () => {
  const saved = [{ genres: ["Drama"] }];
  expect(genreWeights({ a: marked("hidden", ["Drama"]) }, saved)).toEqual({});
  expect(genreWeights({}, [])).toEqual({});
});

test("stays between 0.25 and 2", () => {
  const marks = Object.fromEntries(
    Array.from({ length: 10 }, (_, index) => [
      `t${index}`,
      index < 5 ? marked("hidden", ["Horror"]) : marked("seen", ["Drama", "Music"]),
    ])
  );
  expect(genreWeights(marks, [{ genres: ["Drama"] }])).toEqual({
    Horror: 0.25,
    Drama: 2,
    Music: 2,
  });
});
