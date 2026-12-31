import { describe, expect, test } from "vitest";
import { MEDIA_TYPES, parseRequest, type RecommendRequest } from "./request";

const parse = (body?: unknown) =>
  parseRequest({
    body: body === undefined || typeof body === "string" ? body : JSON.stringify(body),
    isBase64Encoded: false,
  });
const parsed = (body?: unknown) => parse(body) as RecommendRequest;

test("a missing body means every type, region US and no filters", () => {
  const defaults = {
    types: MEDIA_TYPES,
    typeWeights: {},
    region: "US",
    genres: [],
    weights: {},
    exclude: new Set(),
    services: [],
  };
  expect(parse()).toEqual(defaults);
  expect(parse({})).toEqual(defaults);
});

test("400 for malformed JSON and for JSON that isn't an object", () => {
  expect(parse("{not json")).toEqual({ status: 400, error: "Invalid JSON body" });
  for (const body of ["null", "[]", '"movie"', "42"]) {
    expect(parse(body), body).toEqual({ status: 400, error: "Body must be a JSON object" });
  }
});

test("413 for a body over 64 KB, measured in bytes", () => {
  const ofSize = (bytes: number) => `{"region":"GB"}`.padEnd(bytes);
  expect(parsed(ofSize(64 * 1024)).region).toBe("GB");
  expect(parse(ofSize(64 * 1024 + 1))).toMatchObject({ status: 413 });
  expect(parse({ pad: "é".repeat(40_000) })).toMatchObject({ status: 413 });
});

test("decodes a base64 body", () => {
  const body = Buffer.from(JSON.stringify({ types: ["comic"] })).toString("base64");
  expect(parseRequest({ body, isBase64Encoded: true })).toMatchObject({ types: ["comic"] });
});

describe("types", () => {
  test("types wins over the older type field", () => {
    expect(parsed({ types: ["movie", "comic", "movie"], type: "book" }).types).toEqual([
      "movie",
      "comic",
    ]);
  });

  test("older clients can still send one type or any", () => {
    expect(parsed({ type: "book" }).types).toEqual(["book"]);
    expect(parsed({ type: "any" }).types).toEqual(MEDIA_TYPES);
    expect(parsed({ types: [] }).types).toEqual(MEDIA_TYPES);
  });

  test("400 for unknown types", () => {
    for (const body of [{ type: "podcast" }, { types: ["movie", "any"] }, { types: "movie" }]) {
      expect(parse(body), JSON.stringify(body)).toEqual({ status: 400, error: "Invalid type" });
    }
  });
});

test("region: two letters are upper-cased, anything else falls back to US", () => {
  expect(parsed({ region: "gb" }).region).toBe("GB");
  for (const region of ["USA", "1A", 42]) expect(parsed({ region }).region).toBe("US");
});

test("genres: keeps known names once each", () => {
  expect(parsed({ genres: ["Action", "Nope", 7, "Drama", "Action"] }).genres).toEqual([
    "Action",
    "Drama",
  ]);
  expect(parsed({ genres: "Action" }).genres).toEqual([]);
});

test("weights: clamps, and drops unknown genres and non-numbers", () => {
  const body = '{"weights":{"Action":9,"War":0,"Drama":1.2,"Nope":2,"__proto__":2,"Horror":"2"}}';
  expect(parsed(body).weights).toEqual({ Action: 2, War: 0.25, Drama: 1.2 });
  expect(parsed({ weights: [1] }).weights).toEqual({});
});

test("typeWeights: clamps, and drops unknown types and non-numbers", () => {
  const typeWeights = { movie: 9, manga: 0, book: 1.2, podcast: 2, comic: "2" };
  expect(parsed({ typeWeights }).typeWeights).toEqual({ movie: 4, manga: 0.2, book: 1.2 });
  expect(parsed({ typeWeights: "movie" }).typeWeights).toEqual({});
});

test("exclude: keeps the first 500 ids, and drops long ones", () => {
  const ids = Array.from({ length: 501 }, (_, i) => `id-${i}`);
  const { exclude } = parsed({ exclude: ids });
  expect(exclude.size).toBe(500);
  expect(exclude.has("id-500")).toBe(false);
  expect(parsed({ exclude: ["x".repeat(81), "x".repeat(80), 3] }).exclude.size).toBe(1);
});

test("services: keeps up to 30 provider ids", () => {
  expect(parsed({ services: [8, 9, 8, "10", -1, 1.5] }).services).toEqual([8, 9]);
  const ids = Array.from({ length: 40 }, (_, i) => i + 1);
  expect(parsed({ services: ids }).services).toHaveLength(30);
});
