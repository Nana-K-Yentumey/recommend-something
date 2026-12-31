import { describe, expect, test } from "vitest";
import { bookGenres } from "./subjects";

describe("bookGenres", () => {
  test("ranks genres by how many subjects name them", () => {
    const subjects = ["Fantasy fiction", "Magic", "Fiction, fantasy, general", "Adventure stories"];
    expect(bookGenres(subjects, "Adventure")).toEqual(["Fantasy", "Adventure"]);
  });

  test("finds a genre's words in any order and with common endings", () => {
    expect(bookGenres(["Fiction, psychological"], "")).toEqual(["Psychological"]);
    expect(bookGenres(["Humorous stories"], "")).toEqual(["Comedy"]);
    expect(bookGenres(["Fiction, westerns"], "")).toEqual(["Western"]);
    expect(bookGenres(["FICTION / Action & Adventure"], "")).toEqual(["Action", "Adventure"]);
    expect(bookGenres(["Book awards", "Warriors"], "")).toEqual([]);
  });

  test("ignores subjects that use a genre's word for something else", () => {
    const subjects = ["Western civilization", "Non-Western philosophy", "Horror tales, history and criticism"];
    expect(bookGenres(subjects, "Western")).toEqual([]);
  });

  test("leaves out what only one subject names, once another genre has four", () => {
    const fantasy = Array.from({ length: 4 }, (_, index) => `Fantasy ${index}`);
    expect(bookGenres([...fantasy, "Humor"], "Comedy")).toEqual(["Fantasy"]);
    expect(bookGenres([...fantasy.slice(1), "Humor"], "Comedy")).toEqual(["Fantasy", "Comedy"]);
  });

  test("keeps three at most, with the searched genre first among equals", () => {
    const subjects = ["Crime", "Horror", "Mystery", "Western stories"];
    expect(bookGenres(subjects, "Western")).toEqual(["Western", "Crime", "Horror"]);
  });
});
