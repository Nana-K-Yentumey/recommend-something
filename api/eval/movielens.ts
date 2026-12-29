// MovieLens 1M: a million star ratings of films by 6,040 people, published by
// GroupLens at the University of Minnesota. Its licence allows research but not
// passing the data on, so it is downloaded here and kept out of git:
// https://files.grouplens.org/datasets/movielens/ml-1m-README.txt
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { inflateRawSync } from "node:zlib";
import type { Candidate } from "../src/pick.ts";

const ZIP_URL = "https://files.grouplens.org/datasets/movielens/ml-1m.zip";
const ZIP_SHA256 = "a6898adb50b9ca05aa231689da44c217cb524e7ebd39d264c56e2832f2c54e20";
const DATA_FOLDER = new URL("./data/", import.meta.url);
const ZIP_FILE = new URL("ml-1m.zip", DATA_FOLDER);
const DOWNLOAD_TIMEOUT_MS = 120_000;

/** A film as the recommender sees it, plus the stars one person gave it. */
export interface RatedFilm extends Candidate {
  stars: number; // 1 to 5
}

export interface Person {
  id: number;
  films: RatedFilm[];
}

async function readZip(): Promise<Buffer> {
  if (existsSync(ZIP_FILE)) return readFileSync(ZIP_FILE);
  console.log(`Downloading MovieLens 1M (6 MB) from ${ZIP_URL}`);
  const response = await fetch(ZIP_URL, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`${response.status} from ${ZIP_URL}`);
  const zip = Buffer.from(await response.arrayBuffer());
  const sha256 = createHash("sha256").update(zip).digest("hex");
  if (sha256 !== ZIP_SHA256) throw new Error(`${ZIP_URL} isn't the file this test was made with`);
  mkdirSync(DATA_FOLDER, { recursive: true });
  writeFileSync(ZIP_FILE, zip);
  return zip;
}

/** One file of the zip. Node can inflate data, but can't read a zip's layout. */
function unzip(zip: Buffer, name: string): string {
  // Before each file come a 30-byte header, its name and any extra fields.
  for (let at = 0; zip.toString("latin1", at, at + 4) === "PK\x03\x04"; ) {
    const size = zip.readUInt32LE(at + 18);
    const nameEnd = at + 30 + zip.readUInt16LE(at + 26);
    const start = nameEnd + zip.readUInt16LE(at + 28);
    if (zip.toString("latin1", at + 30, nameEnd) === name) {
      return inflateRawSync(zip.subarray(start, start + size)).toString("latin1");
    }
    at = start + size;
  }
  throw new Error(`${name} isn't in the zip`);
}

const rowsOf = (file: string) =>
  file.split("\n").filter(Boolean).map((line) => line.trimEnd().split("::"));

/**
 * What each person rated. A film's own rating is the average of everyone else's
 * stars, out of 10. With the person's own included, it would give away the answer.
 */
export function parseRatings(moviesFile: string, ratingsFile: string): Person[] {
  const genresOf = new Map(rowsOf(moviesFile).map(([id, , genres]) => [id, genres!.split("|")]));
  const rows = rowsOf(ratingsFile).map(([person, film, stars]) => ({
    person: Number(person),
    film: film!,
    stars: Number(stars),
  }));

  const totals = new Map<string, { stars: number; votes: number }>();
  for (const { film, stars } of rows) {
    const total = totals.get(film) ?? { stars: 0, votes: 0 };
    totals.set(film, { stars: total.stars + stars, votes: total.votes + 1 });
  }

  const filmsOf = new Map<number, RatedFilm[]>();
  for (const { person, film, stars } of rows) {
    const total = totals.get(film)!;
    const otherVotes = total.votes - 1;
    const films = filmsOf.get(person) ?? [];
    filmsOf.set(person, films);
    films.push({
      id: film,
      type: "movie",
      genres: genresOf.get(film)!,
      rating: otherVotes > 0 ? (2 * (total.stars - stars)) / otherVotes : null,
      popularity: otherVotes,
      stars,
    });
  }
  return [...filmsOf].map(([id, films]) => ({ id, films }));
}

/** Everyone's ratings, downloaded the first time. */
export async function loadMovieLens(): Promise<Person[]> {
  const zip = await readZip();
  return parseRatings(unzip(zip, "ml-1m/movies.dat"), unzip(zip, "ml-1m/ratings.dat"));
}
