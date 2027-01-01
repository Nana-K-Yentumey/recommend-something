// Turns Open Library's subjects into the app's genres. A book can have over a
// hundred, typed in by many hands: "Fiction, psychological", "Humorous stories".
import { GENRES } from "../genres";

export const BOOK_GENRES = Object.keys(GENRES).filter((name) => GENRES[name]!.books.length > 0);

// The words of each genre's subjects, which may come in any order. "Humor" also
// finds "humorous", and "western" finds "westerns".
const GENRE_WORDS = BOOK_GENRES.map((genre) => ({
  genre,
  subjects: GENRES[genre]!.books.map((subject) =>
    subject.split(/ and | /).map((word) => new RegExp(`\\b${word}(s|ous)?\\b`, "i"))
  ),
}));

// Subjects that use a genre's word for something else, such as "Western
// civilization" and "Horror tales, history and criticism".
const NOT_A_GENRE = /criticism|civilization|philosophy|great books/i;

const MAX_GENRES = 3;
// Once a genre has this many subjects, others with only one are noise.
const MANY_SUBJECTS = 4;

/** The genres that most of a book's subjects name, at most three. `searched` wins a tie. */
export function bookGenres(bookSubjects: string[], searched: string): string[] {
  const usable = bookSubjects.filter((subject) => !NOT_A_GENRE.test(subject));
  const counts = GENRE_WORDS.map(({ genre, subjects }) => {
    const names = (subject: string) =>
      subjects.some((words) => words.every((word) => word.test(subject)));
    return { genre, count: usable.filter(names).length };
  });
  const most = Math.max(...counts.map(({ count }) => count));
  const fewest = most >= MANY_SUBJECTS ? 2 : 1;
  const rank = ({ genre, count }: (typeof counts)[number]) =>
    count + (genre === searched ? 0.5 : 0);
  return counts
    .filter(({ count }) => count >= fewest)
    .sort((a, b) => rank(b) - rank(a))
    .slice(0, MAX_GENRES)
    .map(({ genre }) => genre);
}
